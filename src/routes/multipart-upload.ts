import { Elysia } from "elysia";
import type { Env } from "../env";
import { requireAuth } from "../auth/requireAuth";
import { prisma } from "../db/prisma";
import { v2 as cloudinary } from "cloudinary";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

export function multipartUploadRoutes(env: Env) {
  // Configure Cloudinary
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });

  return new Elysia({ prefix: "/multipart-upload" })
    .post("/cv", async ({ request, set }) => {
      console.log("[DEBUG] Multipart upload request received");
      
      // Check authentication
      let auth: { userId: string };
      try {
        auth = requireAuth(env, request.headers.get("authorization"));
        console.log("[DEBUG] Authentication successful");
      } catch (error) {
        console.log("[DEBUG] Authentication failed:", error);
        set.status = 401;
        return { error: "Unauthorized" };
      }

      try {
        // Get form data from the request
        const formData = await request.formData();
        console.log("[DEBUG] Form data received");
        
        // Get the file from the form data
        const file = formData.get("file");
        if (!file || !(file instanceof File)) {
          console.log("[DEBUG] No file found in form data");
          set.status = 400;
          return { error: "No file provided" };
        }
        
        console.log("[DEBUG] File received:", file.name, file.type, file.size);
        
        // Create a temporary file
        const tempDir = path.join(process.cwd(), "temp");
        if (!fs.existsSync(tempDir)) {
          fs.mkdirSync(tempDir, { recursive: true });
        }
        
        const tempFilePath = path.join(tempDir, `${randomUUID()}-${file.name}`);
        const fileBuffer = await file.arrayBuffer();
        fs.writeFileSync(tempFilePath, Buffer.from(fileBuffer));
        
        console.log(`[DEBUG] Temporary file created at ${tempFilePath}`);
        
        // Upload to Cloudinary
        console.log("[DEBUG] Uploading to Cloudinary...");
        const uploadResult = await cloudinary.uploader.upload(tempFilePath, {
          folder: env.CLOUDINARY_UPLOAD_FOLDER || "rolecraft/cvs",
          resource_type: "auto",
        });
        
        console.log("[DEBUG] Cloudinary upload successful:", uploadResult.secure_url);
        
        // Clean up the temporary file
        fs.unlinkSync(tempFilePath);
        
        // Save to database
        const cv = await prisma.cV.create({
          data: {
            userId: auth.userId,
            originalFileUrl: uploadResult.secure_url,
            originalFileId: uploadResult.public_id,
          },
          select: {
            id: true,
            originalFileUrl: true,
            originalFileId: true,
            createdAt: true,
          },
        });
        
        console.log("[DEBUG] CV record created:", cv.id);
        
        return { cv };
      } catch (error: unknown) {
        console.error("[DEBUG] Upload error:", error);
        set.status = 500;
        return { 
          error: "Upload failed", 
          message: error instanceof Error ? error.message : String(error) 
        };
      }
    });
}

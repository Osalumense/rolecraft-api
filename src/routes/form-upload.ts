import { Elysia } from "elysia";
import type { Env } from "../env";
import { requireAuth } from "../auth/requireAuth";
import { prisma } from "../db/prisma";
import { v2 as cloudinary } from "cloudinary";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

export function formUploadRoutes(env: Env) {
  // Configure Cloudinary
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });

  return new Elysia({ prefix: "/form-upload" })
    .post("/cv", async ({ request, set }) => {
      console.log("[DEBUG] Form upload request received");
      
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
        // Get the raw data
        const data = await request.arrayBuffer();
        const buffer = Buffer.from(data);
        
        // Create a temporary file
        const tempDir = path.join(process.cwd(), "temp");
        if (!fs.existsSync(tempDir)) {
          fs.mkdirSync(tempDir, { recursive: true });
        }
        
        const tempFilePath = path.join(tempDir, `${randomUUID()}.pdf`);
        fs.writeFileSync(tempFilePath, buffer);
        
        console.log(`[DEBUG] Temporary file created at ${tempFilePath}`);
        
        // Upload to Cloudinary with proper authentication
        console.log("[DEBUG] Uploading to Cloudinary...");
        const timestamp = Math.round(new Date().getTime() / 1000);
        const uploadResult = await cloudinary.uploader.upload(tempFilePath, {
          folder: env.CLOUDINARY_UPLOAD_FOLDER || "rolecraft/cvs",
          resource_type: "raw", // Use raw instead of auto for PDF files
          api_key: env.CLOUDINARY_API_KEY,
          timestamp: timestamp,
          signature: cloudinary.utils.api_sign_request({
            timestamp: timestamp,
            folder: env.CLOUDINARY_UPLOAD_FOLDER || "rolecraft/cvs",
            resource_type: "raw"
          }, env.CLOUDINARY_API_SECRET)
        });
        console.log("[DEBUG] Upload result:", uploadResult);
        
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

import { Elysia, t } from "elysia";
import type { Env } from "../env";
import { requireAuth } from "../auth/requireAuth";
import { prisma } from "../db/prisma";
import { v2 as cloudinary } from "cloudinary";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

export function simpleUploadRoutes(env: Env) {
  // Configure Cloudinary
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });

  return new Elysia({ prefix: "/simple-upload" })
    .post(
      "/cv",
      async ({ request, body, set }) => {
        console.log("[DEBUG] Request received at /simple-upload/cv");
        console.log("[DEBUG] Headers:", JSON.stringify(request.headers));
        console.log("[DEBUG] Content-Type:", request.headers.get("content-type"));
        let auth: { userId: string };
        try {
          auth = requireAuth(env, request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        try {
          // Get the file data from the request
          console.log("[DEBUG] Reading request body...");
          const fileData = await request.arrayBuffer();
          console.log(`[DEBUG] File data received: ${fileData.byteLength} bytes`);
          
          if (!fileData || fileData.byteLength === 0) {
            console.log("[DEBUG] Error: No file data provided");
            set.status = 400;
            return { error: "No file data provided" };
          }

          // Create a temporary file
          const tempDir = path.join(process.cwd(), "temp");
          if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
          }
          
          const tempFilePath = path.join(tempDir, `${randomUUID()}.pdf`);
          fs.writeFileSync(tempFilePath, Buffer.from(fileData));

          console.log(`Temporary file created at ${tempFilePath}`);

          // Upload to Cloudinary
          const uploadResult = await cloudinary.uploader.upload(tempFilePath, {
            folder: env.CLOUDINARY_UPLOAD_FOLDER || "rolecraft/cvs",
            resource_type: "raw",
            use_filename: true
          });

          console.log("Upload successful:", uploadResult.secure_url);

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

          return { cv };
        } catch (error: unknown) {
          console.error("Upload error:", error);
          set.status = 500;
          return { 
            error: "Upload failed", 
            message: error instanceof Error ? error.message : String(error) 
          };
        }
      }
    );
}

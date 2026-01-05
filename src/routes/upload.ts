import { Elysia, t } from "elysia";
import type { Env } from "../env";
import { requireAuth } from "../auth/requireAuth";
import { prisma } from "../db/prisma";
import { v2 as cloudinary } from "cloudinary";
import { IncomingForm, File, Files, Fields } from "formidable";
import fs from "node:fs";
import path from "node:path";

export function uploadRoutes(env: Env) {
  // Configure Cloudinary
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });

  return new Elysia({ prefix: "/upload" })
    .post(
      "/cv",
      async ({ request, set }) => {
        let auth: { userId: string };
        try {
          auth = requireAuth(env, request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        // Create temp directory if it doesn't exist
        const tempDir = path.join(process.cwd(), "temp");
        if (!fs.existsSync(tempDir)) {
          fs.mkdirSync(tempDir, { recursive: true });
        }

        // Parse the form data
        const form = new IncomingForm({
          uploadDir: tempDir,
          keepExtensions: true,
          maxFileSize: 10 * 1024 * 1024, // 10MB limit
        });

        try {
          // Parse the form
          const [fields, files] = await new Promise<[Fields<string>, Files<string>]>((resolve, reject) => {
            form.parse(request, (err: Error | null, fields: Fields<string>, files: Files<string>) => {
              if (err) reject(err);
              resolve([fields, files]);
            });
          });

          // Get the uploaded file
          const file = files.file?.[0];
          if (!file) {
            set.status = 400;
            return { error: "No file uploaded" };
          }

          // Upload to Cloudinary
          const uploadResult = await cloudinary.uploader.upload(file.filepath, {
            folder: env.CLOUDINARY_UPLOAD_FOLDER,
            resource_type: "auto",
          });

          // Delete the temporary file
          fs.unlinkSync(file.filepath);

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
          return { error: "Upload failed", message: error instanceof Error ? error.message : String(error) };
        }
      },
      {
        type: "multipart",
        body: t.Object({
          file: t.Any(),
        }),
      }
    );
}

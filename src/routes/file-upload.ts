import { Elysia, t } from "elysia";
import type { Env } from "../env";
import { requireAuth } from "../auth/requireAuth";
import { prisma } from "../db/prisma";
import { v2 as cloudinary } from "cloudinary";

export function fileUploadRoutes(env: Env) {
  // Configure Cloudinary
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });

  return new Elysia({ prefix: "/file-upload" })
    .post(
      "/cv",
      async ({ request, body, set }) => {
        let auth: { userId: string };
        try {
          auth = requireAuth(env, request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        try {
          // Extract the file URL from the request
          const { fileUrl } = body;
          
          if (!fileUrl) {
            set.status = 400;
            return { error: "No file URL provided" };
          }

          // Upload to Cloudinary from the URL
          const uploadResult = await cloudinary.uploader.upload(fileUrl, {
            folder: env.CLOUDINARY_UPLOAD_FOLDER || "rolecraft/cvs",
            resource_type: "auto",
          });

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
      },
      {
        body: t.Object({
          fileUrl: t.String(),
        }),
      }
    );
}

import { Elysia, t } from "elysia";
import type { Env } from "../env";
import { requireAuth } from "../auth/requireAuth";
import { prisma } from "../db/prisma";
import crypto from "node:crypto";

function cloudinarySign(apiSecret: string, params: Record<string, string | number | boolean>): string {
  const sortedKeys = Object.keys(params).sort();
  const toSign = sortedKeys.map(k => `${k}=${params[k]}`).join("&");
  return crypto.createHash("sha1").update(toSign + apiSecret).digest("hex");
}

export function cvsRoutes(env: Env) {
  return new Elysia({ prefix: "/cvs" })
    .post(
      "/sign",
      ({ request, set }) => {
        try {
          requireAuth(env, request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        const cloudName = env.CLOUDINARY_CLOUD_NAME;
        const apiKey = env.CLOUDINARY_API_KEY;
        const apiSecret = env.CLOUDINARY_API_SECRET;
        if (!cloudName || !apiKey || !apiSecret) {
          set.status = 500;
          return { error: "Cloudinary is not configured" };
        }

        const timestamp = Math.floor(Date.now() / 1000);
        const folder = env.CLOUDINARY_UPLOAD_FOLDER;
        
        // These are the parameters that will be used for signing
        // Important: Any parameter sent to Cloudinary must be included here
        const paramsToSign = {
          folder,
          timestamp,
          resource_type: 'auto',
        };

        const signature = cloudinarySign(apiSecret, paramsToSign);
        return {
          cloudName,
          apiKey,
          timestamp,
          folder,
          signature,
          resource_type: 'auto',
        };
      },
      { body: t.Optional(t.Any()) },
    )
    .post(
      "",
      async ({ request, body, set }) => {
        let auth: { userId: string };
        try {
          auth = requireAuth(env, request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        const cv = await prisma.cV.create({
          data: {
            userId: auth.userId,
            originalFileUrl: body.originalFileUrl,
            originalFileId: body.originalFileId,
          },
          select: {
            id: true,
            originalFileUrl: true,
            originalFileId: true,
            createdAt: true,
          },
        });

        return { cv };
      },
      {
        body: t.Object({
          originalFileUrl: t.String(),
          originalFileId: t.Optional(t.String()),
        }),
      },
    );
}

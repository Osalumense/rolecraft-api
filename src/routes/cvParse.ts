import { Elysia, t } from "elysia";
import type { Env } from "../env";
import { requireAuth } from "../auth/requireAuth";
import { prisma } from "../db/prisma";
import { extractTextFromUrl } from "../parsing/extractText";
import { structureCv } from "../parsing/structureCv";

export function cvParseRoutes(env: Env) {
  return new Elysia({ prefix: "/cvs" })
    .get(
      "/:id",
      async ({ request, params, set }) => {
        let auth: { userId: string };
        try {
          auth = requireAuth(env, request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        const cv = await prisma.cV.findFirst({
          where: { id: params.id, userId: auth.userId },
          select: { id: true, originalFileUrl: true, originalFileId: true, structuredData: true, createdAt: true },
        });

        if (!cv) {
          set.status = 404;
          return { error: "CV not found" };
        }

        return { cv };
      },
      {
        params: t.Object({
          id: t.String(),
        }),
      },
    )
    .post(
      "/:id/parse",
      async ({ request, params, set }) => {
        let auth: { userId: string };
        try {
          auth = requireAuth(env, request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        const cv = await prisma.cV.findFirst({
          where: { id: params.id, userId: auth.userId },
          select: { id: true, originalFileUrl: true },
        });

        if (!cv) {
          set.status = 404;
          return { error: "CV not found" };
        }

        const extracted = await extractTextFromUrl(cv.originalFileUrl);
        const structured = structureCv(extracted.text);

        const updated = await prisma.cV.update({
          where: { id: cv.id },
          data: { structuredData: structured },
          select: { id: true, structuredData: true },
        });

        return { cv: updated };
      },
      {
        params: t.Object({
          id: t.String(),
        }),
      },
    );
}

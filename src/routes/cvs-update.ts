import { Elysia, t } from "elysia";
import type { Env } from "../env";
import { requireAuth } from "../auth/requireAuth";
import { prisma } from "../db/prisma";

export function cvsUpdateRoutes(env: Env) {
  return new Elysia({ prefix: "/cvs-update" })
    .put(
      "/:id",
      async ({ request, params, body, set }) => {
        let auth: { userId: string };
        try {
          auth = requireAuth(env, request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        // Check if CV exists and belongs to user
        const existingCv = await prisma.cV.findFirst({
          where: { 
            id: params.id,
            userId: auth.userId 
          },
        });

        if (!existingCv) {
          set.status = 404;
          return { error: "CV not found" };
        }

        // Update the CV with structured data
        const updatedCv = await prisma.cV.update({
          where: { id: params.id },
          data: {
            structuredData: body.structuredData,
          },
          select: {
            id: true,
            originalFileUrl: true,
            originalFileId: true,
            structuredData: true,
            createdAt: true,
          },
        });

        return { cv: updatedCv };
      },
      {
        params: t.Object({
          id: t.String(),
        }),
        body: t.Object({
          structuredData: t.Any(),
        }),
      },
    );
}

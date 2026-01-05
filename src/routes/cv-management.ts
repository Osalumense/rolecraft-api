import { Elysia, t } from "elysia";
import type { Env } from "../env";
import { requireAuth } from "../auth/requireAuth";
import { prisma } from "../db/prisma";

export function cvManagementRoutes(env: Env) {
  return new Elysia({ prefix: "/cv-management" })
    // Get all CVs for the current user
    .get(
      "/list",
      async ({ request, set }) => {
        let auth: { userId: string };
        try {
          auth = requireAuth(env, request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        const cvs = await prisma.cV.findMany({
          where: { userId: auth.userId },
          select: {
            id: true,
            originalFileUrl: true,
            originalFileId: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: { createdAt: "desc" },
        });

        return { cvs };
      }
    )
    // Set a CV as the active CV for the user
    .post(
      "/set-active/:id",
      async ({ request, params, set }) => {
        let auth: { userId: string };
        try {
          auth = requireAuth(env, request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        // Check if CV exists and belongs to user
        const cv = await prisma.cV.findFirst({
          where: { 
            id: params.id,
            userId: auth.userId 
          },
        });

        if (!cv) {
          set.status = 404;
          return { error: "CV not found" };
        }

        // Update user preferences to set this as the active CV
        await prisma.userPreference.upsert({
          where: { userId: auth.userId },
          update: { activeCvId: params.id },
          create: { 
            userId: auth.userId,
            activeCvId: params.id
          },
        });

        return { 
          success: true,
          message: "CV set as active",
          cvId: params.id
        };
      },
      {
        params: t.Object({
          id: t.String(),
        }),
      }
    )
    // Get the active CV for the user
    .get(
      "/active",
      async ({ request, set }) => {
        let auth: { userId: string };
        try {
          auth = requireAuth(env, request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        // Get user preference to find active CV
        const preference = await prisma.userPreference.findUnique({
          where: { userId: auth.userId },
          select: { activeCvId: true },
        });

        if (!preference?.activeCvId) {
          // No active CV set, try to get the most recent one
          const latestCv = await prisma.cV.findFirst({
            where: { userId: auth.userId },
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              originalFileUrl: true,
              originalFileId: true,
              structuredData: true,
              createdAt: true,
            },
          });

          if (!latestCv) {
            set.status = 404;
            return { error: "No CVs found" };
          }

          // Set this as the active CV
          await prisma.userPreference.upsert({
            where: { userId: auth.userId },
            update: { activeCvId: latestCv.id },
            create: { 
              userId: auth.userId,
              activeCvId: latestCv.id
            },
          });

          return { cv: latestCv };
        }

        // Get the active CV
        const cv = await prisma.cV.findFirst({
          where: { 
            id: preference.activeCvId,
            userId: auth.userId 
          },
          select: {
            id: true,
            originalFileUrl: true,
            originalFileId: true,
            structuredData: true,
            createdAt: true,
          },
        });

        if (!cv) {
          set.status = 404;
          return { error: "Active CV not found" };
        }

        return { cv };
      }
    )
    // Delete a CV
    .delete(
      "/:id",
      async ({ request, params, set }) => {
        let auth: { userId: string };
        try {
          auth = requireAuth(env, request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        // Check if CV exists and belongs to user
        const cv = await prisma.cV.findFirst({
          where: { 
            id: params.id,
            userId: auth.userId 
          },
        });

        if (!cv) {
          set.status = 404;
          return { error: "CV not found" };
        }

        // Delete the CV
        await prisma.cV.delete({
          where: { id: params.id },
        });

        // If this was the active CV, clear the preference
        const preference = await prisma.userPreference.findUnique({
          where: { userId: auth.userId },
        });

        if (preference?.activeCvId === params.id) {
          await prisma.userPreference.update({
            where: { userId: auth.userId },
            data: { activeCvId: null },
          });
        }

        return { 
          success: true,
          message: "CV deleted successfully" 
        };
      },
      {
        params: t.Object({
          id: t.String(),
        }),
      }
    );
}

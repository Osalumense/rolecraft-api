import { Elysia, t } from "elysia";
import type { Env } from "../env";
import { requireAuth } from "../auth/requireAuth";
import { prisma } from "../db/prisma";
import { getTemplate } from "../export/templates";

export function exportRoutes(env: Env) {
  return new Elysia({ prefix: "/export" })
    .get(
      "/cv/:id",
      async ({ request, params, set }) => {
        let auth: { userId: string };
        try {
          auth = requireAuth(env, request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        const generatedDoc = await prisma.generatedDocument.findFirst({
          where: { id: params.id, type: "cv" },
          include: {
            cv: {
              select: {
                userId: true,
                structuredData: true,
              },
            },
          },
        });

        if (!generatedDoc) {
          set.status = 404;
          return { error: "Document not found" };
        }

        if (generatedDoc.cv.userId !== auth.userId) {
          set.status = 403;
          return { error: "Forbidden" };
        }

        try {
          // Parse the content from JSON string
          const content = JSON.parse(generatedDoc.content as string);
          
          // Get structured CV data
          const structuredData = generatedDoc.cv.structuredData as any;
          
          // Prepare template data
          const templateData = {
            name: structuredData?.name || "Resume",
            email: structuredData?.email || "",
            phone: structuredData?.phone || "",
            location: structuredData?.location || "",
            summary: structuredData?.sections?.summary || "",
            experience: [
              {
                company: "",
                title: "",
                date: "",
                bullets: content.rewrittenBullets.map((b: any) => b.rewritten),
              },
            ],
            skills: structuredData?.sections?.skills?.split(",").map((s: string) => s.trim()) || [],
            education: [],
          };

          // Get template and render
          const template = getTemplate("cv") as import("../export/templates").CvTemplate;
          const buffer = await template.render(templateData);

          // Set response headers
          set.headers = {
            "Content-Type": "text/html", // In a real app: application/pdf
            "Content-Disposition": `attachment; filename="cv-${params.id}.html"`, // In a real app: .pdf
          };

          return buffer;
        } catch (error) {
          console.error("Error exporting CV:", error);
          set.status = 500;
          return { error: error instanceof Error ? error.message : "Unknown error" };
        }
      },
      {
        params: t.Object({
          id: t.String(),
        }),
      },
    )
    .get(
      "/cover-letter/:id",
      async ({ request, params, set }) => {
        let auth: { userId: string };
        try {
          auth = requireAuth(env, request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        const generatedDoc = await prisma.generatedDocument.findFirst({
          where: { id: params.id, type: "cover_letter" },
          include: {
            cv: {
              select: {
                userId: true,
                structuredData: true,
              },
            },
            jobAnalysis: {
              select: {
                companyName: true,
              },
            },
          },
        });

        if (!generatedDoc) {
          set.status = 404;
          return { error: "Document not found" };
        }

        if (generatedDoc.cv.userId !== auth.userId) {
          set.status = 403;
          return { error: "Forbidden" };
        }

        try {
          // Get structured CV data
          const structuredData = generatedDoc.cv.structuredData as any;
          
          // Prepare template data
          const templateData = {
            name: structuredData?.name || "",
            email: structuredData?.email || "",
            phone: structuredData?.phone || "",
            date: new Date().toLocaleDateString(),
            companyName: generatedDoc.jobAnalysis?.companyName || "",
            content: generatedDoc.text || "",
          };

          // Get template and render
          const template = getTemplate("cover_letter") as import("../export/templates").CoverLetterTemplate;
          const buffer = await template.render(templateData);

          // Set response headers
          set.headers = {
            "Content-Type": "text/html", // In a real app: application/pdf
            "Content-Disposition": `attachment; filename="cover-letter-${params.id}.html"`, // In a real app: .pdf
          };

          return buffer;
        } catch (error) {
          console.error("Error exporting cover letter:", error);
          set.status = 500;
          return { error: error instanceof Error ? error.message : "Unknown error" };
        }
      },
      {
        params: t.Object({
          id: t.String(),
        }),
      },
    );
}

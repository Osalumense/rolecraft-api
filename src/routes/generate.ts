import { Elysia, t } from "elysia";
import { requireAuth } from "../auth/requireAuth";
import { prisma } from "../db/prisma";
import { createLLMProvider } from "../llm/provider";

export function generateRoutes() {
  return new Elysia({ prefix: "/generate" })
    .post(
      "/rewrite",
      async ({ request, body, set }) => {
        let auth: { userId: string };
        try {
          auth = requireAuth(request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        const cv = await prisma.cV.findFirst({
          where: { id: body.cvId, userId: auth.userId },
          select: { id: true, structuredData: true },
        });

        if (!cv) {
          set.status = 404;
          return { error: "CV not found" };
        }

        const jobAnalysis = await prisma.jobAnalysis.findFirst({
          where: { id: body.jobAnalysisId, cvId: cv.id },
          select: { id: true, jobText: true, keywords: true },
        });

        if (!jobAnalysis) {
          set.status = 404;
          return { error: "Job analysis not found" };
        }

        const structured = cv.structuredData as any | null;
        if (!structured?.sections?.experience) {
          set.status = 400;
          return { error: "CV has no parsed experience section" };
        }

        // Extract bullets from CV experience
        const experienceText = structured.sections.experience;
        const bullets = extractBulletsFromText(experienceText);

        if (bullets.length === 0) {
          set.status = 400;
          return { error: "No bullet points found in CV experience" };
        }

        try {
          const provider = createLLMProvider();
          const result = await provider.generateRewrite({
            personalInfo: structured?.personalInfo,
            cvBullets: bullets,
            jobDescription: jobAnalysis.jobText,
            targetKeywords: (jobAnalysis.keywords as string[]) || [],
            userNotes: body.userNotes,
          });

          const generatedDoc = await prisma.generatedDocument.create({
            data: {
              cvId: cv.id,
              jobAnalysisId: jobAnalysis.id,
              type: "cv",
              content: JSON.stringify(result),
            },
            select: { id: true, content: true, createdAt: true },
          });

          return { document: generatedDoc };
        } catch (error) {
          console.error("Error generating rewrite:", error);
          set.status = 500;
          return { error: error instanceof Error ? error.message : "Unknown error" };
        }
      },
      {
        body: t.Object({
          cvId: t.String(),
          jobAnalysisId: t.String(),
          userNotes: t.Optional(t.String()),
        }),
      },
    )
    .post(
      "/cover-letter",
      async ({ request, body, set }) => {
        let auth: { userId: string };
        try {
          auth = requireAuth(request.headers.get("authorization"));
        } catch {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        const cv = await prisma.cV.findFirst({
          where: { id: body.cvId, userId: auth.userId },
          select: { id: true, structuredData: true },
        });

        if (!cv) {
          set.status = 404;
          return { error: "CV not found" };
        }

        const jobAnalysis = await prisma.jobAnalysis.findFirst({
          where: { id: body.jobAnalysisId, cvId: cv.id },
          select: { id: true, jobText: true, companyName: true },
        });

        if (!jobAnalysis) {
          set.status = 404;
          return { error: "Job analysis not found" };
        }

        const structured = cv.structuredData as any | null;
        const summary = structured?.sections?.summary;
        let experience = structured?.sections?.experience;
        
        // If no experience section is found, use the raw text as a fallback
        if (!experience && structured?.rawText) {
          console.log("No experience section found, using raw CV text as fallback");
          experience = structured.rawText;
        }
        
        // If we still don't have any content, return an error
        if (!experience && !summary) {
          set.status = 400;
          return { error: "CV has no usable content for cover letter generation" };
        }

        try {
          const provider = createLLMProvider();
          const result = await provider.generateCoverLetter({
            personalInfo: structured?.personalInfo,
            cvSummary: summary,
            cvExperience: experience,
            jobDescription: jobAnalysis.jobText,
            companyName: jobAnalysis.companyName || undefined,
            userNotes: body.userNotes,
          });

          const generatedDoc = await prisma.generatedDocument.create({
            data: {
              cvId: cv.id,
              jobAnalysisId: jobAnalysis.id,
              type: "cover_letter",
              text: result.coverLetter,
            },
            select: { id: true, text: true, createdAt: true },
          });

          return { document: generatedDoc };
        } catch (error) {
          console.error("Error generating cover letter:", error);
          set.status = 500;
          return { error: error instanceof Error ? error.message : "Unknown error" };
        }
      },
      {
        body: t.Object({
          cvId: t.String(),
          jobAnalysisId: t.String(),
          userNotes: t.Optional(t.String()),
        }),
      },
    );
}

function extractBulletsFromText(text: string): string[] {
  if (!text) return [];
  
  const lines = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map(l => l.trim())
    .filter(Boolean);

  const bullets = lines
    .filter(l => /^[-•*]/.test(l))
    .map(l => l.replace(/^[-•*]\s*/, ""))
    .filter(l => l.length >= 8);

  if (bullets.length > 0) return bullets;

  // fallback: split by sentences if no bullet markers
  return text
    .split(/[.!?]\s+/)
    .map(s => s.trim())
    .filter(s => s.length >= 20)
    .slice(0, 40);
}

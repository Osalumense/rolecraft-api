import { Elysia, t } from "elysia";
import type { Env } from "../env";
import { requireAuth } from "../auth/requireAuth";
import { prisma } from "../db/prisma";
import { analyzeJob, extractBulletsFromCvExperience, matchBulletsToJob } from "../analysis/jobAnalysis";

export function jobsRoutes(env: Env) {
  return new Elysia({ prefix: "/jobs" }).post(
    "/analyze",
    async ({ request, body, set }) => {
      let auth: { userId: string };
      try {
        auth = requireAuth(env, request.headers.get("authorization"));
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

      const analysis = analyzeJob(body.jobText);

      const structured = cv.structuredData as any | null;
      const experienceText: string | undefined = structured?.sections?.experience;
      const bullets = extractBulletsFromCvExperience(experienceText);
      const matches = matchBulletsToJob(bullets, body.jobText, 15);

      const saved = await prisma.jobAnalysis.create({
        data: {
          cvId: cv.id,
          jobText: body.jobText,
          companyName: body.companyName,
          keywords: analysis.keywords,
          responsibilities: analysis.responsibilities,
          seniority: analysis.seniority,
        },
        select: { id: true, cvId: true, createdAt: true },
      });

      return {
        jobAnalysis: saved,
        analysis,
        matches,
      };
    },
    {
      body: t.Object({
        cvId: t.String(),
        jobText: t.String({ minLength: 30 }),
        companyName: t.Optional(t.String()),
      }),
      detail: {
        tags: ["Jobs"],
        summary: "Analyze job description and match with CV",
        description: "Extracts keywords, responsibilities, and seniority from job description and matches CV bullets",
        security: [{ bearerAuth: [] }],
      },
    },
  );
}

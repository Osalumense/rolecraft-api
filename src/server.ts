import "dotenv/config";
import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { swagger } from "@elysiajs/swagger";
import { config } from "./config";
import { authRoutes } from "./routes/auth";
import { cvsRoutes } from "./routes/cvs";
import { cvParseRoutes } from "./routes/cvParse";
import { exportRoutes } from "./routes/export";
import { generateRoutes } from "./routes/generate";
import { jobsRoutes } from "./routes/jobs";
import { meRoutes } from "./routes/me";
import { directUploadRoutes } from "./routes/direct-upload";
import { base64UploadRoutes } from "./routes/base64-upload";
import { fileUploadRoutes } from "./routes/file-upload";
import { simpleUploadRoutes } from "./routes/simple-upload";
import { multipartUploadRoutes } from "./routes/multipart-upload";
import { formUploadRoutes } from "./routes/form-upload";
import { directCvUploadRoutes } from "./routes/direct-cv-upload";
import { cvsUpdateRoutes } from "./routes/cvs-update";
import { cvManagementRoutes } from "./routes/cv-management";

export function createServer() {
  const app = new Elysia()
    .use(
      cors({
        origin: ["http://localhost:3020", "http://localhost:3030", config.server.webOrigin].filter(Boolean),
        credentials: true,
        allowedHeaders: ["Content-Type", "Authorization"],
        methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        maxAge: 86400
      }),
    )
    .use(
      swagger({
        documentation: {
          info: {
            title: "Rolecraft API Documentation",
            version: "1.0.0",
            description: "API for Rolecraft, a constraint-driven CV and cover letter generation application",
          },
          tags: [
            { name: "Auth", description: "Authentication endpoints" },
            { name: "User", description: "User management endpoints" },
            { name: "CV", description: "CV management endpoints" },
            { name: "Jobs", description: "Job analysis endpoints" },
            { name: "Generate", description: "Content generation endpoints" },
            { name: "Export", description: "Document export endpoints" },
          ],
          components: {
            securitySchemes: {
              bearerAuth: {
                type: "http",
                scheme: "bearer",
                bearerFormat: "JWT",
              },
            },
          },
        },
      }),
    )
    .onError(({ code, error, set }) => {
      if (code === "VALIDATION") {
        set.status = 400;
        return { error: "Invalid request" };
      }

      set.status = 500;
      const message =
        typeof (error as any)?.message === "string"
          ? (error as any).message
          : "Internal server error";
      return { error: message };
    })
    .get("/health", () => ({ ok: true }))
    .use(authRoutes())
    .use(cvsRoutes())
    .use(cvParseRoutes())
    .use(exportRoutes())
    .use(generateRoutes())
    .use(jobsRoutes())
    .use(meRoutes())
    .use(directUploadRoutes())
    .use(base64UploadRoutes())
    .use(fileUploadRoutes())
    .use(simpleUploadRoutes())
    .use(multipartUploadRoutes())
    .use(formUploadRoutes())
    .use(directCvUploadRoutes())
    .use(cvsUpdateRoutes())
    .use(cvManagementRoutes());

  return { app, config };
}

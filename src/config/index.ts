import { z } from "zod";

const envSchema = z.object({
  // Server
  PORT: z.coerce.number().int().positive().default(3001),
  API_BASE_URL: z.string().optional(),
  WEB_ORIGIN: z.string().optional(),

  // Database
  DATABASE_URL: z.string().min(1),

  // Auth
  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN: z.string().min(1).default("7d"),

  // Cloudinary
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_UPLOAD_FOLDER: z.string().default("rolecraft/cvs"),

  // LLM
  LLM_PROVIDER: z.string().default("grok"),
  LLM_API_URL: z.string().default("https://api.x.ai/v1/chat/completions"),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().default("grok-3-latest"),
  
  // Legacy (for backward compatibility)
  AI_PROVIDER: z.string().optional(),
  GROK_API_KEY: z.string().optional(),
});

function loadConfig() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Config validation failed:\n${message}`);
  }

  const env = parsed.data;

  return {
    server: {
      port: env.PORT,
      apiBaseUrl: env.API_BASE_URL || `http://localhost:${env.PORT}`,
      webOrigin: env.WEB_ORIGIN || "http://localhost:3000",
    },

    db: {
      url: env.DATABASE_URL,
    },

    auth: {
      jwtSecret: env.JWT_SECRET,
      jwtExpiresIn: env.JWT_EXPIRES_IN,
    },

    cloudinary: {
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      apiSecret: env.CLOUDINARY_API_SECRET,
      uploadFolder: env.CLOUDINARY_UPLOAD_FOLDER,
    },

    llm: {
      provider: env.LLM_PROVIDER || env.AI_PROVIDER || "grok",
      apiUrl: env.LLM_API_URL,
      apiKey: env.LLM_API_KEY || env.GROK_API_KEY,
      model: env.LLM_MODEL,
    },
  } as const;
}

export type Config = ReturnType<typeof loadConfig>;

// Singleton config instance
let _config: Config | null = null;

export function getConfig(): Config {
  if (!_config) {
    _config = loadConfig();
  }
  return _config;
}

// Direct export for convenience
export const config = getConfig();

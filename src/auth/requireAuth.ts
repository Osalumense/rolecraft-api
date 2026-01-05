import type { Env } from "../env";
import { verifyAccessToken } from "./jwt";

function getBearerToken(header?: string | null): string | null {
  if (!header) return null;
  const parts = header.split(" ");
  if (parts.length !== 2) return null;
  if (parts[0] !== "Bearer") return null;
  return parts[1] ?? null;
}

export function requireAuth(env: Env, authorizationHeader?: string | null): { userId: string } {
  const token = getBearerToken(authorizationHeader);
  if (!token) throw new Error("Unauthorized");
  return verifyAccessToken(env, token);
}

import jwt from "jsonwebtoken";
import type { Env } from "../env";

export type JwtUser = {
  userId: string;
};

export function signAccessToken(env: Env, payload: JwtUser): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

export function verifyAccessToken(env: Env, token: string): JwtUser {
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (typeof decoded !== "object" || decoded === null) throw new Error("Invalid token");
  const userId = (decoded as any).userId;
  if (typeof userId !== "string" || userId.length === 0) throw new Error("Invalid token");
  return { userId };
}

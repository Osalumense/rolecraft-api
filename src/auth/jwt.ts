import jwt from "jsonwebtoken";
import { config } from "../config";

export type JwtUser = {
  userId: string;
};

export function signAccessToken(payload: JwtUser): string {
  return jwt.sign(payload, config.auth.jwtSecret, { expiresIn: config.auth.jwtExpiresIn as string });
}

export function verifyAccessToken(token: string): JwtUser {
  const decoded = jwt.verify(token, config.auth.jwtSecret);
  if (typeof decoded !== "object" || decoded === null) throw new Error("Invalid token");
  const userId = (decoded as any).userId;
  if (typeof userId !== "string" || userId.length === 0) throw new Error("Invalid token");
  return { userId };
}

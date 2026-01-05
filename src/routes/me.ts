import { Elysia } from "elysia";
import { prisma } from "../db/prisma";
import type { Env } from "../env";
import { requireAuth } from "../auth/requireAuth";

export function meRoutes(env: Env) {
  return new Elysia()
    .derive(({ request, set }) => {
      try {
        const auth = requireAuth(env, request.headers.get("authorization"));
        return { auth };
      } catch {
        set.status = 401;
        return { auth: null as null | { userId: string } };
      }
    })
    .get("/me", async ({ auth, set }) => {
      if (!auth) {
        set.status = 401;
        return { error: "Unauthorized" };
      }
      const user = await prisma.user.findUnique({
        where: { id: auth.userId },
        select: { id: true, email: true, createdAt: true },
      });
      if (!user) {
        set.status = 401;
        return { error: "Unauthorized" };
      }
      return { user };
    });
}

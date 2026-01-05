import { Elysia, t } from "elysia";
import { prisma } from "../db/prisma";
import { hashPassword, verifyPassword } from "../auth/password";
import { signAccessToken } from "../auth/jwt";
import type { Env } from "../env";

export function authRoutes(env: Env) {
  return new Elysia({ prefix: "/auth" })
    .post(
      "/register",
      async ({ body, set }) => {
        const email = body.email.toLowerCase().trim();
        const passwordHash = await hashPassword(body.password);

        const existing = await prisma.user.findUnique({ where: { email } });
        if (existing) {
          set.status = 409;
          return { error: "Email already in use" };
        }

        const user = await prisma.user.create({
          data: {
            email,
            passwordHash,
            usage: { create: {} },
          },
          select: { id: true, email: true, createdAt: true },
        });

        const token = signAccessToken(env, { userId: user.id });
        return { token, user };
      },
      {
        body: t.Object({
          email: t.String({ format: "email" }),
          password: t.String({ minLength: 8 }),
        }),
        detail: {
          tags: ["Auth"],
          summary: "Register a new user",
          description: "Creates a new user account with email and password",
          responses: {
            "200": {
              description: "User successfully registered",
              content: {
                "application/json": {
                  schema: t.Object({
                    token: t.String(),
                    user: t.Object({
                      id: t.String(),
                      email: t.String(),
                      createdAt: t.String(),
                    }),
                  }),
                },
              },
            },
            "409": {
              description: "Email already in use",
              content: {
                "application/json": {
                  schema: t.Object({
                    error: t.String(),
                  }),
                },
              },
            },
          },
        },
      },
    )
    .post(
      "/login",
      async ({ body, set }) => {
        const email = body.email.toLowerCase().trim();
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
          set.status = 401;
          return { error: "Invalid credentials" };
        }

        const ok = await verifyPassword(user.passwordHash, body.password);
        if (!ok) {
          set.status = 401;
          return { error: "Invalid credentials" };
        }

        const token = signAccessToken(env, { userId: user.id });
        return {
          token,
          user: { id: user.id, email: user.email, createdAt: user.createdAt },
        };
      },
      {
        body: t.Object({
          email: t.String({ format: "email" }),
          password: t.String({ minLength: 8 }),
        }),
        detail: {
          tags: ["Auth"],
          summary: "Login to existing account",
          description: "Authenticates a user with email and password",
          responses: {
            "200": {
              description: "User successfully logged in",
              content: {
                "application/json": {
                  schema: t.Object({
                    token: t.String(),
                    user: t.Object({
                      id: t.String(),
                      email: t.String(),
                      createdAt: t.String(),
                    }),
                  }),
                },
              },
            },
            "401": {
              description: "Invalid credentials",
              content: {
                "application/json": {
                  schema: t.Object({
                    error: t.String(),
                  }),
                },
              },
            },
          },
        },
      },
    );
}

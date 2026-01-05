import { describe, expect, it } from "bun:test";
import { createServer } from "../src/server";

describe("Server", () => {
  it("should create a server instance", () => {
    const { app, env } = createServer();
    expect(app).toBeDefined();
    expect(env).toBeDefined();
  });

  it("should respond to health check", async () => {
    const { app } = createServer();
    const response = await app
      .handle(new Request("http://localhost/health"))
      .then((res) => res.json());

    expect(response).toEqual({ ok: true });
  });

  it("should handle CORS", async () => {
    const { app } = createServer();
    const response = await app.handle(
      new Request("http://localhost/health", {
        method: "OPTIONS",
        headers: {
          Origin: "http://localhost:3020",
        },
      })
    );

    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("http://localhost:3020");
  });

  it("should handle validation errors", async () => {
    const { app } = createServer();
    const response = await app
      .handle(
        new Request("http://localhost/auth/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}), // Missing required fields
        })
      )
      .then((res) => res.json());

    expect(response).toHaveProperty("error");
  });
});

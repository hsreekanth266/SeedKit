import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cwd, run, useTemporaryProject } from "./helpers.js";

useTemporaryProject();

describe("database", () => {
  let db: PGlite;
  let server: PGLiteSocketServer;
  let env: Record<string, string>;

  beforeAll(async () => {
    db = await PGlite.create();
    server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1" });
    await server.start();
    env = { SEEDKIT_DATABASE_URL: `postgres://postgres:postgres@${server.getServerConn()}/postgres` };
  });
  afterAll(async () => {
    await server.stop();
    await db.close();
  });

  it("loads data, and resets only after the database name is typed", async () => {
    await run("generate");
    expect(await run("export --to postgres", { env })).toContain("27 users");
    expect(await run("reset --dry-run", { env })).toContain("nothing was deleted");
    await expect(run("reset", { env })).rejects.toThrow("interactive terminal");
    await expect(run("reset", { env, ask: async () => "yes" })).rejects.toThrow("did not match");
    expect(await run("reset --dry-run", { env })).toContain("users: 27 rows");
    await run("reset", { env, ask: async () => "postgres" });
    expect(await run("reset --dry-run", { env })).toContain("users: 0 rows");
  });

  it("reads the URL from .env", async () => {
    await run("generate");
    await writeFile(join(cwd, ".env"), `SEEDKIT_DATABASE_URL=${env.SEEDKIT_DATABASE_URL}\n`);
    expect(await run("export --to postgres")).toContain("Loaded");
  });

  it.each([
    ["no URL", {}, "SEEDKIT_DATABASE_URL"],
    ["only DATABASE_URL", { DATABASE_URL: "postgres://localhost/app" }, "ignored on purpose"],
    ["a remote host", { SEEDKIT_DATABASE_URL: "postgres://db.example.com/app" }, "not local"],
    ["NODE_ENV=production", { SEEDKIT_DATABASE_URL: "postgres://localhost/app", NODE_ENV: "production" }, "NODE_ENV"],
  ])("refuses with %s", async (_name, badEnv, message) => {
    await run("generate");
    await expect(run("reset", { env: badEnv })).rejects.toThrow(message);
    await expect(run("export --to postgres", { env: badEnv })).rejects.toThrow(message);
  });
});

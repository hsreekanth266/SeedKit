import { describe, expect, it } from "vitest";
import { createConnection } from "../../src/db/connection.js";
import { assertSafeTarget } from "../../src/db/safety.js";

const policy = { allowedHosts: [], nodeEnv: undefined };

describe("assertSafeTarget", () => {
  it.each(["localhost", "127.0.0.1", "::1", "/var/run/postgresql"])("allows local host %s", (host) => {
    expect(() => assertSafeTarget(host, policy)).not.toThrow();
  });

  it.each(["db.example.com", "localhost.evil.com", "10.0.0.5", ""])("refuses %j", (host) => {
    expect(() => assertSafeTarget(host, policy)).toThrow("not local");
  });

  it("allows a host that was listed explicitly", () => {
    expect(() => assertSafeTarget("db", { ...policy, allowedHosts: ["db"] })).not.toThrow();
  });

  it("always refuses in production", () => {
    expect(() => assertSafeTarget("localhost", { ...policy, nodeEnv: "Production" })).toThrow("NODE_ENV");
  });

  it("sees the real host when a URL parameter overrides it", () => {
    const { host } = createConnection("postgres://localhost/app?host=db.example.com");
    expect(host).toBe("db.example.com");
    expect(() => assertSafeTarget(host, policy)).toThrow("not local");
  });
});

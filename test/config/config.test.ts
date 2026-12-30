import { describe, expect, it } from "vitest";
import { parseConfig } from "../../src/config/config.js";

describe("parseConfig", () => {
  it("fills in defaults", () => {
    expect(parseConfig({ counts: { students: 3 } })).toMatchObject({
      seed: 42,
      counts: { students: 3, tutors: 5 },
      database: { schema: "seedkit", allowedHosts: [] },
    });
  });

  it.each(["public", "pg_catalog", "information_schema", "a; DROP SCHEMA public", "Upper", ""])(
    "rejects schema name %j",
    (schema) => {
      expect(() => parseConfig({ database: { schema } })).toThrow("database.schema");
    },
  );

  it("rejects a connection string without repeating it", () => {
    const attempt = () => parseConfig({ database: { url: "postgres://u:hunter2@db/x" } });
    expect(attempt).toThrow(/url/);
    expect(attempt).not.toThrow(/hunter2/);
  });

  it.each([{ seed: -1 }, { seed: 1.5 }, { counts: { students: -1 } }, { sede: 1 }, { referenceDate: "today" }])(
    "rejects %j",
    (config) => {
      expect(() => parseConfig(config)).toThrow("is invalid");
    },
  );
});

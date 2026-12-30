import { z } from "zod";
import type { GenerationOptions } from "../domain/schema.js";

export const CONFIG_FILE = "seedkit.config.json";

const count = z.number().int().min(0).max(100_000);
const RESERVED_SCHEMAS = ["public", "information_schema"];

const databaseSchemaName = z
  .string()
  .regex(/^[a-z_][a-z0-9_]{0,62}$/, "must contain only lowercase letters, digits and underscores")
  .refine((name) => !RESERVED_SCHEMAS.includes(name) && !name.startsWith("pg_"), {
    message: "must be a schema dedicated to SeedKit, not public or a system schema",
  });

export const seedSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);

const configSchema = z.strictObject({
  seed: seedSchema.default(42),
  referenceDate: z.iso.datetime().default("2026-01-01T00:00:00.000Z"),
  counts: z
    .strictObject({
      students: count.default(20),
      tutors: count.default(5),
      admins: count.default(2),
      bookings: count.default(60),
    })
    .prefault({}),
  database: z
    .strictObject({
      schema: databaseSchemaName.default("seedkit"),
      allowedHosts: z.array(z.string().min(1)).default([]),
    })
    .prefault({}),
});

export type SeedKitConfig = z.infer<typeof configSchema> & GenerationOptions;

export function parseConfig(input: unknown): SeedKitConfig {
  const result = configSchema.safeParse(input);
  if (result.success) return result.data;
  const problems = result.error.issues.map((issue) => `  ${issue.path.join(".") || "config"}: ${issue.message}`);
  throw new Error(`${CONFIG_FILE} is invalid:\n${problems.join("\n")}`);
}

import { resolve } from "node:path";
import { Command, InvalidArgumentError, Option } from "commander";
import { parse as parseEnv } from "dotenv";
import { CONFIG_FILE, parseConfig, seedSchema } from "../config/config.js";
import type { SeedKitConfig } from "../config/config.js";
import { createConnection } from "../db/connection.js";
import type { Connection } from "../db/connection.js";
import { assertSafeTarget } from "../db/safety.js";
import { loadDataset, planReset, resetData } from "../db/store.js";
import { ENTITY_NAMES } from "../domain/schema.js";
import type { Dataset } from "../domain/schema.js";
import { toCsv } from "../export/csv.js";
import { toSqlScript } from "../export/sql.js";
import { toTables } from "../export/tables.js";
import { generateDataset } from "../generators/dataset.js";
import { validateDataset } from "../validation/validate.js";
import type { ValidationIssue } from "../validation/validate.js";
import { DEFAULT_DATASET, readConfig, readDataset, readIfExists, writeDataset, writeText } from "./files.js";

export const DATABASE_URL_VARIABLE = "SEEDKIT_DATABASE_URL";
const MAX_ISSUES_SHOWN = 50;

export interface CliContext {
  cwd: string;
  version: string;
  env: Record<string, string | undefined>;
  print: (text: string) => void;
  ask: ((question: string) => Promise<string>) | null;
}

export class InvalidDatasetError extends Error {
  constructor(issues: readonly ValidationIssue[]) {
    const lines = issues.slice(0, MAX_ISSUES_SHOWN).map((issue) => `  [${issue.code}] ${issue.path}\n    ${issue.message}`);
    const hidden = issues.length - lines.length;
    if (hidden > 0) lines.push(`  ... and ${hidden} more`);
    super(`The dataset is invalid (${issues.length} ${issues.length === 1 ? "problem" : "problems"}):\n${lines.join("\n")}`);
  }
}

export function createProgram(context: CliContext): Command {
  const { cwd, print } = context;
  const program = new Command("seedkit")
    .description("Generate realistic, reproducible, fictional datasets")
    .version(context.version);

  program
    .command("init")
    .description(`create ${CONFIG_FILE}`)
    .action(async () => {
      const config = parseConfig({ referenceDate: `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z` });
      await writeText(resolve(cwd, CONFIG_FILE), `${JSON.stringify(config, null, 2)}\n`, false);
      print(`Created ${CONFIG_FILE}. Commit it so everyone generates the same data.`);
      print(`Add .seedkit/ and .env to .gitignore, then run "seedkit generate".`);
    });

  program
    .command("generate")
    .description("generate a dataset file")
    .option("--seed <number>", "use this seed instead of the configured one", parseSeed)
    .option("--dataset <path>", "dataset file to write", DEFAULT_DATASET)
    .option("--force", "replace a dataset that was edited by hand", false)
    .action(async (options: { seed?: number; dataset: string; force: boolean }) => {
      const config = await readConfig(cwd);
      const seed = options.seed ?? config.seed;
      const dataset = requireValid(generateDataset({ ...config, seed }));
      await writeDataset(resolve(cwd, options.dataset), seed, dataset, options.force);
      print(`Generated ${summarize(dataset)} with seed ${seed}.`);
      print(`Saved to ${options.dataset}`);
    });

  program
    .command("validate")
    .description("check a dataset file without changing it")
    .option("--dataset <path>", "dataset file to check", DEFAULT_DATASET)
    .action(async (options: { dataset: string }) => {
      const dataset = await loadValidDataset(options.dataset);
      print(`The dataset is valid: ${summarize(dataset)}.`);
    });

  program
    .command("export")
    .description("export a valid dataset to files or to PostgreSQL")
    .addOption(new Option("--to <target>", "where to export").choices(["json", "csv", "sql", "postgres"]).default("json"))
    .option("--dataset <path>", "dataset file to export", DEFAULT_DATASET)
    .option("--out <folder>", "folder for exported files", ".seedkit/export")
    .option("--force", "replace existing export files", false)
    .action(async (options: { to: "json" | "csv" | "sql" | "postgres"; dataset: string; out: string; force: boolean }) => {
      const config = await readConfig(cwd);
      const dataset = await loadValidDataset(options.dataset);

      if (options.to === "postgres") {
        await withDatabase(config, async (connection) => {
          await loadDataset(connection, config.database.schema, dataset);
          print(
            `Loaded ${summarize(dataset)} into schema "${config.database.schema}" ` +
              `of database "${connection.database}" on ${connection.host}.`,
          );
        });
        return;
      }

      const files = exportFiles(options.to, config, dataset);
      if (!options.force) {
        for (const name of files.keys()) {
          if ((await readIfExists(resolve(cwd, options.out, name))) !== undefined) {
            throw new Error(`${options.out}/${name} already exists. Use --force to replace it.`);
          }
        }
      }
      for (const [name, text] of files) {
        await writeText(resolve(cwd, options.out, name), text, options.force);
        print(`Wrote ${options.out}/${name}`);
      }
    });

  program
    .command("reset")
    .description("delete all rows from SeedKit's own tables, after confirmation")
    .option("--dry-run", "show what would be deleted and stop", false)
    .action(async (options: { dryRun: boolean }) => {
      const config = await readConfig(cwd);
      const { schema } = config.database;
      await withDatabase(config, async (connection) => {
        const counts = await planReset(connection, schema);
        print(`Schema "${schema}" of database "${connection.database}" on ${connection.host} contains:`);
        for (const name of ENTITY_NAMES) print(`  ${name}: ${counts[name]} rows`);
        if (options.dryRun) {
          print("Dry run: nothing was deleted.");
          return;
        }
        if (context.ask === null) {
          throw new Error("Reset needs a person at an interactive terminal. Nothing was deleted.");
        }
        const answer = await context.ask(`Type the database name (${connection.database}) to delete these rows: `);
        if (answer.trim() !== connection.database) {
          throw new Error("The name did not match. Nothing was deleted.");
        }
        await resetData(connection, schema);
        print("Deleted all rows. The tables are still there.");
      });
    });

  return program;

  async function loadValidDataset(path: string): Promise<Dataset> {
    return requireValid((await readDataset(resolve(cwd, path))).data);
  }

  async function withDatabase(config: SeedKitConfig, work: (connection: Connection) => Promise<void>): Promise<void> {
    const fileEnv = parseEnv((await readIfExists(resolve(cwd, ".env"))) ?? "");
    const url = context.env[DATABASE_URL_VARIABLE] || fileEnv[DATABASE_URL_VARIABLE];
    if (!url) {
      throw new Error(`Set ${DATABASE_URL_VARIABLE} in the environment or in .env. DATABASE_URL is ignored on purpose.`);
    }
    const connection = createConnection(url);
    for (const nodeEnv of [context.env.NODE_ENV, fileEnv.NODE_ENV]) {
      assertSafeTarget(connection.host, { allowedHosts: config.database.allowedHosts, nodeEnv });
    }
    try {
      await connection.connect();
      await work(connection);
    } finally {
      await connection.close().catch(() => undefined);
    }
  }
}

function exportFiles(format: "json" | "csv" | "sql", config: SeedKitConfig, dataset: Dataset): Map<string, string> {
  switch (format) {
    case "json":
      return new Map([["dataset.json", `${JSON.stringify(dataset, null, 2)}\n`]]);
    case "csv":
      return new Map(toTables(dataset).map((table) => [`${table.name}.csv`, toCsv(table)]));
    case "sql":
      return new Map([["dataset.sql", toSqlScript(config.database.schema, toTables(dataset))]]);
  }
}

function requireValid(data: unknown): Dataset {
  const result = validateDataset(data);
  if (!result.valid) throw new InvalidDatasetError(result.issues);
  return result.dataset;
}

function parseSeed(text: string): number {
  const seed = /^\d+$/.test(text) ? seedSchema.safeParse(Number(text)) : undefined;
  if (!seed?.success) throw new InvalidArgumentError("It must be a non-negative whole number.");
  return seed.data;
}

function summarize(dataset: Dataset): string {
  return ENTITY_NAMES.map((name) => `${dataset[name].length} ${name}`).join(", ");
}

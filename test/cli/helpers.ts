import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach } from "vitest";
import { createProgram } from "../../src/cli/program.js";
import type { CliContext } from "../../src/cli/program.js";

export let cwd: string;

export function useTemporaryProject(): void {
  beforeEach(async () => {
    cwd = await mkdtemp(join(tmpdir(), "seedkit-"));
  });
  afterEach(() => rm(cwd, { recursive: true, force: true }));
}

export async function run(command: string, overrides: Partial<CliContext> = {}): Promise<string> {
  const output: string[] = [];
  const program = createProgram({ cwd, version: "test", env: {}, print: (text) => output.push(text), ask: null, ...overrides });
  await program.parseAsync(command.split(" "), { from: "user" });
  return output.join("\n");
}

export const datasetPath = () => join(cwd, ".seedkit/dataset.json");

export async function editDataset(edit: (data: any) => void): Promise<void> {
  const file = JSON.parse(await readFile(datasetPath(), "utf8"));
  edit(file.data);
  await writeFile(datasetPath(), JSON.stringify(file));
}

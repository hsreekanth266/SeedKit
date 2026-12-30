import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { CONFIG_FILE, parseConfig } from "../config/config.js";
import type { SeedKitConfig } from "../config/config.js";
import type { Dataset } from "../domain/schema.js";

export const DEFAULT_DATASET = ".seedkit/dataset.json";

const FORMAT_VERSION = 1;

interface DatasetFile {
  data: unknown;
  edited: boolean;
}

export async function readConfig(cwd: string): Promise<SeedKitConfig> {
  const text = await readIfExists(resolve(cwd, CONFIG_FILE));
  return parseConfig(text === undefined ? {} : parseJson(text, CONFIG_FILE));
}

export async function readDataset(path: string): Promise<DatasetFile> {
  const text = await readIfExists(path);
  if (text === undefined) throw new Error(`No dataset found at ${path}. Run "seedkit generate" first.`);
  const file = parseJson(text, path);
  if (typeof file !== "object" || file === null || !("formatVersion" in file) || !("data" in file)) {
    throw new Error(`${path} is not a SeedKit dataset file.`);
  }
  if (file.formatVersion !== FORMAT_VERSION) {
    throw new Error(`${path} uses dataset format ${String(file.formatVersion)}; this version reads ${FORMAT_VERSION}.`);
  }
  return { data: file.data, edited: !("checksum" in file) || file.checksum !== checksum(file.data) };
}

export async function writeDataset(path: string, seed: number, data: Dataset, force: boolean): Promise<void> {
  if (!force && (await readIfExists(path)) !== undefined) {
    const isDisposable = await readDataset(path).then(
      (existing) => !existing.edited,
      () => false,
    );
    if (!isDisposable) {
      throw new Error(`${path} was edited by hand or was not created by SeedKit. Use --force to replace it.`);
    }
  }
  const content = { formatVersion: FORMAT_VERSION, seed, checksum: checksum(data), data };
  await writeText(path, `${JSON.stringify(content, null, 2)}\n`, true);
}

export async function writeText(path: string, text: string, overwrite: boolean): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  try {
    await writeFile(path, text, { flag: overwrite ? "w" : "wx" });
  } catch (error) {
    if (hasCode(error, "EEXIST")) throw new Error(`${path} already exists.`);
    throw error;
  }
}

export async function readIfExists(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (hasCode(error, "ENOENT")) return undefined;
    throw error;
  }
}

function parseJson(text: string, name: string): unknown {
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new Error(`${name} is not valid JSON: ${(error as Error).message}`);
  }
}

function checksum(data: unknown): string {
  return createHash("sha256").update(JSON.stringify(data) ?? "").digest("hex");
}

function hasCode(error: unknown, code: string): boolean {
  return error instanceof Error && "code" in error && error.code === code;
}

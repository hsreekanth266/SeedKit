#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { InvalidDatasetError, createProgram } from "./program.js";

const { version } = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as {
  version: string;
};

const program = createProgram({
  cwd: process.cwd(),
  version,
  env: process.env,
  print: (text) => console.log(text),
  ask: process.stdin.isTTY && process.stdout.isTTY ? ask : null,
});

try {
  await program.parseAsync();
} catch (error) {
  console.error(messageOf(error));
  process.exitCode = error instanceof InvalidDatasetError ? 2 : 1;
}

async function ask(question: string): Promise<string> {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await terminal.question(question);
  } finally {
    terminal.close();
  }
}

function messageOf(error: unknown): string {
  if (error instanceof AggregateError && !error.message) return error.errors.map(messageOf).join("\n");
  return error instanceof Error ? error.message : String(error);
}

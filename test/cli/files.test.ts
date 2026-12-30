import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cwd, datasetPath, editDataset, run, useTemporaryProject } from "./helpers.js";

useTemporaryProject();

describe("files", () => {
  it("init creates a usable config and never overwrites one", async () => {
    await run("init");
    await run("generate");
    await expect(run("init")).rejects.toThrow("already exists");
  });

  it("generate writes identical files for the same seed", async () => {
    await run("generate --seed 7");
    const first = await readFile(datasetPath(), "utf8");
    await run("generate --seed 8");
    expect(await readFile(datasetPath(), "utf8")).not.toBe(first);
    await run("generate --seed 7");
    expect(await readFile(datasetPath(), "utf8")).toBe(first);
  });

  it("generate protects hand-edited datasets", async () => {
    await run("generate");
    await editDataset((data) => (data.users[0].firstName = "Custom"));
    await expect(run("generate")).rejects.toThrow("--force");
    await run("generate --force");
    expect(await run("validate")).toContain("valid");
  });

  it("validate and export refuse a broken dataset", async () => {
    await run("generate");
    await editDataset((data) => data.bookings.splice(0));
    await expect(run("validate")).rejects.toThrow(/BROKEN_REFERENCE.*invoices\[0\]\.bookingId/);
    await expect(run("export")).rejects.toThrow("The dataset is invalid");
  });

  it("export writes each format and does not overwrite", async () => {
    await run("generate");
    expect(await run("export")).toContain("dataset.json");
    expect(await run("export --to sql")).toContain("dataset.sql");
    expect((await run("export --to csv")).split("\n")).toHaveLength(5);
    await rm(join(cwd, ".seedkit/export/users.csv"));
    await expect(run("export --to csv")).rejects.toThrow("already exists");
    await expect(readFile(join(cwd, ".seedkit/export/users.csv"))).rejects.toThrow("ENOENT");
    await run("export --to csv --force");
  });

  it("explains a missing dataset", async () => {
    await expect(run("validate")).rejects.toThrow("seedkit generate");
  });
});

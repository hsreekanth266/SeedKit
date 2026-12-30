import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { cwd, editDataset, run, useTemporaryProject } from "./helpers.js";

useTemporaryProject();

const loader = import.meta.resolve("tsx");
const entry = fileURLToPath(new URL("../../src/cli/index.ts", import.meta.url));

function execute(...args: string[]): Promise<{ status: number | null; stderr: string }> {
  return new Promise((resolve) => {
    const child = execFile(process.execPath, ["--import", loader, entry, ...args], { cwd }, (_error, _stdout, stderr) =>
      resolve({ status: child.exitCode, stderr }),
    );
  });
}

it("the executable reports exit codes", async () => {
  await run("generate --dataset good.json");
  await run("generate");
  await editDataset((data) => (data.users[0].email = "someone@gmail.com"));

  const [valid, badSeed, invalid] = await Promise.all([
    execute("validate", "--dataset", "good.json"),
    execute("generate", "--seed", "abc"),
    execute("validate"),
  ]);
  expect(valid).toEqual({ status: 0, stderr: "" });
  expect(badSeed.status).toBe(1);
  expect(invalid.status).toBe(2);
  expect(invalid.stderr).toContain("REAL_EMAIL_DOMAIN");
});

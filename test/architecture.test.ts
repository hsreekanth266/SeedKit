import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const src = fileURLToPath(new URL("../src", import.meta.url));

const ALLOWED: Record<string, string[]> = {
  domain: [],
  generators: ["domain"],
  validation: ["domain"],
  config: ["domain"],
  export: ["domain"],
  db: ["domain", "export"],
  cli: ["domain", "generators", "validation", "config", "export", "db"],
};

it("every source folder is a known layer", () => {
  expect(readdirSync(src).sort()).toEqual(Object.keys(ALLOWED).sort());
});

it.each(Object.entries(ALLOWED))("%s imports only permitted layers", (layer, allowed) => {
  for (const file of readdirSync(join(src, layer))) {
    const code = readFileSync(join(src, layer, file), "utf8");
    const imported = [...code.matchAll(/from "\.\.\/(\w+)\//g)].map((match) => match[1]);
    expect(allowed, file).toEqual(expect.arrayContaining(imported));
    if (layer !== "generators") expect(code, file).not.toContain("@faker-js");
    if (layer !== "db") expect(code, file).not.toContain('from "pg"');
  }
});

import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

process.chdir(realpathSync.native(process.cwd()));
await import(pathToFileURL(resolve("node_modules/vitest/vitest.mjs")).href);

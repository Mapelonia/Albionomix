#!/usr/bin/env node
/**
 * Compares the committed game constants (src/data/albion-constants.json) with the current
 * ao-bin-dumps gamedata.json. Exits 1 when they differ, which means a game patch changed a value
 * and the calculators need review. Needs network access (or --dir with local dump files).
 *
 * This checks only the constants. Recipes, items and specializations come from the other
 * generators (npm run data:*); review their git diff after regenerating.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tmp = join(mkdtempSync(join(tmpdir(), "albionomix-")), "constants.json");
const extra = process.argv.slice(2);
execFileSync(process.execPath, [join(root, "scripts", "generate-constants.mjs"), "--out", tmp, ...extra], { stdio: "inherit" });

const fresh = JSON.parse(readFileSync(tmp, "utf8"));
const committed = JSON.parse(readFileSync(join(root, "src", "data", "albion-constants.json"), "utf8"));
const diffs = Object.keys(fresh).filter((k) => JSON.stringify(fresh[k]) !== JSON.stringify(committed[k]));
if (diffs.length) {
  for (const k of diffs) console.error(`DIFF ${k}: committed ${JSON.stringify(committed[k])}, game data ${JSON.stringify(fresh[k])}`);
  process.exit(1);
}
console.log("Game constants match the current game data dump.");

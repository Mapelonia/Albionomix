#!/usr/bin/env node
/**
 * Generates src/data/albion-constants.json: the game constants the calculators depend on, read from
 * gamedata.json of the Albion Online data dumps (https://github.com/ao-data/ao-bin-dumps).
 *
 * Usage
 *   node scripts/generate-constants.mjs [--dir DIR] [--out FILE]
 *
 * Each value is read from the dump and the script fails if it is missing or not what the code
 * expects, so a game patch that changes the structure cannot silently change a calculation.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAW = "https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master";
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const dir = arg("--dir");
const OUT = arg("--out") ?? join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data", "albion-constants.json");
const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

async function load(name) {
  if (dir) return JSON.parse(await readFile(join(dir, name), "utf8"));
  const res = await fetch(`${RAW}/${name}`);
  if (!res.ok) throw new Error(`Failed to download ${name}: ${res.status}`);
  return res.json();
}

const raw = await load("gamedata.json");
const game = raw.gamedata ?? raw;

function find(obj, key) {
  // The dump nests settings at different depths between patches; find the first object with the key.
  if (!obj || typeof obj !== "object") return undefined;
  if (key in obj) return obj[key];
  for (const v of Object.values(obj)) {
    const hit = find(v, key);
    if (hit !== undefined) return hit;
  }
  return undefined;
}

const num = (v, what) => {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`Could not read ${what} from gamedata.json`);
  return n;
};

const nutrition = num(find(game, "ItemValueToNutrition")?.["@factor"], "ItemValueToNutrition");
const focus = find(game, "ActionFocus");
const focusCrafting = num(focus?.CraftingEfficiency?.["@bonus"], "ActionFocus.CraftingEfficiency");
const costReduction = num(focus?.["@costreductionconstant"], "ActionFocus.costreductionconstant");
const freeTier = num(find(game, "FreeCrafting")?.["@maxTier"], "FreeCrafting.maxTier");

const factors = arr(find(game, "MarketPlace")?.TaxValues?.TaxFactor);
const factor = (name) => num(factors.find((f) => f["@name"] === name)?.["@value"], `MarketPlace tax ${name}`);

// A recipe's Focus halves every 100 units of (level x bonus). The constant must be 2^(1/100).
if (Math.abs(costReduction - 2 ** (1 / 100)) > 1e-9) {
  throw new Error(`ActionFocus.costreductionconstant is ${costReduction}, expected 2^(1/100). The Focus formula needs review.`);
}

await mkdir(dirname(OUT), { recursive: true });
await writeFile(
  OUT,
  JSON.stringify(
    {
      source: { repo: "ao-data/ao-bin-dumps", file: "gamedata.json" },
      /** Nutrition used per point of item value. */
      itemValueToNutrition: nutrition,
      /** Production bonus Focus adds to crafting and refining, as a fraction (0.59 = 59 points). */
      focusProductionBonus: focusCrafting,
      /** Focus cost is divided by this per unit of (level x bonus). It equals 2^(1/100). */
      focusCostReductionConstant: costReduction,
      /** Items up to this tier are crafted for free (no station fee). */
      freeCraftingMaxTier: freeTier,
      /** Marketplace fee for placing a sell order, as a fraction. */
      marketSetupFee: factor("setupfee"),
      /** Marketplace sales tax for accounts without Premium, as a fraction. */
      marketTransactionTax: factor("transactiontax"),
    },
    null,
    2,
  ) + "\n",
);
console.log(`Wrote ${OUT}`);

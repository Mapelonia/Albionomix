#!/usr/bin/env node
/**
 * Generates src/data/albion-recipes.json: crafting recipes for equipment, from the Albion Online
 * data dumps published at https://github.com/ao-data/ao-bin-dumps.
 *
 * Sources
 *   items.json          recipes (craftresource, craftingfocus), item values, crafting categories
 *   achievements.json   Destiny Board nodes and the Focus bonuses each node gives to which items
 *   craftingmodifiers.json  base production bonus and city crafting bonuses
 *
 * Usage
 *   node scripts/generate-recipes.mjs            download the three files
 *   node scripts/generate-recipes.mjs --dir DIR  use local copies
 *
 * Nothing is written by hand. Facts taken from the dump:
 *  - ingredients and counts of the standard (first) recipe, and the base Focus cost per enchantment
 *  - which ingredients are never returned (maxreturnamount="0": artifacts, tokens, base items)
 *  - the item value of every ingredient (used for the station fee)
 *  - which Destiny Board nodes give Focus efficiency to which item, with the bonus per level
 *  - the base production bonus and each city's crafting bonus categories
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAW = "https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data", "albion-recipes.json");
const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

const dirIdx = process.argv.indexOf("--dir");
const dir = dirIdx >= 0 ? process.argv[dirIdx + 1] : undefined;
async function load(name) {
  if (dir) return JSON.parse(await readFile(join(dir, name), "utf8"));
  const res = await fetch(`${RAW}/${name}`);
  if (!res.ok) throw new Error(`Failed to download ${name}: ${res.status}`);
  return res.json();
}

const [itemsJson, ach, modsJson] = await Promise.all([load("items.json"), load("achievements.json"), load("craftingmodifiers.json")]);

const EQUIPMENT = new Set(["weapons", "offhands", "head", "armors", "shoes", "capes", "bags", "gathering"]);
/** Refined resources: their enchanted versions are separate "_LEVELn" items. */
const ENCHANTABLE = /^T[1-8]_(METALBAR|PLANKS|LEATHER|CLOTH|STONEBLOCK)$/;

const all = [];
for (const [group, value] of Object.entries(itemsJson.items)) {
  if (group === "shopcategories") continue;
  for (const it of arr(value)) if (it && typeof it === "object" && it["@uniquename"]) all.push({ group, it });
}
const byId = new Map(all.map((x) => [x.it["@uniquename"], x]));

// ---------------------------------------------------------------- item values
const memo = new Map();
/** Item value of an ingredient: from the dump, or the sum of its own recipe for crafted items. */
function itemValue(id, depth = 0) {
  if (memo.has(id)) return memo.get(id);
  const entry = byId.get(id);
  let v = null;
  if (entry && entry.it["@itemvalue"] !== undefined) v = Number(entry.it["@itemvalue"]);
  else if (entry && entry.it.craftingrequirements && depth < 4) {
    const r = arr(entry.it.craftingrequirements)[0];
    let sum = 0, known = true;
    for (const c of arr(r.craftresource)) {
      const x = itemValue(c["@uniquename"], depth + 1);
      if (x === null) known = false;
      else sum += x * Number(c["@count"]);
    }
    v = known ? sum / Number(r["@amountcrafted"] || 1) : null;
  }
  memo.set(id, v);
  return v;
}

// ------------------------------------------------------- focus bonuses by node
const patternRx = (p) =>
  new RegExp("^" + p.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/^T\\?\?/, "T[1-8]").replace(/^T\?/, "T[1-8]").replace(/\*/g, ".*") + "$");
const focusNodes = [];
for (const t of ach.achievements.templateachievement) {
  if (t["@usetemplate"] !== "CRAFT_BASE" && t["@usetemplate"] !== "CRAFT_SPEC") continue;
  const own = arr(t.itemlist?.itempattern).map((p) => p["@pattern"]);
  for (const b of arr(t.baserewards?.bonus)) {
    if (b["@type"] !== "craftingfocuscostreduction") continue;
    const pats = arr(b.itempattern).map((p) => p["@pattern"]);
    focusNodes.push({
      id: t["@id"],
      perLevel: Number(b["@bonus"]),
      minTier: Number(b["@mintier"]),
      maxTier: Number(b["@maxtier"]),
      rx: (pats.length ? pats : own).map(patternRx),
    });
  }
}

function focusFor(itemId) {
  return focusNodes
    .filter((n) => n.rx.some((r) => r.test(itemId)))
    .map((n) => [n.id, n.perLevel, n.minTier, n.maxTier]);
}

// ----------------------------------------------------------------- recipes
const families = {};
const values = {};
const problems = [];
const noteValue = (id) => {
  const v = itemValue(id);
  if (v !== null) values[id] = v;
  return v;
};

for (const { group, it } of all) {
  const id = it["@uniquename"];
  const m = id.match(/^T([1-8])_(.+)$/);
  if (!m || group === "mount" || !EQUIPMENT.has(it["@shopcategory"]) || !it.craftingrequirements) continue;
  const tier = Number(m[1]);
  const base = m[2];
  const reqs = arr(it.craftingrequirements);
  const std = reqs[0];

  const ingredients = arr(std.craftresource).map((c) => ({
    i: c["@uniquename"],
    n: Number(c["@count"]),
    // 1 when the ingredient can be returned. maxreturnamount="0" means it never is.
    r: c["@maxreturnamount"] === "0" ? 0 : 1,
    e: ENCHANTABLE.test(c["@uniquename"]) ? 1 : 0,
  }));

  // Focus per enchantment level (index = enchantment). Null where the recipe has no Focus cost.
  const focus = [std["@craftingfocus"] === undefined ? null : Number(std["@craftingfocus"])];
  for (const e of arr(it.enchantments?.enchantment)) {
    const lvl = Number(e["@enchantmentlevel"]);
    const er = arr(e.craftingrequirements)[0];
    if (!er) continue;
    // Verify the enchanted recipe is the base recipe with refined resources swapped for "_LEVELn".
    const expected = ingredients.map((x) => `${x.e ? `${x.i}_LEVEL${lvl}` : x.i}x${x.n}`);
    const actual = arr(er.craftresource).map((c) => `${c["@uniquename"]}x${c["@count"]}`);
    if (expected.join() !== actual.join()) problems.push(`Enchanted recipe differs from the base rule: ${id}@${lvl}`);
    focus[lvl] = er["@craftingfocus"] === undefined ? null : Number(er["@craftingfocus"]);
  }

  // Item values for every ingredient at every enchantment, to price the station fee.
  let valuesKnown = true;
  for (const x of ingredients) {
    if (noteValue(x.i) === null) valuesKnown = false;
    if (x.e) for (let l = 1; l < focus.length; l++) if (noteValue(`${x.i}_LEVEL${l}`) === null) valuesKnown = false;
  }

  const f = (families[base] ??= { cc: null, tiers: {}, fx: null });
  // Low tiers of some items lack the crafting category; take it from whichever tier has it.
  f.cc ??= it["@craftingcategory"] ?? null;
  f.tiers[tier] = {
    f: focus,
    i: ingredients,
    ...(valuesKnown ? {} : { v: 0 }),
    ...(reqs.length > 1 ? { alt: reqs.length - 1 } : {}),
    ...(Number(std["@amountcrafted"]) > 1 ? { out: Number(std["@amountcrafted"]) } : {}),
  };
}

// Focus bonus nodes per family. They depend on the item id only through its patterns, so compute
// at each tier and make sure every tier gives the same list.
for (const [base, f] of Object.entries(families)) {
  let ref = null;
  for (const tier of Object.keys(f.tiers)) {
    const list = focusFor(`T${tier}_${base}`);
    const key = JSON.stringify(list);
    if (ref === null) {
      ref = key;
      f.fx = list;
    } else if (ref !== key) problems.push(`Focus nodes differ by tier for ${base}`);
  }
}

// ------------------------------------------------------------ city bonuses
const cityByCluster = {
  "0000": "Thetford",
  "1000": "Lymhurst",
  "2000": "Bridgewatch",
  "3004": "Martlock",
  "4000": "Fort Sterling",
  "3003": "Caerleon",
  "5000": "Brecilien",
};
const cities = {};
let baseBonus = null;
for (const loc of arr(modsJson.craftingmodifiers.craftinglocation)) {
  const city = cityByCluster[loc["@clusterid"]];
  if (!city) continue;
  baseBonus = Number(loc.craftingbonus["@value"]);
  cities[city] = Object.fromEntries(
    arr(loc.craftingmodifier)
      .filter((m) => !["ore", "fiber", "rock", "wood", "hide"].includes(m["@name"]) && !m["@name"].startsWith("meat_"))
      .map((m) => [m["@name"], Number(m["@value"])]),
  );
}
for (const city of Object.values(cityByCluster)) if (!cities[city]) problems.push(`No crafting modifiers for ${city}`);

if (problems.length) {
  console.error([...new Set(problems)].slice(0, 20).join("\n"));
  if (problems.some((p) => !p.startsWith("Focus nodes differ"))) process.exit(1);
}

const sha = await fetch("https://api.github.com/repos/ao-data/ao-bin-dumps/commits/master", { headers: { "User-Agent": "albionomix-generator" } })
  .then((r) => (r.ok ? r.json() : null))
  .then((j) => j?.sha ?? "unknown")
  .catch(() => "unknown");

await mkdir(dirname(OUT), { recursive: true });
await writeFile(
  OUT,
  JSON.stringify({
    source: { repo: "ao-data/ao-bin-dumps", commit: sha, files: ["items.json", "achievements.json", "craftingmodifiers.json"] },
    /** Base production bonus of every city, as a fraction (0.18 = 18 percentage points). */
    baseProductionBonus: baseBonus,
    cities,
    values,
    families,
  }) + "\n",
);

const fams = Object.keys(families).length;
const recipes = Object.values(families).reduce((n, f) => n + Object.keys(f.tiers).length, 0);
console.log(`Wrote ${fams} equipment families, ${recipes} tier recipes, ${Object.keys(values).length} item values.`);
console.log("base production bonus:", baseBonus, "| cities:", Object.keys(cities).join(", "));
console.log("tier recipes without complete item values:", Object.values(families).reduce((n, f) => n + Object.values(f.tiers).filter((t) => t.v === 0).length, 0));

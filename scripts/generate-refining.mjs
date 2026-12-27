#!/usr/bin/env node
/**
 * Generates src/data/albion-refining.json: refining recipes for the five resource lines, from the
 * Albion Online data dumps published at https://github.com/ao-data/ao-bin-dumps.
 *
 * Sources
 *   items.json              recipes (craftresource, craftingfocus) and item values
 *   achievements.json       Destiny Board refining nodes and the Focus bonuses they give
 *   craftingmodifiers.json  base refining bonus and each city's refining resource bonus
 *
 * Usage
 *   node scripts/generate-refining.mjs            download the three files
 *   node scripts/generate-refining.mjs --dir DIR  use local copies
 *
 * Nothing is written by hand. Every ingredient list is the standard (first) recipe read from the
 * dump for that exact tier and enchantment, so the rule "previous tier at the same enchantment
 * from T5 up, unenchanted previous tier at T4" is data, not an assumption.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAW = "https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data", "albion-refining.json");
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

/** UI key, raw resource id part, refined resource id part, and the key the city modifiers use. */
const LINES = [
  { key: "ore", label: "Ore", raw: "ORE", refined: "METALBAR", product: "Metal Bar", modifier: "ore" },
  { key: "fiber", label: "Fiber", raw: "FIBER", refined: "CLOTH", product: "Cloth", modifier: "fiber" },
  { key: "hide", label: "Hide", raw: "HIDE", refined: "LEATHER", product: "Leather", modifier: "hide" },
  { key: "wood", label: "Wood", raw: "WOOD", refined: "PLANKS", product: "Planks", modifier: "wood" },
  { key: "stone", label: "Stone", raw: "ROCK", refined: "STONEBLOCK", product: "Stone Block", modifier: "rock" },
];

const byId = new Map();
for (const [group, value] of Object.entries(itemsJson.items)) {
  if (group === "shopcategories") continue;
  for (const it of arr(value)) if (it && typeof it === "object" && it["@uniquename"]) byId.set(it["@uniquename"], it);
}

const problems = [];
const values = {};
const noteValue = (id) => {
  const v = byId.get(id)?.["@itemvalue"];
  if (v === undefined) {
    problems.push(`No item value for ${id}`);
    return;
  }
  values[id] = Number(v);
};

// ---- Focus bonus nodes: which Destiny Board nodes add efficiency to which resource
const patternRx = (p) =>
  new RegExp("^" + p.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/^T\?/, "T[1-8]").replace(/\*/g, ".*") + "$");
const nodes = [];
for (const t of ach.achievements.templateachievement) {
  if (!/^REFINE_T[4-8]$/.test(t["@usetemplate"])) continue;
  const own = arr(t.itemlist?.itempattern).map((p) => p["@pattern"]);
  for (const b of arr(t.baserewards?.bonus)) {
    if (b["@type"] !== "craftingfocuscostreduction") continue;
    const pats = arr(b.itempattern).map((p) => p["@pattern"]);
    nodes.push({
      id: t["@id"],
      perLevel: Number(b["@bonus"]),
      minTier: Number(b["@mintier"]),
      maxTier: Number(b["@maxtier"]),
      rx: (pats.length ? pats : own).map(patternRx),
    });
  }
}
const focusFor = (itemId) => nodes.filter((n) => n.rx.some((r) => r.test(itemId))).map((n) => [n.id, n.perLevel, n.minTier, n.maxTier]);

// ---- recipes
const recipes = {};
const fx = {};
for (const line of LINES) {
  const rawRx = new RegExp(`^T[1-8]_${line.raw}(_LEVEL\\d)?$`);
  recipes[line.refined] = {};
  let reference = null;

  for (let tier = 2; tier <= 8; tier++) {
    const levels = [0, 1, 2, 3, 4];
    const rec = { f: [], ing: {} };
    for (const lvl of levels) {
      const id = `T${tier}_${line.refined}${lvl ? `_LEVEL${lvl}` : ""}`;
      const it = byId.get(id);
      if (!it) continue;
      const reqs = arr(it.craftingrequirements);
      const std = reqs[0];
      if (!std) {
        problems.push(`No recipe for ${id}`);
        continue;
      }
      if (std["@craftingfocus"] === undefined) problems.push(`No Focus cost for ${id}`);
      rec.f[lvl] = Number(std["@craftingfocus"]);
      rec.ing[lvl] = arr(std.craftresource).map((c) => {
        const cid = c["@uniquename"];
        if (c["@maxreturnamount"] === "0") problems.push(`Non-returnable ingredient ${cid} in ${id}; the calculator assumes all are returnable`);
        noteValue(cid);
        return { i: cid, n: Number(c["@count"]), t: rawRx.test(cid) ? "raw" : "add" };
      });
      if (Number(std["@silver"] || 0) > 0) problems.push(`Recipe ${id} has a silver cost`);
      if (Number(std["@amountcrafted"] || 1) !== 1) problems.push(`Recipe ${id} makes more than one`);
      if (lvl === 0 && reqs.length > 1) rec.alt = reqs.length - 1;
      noteValue(id);

      const list = JSON.stringify(focusFor(id));
      if (reference === null) reference = list;
      else if (reference !== list) problems.push(`Focus nodes differ for ${id}`);
    }
    if (rec.f.length === 0) continue;
    // Keep f dense: enchantments that do not exist stay out (array ends at the highest level).
    recipes[line.refined][tier] = rec;
  }
  fx[line.refined] = JSON.parse(reference ?? "[]");
}

// ---- city bonuses
const cityByCluster = { "0000": "Thetford", "1000": "Lymhurst", "2000": "Bridgewatch", "3004": "Martlock", "4000": "Fort Sterling", "3003": "Caerleon", "5000": "Brecilien" };
const modifierKeys = new Set(LINES.map((l) => l.modifier));
const cities = {};
let baseBonus = null;
for (const loc of arr(modsJson.craftingmodifiers.craftinglocation)) {
  const city = cityByCluster[loc["@clusterid"]];
  if (!city) continue;
  baseBonus = Number(loc.refiningbonus["@value"]);
  cities[city] = Object.fromEntries(
    arr(loc.craftingmodifier)
      .filter((m) => modifierKeys.has(m["@name"]))
      .map((m) => {
        const line = LINES.find((l) => l.modifier === m["@name"]);
        return [line.key, Number(m["@value"])];
      }),
  );
}

// Sanity checks against facts the game data must agree with.
for (const [city, bonus] of Object.entries(cities)) if (Object.keys(bonus).length > 1) problems.push(`${city} has more than one refining bonus`);
const withBonus = Object.values(cities).filter((b) => Object.keys(b).length === 1).length;
if (withBonus !== 5) problems.push(`Expected 5 cities with a refining bonus, found ${withBonus}`);

const fatal = problems.filter((p) => !p.startsWith("Non-returnable"));
if (problems.length) console.error([...new Set(problems)].slice(0, 20).join("\n"));
if (fatal.length) process.exit(1);

const sha = await fetch("https://api.github.com/repos/ao-data/ao-bin-dumps/commits/master", { headers: { "User-Agent": "albionomix-generator" } })
  .then((r) => (r.ok ? r.json() : null))
  .then((j) => j?.sha ?? "unknown")
  .catch(() => "unknown");

await mkdir(dirname(OUT), { recursive: true });
await writeFile(
  OUT,
  JSON.stringify({
    source: { repo: "ao-data/ao-bin-dumps", commit: sha, files: ["items.json", "achievements.json", "craftingmodifiers.json"] },
    /** Refining bonus every city has before its specialty, as a fraction (0.18 = 18 percentage points). */
    baseProductionBonus: baseBonus,
    /** Extra bonus per city and resource line, as a fraction. */
    cities,
    lines: LINES.map(({ key, label, raw, refined, product }) => ({ key, label, raw, refined, product })),
    values,
    fx,
    recipes,
  }) + "\n",
);
const count = Object.values(recipes).reduce((n, r) => n + Object.values(r).reduce((m, t) => m + t.f.filter((x) => x !== undefined).length, 0), 0);
console.log(`Wrote ${LINES.length} resource lines, ${count} recipes (tier x enchantment), ${Object.keys(values).length} item values.`);
console.log("base refining bonus:", baseBonus, "| cities:", JSON.stringify(cities));

#!/usr/bin/env node
/**
 * Generates src/data/albion-items.json: a searchable catalog of tradable item families, from
 * the Albion Online data dumps published at https://github.com/ao-data/ao-bin-dumps.
 *
 * A "family" is an item without its tier and enchantment, for example MAIN_SWORD. The market
 * item ids are built from it: T{tier}_{BASE}, plus "@{n}" for enchanted gear, or
 * "_LEVEL{n}@{n}" for enchanted resources (see `levelStyle`).
 *
 * Usage:
 *   node scripts/generate-items.mjs            download items.json and localization.json
 *   node scripts/generate-items.mjs --dir DIR  use local copies
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAW = "https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data", "albion-items.json");
const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

const dirIdx = process.argv.indexOf("--dir");
const dir = dirIdx >= 0 ? process.argv[dirIdx + 1] : undefined;
async function load(name) {
  if (dir) return JSON.parse(await readFile(join(dir, name), "utf8"));
  const res = await fetch(`${RAW}/${name}`);
  if (!res.ok) throw new Error(`Failed to download ${name}: ${res.status}`);
  return res.json();
}

/** Dump shop categories worth tracking for crafting and refining. */
const CATEGORIES = new Set([
  "weapons", "offhands", "head", "armors", "shoes", "capes", "bags", "gathering",
  "consumables", "crafting", "artefacts",
]);

const [itemsJson, loc] = await Promise.all([load("items.json"), load("localization.json")]);

const en = new Map();
for (const tu of loc.tmx.body.tu) {
  const seg = arr(tu.tuv).find((v) => v["@xml:lang"] === "EN-US")?.seg;
  if (typeof seg === "string") en.set(tu["@tuid"], seg);
}
const TIER_PREFIX = /^(Beginner's|Novice's|Journeyman's|Adept's|Expert's|Master's|Grandmaster's|Elder's)\s+/;

const families = new Map();
let source = 0;
for (const [group, value] of Object.entries(itemsJson.items)) {
  if (group === "shopcategories") continue;
  for (const it of arr(value)) {
    const id = it?.["@uniquename"];
    const category = it?.["@shopcategory"];
    if (!id || !category || !CATEGORIES.has(category)) continue;
    const m = id.match(/^T([1-8])_(.+?)(?:_LEVEL([1-4]))?$/);
    if (!m) continue;
    source++;
    const tier = Number(m[1]);
    const base = m[2];
    const level = m[3] ? Number(m[3]) : 0;

    let f = families.get(base);
    if (!f) {
      f = {
        base,
        category,
        sub: it["@shopsubcategory1"] ?? null,
        tiers: new Set(),
        maxEnchant: 0,
        levelStyle: false,
        quality: false,
        names: new Map(),
      };
      families.set(base, f);
    }
    f.tiers.add(tier);
    if (level > 0) {
      f.levelStyle = true;
      f.maxEnchant = Math.max(f.maxEnchant, level);
    } else {
      for (const e of arr(it.enchantments?.enchantment)) f.maxEnchant = Math.max(f.maxEnchant, Number(e["@enchantmentlevel"]));
      if (Number(it["@maxqualitylevel"]) > 1) f.quality = true;
      const name = en.get(`@ITEMS_${id}`);
      if (name) f.names.set(tier, name.replace(TIER_PREFIX, ""));
    }
  }
}

const out = [];
for (const f of families.values()) {
  const tiers = [...f.tiers].sort((a, b) => a - b);
  const named = tiers.map((t) => f.names.get(t) ?? null);
  const first = named.find(Boolean);
  if (!first) continue; // no English name: not a normal item
  const allSame = named.every((n) => n === first || n === null);
  out.push({
    b: f.base,
    c: f.category,
    s: f.sub,
    t: tiers,
    e: f.maxEnchant,
    ...(f.levelStyle ? { l: 1 } : {}),
    ...(f.quality ? { q: 1 } : {}),
    n: allSame ? first : named.map((n) => n ?? first),
  });
}
out.sort((a, b) => a.c.localeCompare(b.c) || a.b.localeCompare(b.b));

await mkdir(dirname(OUT), { recursive: true });
await writeFile(
  OUT,
  JSON.stringify({ source: { repo: "ao-data/ao-bin-dumps", files: ["items.json", "localization.json"] }, families: out }) + "\n",
);
const byCat = {};
for (const f of out) byCat[f.c] = (byCat[f.c] ?? 0) + 1;
console.log(`Wrote ${out.length} families (from ${source} dump items) to ${OUT}`);
console.log(byCat);

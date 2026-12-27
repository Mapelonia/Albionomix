#!/usr/bin/env node
/**
 * Generates src/data/albion-production.json: food, potion, mount and animal data for the
 * calculators, read from the Albion Online data dumps (https://github.com/ao-data/ao-bin-dumps).
 *
 *   node scripts/generate-production.mjs            download the files
 *   node scripts/generate-production.mjs --dir DIR  use local copies
 *   node scripts/generate-production.mjs --out FILE write somewhere else
 *
 * What it reads
 *   items.json            recipes (ingredients, Focus, enchantments), item values, animals, feed, mounts
 *   achievements.json     Destiny Board Focus bonuses of the cooking and alchemy lines
 *   craftingmodifiers.json  city bonuses for meat
 *   farmingmodifiers.json   city bonuses for animal products
 *   loot.json             what a grown animal produces
 *   localization.json     English names
 *
 * Nothing here is written by hand. Anything the data does not state is left out, and the script
 * stops when a rule it relies on does not hold.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAW = "https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master";
const here = dirname(fileURLToPath(import.meta.url));
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const dir = arg("--dir");
const OUT = arg("--out") ?? join(here, "..", "src", "data", "albion-production.json");
const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

async function load(name) {
  if (dir) return JSON.parse(await readFile(join(dir, name), "utf8"));
  const res = await fetch(`${RAW}/${name}`);
  if (!res.ok) throw new Error(`Failed to download ${name}: ${res.status}`);
  return res.json();
}

const [itemsJson, ach, craftMods, farmMods, loot, loc] = await Promise.all([
  load("items.json"),
  load("achievements.json"),
  load("craftingmodifiers.json"),
  load("farmingmodifiers.json"),
  load("loot.json"),
  load("localization.json"),
]);

const en = new Map();
for (const tu of loc.tmx.body.tu) {
  const seg = arr(tu.tuv).find((v) => v["@xml:lang"] === "EN-US")?.seg;
  if (typeof seg === "string") en.set(tu["@tuid"], seg);
}

const all = [];
for (const [group, value] of Object.entries(itemsJson.items)) {
  if (group === "shopcategories") continue;
  for (const it of arr(value)) if (it && typeof it === "object" && it["@uniquename"]) all.push({ group, it });
}
const byId = new Map(all.map((x) => [x.it["@uniquename"], x]));
const problems = [];

// ---------------------------------------------------------------- item values
const memo = new Map();
function itemValue(id, depth = 0) {
  if (memo.has(id)) return memo.get(id);
  const entry = byId.get(id);
  let v = null;
  if (entry && entry.it["@itemvalue"] !== undefined) v = Number(entry.it["@itemvalue"]);
  else if (entry && entry.it.craftingrequirements && depth < 4) {
    const r = arr(entry.it.craftingrequirements)[0];
    let sum = 0;
    let known = true;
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
for (const t of arr(ach.achievements.templateachievement)) {
  if (!/^FARM_(COOK|ALCHEMIST)/.test(t["@id"] ?? "")) continue;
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
const focusFor = (itemId) => focusNodes.filter((n) => n.rx.some((r) => r.test(itemId))).map((n) => [n.id, n.perLevel, n.minTier, n.maxTier]);

// -------------------------------------------------------------------- recipes
const values = {};
const noteValue = (id) => {
  const v = itemValue(id);
  if (v !== null) values[id] = v;
  return v;
};
const ingredientsOf = (req) =>
  arr(req.craftresource).map((c) => ({ i: c["@uniquename"], n: Number(c["@count"]), r: c["@maxreturnamount"] === "0" ? 0 : 1, e: 0 }));

const WANTED_SIMPLE = /^T([1-8])_(BUTTER|FLOUR|BREAD|ALCOHOL)$/;
const families = {};
const skippedBases = new Set();
const neededIds = new Set();

for (const { group, it } of all) {
  const id = it["@uniquename"];
  const m = id.match(/^T([1-8])_(.+)$/);
  if (!m) continue;
  const isConsumable = group === "consumableitem" && ["food", "potions"].includes(it["@shopsubcategory1"]);
  const isProduct = group === "simpleitem" && WANTED_SIMPLE.test(id);
  if (!isConsumable && !isProduct) continue;
  if (!it.craftingrequirements || /^UNIQUE_/.test(m[2]) || m[2] === "MEAL_SPECIAL_FOOD_DRAKE_EGG") continue;
  const tier = Number(m[1]);
  const base = m[2];
  const reqs = arr(it.craftingrequirements);
  const std = reqs[0];
  if (std["@craftingfocus"] === undefined) continue;
  const ingredients = ingredientsOf(std);
  // Recipes that need a quest token (Avalon) have an ingredient that is not traded, so they are left out.
  if (ingredients.some((x) => !/^T[1-8]_/.test(x.i))) {
    skippedBases.add(base);
    continue;
  }

  const focus = [Number(std["@craftingfocus"])];
  const extras = {};
  const noValue = [];
  for (const e of arr(it.enchantments?.enchantment)) {
    const lvl = Number(e["@enchantmentlevel"]);
    const er = arr(e.craftingrequirements)[0];
    if (!er) continue;
    const list = ingredientsOf(er);
    const baseKeys = ingredients.map((x) => `${x.i}x${x.n}`);
    const extra = list.filter((x) => !baseKeys.includes(`${x.i}x${x.n}`));
    const missing = baseKeys.filter((k) => !list.some((x) => `${x.i}x${x.n}` === k));
    if (missing.length || extra.length !== 1) problems.push(`Enchanted recipe is not the base recipe plus one ingredient: ${id}@${lvl}`);
    focus[lvl] = er["@craftingfocus"] === undefined ? null : Number(er["@craftingfocus"]);
    extras[lvl] = extra;
    if (extra.some((x) => noteValue(x.i) === null)) noValue.push(lvl);
    if (Number(er["@amountcrafted"] ?? std["@amountcrafted"]) !== Number(std["@amountcrafted"])) problems.push(`Output differs by enchantment: ${id}@${lvl}`);
  }

  let known = true;
  for (const x of ingredients) if (noteValue(x.i) === null) known = false;

  const f = (families[base] ??= {
    cc: it["@craftingcategory"] ?? null,
    sub: it["@shopsubcategory2"] ?? null,
    group: isConsumable ? it["@shopsubcategory1"] : "products",
    tiers: {},
    fx: null,
  });
  f.cc ??= it["@craftingcategory"] ?? null;
  f.tiers[tier] = {
    f: focus,
    i: ingredients,
    ...(Object.keys(extras).length ? { x: extras } : {}),
    ...(known ? {} : { v: 0 }),
    ...(noValue.length ? { nv: noValue } : {}),
    ...(reqs.length > 1 ? { alt: reqs.length - 1 } : {}),
    ...(Number(std["@amountcrafted"]) > 1 ? { out: Number(std["@amountcrafted"]) } : {}),
  };
  neededIds.add(id);
  for (const x of ingredients) neededIds.add(x.i);
  for (const l of Object.values(extras)) for (const x of l) neededIds.add(x.i);
}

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

// ---------------------------------------------------------------- city bonuses
const cityByCluster = { "0000": "Thetford", "1000": "Lymhurst", "2000": "Bridgewatch", "3004": "Martlock", "4000": "Fort Sterling", "3003": "Caerleon", "5000": "Brecilien" };
const meatBonus = {};
for (const loc of arr(craftMods.craftingmodifiers.craftinglocation)) {
  const city = cityByCluster[loc["@clusterid"]];
  if (!city) continue;
  for (const m of arr(loc.craftingmodifier)) if (m["@name"].startsWith("meat_")) (meatBonus[city] ??= {})[m["@name"]] = Number(m["@value"]);
}
const yieldBonus = {};
for (const l of arr(farmMods.farmingmodifiers.location)) {
  const city = cityByCluster[l["@clusterid"]];
  if (!city) continue;
  for (const y of arr(l.farmingyieldmodifier)) if (/_FARM_[A-Z]+_GROWN$/.test(y["@farmable"])) (yieldBonus[city] ??= {})[y["@farmable"]] = Number(y["@value"]);
}

// ------------------------------------------------------------------- animals
const lootList = new Map();
for (const l of arr(loot.LootDefinition.Lootlist)) lootList.set(l["@name"], l);

const pastureAnimals = all.filter(({ it }) => it["@shopsubcategory1"] === "pasture" && it["@kind"] === "animal");
// Animals a player raises on a pasture: mounts that breed, and livestock. Others come from creatures in the world.
const LINES = new Set(["horse", "ox", "chicken", "goat", "goose", "sheep", "pig", "cow"]);
const babies = pastureAnimals.filter(({ it }) => /_BABY$/.test(it["@uniquename"]) && LINES.has(it["@shopsubcategory3"]));
const animals = [];
for (const { it: baby } of babies) {
  const g = baby.grownitem;
  const grown = byId.get(g?.["@uniquename"])?.it;
  if (!g || !grown) {
    problems.push(`Animal without a grown form: ${baby["@uniquename"]}`);
    continue;
  }
  const babyFood = baby.consumption?.food;
  const grownFood = grown.consumption?.food;
  const product = arr(grown.products?.product)[0];
  let produce = null;
  if (product) {
    const l = lootList.get(product["@lootlist"]);
    const item = arr(l?.Item)[0];
    if (!item) problems.push(`No loot list for ${grown["@uniquename"]}`);
    else {
      const [min, max] = String(item["@amount"]).split("-").map(Number);
      produce = {
        item: item["@type"],
        min,
        max: max ?? min,
        chance: Number(item["@chance"] ?? 1),
        cycleSeconds: Number(product["@productiontime"]),
      };
      neededIds.add(item["@type"]);
    }
  }
  const tier = Number(baby["@tier"]);
  const line = baby["@shopsubcategory3"];
  const entry = {
    line,
    tier,
    baby: baby["@uniquename"],
    grown: grown["@uniquename"],
    growSeconds: Number(g["@growtime"]),
    // Nutrition eaten while growing: the baby eats one unit every `secondsPer` seconds.
    growNutrition: Math.round(Number(g["@growtime"]) / Number(babyFood["@secondspernutrition"])),
    offspring: { chance: Number(g.offspring?.["@chance"] ?? 0), amount: Number(g.offspring?.["@amount"] ?? 0) },
    babyFood: { max: Number(babyFood["@nutritionmax"]), secondsPer: Number(babyFood["@secondspernutrition"]), category: babyFood.acceptedfood?.["@foodcategory"] },
    ...(grownFood ? { grownFood: { max: Number(grownFood["@nutritionmax"]), secondsPer: Number(grownFood["@secondspernutrition"]), category: grownFood.acceptedfood?.["@foodcategory"] } } : {}),
    ...(produce ? { produce } : {}),
    // Cost and size of the Focus action on the pasture. What the bonus does is not stated in the data.
    ...(baby["@activefarmfocuscost"] ? { activeFarm: { focus: Number(baby["@activefarmfocuscost"]), cycles: Number(baby["@activefarmmaxcycles"]), cycleSeconds: Number(baby["@activefarmcyclelengthseconds"]), bonus: Number(baby["@activefarmbonus"]) } } : {}),
    ...(grown["@itemvalue"] !== undefined ? { value: Number(grown["@itemvalue"]) } : {}),
    ...(baby["@itemvalue"] !== undefined ? { babyValue: Number(baby["@itemvalue"]) } : {}),
  };
  // An adult eats its full stomach once per production cycle. The calculator relies on that.
  if (product && grownFood && Math.abs(Number(grownFood["@nutritionmax"]) - Number(product["@productiontime"]) / Number(grownFood["@secondspernutrition"])) > 2) {
    problems.push(`Adult feeding does not match its production cycle: ${grown["@uniquename"]}`);
  }
  neededIds.add(entry.baby);
  neededIds.add(entry.grown);
  animals.push(entry);
}

// Feed: plants, with the nutrition each gives.
const feed = [];
for (const { it } of all) {
  if (it["@nutrition"] === undefined || it["@foodcategory"] !== "plants") continue;
  const id = it["@uniquename"];
  if (!/^T[1-8]_/.test(id) || /SEED|MEAT|MILK|EGG|BUTTER|FLOUR|BREAD/.test(id)) continue;
  feed.push({ id, nutrition: Number(it["@nutrition"]), ...(it["@itemvalue"] !== undefined ? { value: Number(it["@itemvalue"]) } : {}) });
  neededIds.add(id);
}

// -------------------------------------------------------------- meat and mounts
const meat = {};
for (const { it } of all) {
  const id = it["@uniquename"];
  if (!/^T[3-8]_MEAT$/.test(id) || !it.craftingrequirements) continue;
  const r = arr(it.craftingrequirements)[0];
  const src = arr(r.craftresource)[0];
  const animalId = src["@uniquename"];
  if (!animals.some((a) => a.grown === animalId)) continue;
  const line = byId.get(animalId).it["@shopsubcategory3"];
  meat[id] = {
    animal: animalId,
    line,
    count: Number(src["@count"]),
    out: Number(r["@amountcrafted"]),
    f: Number(r["@craftingfocus"]),
    productReturn: r["@returnproductnotresource"] === "true",
    fx: focusFor(id),
    ...(it["@itemvalue"] !== undefined ? { value: Number(it["@itemvalue"]) } : {}),
  };
  neededIds.add(id);
}
const mountFamilies = {};
for (const { group, it } of all) {
  const id = it["@uniquename"];
  if (group !== "mount" || !it.craftingrequirements) continue;
  const m = id.match(/^T([1-8])_(MOUNT_(HORSE|OX|ARMORED_HORSE))$/);
  if (!m) continue;
  const r = arr(it.craftingrequirements)[0];
  const ing = ingredientsOf(r);
  const animal = ing.find((x) => animals.some((a) => a.grown === x.i));
  if (!animal) continue;
  let known = true;
  for (const x of ing) if (noteValue(x.i) === null) known = false;
  const f = (mountFamilies[m[2]] ??= { cc: null, sub: "mounts", group: "mounts", tiers: {}, fx: [] });
  f.tiers[m[1]] = { f: [Number(r["@craftingfocus"])], i: ing, ...(known ? {} : { v: 0 }) };
  neededIds.add(id);
  for (const x of ing) neededIds.add(x.i);
}

// ------------------------------------------------------------- catalog entries
// Names and tiers of every item the new data mentions, so the app can show them.
const EXISTING_BASES = new Set(JSON.parse(await readFile(join(here, "..", "src", "data", "albion-items.json"), "utf8")).families.map((f) => f.b));
const byBase = {};
for (const id of neededIds) {
  const m = id.match(/^T([1-8])_(.+?)(?:_LEVEL([1-4]))?$/);
  if (!m) continue;
  if (EXISTING_BASES.has(m[2])) continue;
  const tier = Number(m[1]);
  const leveled = Boolean(m[3]);
  const base = m[2];
  (byBase[base] ??= { b: base, tiers: new Set(), leveled, ids: [], levels: new Set() });
  byBase[base].tiers.add(tier);
  byBase[base].ids.push(id);
  if (leveled) byBase[base].levels.add(Number(m[3]));
}
const catalog = [];
for (const f of Object.values(byBase)) {
  const tiers = [...f.tiers].sort((a, b) => a - b);
  const sample = byId.get(f.ids[0])?.it;
  const nameOf = (t) => en.get(`@ITEMS_T${t}_${f.b}${f.leveled ? `_LEVEL${[...f.levels][0]}` : ""}`) ?? en.get(`@ITEMS_T${t}_${f.b}`);
  const names = tiers.map((t) => nameOf(t));
  if (names.some((n) => !n)) {
    problems.push(`No English name for ${f.b} at some tier`);
    continue;
  }
  catalog.push({
    b: f.b,
    c: sample?.["@shopcategory"] ?? "other",
    s: sample?.["@shopsubcategory1"] ?? null,
    t: tiers,
    e: f.leveled ? Math.max(...f.levels) : 0,
    ...(f.leveled ? { l: 1 } : {}),
    n: names.every((n) => n === names[0]) ? names[0] : names,
  });
}
catalog.sort((a, b) => a.b.localeCompare(b.b));

// ---------------------------------------------------------------------- check
const unsupported = Object.entries(families).flatMap(([b, f]) => Object.entries(f.tiers).filter(([, t]) => t.v === 0).map(([t]) => `T${t}_${b}`));
if (problems.length) {
  console.error([...new Set(problems)].slice(0, 25).join("\n"));
  process.exit(1);
}

const sha = await fetch("https://api.github.com/repos/ao-data/ao-bin-dumps/commits/master", { headers: { "User-Agent": "albionomix-generator" } })
  .then((r) => (r.ok ? r.json() : null))
  .then((j) => j?.sha ?? "unknown")
  .catch(() => "unknown");

await mkdir(dirname(OUT), { recursive: true });
await writeFile(
  OUT,
  JSON.stringify({
    source: { repo: "ao-data/ao-bin-dumps", commit: sha, files: ["items.json", "achievements.json", "craftingmodifiers.json", "farmingmodifiers.json", "loot.json", "localization.json"] },
    values,
    families: { ...families, ...mountFamilies },
    meat,
    meatBonus,
    skipped: [...skippedBases].sort(),
    animals,
    yieldBonus,
    feed,
    catalog,
  }) + "\n",
);
const count = (o) => Object.values(o).reduce((n, f) => n + Object.keys(f.tiers).length, 0);
console.log(`Wrote ${Object.keys(families).length} food, potion and ingredient families (${count(families)} tier recipes), ${Object.keys(mountFamilies).length} mount families, ${Object.keys(meat).length} meat recipes, ${animals.length} animals, ${feed.length} feed items, ${catalog.length} catalog entries to ${OUT}`);
console.log("tier recipes without complete item values:", unsupported.length ? unsupported.join(", ") : "none");

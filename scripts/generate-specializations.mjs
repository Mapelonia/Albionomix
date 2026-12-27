#!/usr/bin/env node
/**
 * Generates src/data/albion-specializations.json from the Albion Online client data dumps
 * published by the Albion Online Data Project (https://github.com/ao-data/ao-bin-dumps).
 *
 * Sources:
 *   achievements.json  Destiny Board nodes: ids, parents, level tables, focus bonuses
 *   items.json         used only to verify that icon item ids exist
 *   localization.json  English item and node names
 *
 * Usage:
 *   node scripts/generate-specializations.mjs            download the dumps from GitHub
 *   node scripts/generate-specializations.mjs --dir DIR  use local copies of the three files
 *
 * Nothing in the output is hand-written: node ids, parents, max levels, unlock tiers and
 * focus bonuses all come from the dumps. Only the UI grouping (see GROUPS) is ours.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAW = "https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master";
const outArg = process.argv.indexOf("--out");
const OUT = outArg >= 0 ? process.argv[outArg + 1] : join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data", "albion-specializations.json");

const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

async function load(name, dir) {
  if (dir) return JSON.parse(await readFile(join(dir, name), "utf8"));
  const res = await fetch(`${RAW}/${name}`);
  if (!res.ok) throw new Error(`Failed to download ${name}: ${res.status}`);
  return res.json();
}

// ---- UI grouping. Keys are the parent mastery node ids from the dump. ----------------------
const WEAPON_MASTERIES = [
  "SWORDS", "AXES", "MACES", "HAMMERS", "CROSSBOWS", "SPEARS", "DAGGERS", "QUARTERSTAFFS", "BOWS",
  "FIRESTAFFS", "HOLYSTAFFS", "ARCANESTAFFS", "FROSTSTAFFS", "CURSEDSTAFFS", "NATURESTAFFS",
  "KNUCKLES", "SHAPESHIFTER",
];
const ARMOR_MASTERIES = ["PLATE", "LEATHER", "CLOTH"].flatMap((m) => ["ARMORS", "HEADS", "SHOES"].map((s) => `${m}_${s}`));
const GROUPS = {
  weapons: WEAPON_MASTERIES.map((m) => `CRAFT_${m}`),
  armor: ARMOR_MASTERIES.map((m) => `CRAFT_${m}`),
  offhand: ["CRAFT_SHIELDS", "CRAFT_TORCHES", "CRAFT_BOOKS"],
  bags: ["CRAFT_BAG"],
  capes: ["CRAFT_CAPE"],
  gathering: ["PICK", "AXE", "SICKLE", "KNIFE", "HAMMER", "FISHINGROD"].map((t) => `CRAFT_TOOL_${t}`),
  tools: ["CRAFT_TOOL_SIEGEHAMMER", "CRAFT_TOOL_TRACKING"],
  other: ["FARM_ALCHEMIST", "FARM_COOK"],
  // Animal breeding. Their bonus is a farming Focus reduction, which the calculators do not model,
  // so these nodes carry no Focus bonuses. They are listed so players can record their level.
  animals: ["FARM_ANIMALS"],
};
const REFINE_RESOURCES = { ORE: "ore", FIBER: "fiber", HIDE: "hide", WOOD: "wood", ROCK: "stone" };

const [ach, items, loc] = await Promise.all([
  load("achievements.json", dirArg()),
  load("items.json", dirArg()),
  load("localization.json", dirArg()),
]);

function dirArg() {
  const i = process.argv.indexOf("--dir");
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const a = ach.achievements;
const nodesById = Object.fromEntries(a.templateachievement.map((t) => [t["@id"], t]));
const templates = Object.fromEntries(a.template.map((t) => [t["@name"], t]));

// Localization
const en = new Map();
for (const tu of loc.tmx.body.tu) {
  const seg = arr(tu.tuv).find((v) => v["@xml:lang"] === "EN-US")?.seg;
  if (typeof seg === "string") en.set(tu["@tuid"], seg);
}

// Item ids that exist in items.json, to verify icons.
const itemIds = new Set();
for (const group of Object.values(items.items)) {
  for (const it of arr(group)) if (it && typeof it === "object" && it["@uniquename"]) itemIds.add(it["@uniquename"]);
}

/** Level table of a template: one row per level, so row count is the max level. */
function levelTable(templateName) {
  const t = templates[templateName];
  const [structure, rows] = [t.baselevels["@structure"].split(";"), t.baselevels["#text"].trim().split("\n").map((r) => r.trim().split(";"))];
  const unlockCol = structure.indexOf("UnlockTier");
  const unlocks = [];
  rows.forEach((r, i) => {
    const tier = Number(r[unlockCol]);
    if (r[unlockCol] && Number.isFinite(tier)) unlocks.push({ level: i + 1, tier });
  });
  return { maxLevel: rows.length, unlocks };
}

function patterns(x) {
  return arr(x?.itempattern).map((p) => p["@pattern"]);
}

function iconFor(node) {
  const candidates = [];
  if (node["@itemforsprite"]) candidates.push(node["@itemforsprite"]);
  for (const p of patterns(node.itemlist)) {
    for (const tier of [8, 6, 5, 4, 3, 2]) candidates.push(p.replace("T?", `T${tier}`).replace(/\*$/, ""));
  }
  return candidates.find((c) => itemIds.has(c)) ?? null;
}

const TIER_PREFIX = /^(Beginner's|Novice's|Journeyman's|Adept's|Expert's|Master's|Grandmaster's|Elder's)\s+/;
/** Only a single exact item id can be named after the item; wildcard families use the node title. */
function isSingleItem(node) {
  const p = patterns(node.itemlist);
  return p.length === 1 && !p[0].replace(/\*$/, "").includes("*") && !p[0].endsWith("*");
}

function itemName(node) {
  for (const p of patterns(node.itemlist)) {
    for (const tier of [4, 5, 6, 7, 8]) {
      const id = p.replace("T?", `T${tier}`).replace(/\*$/, "");
      const name = en.get(`@ITEMS_${id}`);
      if (name) return name.replace(TIER_PREFIX, "");
    }
  }
  return null;
}

/**
 * Focus bonuses as stored in the dump. `appliesTo` says which items the bonus covers,
 * derived by comparing the bonus item patterns with the node's own and its parent's:
 *   self   the node's own items (for a mastery node: every item of its category)
 *   group  other items of the same category (specialization nodes only)
 *   other  mastery node bonus on items outside its own list; raw patterns kept in `patterns`
 */
function focusBonuses(node, parent) {
  const ownList = patterns(node.itemlist);
  const own = [...ownList].sort().join("|");
  return arr(node.baserewards?.bonus)
    .filter((b) => b["@type"] === "craftingfocuscostreduction")
    .map((b) => {
      const list = patterns(b);
      const key = [...list].sort().join("|");
      const appliesTo = key === own ? "self" : parent ? "group" : "other";
      return {
        perLevel: Number(b["@bonus"]),
        minTier: Number(b["@mintier"]),
        maxTier: Number(b["@maxtier"]),
        appliesTo,
        ...(appliesTo === "other" ? { patterns: list } : {}),
      };
    });
}
function groupOf(id, parentId) {
  for (const [group, masteries] of Object.entries(GROUPS)) {
    if (masteries.includes(id) || masteries.includes(parentId)) return group;
  }
  return null;
}

const nodes = [];
const problems = [];

for (const t of a.templateachievement) {
  const id = t["@id"];
  const tpl = t["@usetemplate"];
  const parentId = arr(t.parentachievements?.achievement)[0]?.["@id"] ?? null;

  let kind, role, group, tier = null, resource = null, parent = null;

  if (tpl === "CRAFT_BASE") {
    ({ kind, role } = { kind: "crafting", role: "mastery" });
    group = groupOf(id, null);
  } else if (tpl === "CRAFT_SPEC") {
    ({ kind, role } = { kind: "crafting", role: "specialization" });
    parent = nodesById[parentId];
    group = groupOf(id, parentId);
  } else if (/^REFINE_T[4-8]$/.test(tpl)) {
    const m = id.match(/^CRAFT_REFINE_([A-Z]+)_T([4-8])$/);
    ({ kind, role } = { kind: "refining", role: "specialization" });
    resource = REFINE_RESOURCES[m[1]];
    tier = Number(m[2]);
    group = resource;
  } else if (tpl === "FARM_BASE" || tpl === "FARM_SPEC") {
    const bonuses = arr(t.baserewards?.bonus);
    const isAnimal = /^FARM_ANIMALS/.test(id);
    // Crop and herb nodes have no calculator, so they stay out. Animal nodes are kept (see GROUPS).
    if (!isAnimal && !bonuses.some((b) => b["@type"] === "craftingfocuscostreduction")) continue;
    kind = "crafting";
    role = tpl === "FARM_BASE" ? "mastery" : "specialization";
    parent = nodesById[parentId];
    group = groupOf(id, parentId);
  } else {
    continue;
  }

  if (!group) {
    problems.push(`No group for ${id}`);
    continue;
  }

  const table = levelTable(tpl);
  const titleTag = t.title?.["@tag"];
  const title = titleTag ? en.get(titleTag.replace(/^@/, "@")) ?? null : null;
  const iconItem = iconFor(t);
  if (!iconItem) problems.push(`No verified icon for ${id}`);

  let name;
  if (kind === "refining") {
    const label = { ore: "Ore", fiber: "Fiber", hide: "Hide", wood: "Wood", stone: "Stone" }[resource];
    name = `${label} T${tier}`;
  } else {
    name = (role === "specialization" && !id.startsWith("FARM_") && isSingleItem(t) ? itemName(t) : null) ?? title ?? id;
  }

  nodes.push({
    id,
    kind,
    role,
    group,
    parentId: kind === "refining" ? null : parentId && nodesById[parentId] ? parentId : null,
    name,
    title,
    iconItem,
    tier,
    maxLevel: table.maxLevel,
    unlocks: role === "mastery" || kind === "refining" ? table.unlocks : [],
    focus: focusBonuses(t, parent),
  });
}

// Mastery nodes get their name from the node title; all other masteries must have children.
const childCount = new Map();
for (const n of nodes) if (n.parentId) childCount.set(n.parentId, (childCount.get(n.parentId) ?? 0) + 1);
for (const n of nodes) {
  if (n.role === "mastery" && !childCount.get(n.id)) problems.push(`Mastery ${n.id} has no specializations`);
  if (n.parentId && !nodes.some((p) => p.id === n.parentId)) problems.push(`Missing parent for ${n.id}`);
}

if (problems.length) {
  console.error(problems.join("\n"));
  if (problems.some((p) => !p.startsWith("No verified icon"))) process.exit(1);
}

const sha = await fetch("https://api.github.com/repos/ao-data/ao-bin-dumps/commits/master", { headers: { "User-Agent": "albionomix-generator" } })
  .then((r) => (r.ok ? r.json() : null))
  .then((j) => j?.sha ?? "unknown")
  .catch(() => "unknown");

nodes.sort((x, y) => x.kind.localeCompare(y.kind) || x.group.localeCompare(y.group) || (x.role === "mastery" ? -1 : 1) - (y.role === "mastery" ? -1 : 1) || x.id.localeCompare(y.id));

await mkdir(dirname(OUT), { recursive: true });
await writeFile(
  OUT,
  JSON.stringify({ source: { repo: "ao-data/ao-bin-dumps", commit: sha, files: ["achievements.json", "items.json", "localization.json"] }, nodes }, null, 1) + "\n",
);
console.log(`Wrote ${nodes.length} nodes to ${OUT}`);
const summary = {};
for (const n of nodes) summary[`${n.kind}/${n.group}/${n.role}`] = (summary[`${n.kind}/${n.group}/${n.role}`] ?? 0) + 1;
console.table(summary);
console.log("max levels:", [...new Set(nodes.map((n) => n.maxLevel))]);

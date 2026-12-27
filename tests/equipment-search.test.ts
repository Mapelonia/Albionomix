import { describe, expect, it } from "vitest";
import { categoryLabel, searchEquipment } from "@/lib/crafting/equipment-search";
import { craftingItemOptions } from "@/lib/crafting/options";

const options = craftingItemOptions();
const names = (q: string) => searchEquipment(options, q, 100).results.map((o) => o.name);

describe("equipment search", () => {
  it("finds partial, case-insensitive name matches", () => {
    expect(names("broadsw")).toContain("Broadsword");
    expect(names("BROADSWORD")[0]).toBe("Broadsword");
  });
  it("puts exact and prefix name matches first", () => {
    const r = searchEquipment(options, "bow", 100).results;
    expect(r[0].name.toLowerCase().startsWith("bow")).toBe(true);
  });
  it("matches category words and every word of the query", () => {
    const robes = searchEquipment(options, "robe", 100).results;
    expect(robes.length).toBeGreaterThan(5);
    expect(robes.every((o) => o.cat.endsWith("/robes") || o.name.toLowerCase().includes("robe") || o.b.toLowerCase().includes("robe"))).toBe(true);
    expect(searchEquipment(options, "cloth robe", 100).total).toBeLessThanOrEqual(robes.length);
  });
  it("limits results but reports the total", () => {
    const r = searchEquipment(options, "a", 5);
    expect(r.results).toHaveLength(5);
    expect(r.total).toBeGreaterThan(5);
  });
  it("returns nothing for blank or unknown queries", () => {
    expect(searchEquipment(options, "   ", 10)).toEqual({ results: [], total: 0 });
    expect(searchEquipment(options, "zzzzqqq", 10).total).toBe(0);
  });
  it("labels categories as a path", () => {
    const sword = options.find((o) => o.b === "MAIN_SWORD")!;
    expect(categoryLabel(sword)).toBe("Weapons > Melee Weapons > Swords");
  });
});

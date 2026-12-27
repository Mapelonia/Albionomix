import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

async function migrated() {
  const pg = new PGlite();
  const dir = path.resolve(import.meta.dirname, "../drizzle");
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql")).sort()) {
    for (const stmt of readFileSync(path.join(dir, f), "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await pg.exec(stmt);
  }
  return pg;
}

const upsert = `insert into calculator_selections (user_id, kind, params) values ($1, $2, $3::jsonb)
  on conflict (user_id, kind) do update set params = excluded.params`;

describe("calculator_selections", () => {
  it("keeps one row per user and calculator, and deleting one leaves the other", async () => {
    const pg = await migrated();
    const { rows } = await pg.query<{ id: string }>(`insert into users (email, name) values ('a@example.com', 'A') returning id`);
    const user = rows[0].id;

    await pg.query(upsert, [user, "crafting", JSON.stringify({ item: "MAIN_SWORD", qty: "3" })]);
    await pg.query(upsert, [user, "crafting", JSON.stringify({ item: "2H_BOW", qty: "7" })]);
    await pg.query(upsert, [user, "refining", JSON.stringify({ line: "ore" })]);

    const all = await pg.query<{ kind: string; params: Record<string, string> }>(`select kind, params from calculator_selections order by kind`);
    expect(all.rows).toEqual([
      { kind: "crafting", params: { item: "2H_BOW", qty: "7" } },
      { kind: "refining", params: { line: "ore" } },
    ]);

    await pg.query(`delete from calculator_selections where user_id = $1 and kind = 'crafting'`, [user]);
    expect((await pg.query(`select 1 from calculator_selections`)).rows).toHaveLength(1);
  });

  it("rejects an unknown calculator and is removed with the user", async () => {
    const pg = await migrated();
    const { rows } = await pg.query<{ id: string }>(`insert into users (email, name) values ('b@example.com', 'B') returning id`);
    await expect(pg.query(upsert, [rows[0].id, "other", "{}"])).rejects.toThrow();
    await pg.query(upsert, [rows[0].id, "crafting", "{}"]);
    await pg.query(`delete from users where id = $1`, [rows[0].id]);
    expect((await pg.query(`select 1 from calculator_selections`)).rows).toHaveLength(0);
  });
});

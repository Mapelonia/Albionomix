import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

const dir = path.resolve(import.meta.dirname, "../drizzle");
const files = readdirSync(dir).filter((n) => n.endsWith(".sql")).sort();

async function run(pg: PGlite, names: string[]) {
  for (const f of names) {
    for (const stmt of readFileSync(path.join(dir, f), "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await pg.exec(stmt);
  }
}

describe("onboarding status", () => {
  it("marks accounts that already exist as done, and leaves later accounts to do the setup", async () => {
    const pg = new PGlite();
    const onboarding = files.findIndex((f) => f.includes("user_onboarding"));
    expect(onboarding).toBeGreaterThan(0);
    await run(pg, files.slice(0, onboarding));
    const existing = await pg.query<{ id: string }>(`insert into users (email, name) values ('old@example.com', 'Old') returning id`);
    await run(pg, files.slice(onboarding));

    const done = await pg.query<{ user_id: string }>(`select user_id from user_onboarding`);
    expect(done.rows.map((r) => r.user_id)).toEqual([existing.rows[0].id]);

    // A user created afterwards has no row yet.
    const fresh = await pg.query<{ id: string }>(`insert into users (email, name) values ('new@example.com', 'New') returning id`);
    const missing = await pg.query(`select 1 from user_onboarding where user_id = $1`, [fresh.rows[0].id]);
    expect(missing.rows).toHaveLength(0);
  });

  it("allows one row per user and removes it with the user", async () => {
    const pg = new PGlite();
    await run(pg, files);
    const { rows } = await pg.query<{ id: string }>(`insert into users (email, name) values ('c@example.com', 'C') returning id`);
    const insert = `insert into user_onboarding (user_id) values ($1) on conflict do nothing`;
    await pg.query(insert, [rows[0].id]);
    await pg.query(insert, [rows[0].id]);
    expect((await pg.query(`select 1 from user_onboarding`)).rows).toHaveLength(1);
    await pg.query(`delete from users where id = $1`, [rows[0].id]);
    expect((await pg.query(`select 1 from user_onboarding`)).rows).toHaveLength(0);
  });
});

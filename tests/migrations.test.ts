import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

async function migrated() {
  const pg = new PGlite();
  const dir = path.resolve(__dirname, "../drizzle");
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql")).sort()) {
    const sql = readFileSync(path.join(dir, f), "utf8");
    for (const stmt of sql.split("--> statement-breakpoint")) if (stmt.trim()) await pg.exec(stmt);
  }
  return pg;
}

describe("migrations", () => {
  it("apply cleanly from empty and create the rate limit table", async () => {
    const pg = await migrated();
    const r = await pg.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema='public'",
    );
    const names = r.rows.map((x) => x.table_name);
    for (const t of ["users", "rate_limits", "market_prices"]) expect(names).toContain(t);
  });

  it("rate limit upsert counts within a window and resets after it", async () => {
    const pg = await migrated();
    const hit = (ms: number) =>
      pg.query<{ count: number }>(
        `insert into rate_limits (key, count) values ('k', 1)
         on conflict (key) do update set
           count = case when rate_limits.window_start < now() - $1 * interval '1 millisecond' then 1 else rate_limits.count + 1 end,
           window_start = case when rate_limits.window_start < now() - $1 * interval '1 millisecond' then now() else rate_limits.window_start end
         returning count`,
        [ms],
      );
    expect((await hit(60_000)).rows[0].count).toBe(1);
    expect((await hit(60_000)).rows[0].count).toBe(2);
    await pg.exec("update rate_limits set window_start = now() - interval '2 minutes'");
    expect((await hit(60_000)).rows[0].count).toBe(1);
  });
});

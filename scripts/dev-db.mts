/**
 * Local database for development and automated tests. It runs PostgreSQL in-process (PGlite),
 * applies the migrations in ./drizzle, and answers the same HTTP protocol as Neon's SQL-over-HTTP
 * endpoint, so the app runs unchanged against it:
 *
 *   npm run dev:db                       (in one terminal)
 *   DATABASE_URL=postgresql://u:p@localhost/albionomix NEON_HTTP_ENDPOINT=http://localhost:4444/sql npm run dev
 *
 * Options: --port 4444, --data ./.local-db (keep data between runs; omit for an in-memory database).
 * It is a convenience for local work. Production uses Neon.
 */
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import { join } from "node:path";

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const port = Number(arg("--port") ?? process.env.PORT ?? 4444);
const dataDir = arg("--data");

const pg = new PGlite(dataDir);
await pg.waitReady;

// Apply migrations in order, once. Same files drizzle-kit applies to Neon.
await pg.exec("create table if not exists __dev_migrations (name text primary key)");
const done = new Set((await pg.query<{ name: string }>("select name from __dev_migrations")).rows.map((r) => r.name));
const dir = join(process.cwd(), "drizzle");
for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(file)) continue;
  for (const statement of readFileSync(join(dir, file), "utf8").split("--> statement-breakpoint")) await pg.exec(statement);
  await pg.query("insert into __dev_migrations(name) values ($1)", [file]);
  console.log(`applied ${file}`);
}

// Neon returns every value as text and the client parses it by type, so hand back raw strings.
const rawText = Object.fromEntries(Array.from({ length: 4000 }, (_, oid) => [oid, (v: string) => v]));

type Query = { query: string; params?: unknown[] };

async function run(runner: Pick<PGlite, "query">, q: Query) {
  const res = await runner.query(q.query, q.params ?? [], { rowMode: "array", parsers: rawText });
  const command = q.query.trim().split(/\s+/)[0].toUpperCase();
  return {
    command,
    rowCount: res.affectedRows ?? res.rows.length,
    rows: res.rows,
    fields: res.fields.map((f) => ({ name: f.name, dataTypeID: f.dataTypeID })),
    rowAsArray: true,
  };
}

async function body(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

createServer(async (req, res) => {
  const send = (status: number, json: unknown) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(json));
  };
  if (req.method !== "POST" || !req.url?.startsWith("/sql")) return send(404, { message: "not found" });
  try {
    const payload = JSON.parse(await body(req)) as Query | { queries: Query[] };
    if ("queries" in payload) {
      const results = await pg.transaction(async (tx) => {
        const out = [];
        for (const q of payload.queries) out.push(await run(tx, q));
        return out;
      });
      return send(200, { results });
    }
    return send(200, await run(pg, payload));
  } catch (error) {
    const e = error as { message?: string; code?: string; detail?: string };
    return send(400, { message: e.message ?? "query failed", code: e.code, detail: e.detail });
  }
}).listen(port, () => console.log(`Local database ready on http://localhost:${port}/sql (${dataDir ? `data in ${dataDir}` : "in memory"})`));

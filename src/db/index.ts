import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
}

// Local development and automated tests only: send queries to a Neon-compatible HTTP endpoint
// (for example scripts/dev-db.mts) instead of Neon. Leave unset in production.
const localEndpoint = process.env.NEON_HTTP_ENDPOINT;
if (localEndpoint) neonConfig.fetchEndpoint = localEndpoint;

export const db = drizzle(neon(url), { schema, casing: "snake_case" });

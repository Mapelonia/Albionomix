import { defineConfig } from "drizzle-kit";

// drizzle-kit does not load Next.js env files, so load .env.local when present.
try {
  process.loadEnvFile(".env.local");
} catch {
  // Not found: the variables may come from the shell or CI.
}

// Migrations should use Neon's direct (unpooled) connection when one is provided: the pooled
// endpoint is meant for application traffic. Falls back to DATABASE_URL.
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  casing: "snake_case",
  dbCredentials: { url },
  strict: true,
  verbose: true,
});

import { defineConfig } from "@playwright/test";

/**
 * End-to-end tests run the real app against a local Postgres (PGlite behind a Neon-protocol shim).
 * Start the database first: npm run dev:db   (listens on port 4444, data in memory)
 * Then: npm run test:e2e
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      DATABASE_URL: "postgresql://test:test@localhost/test",
      NEON_HTTP_ENDPOINT: "http://localhost:4444/sql",
      AUTH_SECRET: "e2e-only-secret-not-for-production",
      AUTH_TRUST_HOST: "true",
    },
  },
});

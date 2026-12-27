import { expect, type Page } from "@playwright/test";

export const PASSWORD = "correct horse 42 battery";

/**
 * Gives the browser page its own network address. The app limits registrations to 10 per hour per
 * address, and every test registers a user. The header only counts where nothing in front of the
 * app overwrites it, which is the case for the local test server and not on Vercel.
 */
export async function giveOwnAddress(page: Page) {
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${1 + Math.floor(Math.random() * 250)}`;
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": ip });
}

/** Goes through the first-time setup without entering anything, ending on the dashboard. */
export async function finishOnboarding(page: Page) {
  await page.waitForURL(/onboarding/);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Save & Continue" }).click();
  await page.waitForURL(/dashboard/);
}

/** Creates a new user and ends on the dashboard, signed in, with the first-time setup done. */
export async function registerUser(page: Page, tag: string) {
  await startRegistration(page, tag);
  await finishOnboarding(page);
}

/** Creates a new user and stops where the app sends them: the first-time setup. */
export async function startRegistration(page: Page, tag: string) {
  await giveOwnAddress(page);
  await page.goto("/register");
  await page.fill("#reg-name", `User ${tag}`);
  await page.fill("#reg-email", `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.fill("#reg-confirm", PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/onboarding/);
}

/** Enters a price in every manual price row of the calculator, one Save at a time. */
export async function priceEverything(page: Page, price: number) {
  const rows = page.locator("#advanced-settings li");
  const count = await rows.count();
  for (let i = 0; i < count; i++) {
    const row = rows.nth(i);
    await row.getByRole("spinbutton").fill(String(price + i * 10));
    await row.getByRole("button", { name: "Save" }).click();
    await expect(row.getByText("Your price was saved.")).toBeVisible();
  }
}

/**
 * Makes the Broadsword (T4.0) a clear opportunity in Martlock using only the player's own prices:
 * cheap materials and an expensive product. Ends on the calculator page.
 */
export async function seedBroadswordOpportunity(page: Page) {
  await page.goto("/crafting-calculator?item=MAIN_SWORD&tier=4&ench=0&qty=1");
  await page.getByRole("link", { name: "Advanced Settings" }).click();
  const rows = page.locator("#advanced-settings li");
  const count = await rows.count();
  for (let i = 0; i < count; i++) {
    const row = rows.nth(i);
    await row.getByRole("spinbutton").fill(i === count - 1 ? "200000" : "10");
    await row.getByRole("button", { name: "Save" }).click();
    await expect(row.getByText("Your price was saved.")).toBeVisible();
  }
}

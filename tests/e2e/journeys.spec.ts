import { expect, test, type Page } from "@playwright/test";
import { registerUser, seedBroadswordOpportunity } from "./helpers";

const shot = async (page: Page, name: string) => {
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png`, fullPage: true });
};

test.beforeEach(async ({ page }) => {
  await registerUser(page, "journey");
});

test("dashboard: welcome, preferred server, Focus and four quick actions", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: /^Welcome back, User/ })).toBeVisible();
  await expect(page.getByText("Preferred server")).toBeVisible();
  await expect(page.getByText("Available Focus", { exact: true })).toBeVisible();
  await expect(page.getByText("Estimated silver per Focus")).toBeVisible();
  await expect(page.getByText("Best crafting opportunity")).toBeVisible();
  await expect(page.getByText("Best refining opportunity")).toBeVisible();
  await shot(page, "d1-dashboard");

  const actions = page.getByRole("navigation", { name: "Quick actions" });
  const targets: [string, RegExp][] = [
    ["Start Crafting", /crafting-calculator/],
    ["Start Refining", /refining-calculator/],
    ["Find Best Focus Profit", /focus-optimizer/],
    ["Update Specs", /specializations/],
  ];
  for (const [label, url] of targets) {
    await page.goto("/dashboard");
    await actions.getByRole("link", { name: new RegExp(label) }).click();
    await expect(page, label).toHaveURL(url);
  }
});

test("compare Focus opportunities: dashboard, optimizer filters, and the detailed calculation", async ({ page }) => {
  await seedBroadswordOpportunity(page);

  // The dashboard names it as the best crafting opportunity and opens its calculation.
  await page.goto("/dashboard");
  const best = page.getByRole("link", { name: /Best crafting opportunity/ });
  await expect(best).toContainText("Broadsword");
  await shot(page, "d2-dashboard-best");

  await page.goto("/focus-optimizer");
  const card = page.getByRole("listitem").filter({ hasText: "Broadsword" }).first();
  await expect(card).toBeVisible();
  await expect(card).toContainText("Crafting");
  await expect(card).toContainText("Estimated profit");
  await expect(card).toContainText("Focus consumption");
  await expect(card).toContainText("Additional silver per Focus");
  await shot(page, "d3-optimizer");

  // Category, tier and city filters narrow the list.
  await page.getByLabel("Item category").selectOption("weapons/melee/sword");
  await page.getByRole("button", { name: "Find opportunities" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Broadsword" }).first()).toBeVisible();

  await page.getByLabel("Item category").selectOption("armor/plate/armors");
  await page.getByRole("button", { name: "Find opportunities" }).click();
  await expect(page.getByText("No opportunities to show")).toBeVisible();

  await page.goto("/focus-optimizer?group=weapons&tier=5");
  await expect(page.getByText("No opportunities to show")).toBeVisible();
  await page.goto("/focus-optimizer?activity=refining");
  await expect(page.getByText("No opportunities to show")).toBeVisible();

  // Straight into the full calculation.
  await page.goto("/focus-optimizer?activity=crafting&tier=4&ench=0");
  await page.getByRole("link", { name: /Open calculation for Broadsword/ }).first().click();
  await expect(page).toHaveURL(/crafting-calculator\?.*item=MAIN_SWORD/);
  await expect(page.getByText("Estimated Net Profit")).toBeVisible();
});

test("manual market prices: add, edit and remove on the Market Prices page", async ({ page }) => {
  await page.goto("/market-prices");
  await page.getByLabel("Item ID").fill("T4_BAG");
  await page.getByLabel("Sell price").fill("500");
  await page.getByRole("button", { name: "Add manual price" }).click();
  await expect(page.getByText("Manual prices saved.")).toBeVisible();
  await expect(page.locator("#manual-prices")).toContainText("500");
  await shot(page, "d4-manual-prices");

  await page.getByRole("link", { name: /^Edit manual prices for/ }).first().click();
  await expect(page.getByRole("button", { name: "Save changes" })).toBeVisible();
  await page.getByLabel("Sell price").fill("650");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Manual prices saved.")).toBeVisible();
  await expect(page.locator("#manual-prices")).toContainText("650");

  // An empty box removes that price.
  await page.getByRole("link", { name: /^Edit manual prices for/ }).first().click();
  await expect(page.getByRole("button", { name: "Save changes" })).toBeVisible();
  await expect(page.getByLabel("Sell price")).toHaveValue("650");
  await page.getByLabel("Sell price").fill("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Manual prices removed.")).toBeVisible();
});

test("keyboard only: reach the calculators and press Calculate without a mouse", async ({ page }) => {
  await page.goto("/crafting-calculator", { waitUntil: "networkidle" });
  await page.getByLabel("Search equipment by name").focus();
  await page.keyboard.type("broadsw");
  await expect(page.getByRole("button", { name: /^Broadsword/ })).toBeVisible();
  await page.keyboard.press("Tab"); // Clear search
  await page.keyboard.press("Tab"); // first result
  await page.keyboard.press("Enter");
  await expect(page.getByText("Selected:").locator("..")).toContainText("Broadsword");
  await page.getByRole("button", { name: "Calculate profit" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/item=MAIN_SWORD/);
});

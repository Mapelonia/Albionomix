import { expect, test, type Page } from "@playwright/test";
import { priceEverything, registerUser } from "./helpers";

const shot = async (page: Page, name: string) => {
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png`, fullPage: true });
};

test.beforeEach(async ({ page }) => {
  await registerUser(page, "calc");
});


test("crafting: basic steps are enough, advanced settings stay closed, manual prices give a profit", async ({ page }) => {
  await page.goto("/crafting-calculator");
  const advanced = page.locator("details#advanced-settings");
  await expect(advanced).not.toHaveAttribute("open", "");
  await expect(page.getByRole("button", { name: "Calculate profit" })).toBeEnabled();
  await shot(page, "c1-start");

  // Step 1 to 5 without touching Advanced Settings.
  await page.getByLabel("Search equipment by name").fill("broadsw");
  await page.getByRole("button", { name: /^Broadsword/ }).click();
  await page.getByLabel("Quantity").fill("3");
  await page.getByRole("button", { name: "Calculate profit" }).click();
  await expect(page).toHaveURL(/item=MAIN_SWORD/);
  await expect(page).toHaveURL(/qty=3/);
  await expect(advanced).not.toHaveAttribute("open", "");

  // No cached prices yet: a clear message, no invented profit.
  await expect(page.getByText("Profit cannot be calculated yet")).toBeVisible();
  await expect(page.getByText("Estimated Net Profit")).toHaveCount(0);
  await shot(page, "c2-missing");

  // The message links to Advanced Settings, which opens and lists the manual price rows.
  await page.getByRole("link", { name: "Advanced Settings" }).click();
  await expect(advanced).toHaveAttribute("open", "");
  await priceEverything(page, 100);

  await expect(page.getByText("Estimated Net Profit")).toBeVisible();
  for (const label of ["Additional Silver per Focus", "Total Focus Required", "Effective Material Cost"]) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
  await shot(page, "c3-results");

  // Secondary results are expandable and closed by default.
  const sections = ["Material Breakdown", "Resource Returns", "Station Fees", "Marketplace Taxes", "Focus vs. No Focus"];
  for (const name of sections) await expect(page.locator("summary", { hasText: name })).toBeVisible();
  const taxes = page.locator("details", { has: page.locator("summary", { hasText: "Marketplace Taxes" }) });
  await expect(taxes).not.toHaveAttribute("open", "");
  await taxes.locator("summary").click();
  await expect(taxes.getByText("Sales tax (4%)")).toBeVisible();
  await shot(page, "c4-expanded");

  // Remembered: opening the calculator without an address brings the last calculation back.
  await page.goto("/crafting-calculator");
  await expect(page.getByText("Selected:").locator("..")).toContainText("Broadsword");
  await expect(page.getByText("Showing your last calculation")).toBeVisible();
  await expect(page.getByLabel("Quantity")).toHaveValue("3");

  // Reset to defaults forgets the selection but keeps manual prices.
  await page.getByRole("button", { name: "Reset to defaults" }).click();
  await expect(page).toHaveURL(/\/crafting-calculator$/);
  await expect(page.getByText("No item selected")).toBeVisible();
  await page.getByLabel("Search equipment by name").fill("broadsw");
  await page.getByRole("button", { name: /^Broadsword/ }).click();
  await page.getByRole("button", { name: "Calculate profit" }).click();
  await expect(page.getByText("Estimated Net Profit")).toBeVisible();
});

test("crafting: invalid quantity and unknown items are explained, nothing is invented", async ({ page }) => {
  await page.goto("/crafting-calculator");
  await page.getByLabel("Search equipment by name").fill("broadsw");
  await page.getByRole("button", { name: /^Broadsword/ }).click();
  await page.getByLabel("Quantity").fill("0");
  await page.getByRole("button", { name: "Calculate profit" }).click();
  await expect(page.getByText(/Quantity must be between 1 and 100,000/)).toBeVisible();
  await expect(page).toHaveURL(/\/crafting-calculator$/);

  await page.goto("/crafting-calculator?item=MAIN_SWORD&qty=abc");
  await expect(page.getByText("Check your entries")).toBeVisible();
  await expect(page.getByText("Estimated Net Profit")).toHaveCount(0);

  await page.goto("/crafting-calculator?item=NOT_AN_ITEM");
  await expect(page.getByText(/not available in the calculator/)).toBeVisible();
});

test("refining: choose a resource, calculate with Focus off, remember and reset", async ({ page }) => {
  await page.goto("/refining-calculator");
  await expect(page.locator("details#advanced-settings")).not.toHaveAttribute("open", "");
  await page.getByRole("button", { name: /^Ore/ }).click();
  await expect(page.getByRole("button", { name: /^Ore/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Tier").selectOption("5");
  await page.getByLabel("Units to make").fill("20");
  await page.getByRole("switch").click();
  await shot(page, "r1-form");
  await page.getByRole("button", { name: "Calculate profit" }).click();
  await expect(page).toHaveURL(/line=ore/);
  await expect(page).toHaveURL(/focus=0/);
  await expect(page.getByText("Profit cannot be calculated yet")).toBeVisible();

  await page.getByRole("link", { name: "Advanced Settings" }).click();
  await priceEverything(page, 200);
  await expect(page.getByText("Estimated Net Profit")).toBeVisible();
  await expect(page.getByText("Focus is off").first()).toBeVisible();
  await shot(page, "r2-results");

  await page.goto("/refining-calculator");
  await expect(page.getByRole("button", { name: /^Ore/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Showing your last calculation")).toBeVisible();

  await page.getByRole("button", { name: "Reset to defaults" }).click();
  await expect(page.getByRole("button", { name: /^Ore/ })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("Showing your last calculation")).toHaveCount(0);
});

import { expect, test, type Page } from "@playwright/test";
import { registerUser } from "./helpers";

const shot = async (page: Page, name: string) => {
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` });
};

test.beforeEach(async ({ page }) => {
  await registerUser(page, "calc");
});

test("browse categories with breadcrumbs, choose an item and calculate", async ({ page }) => {
  await page.goto("/crafting-calculator");
  const crumbs = page.getByRole("navigation", { name: "Equipment categories" });
  await page.getByRole("button", { name: "Calculate profit" }).click();
  await expect(page.getByText("Choose an item first.")).toBeVisible();
  await shot(page, "01-root");

  await page.getByRole("button", { name: /^Armor/ }).click();
  await page.getByRole("button", { name: /^Cloth/ }).click();
  await expect(crumbs.getByRole("button", { name: "Armor" })).toBeVisible();
  await shot(page, "02-cloth");
  await page.getByRole("button", { name: /^Robes/ }).click();
  await expect(crumbs.locator('[aria-current="page"]')).toHaveText("Robes");
  await shot(page, "03-robes");

  // Going back up through the breadcrumbs.
  await crumbs.getByRole("button", { name: "Cloth" }).click();
  await expect(crumbs.locator('[aria-current="page"]')).toHaveText("Cloth");
  await crumbs.getByRole("button", { name: "Equipment" }).click();
  await expect(page.getByRole("button", { name: /^Weapons/ })).toBeVisible();

  await page.getByRole("button", { name: /^Weapons/ }).click();
  await page.getByRole("button", { name: /^Melee Weapons/ }).click();
  await page.getByRole("button", { name: /^Swords/ }).click();
  const broadsword = page.getByRole("button", { name: /^Broadsword/ });
  await broadsword.click();
  await expect(broadsword).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Selected:").locator("..")).toContainText("Broadsword");
  await shot(page, "04-swords-selected");

  await page.getByLabel("Tier").selectOption("5");
  await page.getByRole("button", { name: "Calculate profit" }).click();
  await expect(page).toHaveURL(/item=MAIN_SWORD/);
  await expect(page).toHaveURL(/tier=5/);
  // The picker reopens on the item's own category.
  await expect(crumbs.locator('[aria-current="page"]')).toHaveText("Swords");
  await shot(page, "05-after-calculate");
});

test("search shows tier and category, selecting a result updates the breadcrumbs", async ({ page }) => {
  await page.goto("/crafting-calculator");
  const search = page.getByLabel("Search equipment by name");
  await search.fill("broadsw");
  const result = page.getByRole("button", { name: /^Broadsword/ });
  await expect(result).toBeVisible();
  await expect(result).toContainText("T4.0");
  await expect(result).toContainText("Swords");
  await shot(page, "06-search");

  await result.click();
  await expect(search).toHaveValue("");
  const crumbs = page.getByRole("navigation", { name: "Equipment categories" });
  await expect(crumbs.locator('[aria-current="page"]')).toHaveText("Swords");
  await expect(crumbs.getByRole("button", { name: "Melee Weapons" })).toBeVisible();

  await search.fill("zzzzqq");
  await expect(page.getByText(/No equipment matches/)).toBeVisible();
  await shot(page, "07-empty");
  await search.press("Escape");
  await expect(search).toHaveValue("");
});

test("a missing item picture falls back to an icon", async ({ page }) => {
  await page.route("https://render.albiononline.com/**", (route) => route.abort());
  await page.goto("/crafting-calculator");
  await page.getByRole("button", { name: /^Armor/ }).click();
  await expect(page.getByRole("button", { name: /^Cloth/ })).toBeVisible();
  await expect(page.locator('img[src*="render.albiononline.com"]')).toHaveCount(0);
});

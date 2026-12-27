import { expect, test, type Browser, type Page } from "@playwright/test";
import { registerUser } from "./helpers";

const shot = async (page: Page, name: string) => {
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png`, fullPage: true });
};

const register = registerUser;

const MAGE = "#level-CRAFT_CLOTH_ARMORS_SET3";
const MASTERY = "#level-CRAFT_CLOTH_ARMORS";

async function openRobes(page: Page) {
  await page.getByRole("button", { name: /^Armor/ }).click();
  await page.getByRole("button", { name: /^Cloth/ }).click();
  await page.getByRole("button", { name: /^Robes/ }).click();
}

test("crafting: browse the equipment categories, edit several levels, save, and keep them", async ({ page }) => {
  await register(page, "a");
  await page.goto("/specializations");
  const crumbs = page.getByRole("navigation", { name: "Equipment categories" });
  for (const name of ["Armor", "Weapons", "Other Equipment", "Consumables"]) {
    await expect(page.getByRole("button", { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  await shot(page, "s1-root");

  await openRobes(page);
  await expect(crumbs.locator('[aria-current="page"]')).toHaveText("Robes");
  await expect(page.locator(MAGE)).toBeVisible();
  await expect(page.locator(MASTERY)).toBeVisible();
  await expect(page.locator(MAGE)).toHaveValue("0");

  // Several edits at once, with unsaved markers on the card and the tab.
  await page.locator(MAGE).fill("50");
  await page.locator(MASTERY).fill("20");
  await expect(page.getByText("Unsaved change (saved: 0)").first()).toBeVisible();
  await expect(page.getByRole("tab", { name: /Crafting/ })).toContainText("2");
  await expect(page.getByText("2 unsaved changes.")).toBeVisible();
  await shot(page, "s2-edited");

  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved 2 levels.")).toBeVisible();
  await expect(page.getByRole("tab", { name: /Crafting/ })).not.toContainText("unsaved");
  await shot(page, "s3-saved");

  // Back at the account level: the levels are really stored.
  await page.reload();
  await openRobes(page);
  await expect(page.locator(MAGE)).toHaveValue("50");
  await expect(page.locator(MASTERY)).toHaveValue("20");
  await expect(page.getByText("Saved: level 50")).toBeVisible();
});

test("crafting: undo, clear, step buttons and validation", async ({ page }) => {
  await register(page, "b");
  await page.goto("/specializations");
  await openRobes(page);
  const mage = page.locator(MAGE);

  await mage.fill("30");
  await page.getByRole("button", { name: "Increase Mage Robe" }).click();
  await expect(mage).toHaveValue("31");
  await page.getByRole("button", { name: "Undo changes to Mage Robe" }).click();
  await expect(mage).toHaveValue("0");
  await page.getByRole("button", { name: "Save changes" }).isDisabled();

  await mage.fill("40");
  await page.getByRole("button", { name: "Set Mage Robe to 0" }).click();
  await expect(mage).toHaveValue("0");

  // Over the limit from the game data: explained, and saving is blocked.
  await mage.fill("150");
  await expect(page.getByText("Use a whole number from 0 to 100")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save changes" })).toBeDisabled();
  await expect(page.getByText(/1 level is not a whole number within its maximum/)).toBeVisible();
  await page.getByRole("button", { name: "Discard changes" }).click();
  await expect(mage).toHaveValue("0");

  // Setting many at once.
  await page.getByLabel("Set all shown to").fill("10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(mage).toHaveValue("10");
  await expect(page.locator(MASTERY)).toHaveValue("10");
});

test("crafting: search across categories and open the category of a result", async ({ page }) => {
  await register(page, "c");
  await page.goto("/specializations");
  const search = page.getByLabel("Search crafting specializations");
  await search.fill("mage rob");
  const card = page.locator("li", { has: page.locator(MAGE) });
  await expect(card).toContainText("Armor > Cloth > Robes");
  await shot(page, "s4-search");
  await card.getByRole("button", { name: "Open category" }).click();
  await expect(search).toHaveValue("");
  await expect(page.getByRole("navigation", { name: "Equipment categories" }).locator('[aria-current="page"]')).toHaveText("Robes");

  await search.fill("zzzzqq");
  await expect(page.getByText(/No specialization matches/)).toBeVisible();
});

test("unsaved changes are protected when leaving", async ({ page }) => {
  await register(page, "d");
  await page.goto("/specializations");
  await openRobes(page);
  await page.locator(MAGE).fill("5");

  await page.getByRole("link", { name: "Dashboard" }).first().click();
  await expect(page.getByRole("dialog")).toContainText("Leave without saving?");
  await expect(page).toHaveURL(/specializations/);
  await shot(page, "s5-leave");
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.locator(MAGE)).toHaveValue("5");

  await page.getByRole("link", { name: "Dashboard" }).first().click();
  await page.getByRole("button", { name: "Discard and leave" }).click();
  await expect(page).toHaveURL(/dashboard/);
});

test("refining: five resources, tier cards, saved levels", async ({ page }) => {
  await register(page, "e");
  await page.goto("/specializations");
  await page.getByRole("tab", { name: /Refining/ }).click();
  for (const name of ["Ore", "Fiber", "Hide", "Wood", "Stone"]) {
    await expect(page.getByRole("button", { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  await page.getByRole("button", { name: /^Ore/ }).click();
  const t5 = page.locator("#level-CRAFT_REFINE_ORE_T5");
  await expect(t5).toBeVisible();
  await t5.fill("30");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved 1 level.")).toBeVisible();
  await shot(page, "s6-refining");

  await page.reload();
  await page.getByRole("tab", { name: /Refining/ }).click();
  await page.getByRole("button", { name: /^Ore/ }).click();
  await expect(page.locator("#level-CRAFT_REFINE_ORE_T5")).toHaveValue("30");
});

async function otherUser(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await register(page, "other");
  return { context, page };
}

test("a user never sees or changes another user's levels", async ({ page, browser }) => {
  await register(page, "owner");
  await page.goto("/specializations");
  await openRobes(page);
  await page.locator(MAGE).fill("77");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved 1 level.")).toBeVisible();

  const { context, page: other } = await otherUser(browser);
  await other.goto("/specializations");
  await openRobes(other);
  await expect(other.locator(MAGE)).toHaveValue("0");
  await other.locator(MAGE).fill("5");
  await other.getByRole("button", { name: "Save changes" }).click();
  await expect(other.getByText("Saved 1 level.")).toBeVisible();
  await context.close();

  // The first user's level is untouched.
  await page.reload();
  await openRobes(page);
  await expect(page.locator(MAGE)).toHaveValue("77");
});

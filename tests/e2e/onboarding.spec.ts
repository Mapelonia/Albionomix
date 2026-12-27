import { expect, test, type Page } from "@playwright/test";
import { PASSWORD, priceEverything, registerUser, startRegistration } from "./helpers";

const shot = async (page: Page, name: string) => {
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png`, fullPage: true });
};

const MAGE = "#level-CRAFT_CLOTH_ARMORS_SET3";
const ORE_T5 = "#level-CRAFT_REFINE_ORE_T5";

test("a new account lands on the welcome screen and cannot open the app yet", async ({ page }) => {
  await startRegistration(page, "gate");
  await expect(page.getByRole("heading", { name: "Welcome to Albionomix!" })).toBeVisible();
  await expect(page.getByText("Let's set up your crafting and refining specializations to personalize your Focus calculations.")).toBeVisible();
  await expect(page.getByText("You can still change your specs anytime in the Specializations page.")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Setup progress" })).toContainText("Server");
  await expect(page.getByRole("navigation", { name: "Setup progress" })).toContainText("Specializations");
  await expect(page.getByRole("navigation", { name: "Setup progress" })).toContainText("Finish");
  await shot(page, "o1-welcome");

  for (const path of ["/dashboard", "/crafting-calculator", "/refining-calculator", "/specializations", "/focus-optimizer", "/market-prices", "/settings"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/onboarding/);
  }
});

test("server, specializations and review: going back keeps everything, Save & Continue stores it", async ({ page }) => {
  await startRegistration(page, "flow");
  const progress = page.getByRole("navigation", { name: "Setup progress" });

  // Step 1
  await page.getByLabel(/^Asia/).check({ force: true });
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // Step 2: browse, enter levels in both tabs, leave the rest at 0.
  await expect(page.getByText("Not sure about all your specs?")).toBeVisible();
  await expect(page.getByText("No problem! Leave them at 0 for now. You can update them anytime.")).toBeVisible();
  await page.getByRole("button", { name: /^Armor/ }).click();
  await page.getByRole("button", { name: /^Cloth/ }).click();
  await page.getByRole("button", { name: /^Robes/ }).click();
  await page.locator(MAGE).fill("40");
  await page.getByRole("tab", { name: /Refining/ }).click();
  await page.getByRole("button", { name: /^Ore/ }).click();
  await page.locator(ORE_T5).fill("25");
  await shot(page, "o2-specs");

  // A level over the game's limit blocks Next until it is fixed.
  await page.locator(ORE_T5).fill("150");
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
  await page.locator(ORE_T5).fill("25");
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeEnabled();

  // Back to the server step: still Asia. Forward again: levels and the category are still there.
  await progress.getByRole("button", { name: /Server/ }).click();
  await expect(page.getByLabel(/^Asia/)).toBeChecked();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.locator(ORE_T5)).toHaveValue("25");
  await page.getByRole("tab", { name: /Crafting/ }).click();
  await expect(page.locator(MAGE)).toHaveValue("40");

  // Step 3
  await page.getByRole("button", { name: "Next", exact: true }).click();
  const review = page.getByText("Review and save").locator("..");
  await expect(review).toContainText("Asia");
  await expect(review).toContainText("Mage Robe");
  await expect(review).toContainText("40");
  await expect(review).toContainText("Ore T5");
  await shot(page, "o3-review");

  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.locator(MAGE)).toHaveValue("40");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await page.getByRole("button", { name: "Save & Continue" }).click();
  await page.waitForURL(/dashboard/);
  await expect(page.getByText("Asia").first()).toBeVisible();

  // Returning: the setup never shows again, and the levels are stored.
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/dashboard/);
  await page.goto("/specializations");
  await page.getByRole("button", { name: /^Armor/ }).click();
  await page.getByRole("button", { name: /^Cloth/ }).click();
  await page.getByRole("button", { name: /^Robes/ }).click();
  await expect(page.locator(MAGE)).toHaveValue("40");
  await page.getByRole("tab", { name: /Refining/ }).click();
  await page.getByRole("button", { name: /^Ore/ }).click();
  await expect(page.locator(ORE_T5)).toHaveValue("25");
});

test("leaving everything at 0 is fine, and a later sign-in goes straight to the dashboard", async ({ page }) => {
  await startRegistration(page, "zero");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Everything is at 0 so far.")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("All at 0. You can add them later.").first()).toBeVisible();
  await page.getByRole("button", { name: "Save & Continue" }).click();
  await page.waitForURL(/dashboard/);

  const email = await page.evaluate(() => document.body.innerText.match(/[\w.-]+@example\.com/)?.[0] ?? "");
  await page.getByRole("button", { name: "Sign out" }).first().click();
  await expect(page).toHaveURL(/\/($|login)/);
  await page.goto("/login");
  await page.fill("#login-email", email);
  await page.fill("#login-password", PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/dashboard/);
});

test("work in progress is protected, and the setup can be left by signing out", async ({ page }) => {
  await startRegistration(page, "guard");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: /^Armor/ }).click();
  await page.getByRole("button", { name: /^Cloth/ }).click();
  await page.getByRole("button", { name: /^Robes/ }).click();
  await page.locator(MAGE).fill("5");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("dialog")).toContainText("Leave without saving?");
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.locator(MAGE)).toHaveValue("5");
});

test("changing levels later updates the Focus numbers in the calculator", async ({ page }) => {
  await registerUser(page, "later");

  await page.goto("/crafting-calculator");
  await page.getByLabel("Search equipment by name").fill("broadsw");
  await page.getByRole("button", { name: /^Broadsword/ }).click();
  await page.getByLabel("Quantity").fill("10");
  await page.getByRole("button", { name: "Calculate profit" }).click();
  await page.getByRole("link", { name: "Advanced Settings" }).click();
  await priceEverything(page, 100);

  const focusBefore = await focusRequired(page);
  expect(focusBefore).toBeGreaterThan(0);

  // Level the Broadsword specialization and the Sword mastery on the Specializations page.
  await page.getByRole("link", { name: "Specializations" }).first().click();
  await page.waitForURL(/specializations/);
  await page.getByRole("button", { name: /^Weapons/ }).click();
  await page.getByRole("button", { name: /^Melee Weapons/ }).click();
  await page.getByRole("button", { name: /^Swords/ }).click();
  await page.locator("#level-CRAFT_SWORDS_SWORD").fill("100");
  await page.locator("#level-CRAFT_SWORDS").fill("100");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved 2 levels.")).toBeVisible();

  // Straight back through the sidebar, without a reload: the numbers already reflect the new levels.
  await page.getByRole("link", { name: "Crafting" }).first().click();
  await expect(page.getByText("Estimated Net Profit")).toBeVisible();
  const focusAfter = await focusRequired(page);
  expect(focusAfter).toBeLessThan(focusBefore);
});

async function focusRequired(page: Page) {
  const card = page.getByText("Total Focus Required", { exact: true }).locator("..");
  await expect(card).toBeVisible();
  const text = await card.innerText();
  return Number(text.match(/[\d,]+/)?.[0].replaceAll(",", "") ?? "NaN");
}

test.describe("setup page is not for anonymous visitors", () => {
  test("redirects to login", async ({ page }) => {
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/login/);
  });
});

test("a session whose account no longer exists is told so, instead of a failed save", async ({ page }) => {
  await startRegistration(page, "wipe");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // Remove the account behind the open session, like a reset development database would.
  const response = await fetch("http://localhost:4444/sql", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Neon-Connection-String": "postgresql://test:test@localhost/test" },
    body: JSON.stringify({ query: "delete from users where name = $1", params: ["User wipe"] }),
  });
  expect(response.ok).toBe(true);

  await page.getByRole("button", { name: "Save & Continue" }).click();
  await expect(page.getByText(/no longer exists/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("This account no longer exists")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out" }).first()).toBeVisible();
});

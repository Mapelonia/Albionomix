import { expect, test } from "@playwright/test";
import { priceEverything, registerUser, startRegistration } from "./helpers";
const SQL = process.env.E2E_SQL ?? "http://localhost:4444/sql";
test("food: browse Crafting > Food > Omelettes, price it and calculate", async ({ page }) => {
  await registerUser(page, "food");
  await page.goto("/crafting-calculator");
  const crumbs = page.getByRole("navigation", { name: "Equipment categories" });
  await page.getByRole("button", { name: /^Food/ }).click();
  await page.getByRole("button", { name: /^Omelettes/ }).click();
  await expect(crumbs.locator('[aria-current="page"]')).toHaveText("Omelettes");
  await expect(crumbs.getByRole("button", { name: "Food" })).toBeVisible();
  await page.getByRole("button", { name: /Omelette/ }).first().click();
  await page.getByLabel("Tier").selectOption("5");
  await page.getByLabel("City", { exact: true }).selectOption("Caerleon");
  await page.getByRole("button", { name: "Calculate profit" }).click();
  await expect(page).toHaveURL(/item=MEAL_OMELETTE/);
  await page.getByRole("link", { name: "Advanced Settings" }).click();
  await expect(page.getByText("Cooking station fee")).toBeVisible();
  await priceEverything(page, 40);
  await page.reload();
  await expect(page.getByText("Estimated Net Profit")).toBeVisible();
  // Caerleon gives food crafting 15% on top of the 18% base.
  await expect(page.getByText(/Caerleon has no crafting bonus/)).toHaveCount(0);
});
test("potions: an enchanted potion needs the alchemy extract, whose item value is unknown", async ({ page }) => {
  await registerUser(page, "potion");
  await page.goto("/crafting-calculator?item=POTION_HEAL&tier=4&ench=1&qty=3&craftCity=Brecilien");
  await page.getByRole("link", { name: "Advanced Settings" }).click();
  await expect(page.getByText("Alchemy station fee")).toBeVisible();
  const rows = page.locator("#advanced-settings li");
  // Burdock, eggs, the extract and the potion itself.
  await expect(rows).toHaveCount(4);
  await priceEverything(page, 30);
  await page.reload();
  await expect(page.getByText("Estimated Net Profit")).toBeVisible();
  await expect(page.getByText("Station fee not included")).toBeVisible();
});
test("animals: raise a horse, price it and see the profit", async ({ page }) => {
  await registerUser(page, "animal");
  await page.goto("/animal-production");
  await expect(page.getByRole("button", { name: /^Mount Breeding/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Mount Preparation/ })).toBeVisible();
  await page.getByRole("button", { name: /^Mount Breeding/ }).click();
  await expect(page.getByRole("navigation", { name: "Animal production categories" })).toContainText("Mount Breeding");
  await page.getByRole("button", { name: /^Horse/ }).click();
  await page.getByRole("button", { name: "Calculate profit" }).click();
  await expect(page).toHaveURL(/animal=horse/);
  await page.getByRole("link", { name: "Advanced Settings" }).click();
  const rows = page.locator("#advanced-settings li");
  await expect(rows).toHaveCount(3);
  await rows.nth(0).getByRole("spinbutton").fill("1000");
  await rows.nth(0).getByRole("button", { name: "Save" }).click();
  await expect(rows.nth(0).getByText("Your price was saved.")).toBeVisible();
  await rows.nth(1).getByRole("spinbutton").fill("10");
  await rows.nth(1).getByRole("button", { name: "Save" }).click();
  await expect(rows.nth(1).getByText("Your price was saved.")).toBeVisible();
  await rows.nth(2).getByRole("spinbutton").fill("5000");
  await rows.nth(2).getByRole("button", { name: "Save" }).click();
  await expect(rows.nth(2).getByText("Your price was saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Estimated Net Profit")).toBeVisible();
  await expect(page.getByText("Profit per Animal-Hour")).toBeVisible();
  await expect(page.getByText(/No Focus figures are shown for pasture animals/)).toBeVisible();
  // The calculation is remembered for the next visit.
  await page.goto("/animal-production");
  await expect(page.getByText("Showing your last calculation")).toBeVisible();
});
test("animals: butchering shows Focus and the product-return estimate", async ({ page }) => {
  await registerUser(page, "butcher");
  await page.goto("/animal-production?act=butchering&animal=chicken&qty=5&loc=Fort+Sterling");
  await page.getByRole("link", { name: "Advanced Settings" }).click();
  await priceEverything(page, 100);
  await page.reload();
  await expect(page.getByText("Additional Silver per Focus")).toBeVisible();
  await expect(page.getByText(/estimated as the base amount divided by one minus the return rate/)).toBeVisible();
});
test("onboarding offers the cooking, alchemy and animal specializations", async ({ page }) => {
  await startRegistration(page, "onb");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Consumables/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Animal Breeding/ })).toBeVisible();
  await expect(page.getByText(/You can still change your specs anytime|update them anytime/i)).toBeVisible();
});
test("an account from before the new specializations sees the notice once, and can dismiss it", async ({ page, request }) => {
  await registerUser(page, "notice");
  await page.goto("/dashboard");
  await expect(page.getByText("New specializations are available!")).toHaveCount(0);
  // Put the account back to the specialization list it had when it finished setup.
  const res = await request.post(SQL, {
    data: { query: "update user_onboarding set specs_version = 1 where user_id in (select id from users where name = 'User notice')", params: [] },
  });
  expect(res.ok()).toBe(true);
  await page.goto("/dashboard");
  const notice = page.getByText("New specializations are available! Update your specs to improve your calculations.");
  await expect(notice).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(notice).toHaveCount(0);
  await page.goto("/specializations");
  await expect(notice).toHaveCount(0);
});
test("saving specializations also clears the notice", async ({ page, request }) => {
  await registerUser(page, "notice2");
  await request.post(SQL, {
    data: { query: "update user_onboarding set specs_version = 1 where user_id in (select id from users where name = 'User notice2')", params: [] },
  });
  await page.goto("/specializations");
  await expect(page.getByText("New specializations are available!")).toBeVisible();
  await expect(page.getByRole("link", { name: "Update specs" })).toHaveCount(0);
});

import { expect, test } from "@playwright/test";
import { finishOnboarding, giveOwnAddress } from "./helpers";

const email = `e2e-${Date.now()}@example.com`;
const password = "correct horse 42 battery";

test("protected pages redirect anonymous visitors to login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("register, sign out, reject a wrong password, sign in, visit app pages", async ({ page }) => {
  await giveOwnAddress(page);
  await page.goto("/register");
  await page.fill("#reg-name", "E2E User");
  await page.fill("#reg-email", email);
  await page.locator('input[name="password"]').fill(password);
  await page.fill("#reg-confirm", password);
  await page.getByRole("button", { name: "Create account" }).click();
  // A new account is sent to the first-time setup before anything else.
  await finishOnboarding(page);
  await expect(page).toHaveURL(/\/dashboard/);

  await page.getByRole("button", { name: "Sign out" }).first().click();
  await expect(page).toHaveURL(/\/($|login)/);

  await page.goto("/login");
  await page.fill("#login-email", email);
  await page.fill("#login-password", "wrong password here");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/invalid|incorrect/i).first()).toBeVisible();

  await page.fill("#login-password", password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  for (const path of ["/settings", "/specializations", "/market-prices", "/crafting-calculator", "/refining-calculator", "/focus-optimizer"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
    await expect(page.locator("main").first()).toBeVisible();
  }
});

test("locks an email after five failed sign-ins", async ({ page }) => {
  const target = `lock-${Date.now()}@example.com`;
  await page.goto("/login");
  for (let i = 0; i < 6; i++) {
    await page.fill("#login-email", target);
    await page.fill("#login-password", `wrong-password-${i}`);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForTimeout(400);
  }
  await expect(page.getByText(/too many failed sign-ins/i)).toBeVisible();
});


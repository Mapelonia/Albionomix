import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { registerUser, seedBroadswordOpportunity } from "./helpers";

/**
 * Whole-app checks that run on every page at phone, tablet and desktop widths: no sideways
 * scrolling, usable touch targets, and no serious accessibility violations reported by axe.
 */
const PAGES = [
  "/dashboard",
  "/crafting-calculator?item=MAIN_SWORD&qty=2",
  "/refining-calculator?line=ore&tier=5&qty=10",
  "/focus-optimizer",
  "/specializations",
  "/market-prices",
  "/settings",
];
const VIEWPORTS = { mobile: { width: 390, height: 844 }, tablet: { width: 820, height: 1100 }, desktop: { width: 1440, height: 900 } };

test.beforeEach(async ({ page }) => {
  await registerUser(page, "audit");
  // Real results make the pages worth checking: opportunities on the dashboard and optimizer, a calculation with its manual prices.
  await seedBroadswordOpportunity(page);
});

async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: "networkidle" });
  // Open the closed sections so their controls are checked too.
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
}

for (const [name, size] of Object.entries(VIEWPORTS)) {
  test(`${name}: no horizontal overflow on any page`, async ({ page }) => {
    await page.setViewportSize(size);
    const overflowing: string[] = [];
    for (const path of PAGES) {
      await open(page, path);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (extra > 0) overflowing.push(`${path} +${extra}px`);
    }
    expect(overflowing).toEqual([]);
  });
}

test("mobile: controls are big enough to tap", async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.mobile);
  const small: string[] = [];
  for (const path of PAGES) {
    await open(page, path);
    const found = await page.evaluate(() => {
      const out: string[] = [];
      const els = document.querySelectorAll<HTMLElement>("button, a[href], input:not([type=hidden]), select, textarea, summary, [role=tab], [role=switch]");
      for (const el of els) {
        const style = getComputedStyle(el);
        if (style.visibility === "hidden" || style.display === "none" || el.closest("[hidden]") || el.closest(".sr-only")) continue;
        if (el.matches("input.sr-only, [class*='sr-only']")) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        // Links inside a sentence are exempt, like in the WCAG target size rule.
        const inline = el.tagName === "A" && style.display === "inline" && el.closest("p, li, span, dd");
        if (inline) continue;
        if (el.id === "next-logo" || el.closest("nextjs-portal")) continue;
        // A switch has a larger invisible hit area and a label. Radios and checkboxes are tapped through their label card.
        if (el.getAttribute("role") === "switch" || r.width <= 2 || r.height <= 2) continue;
        if (el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox") && el.closest("label")) continue;
        // 24px is the WCAG 2.2 minimum. Comfortable targets are 36px or more.
        if (r.height < 32 || r.width < 24) out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      return out;
    });
    for (const f of found) small.push(`${path.split("?")[0]}: ${f}`);
  }
  expect(small, small.join("\n")).toEqual([]);
});

for (const viewport of ["mobile", "desktop"] as const) {
  test(`${viewport}: no serious accessibility violations (axe, WCAG 2.2 AA)`, async ({ page }) => {
    await page.setViewportSize(VIEWPORTS[viewport]);
    const report: string[] = [];
    for (const path of PAGES) {
      await open(page, path);
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        // The Next.js development overlay is not part of the app.
        .exclude("nextjs-portal")
        .analyze();
      for (const v of result.violations) {
        report.push(`${path.split("?")[0]} [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target?.join(" ")} ${v.nodes[0]?.failureSummary?.split("\n")[1] ?? ""}`);
      }
    }
    expect(report, report.join("\n")).toEqual([]);
  });
}

test("keyboard: the first tab stop is the skip link, and focus is always visible", async ({ page }) => {
  await page.goto("/dashboard");
  await page.keyboard.press("Tab");
  const first = page.locator(":focus");
  await expect(first).toHaveText("Skip to content");
  await expect(first).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();

  // Walk through the sidebar and check that every stop draws a focus ring.
  await page.goto("/dashboard");
  const missing: string[] = [];
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      const ring = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0;
      const shadow = s.boxShadow !== "none" && s.boxShadow !== "";
      return { ok: ring || shadow, label: (el.getAttribute("aria-label") ?? el.textContent ?? el.tagName).trim().slice(0, 30) };
    });
    if (info && !info.ok) missing.push(info.label);
  }
  expect(missing).toEqual([]);
});

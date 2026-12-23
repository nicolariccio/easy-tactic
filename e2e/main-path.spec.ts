// Runs on the built app (needs data/raw: npm run data:fetch). It does not rely
// on which texts have been reviewed.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function checkScreen(page: Page) {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width, "no horizontal scrolling").toBeLessThanOrEqual(360);
  await expect(page.getByRole("contentinfo")).toContainText("StatsBomb");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
}

async function toBoard(page: Page) {
  await page.getByRole("link", { name: /Argentina – Francia/ }).tap();
  await page.getByRole("link", { name: /^Argentina/ }).tap();
  await page.getByRole("link", { name: "Momenti chiave" }).tap();
  await page.getByRole("link", { name: /Gol di Ángel Di María/ }).tap();
  await expect(page.locator(".pitch")).toBeVisible();
}

test("from the match list to the board", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("./");
  await page.getByRole("searchbox").fill("francia");
  await checkScreen(page);
  await page.getByRole("link", { name: /Argentina – Francia/ }).tap();
  await expect(page.getByRole("heading", { name: "Scegli la squadra" })).toBeFocused();
  await checkScreen(page);
  await page.getByRole("link", { name: /^Argentina/ }).tap();
  await expect(page.getByRole("heading", { name: "Punto debole" })).toBeVisible();
  await checkScreen(page);
  await page.getByRole("button", { name: "Mister" }).tap();
  await page.getByRole("link", { name: "Momenti chiave" }).tap();
  await expect(page.locator(".moment")).toHaveCount(8);
  await checkScreen(page);

  await page.getByRole("link", { name: /Gol di Ángel Di María/ }).tap();
  await expect(page).toHaveTitle(/Di María/);
  await checkScreen(page);
  const step = page.locator(".step");
  await expect(step).toHaveText("1/10");
  await page.getByRole("button", { name: "Passo avanti" }).tap();
  await expect(step).toHaveText("2/10");
  await page.getByRole("button", { name: "Play" }).tap();
  await expect(page.locator(".pitch .estimated").first()).toBeVisible();
  await page.getByRole("button", { name: "Pausa" }).tap();
  await page.getByRole("button", { name: /Cambia lato: Francia/ }).tap();
  await expect(page.getByRole("button", { name: /Cambia lato: Argentina/ })).toBeVisible();

  expect(errors).toEqual([]);
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("play moves between recorded instants only", async ({ page }) => {
    await page.goto("./");
    await toBoard(page);
    await page.getByRole("button", { name: "Play" }).tap();
    await expect(page.locator(".step")).toHaveText("3/10", { timeout: 6000 });
    await expect(page.locator(".pitch .estimated")).toHaveCount(0);
  });
});

test("opens offline after the first visit", async ({ page, context }) => {
  await page.goto("./");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }));
    }
  });
  await context.setOffline(true);
  await page.reload();
  await toBoard(page);
});

import { expect, test, type Browser, type Page } from "@playwright/test";

const PASSWORD = "demo1234"; // seed test credential (prisma/seed/index.ts)

async function login(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
}

async function secondUser(browser: Browser, email: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, email);
  return { context, page };
}

test.describe("miniature dealership", () => {
  test("Flow 11 — the miniature replays yesterday at Nantes and acts out a colleague's click live", async ({ page, browser }) => {
    test.setTimeout(180_000);
    await login(page, "service.manager.nantes@dms.test");

    // Replay: the last finished day, with the site's staff on stage and the cars in the lots.
    await page.getByTestId("nav-miniature").click();
    await expect(page).toHaveURL(/\/miniature$/);
    const model = page.getByTestId("miniature");
    await expect(model).toBeVisible();
    expect(await page.getByTestId("miniature-day").locator("option").count()).toBeGreaterThan(1);
    await expect(page.locator('[data-testid^="figure-technician-"]').first()).toBeAttached();
    await expect(page.locator('[data-testid^="figure-service_advisor-"]')).toHaveCount(1);
    await expect(page.getByTestId("miniature-stage-clock")).toBeVisible();
    await expect(page.getByTestId("miniature-counter-cashIn")).toBeVisible();

    // At 60× the day plays in seconds: the ticker fills with what the DMS recorded that day.
    await page.getByTestId("miniature-speed-60").click();
    const scenes = page.getByTestId("miniature-ticker").getByTestId("miniature-scene");
    await expect.poll(() => scenes.count(), { timeout: 60_000 }).toBeGreaterThan(5);
    await expect(page.getByTestId("miniature-ticker").locator('[data-kind="CHECK_IN"]').first()).toBeAttached({ timeout: 60_000 });

    // Behind the scenes of one scene: what that single command wrote (D-090).
    await page.getByTestId("miniature-play").click(); // pause, so the list stops moving
    await page.getByTestId("miniature-behind").first().click();
    await expect(page.getByTestId("training-effects")).toBeVisible({ timeout: 15_000 });

    // Live: a salesperson creates a customer in another browser; the walk-in is acted here.
    await page.getByTestId("miniature-mode-live").click();
    await expect(page.getByTestId("miniature-clock")).toContainText("Live");
    await expect(page.getByTestId("miniature-mode-replay")).toBeEnabled();
    const colleague = await secondUser(browser, "salesperson1.nantes@dms.test");
    const lastName = `Maquette${Date.now() % 100_000}`;
    await colleague.page.goto("/customers/new");
    await colleague.page.getByLabel("First name").fill("Inès");
    await colleague.page.getByLabel("Last name").fill(lastName);
    await colleague.page.getByTestId("form-submit").click();
    await expect(colleague.page.getByRole("heading", { name: new RegExp(lastName, "i") })).toBeVisible({ timeout: 15_000 });
    await colleague.context.close();

    const walkIn = page.getByTestId("miniature-ticker").locator('[data-kind="WALK_IN"]');
    await expect(walkIn.first()).toBeAttached({ timeout: 30_000 });
    await expect(walkIn.first()).toContainText("Customer created");
  });
});

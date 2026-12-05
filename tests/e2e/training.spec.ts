import { expect, test, type Page } from "@playwright/test";

const PASSWORD = "demo1234"; // seed test credential (prisma/seed/index.ts)

async function login(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
}

const pick = (chars: string) => chars[Math.floor(Math.random() * chars.length)];
const LETTERS = "ABCDEFGHJKLMNPQRTVXYZ";
const randomPlate = () => `${pick(LETTERS)}${pick(LETTERS)}-${100 + Math.floor(Math.random() * 900)}-${pick(LETTERS)}${pick(LETTERS)}`;

/** "€25,300" → 2530000 cents. */
const cents = (text: string) => Math.round(Number(text.replace(/[^0-9.-]/g, "")) * 100);

test.describe("training", () => {
  test("Flow 10 — a new salesperson sells a car with a trade-in, guided by the training panel", async ({ page }) => {
    test.setTimeout(240_000);
    page.on("dialog", (dialog) => dialog.accept());
    await login(page, "salesperson1.nantes@dms.test");

    // The training page: name, job and site; the job's track is recommended.
    await page.getByTestId("nav-training").click();
    await expect(page).toHaveURL(/\/training$/);
    await page.getByTestId("training-name").fill("Léa");
    await page.getByTestId("training-role").selectOption("SALESPERSON");
    await page.getByTestId("form-submit").click();
    await expect(page.getByTestId("training-track-salesperson")).toBeVisible({ timeout: 15_000 });

    // Starting the mission creates Claire Moreau's lead and opens it: the first step waits for Next,
    // since the trainee did not go there themself.
    await page.getByTestId("training-start-sales2").click();
    await expect(page).toHaveURL(/\/sales\/leads\/[a-z0-9]+$/, { timeout: 30_000 });
    const panel = page.getByTestId("training-panel");
    const step = page.getByTestId("training-current-step");
    await expect(panel).toContainText("Claire Moreau");
    await expect(step).toHaveAttribute("data-step", "openLead", { timeout: 15_000 });
    await page.getByTestId("training-next").click();
    await expect(step).toHaveAttribute("data-step", "choose", { timeout: 15_000 });

    // "Take me there", and the element to use is outlined.
    await page.getByTestId("training-go").click();
    await expect(page).toHaveURL(/\/sales\/quotes\/new\?lead=/);
    const vehicle = page.getByTestId("quote-vehicle");
    await expect(vehicle).toHaveAttribute("data-training-target", "");
    // A car that has arrived: one on order or in transit can be sold but not invoiced yet.
    const option = vehicle.locator('optgroup[label="New vehicles (VN)"] option').filter({ hasNotText: /reserved for|— Ordered|— In transit/ }).first();
    await vehicle.selectOption((await option.getAttribute("value"))!);
    await page.getByTestId("training-next").click();

    // Her Clio, valued with the market feed.
    await expect(step).toHaveAttribute("data-step", "tradeIn");
    await page.getByTestId("tradein-toggle").check();
    await expect(page.getByTestId("tradein-own-car")).toHaveAttribute("data-training-target", "");
    await page.getByTestId("tradein-own-car").selectOption({ index: 1 });
    await page.getByTestId("tradein-market-feed-ask").click();
    await page.getByTestId("tradein-market-feed-use").click();
    await page.getByTestId("tradein-offer").fill("4000");
    await page.getByTestId("training-next").click();

    // About 7 % off: saved and sent to the sales manager.
    await expect(step).toHaveAttribute("data-step", "save");
    await expect(page.getByTestId("quote-discount")).toHaveAttribute("data-training-target", "");
    const total = cents(await page.getByTestId("summary-total").innerText());
    await page.getByTestId("quote-discount").fill(String(Math.round((total * 0.07) / 100)));
    await expect(page.getByTestId("approval-needed")).toBeVisible();
    await page.getByTestId("quote-send").click();
    await expect(page).toHaveURL(/\/sales\/quotes\/[a-z0-9]+$/, { timeout: 15_000 });
    await expect(step).toHaveAttribute("data-step", "approved", { timeout: 15_000 });

    // The manager approves, Claire signs.
    await page.getByTestId("training-ask-colleague").click();
    await expect(step).toHaveAttribute("data-step", "signs", { timeout: 20_000 });
    await expect(page.getByTestId("quote-accept")).toHaveAttribute("data-training-target", "", { timeout: 15_000 });
    await page.getByTestId("quote-accept").click();
    await expect(page).toHaveURL(/\/sales\/orders\/[a-z0-9]+$/, { timeout: 15_000 });

    // The manager invoices: behind the scenes opens on the entries the invoice posted.
    await expect(step).toHaveAttribute("data-step", "invoice", { timeout: 15_000 });
    await page.getByTestId("training-ask-colleague").click();
    await expect(step).toHaveAttribute("data-step", "payment", { timeout: 20_000 });
    const effects = page.getByTestId("training-effects");
    await expect(effects).toBeVisible({ timeout: 15_000 });
    await expect(effects.getByTestId("training-entry").first()).toBeVisible();
    await expect(effects).toContainText("411");
    await expect(effects).toContainText("603");

    // Paid, handed over: the quiz closes the mission.
    await page.getByTestId("training-ask-colleague").click();
    await expect(step).toHaveAttribute("data-step", "handOver", { timeout: 20_000 });
    await page.getByTestId("delivery-registration").fill(randomPlate());
    await page.getByRole("button", { name: "Hand over the vehicle" }).click();
    const quiz = page.getByTestId("training-quiz");
    await expect(quiz).toBeVisible({ timeout: 20_000 });
    for (const [q, a] of [["approval", "b"], ["overAllowance", "c"], ["signature", "a"], ["commission", "b"]]) {
      await quiz.getByTestId(`training-question-${q}`).locator(`input[value="${a}"]`).check();
    }
    await page.getByTestId("training-quiz-submit").click();
    await expect(page.getByTestId("training-quiz-score")).toContainText("4/4", { timeout: 15_000 });
    await expect(page.getByTestId("training-finished")).toBeVisible();

    // The training page shows the mission done; the panel and its texts follow the UI language.
    await page.goto("/training");
    await expect(page.getByTestId("training-mission-sales2")).toHaveAttribute("data-status", "done");
    await page.context().addCookies([{ name: "dms_locale", value: "fr", url: new URL(page.url()).origin }]);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Bienvenue, Léa");
    await expect(panel).toContainText("Vendre une voiture neuve avec reprise");
    await expect(panel).toContainText("Mission terminée");
  });
});

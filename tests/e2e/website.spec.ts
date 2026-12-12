import { expect, test, type Page } from "@playwright/test";

/** Flow 12 — the group's used-car website (D-096): read live from the stock, writing web leads into the CRM. */
const PASSWORD = "demo1234"; // seed test credential (prisma/seed/index.ts)

async function login(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });
}

const euros = (text: string) => Number(text.replace(/[^0-9.]/g, ""));
const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

/** Open the advert of a Nantes car on sale that is neither reserved nor already cut; returns its id. */
async function openNantesAdvert(page: Page, skip = 0) {
  await page.goto("/sales/website");
  await page.getByTestId("website-search").getByLabel("Dealership").selectOption({ label: "Nantes Atlantique" });
  await page.getByTestId("website-search-submit").click();
  await expect(page).toHaveURL(/site=/);
  const card = page
    .getByTestId("website-car")
    .filter({ hasNot: page.getByTestId("badge-reserved") })
    .filter({ hasNot: page.getByTestId("badge-price-drop") })
    .nth(skip);
  const id = (await card.getAttribute("data-car"))!;
  await card.click();
  await expect(page).toHaveURL(new RegExp(`/sales/website/${id}$`));
  return id;
}

test.describe("Flow 12 — the used-car website", () => {
  test("a price cut in the DMS shows on the advert, struck through", async ({ page }) => {
    await login(page, "sales.manager.nantes@dms.test");
    await page.getByRole("link", { name: "Website" }).click();
    await expect(page.getByTestId("website-address")).toContainText(".example/voitures-occasion");
    await expect(page.getByTestId("website-count")).toHaveText(/\d+ cars/);
    const id = await openNantesAdvert(page);
    const price = euros(await page.getByTestId("website-price-block").getByTestId("price").innerText());
    await expect(page.getByTestId("website-price-block").getByTestId("old-price")).toHaveCount(0);

    await page.getByTestId("website-open-in-dms").click();
    await expect(page).toHaveURL(new RegExp(`/sales/vo-stock/${id}$`));
    await expect(page.getByTestId("vo-website")).toContainText("Online");
    await page.locator('input[name="listPriceCents"]').fill(String(price - 500));
    await page.locator('input[name="reason"]').fill("Website test");
    await page.getByRole("button", { name: "Reprice" }).click();
    await expect(page.getByTestId("vo-website")).toContainText("Price drop");

    await page.getByTestId("vo-website-advert").click();
    await expect(page).toHaveURL(new RegExp(`/sales/website/${id}$`));
    const block = page.getByTestId("website-price-block");
    await expect(block.getByTestId("old-price")).toBeVisible();
    expect(euros(await block.getByTestId("old-price").innerText())).toBe(price);
    expect(euros(await block.getByTestId("price").innerText())).toBe(price - 500);
  });

  test("a test-drive request becomes a web lead, quoted on the car it asked about", async ({ page }) => {
    await login(page, "sales.manager.nantes@dms.test");
    const id = await openNantesAdvert(page, 1);
    const title = await page.getByTestId("website-car-title").innerText();
    const form = page.getByTestId("website-enquiry");
    await form.getByTestId("kind-TEST_DRIVE").click();
    await form.locator("#firstName").fill("Camille");
    await form.locator("#lastName").fill("Essai");
    await form.locator("#email").fill(`camille.essai.${unique()}@example.fr`);
    // A test drive needs a phone number.
    await page.getByTestId("website-enquiry-send").click();
    await expect(form.getByText("Give a phone number so we can call you")).toBeVisible();
    await form.locator("#phone").fill("06 12 34 56 78");
    await page.getByTestId("website-enquiry-send").click();

    await expect(page.getByTestId("website-confirmation")).toBeVisible();
    await expect(page.getByTestId("website-enquiry-number")).toHaveText(/^NTE-DW-\d{4}-\d{5}$/);
    await page.getByTestId("website-open-lead").click();
    await expect(page).toHaveURL(/\/sales\/leads\//);
    await expect(page.locator("main").getByText("Website", { exact: true })).toBeVisible(); // the lead's source
    const enquiry = page.getByTestId("lead-web-enquiries");
    await expect(enquiry).toContainText("Test drive");
    await expect(enquiry.getByTestId("lead-web-car")).toContainText(title);

    await page.getByTestId("lead-new-quote").click();
    await expect(page.getByTestId("quote-vehicle")).toHaveValue(id);
  });

  test("sell your car: an estimate, then a lead for the sales manager with the car to buy", async ({ page }) => {
    await login(page, "sales.manager.nantes@dms.test");
    await page.goto("/sales/website");
    await page.getByTestId("website-nav-sell").click();
    await expect(page).toHaveURL(/\/sales\/website\/sell$/);
    const vin = `VF15RBJ0A6${unique().slice(-7)}`;
    await page.getByTestId("sell-make").fill("Renault");
    await page.getByTestId("sell-model").fill("Clio");
    await page.getByTestId("sell-firstRegistration").fill("2019-05-14");
    await page.getByTestId("sell-mileage").fill("64000");
    await page.getByTestId("sell-vin").fill(vin);
    await page.getByTestId("website-estimate-button").click();
    await expect(page.getByTestId("website-estimate")).toContainText("€");

    const contact = page.getByTestId("website-sell-contact");
    await contact.getByTestId("plan-SELL_ONLY").click();
    await contact.getByTestId("sell-site").selectOption({ label: "Nantes Atlantique" });
    await contact.locator("#firstName").fill("Inès");
    await contact.locator("#lastName").fill("Vendeuse");
    await contact.locator("#email").fill(`ines.vendeuse.${unique()}@example.fr`);
    await page.getByTestId("website-sell-send").click();
    await expect(page.getByTestId("website-confirmation")).toBeVisible();

    await page.getByTestId("website-open-lead").click();
    const enquiry = page.getByTestId("lead-web-enquiries");
    await expect(enquiry.getByTestId("lead-web-own-car")).toContainText("Renault Clio");
    await expect(enquiry.getByTestId("lead-web-estimate")).toContainText("€");
    await enquiry.getByTestId("lead-buy-car").click();
    await expect(page).toHaveURL(/\/sales\/vo-stock\/purchase\?seller=.+&vehicle=.+/);
    await expect(page.getByTestId("vo-vin")).toHaveValue(vin);
    await expect(page.getByTestId("vo-make")).toHaveValue("Renault");
  });
});

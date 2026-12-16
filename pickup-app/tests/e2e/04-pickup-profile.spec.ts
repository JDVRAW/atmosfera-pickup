import { expect, test } from "@playwright/test";
import { addDrink, fillContact, open, payInSandbox, signInCustomer, watchErrors } from "./helpers";

test.describe("Pickup scheduling", () => {
  test("store, hours and a scheduled time carry through to checkout and the order", async ({ page, request }) => {
    await addDrink(page, "americano");
    await open(page, "/pickup");
    await page.getByRole("radio", { name: /Condesa/ }).click();
    await page.getByRole("button", { name: /Condesa hours/ }).click();
    await expect(page.getByText("Sunday")).toBeVisible();
    await expect(page.getByText(/Estimated preparation: \d+ min/)).toBeVisible();

    await page.getByRole("radio", { name: /Schedule/ }).click();
    const times = page.getByRole("radiogroup", { name: "Pickup time" }).getByRole("radio");
    await expect(times.first()).toBeVisible();
    // Pick the third open window rather than the first, so "scheduled" is distinguishable from ASAP.
    const open3 = page.getByRole("radiogroup", { name: "Pickup time" }).locator('button[role="radio"]:not([disabled])').nth(2);
    const label = (await open3.innerText()).trim();
    await open3.click();
    await expect(open3).toHaveAttribute("aria-checked", "true");

    await open(page, "/bag");
    await expect(page.getByRole("link", { name: /Condesa/ })).toContainText(`Scheduled for`);
    await expect(page.getByRole("link", { name: /Condesa/ })).toContainText(label);
    await fillContact(page);
    const orderId = await payInSandbox(page);
    await expect(page.getByText(/Estimated pickup .* at Condesa\./)).toBeVisible();

    const { order } = await (await request.get(`/api/orders/${orderId}`)).json();
    expect(order.asap).toBe(false);
    expect(order.storeId).toBe("condesa");
  });

  test("a store that pauses online orders stops taking them, and resumes afterwards", async ({ page, request }) => {
    await request.post("/api/auth/login", { data: { email: "manager@atmosfera.cafe", password: "atmosfera" } });
    try {
      expect((await request.patch("/api/admin/stores/polanco", { data: { acceptingOrders: false } })).ok()).toBeTruthy();
      await addDrink(page, "cortado");
      await open(page, "/pickup");
      await page.getByRole("radio", { name: /Polanco/ }).click();
      await expect(page.getByText("This store has paused online orders.")).toBeVisible();
      await open(page, "/bag");
      await expect(page.getByText("No pickup times available")).toBeVisible();
      await expect(page.getByRole("button", { name: /^Pay \$/ })).toBeDisabled();
    } finally {
      await request.patch("/api/admin/stores/polanco", { data: { acceptingOrders: true } });
      await request.post("/api/auth/logout");
    }
    await page.reload();
    await expect(page.getByRole("button", { name: /^Pay \$/ })).toBeEnabled();
  });
});

test.describe("Profile, language and appearance", () => {
  test("language and dark mode switch across the app and persist", async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, "/profile");
    await page.getByRole("button", { name: /Language/ }).click();
    await page.getByRole("dialog").getByRole("radio", { name: "Español" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /Close|Cerrar/ }).last().click();
    await expect(page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Inicio" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");

    await page.getByRole("button", { name: /Apariencia/ }).click();
    await page.getByRole("dialog").getByRole("radio", { name: "Oscuro" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // Still Spanish and dark after a full reload, on other screens too.
    await open(page, "/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("heading", { name: "Tu ritual diario." })).toBeVisible();
    await open(page, "/order/atmosfera-latte");
    await expect(page.getByRole("button", { name: /^Agregar a la bolsa/ })).toBeVisible();
    await expect(page.getByRole("radiogroup", { name: "Leche" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("first launch follows a Spanish device language", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, locale: "es-MX", viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await open(page, "/");
    await expect(page.getByRole("link", { name: "Ordena con anticipación" }).first()).toBeVisible();
    await context.close();
  });

  test("order history reorders in one tap after re-checking the catalog", async ({ page }) => {
    await addDrink(page, "hojicha-latte");
    await open(page, "/bag");
    await fillContact(page);
    await payInSandbox(page);

    await open(page, "/profile?view=orders");
    await page.getByRole("dialog").getByRole("button", { name: "Reorder" }).first().click();
    await expect(page).toHaveURL(/\/bag$/);
    await expect(page.getByRole("heading", { name: "Hojicha Latte" })).toBeVisible();
    // Saved guest details make the repeat order a single confirmation.
    await expect(page.getByLabel(/^Name/)).toHaveValue("Test Guest");
    await expect(page.getByRole("button", { name: /^Pay \$/ })).toBeEnabled();
  });

  test("a signed-in customer can edit personal details, addresses and notification preferences", async ({ page }) => {
    await signInCustomer(page);
    await open(page, "/profile?view=personal");
    const sheet = page.getByRole("dialog");
    await sheet.getByLabel(/^Phone/).fill("+52 55 0000 0000");
    await sheet.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Saved").first()).toBeVisible();

    await open(page, "/profile?view=addresses");
    const addresses = page.getByRole("dialog");
    await addresses.getByRole("button", { name: "Add address" }).click();
    await addresses.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Street, city and postal code are required.")).toBeVisible();
    await addresses.getByLabel(/^Street address/).fill("Calle Prueba 12");
    await addresses.getByLabel(/^City/).fill("Ciudad de México");
    await addresses.getByLabel(/^Postal code/).fill("06700");
    await addresses.getByRole("button", { name: "Save" }).click();
    await expect(addresses.getByText("Calle Prueba 12")).toBeVisible();

    await open(page, "/profile?view=notifications");
    const offers = page.getByRole("dialog").getByRole("switch", { name: /Member offers/ });
    await offers.click();
    await expect(offers).toHaveAttribute("aria-checked", "true");

    await open(page, "/profile?view=support");
    await expect(page.getByRole("dialog").getByRole("link", { name: /Email us/ })).toHaveAttribute("href", /^mailto:/);

    await open(page, "/profile");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
  });
});

test.describe("Editorial", () => {
  test("Journal stories open, and Radio links out without ever autoplaying audio", async ({ page }) => {
    await open(page, "/journal");
    await page.locator('a[href^="/journal/"]').first().click();
    await expect(page).toHaveURL(/\/journal\/.+/);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toBeVisible();

    await open(page, "/radio");
    expect(await page.locator("audio, video, iframe").count()).toBe(0);
    const spotify = page.getByRole("link", { name: /Spotify/ }).first();
    await expect(spotify).toHaveAttribute("href", /^https:\/\/open\.spotify\.com\//);
    await expect(page.getByRole("link", { name: /Apple Music/ }).first()).toHaveAttribute("href", /^https:\/\/music\.apple\.com\//);
  });
});

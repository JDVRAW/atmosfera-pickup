import { expect, type APIRequestContext, type Browser, type Page } from "@playwright/test";

export const DEMO_PASSWORD = "atmosfera";

/** Open a route and wait until the app shell (not the splash) is showing. */
export async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("#main")).toBeVisible();
  await expect(page.getByTestId("splash")).toHaveCount(0);
}

/** Add a drink with its default recipe, or after `customize` has changed it. */
export async function addDrink(page: Page, slug: string, customize?: () => Promise<void>) {
  await open(page, `/order/${slug}`);
  if (customize) await customize();
  await page.getByRole("button", { name: /^Add to bag/ }).click();
  await expect(page).toHaveURL(/\/order$/);
}

export async function fillContact(page: Page, name = "Test Guest", email = "guest@example.com") {
  await page.getByLabel(/^Name/).fill(name);
  await page.getByLabel(/^Email/).fill(email);
}

/** Press Pay in the bag, approve the sandbox sheet, and land on the tracking page. Returns the order id. */
export async function payInSandbox(page: Page) {
  await page.getByRole("button", { name: /^Pay \$/ }).click();
  const sheet = page.getByRole("dialog", { name: "Confirm payment" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: /^Pay \$/ }).click();
  await expect(page).toHaveURL(/\/orders\/[\w-]+$/);
  return page.url().split("/").pop()!;
}

export async function signInCustomer(page: Page, email = "sofia@atmosfera.cafe") {
  await open(page, "/signin");
  await page.getByLabel(/^Email/).fill(email);
  await page.getByLabel(/^Password/).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/profile/);
}

/** A desktop-sized staff session, signed in through the real login screen. */
export async function staffPage(browser: Browser, baseURL: string, role: "barista" | "manager" | "owner") {
  const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.getByLabel("Email").fill(`${role}@atmosfera.cafe`);
  await page.getByLabel("Password").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Live orders" })).toBeVisible();
  return { context, page };
}

export async function staffApi(request: APIRequestContext, role: "barista" | "manager" | "owner") {
  const res = await request.post("/api/auth/login", { data: { email: `${role}@atmosfera.cafe`, password: DEMO_PASSWORD } });
  expect(res.ok()).toBeTruthy();
}

/** Fail the test on any uncaught page error or console error. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  return errors;
}

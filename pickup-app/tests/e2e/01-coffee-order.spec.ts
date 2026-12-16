import { expect, test } from "@playwright/test";
import { addDrink, fillContact, open, payInSandbox, staffPage, watchErrors } from "./helpers";

test.describe("Coffee ordering", () => {
  test("guest customises a latte, pays in sandbox and follows the order live while staff prepare it", async ({ page, browser, baseURL }) => {
    const errors = watchErrors(page);

    // Home → menu → drink
    await open(page, "/");
    await expect(page.getByRole("heading", { name: "Your daily ritual." })).toBeVisible();
    await page.getByRole("link", { name: "Order ahead" }).first().click();
    await expect(page).toHaveURL(/\/order$/);
    await page.getByRole("link", { name: /^ATMOSFÉRA Latte/ }).click();
    await expect(page).toHaveURL(/\/order\/atmosfera-latte$/);

    // The sticky button reprices as options change.
    const add = page.getByRole("button", { name: /^Add to bag/ });
    await expect(add).toContainText("$5.75");
    await page.getByRole("radiogroup", { name: "Milk" }).getByRole("radio", { name: /Oat/ }).click();
    await expect(add).toContainText("$6.50");
    await page.getByRole("radiogroup", { name: "Size" }).getByRole("radio", { name: /16 oz/ }).click();
    await expect(add).toContainText("$7.25");
    await page.getByRole("checkbox", { name: /Vanilla/ }).click();
    await expect(add).toContainText("$8.00");
    await page.getByRole("checkbox", { name: /Vanilla/ }).click();
    await page.getByRole("radiogroup", { name: "Size" }).getByRole("radio", { name: /12 oz/ }).click();
    await expect(add).toContainText("$6.50");

    // Ice level only applies to iced drinks.
    await expect(page.getByRole("radiogroup", { name: "Ice level" })).toHaveCount(0);
    await page.getByRole("radiogroup", { name: "Temperature" }).getByRole("radio", { name: "Iced" }).click();
    await expect(page.getByRole("radiogroup", { name: "Ice level" })).toBeVisible();

    await page.getByPlaceholder("Anything we should know?").fill("Extra hot lid, please");
    await add.click();

    // Persistent bag appears with the item and total.
    const bagBar = page.getByRole("link", { name: "View bag, 1 items" });
    await expect(bagBar).toContainText("$6.50");
    await bagBar.click();
    await expect(page).toHaveURL(/\/bag$/);
    await expect(page.getByText("“Extra hot lid, please”")).toBeVisible();
    await expect(page.getByText(/Oat/).first()).toBeVisible();

    // Guest details are validated before any payment is attempted.
    await page.getByRole("button", { name: /^Pay \$/ }).click();
    await expect(page.getByText("Enter your name.")).toBeVisible();
    await expect(page.getByText("Enter a valid email.")).toBeVisible();
    await fillContact(page, "Camila Test", "camila@example.com");

    // 15% tip on $6.50 → $0.98; tax 8.25% → $0.54; total $8.02.
    await page.getByRole("radio", { name: "15%" }).click();
    await expect(page.getByRole("button", { name: "Pay $8.02" })).toBeVisible();

    const orderId = await payInSandbox(page);
    await expect(page.getByRole("status").filter({ hasText: "We have your order." })).toBeVisible();
    await expect(page.getByRole("img", { name: /Pickup QR code for order/ })).toBeVisible();
    const current = page.locator('[aria-current="step"]');
    await expect(current).toContainText("Order received");

    // Staff move the ticket; the customer screen follows without a reload.
    const staff = await staffPage(browser, baseURL!, "barista");
    const ticket = staff.page.getByRole("article", { name: /for Camila Test/ });
    await expect(ticket).toContainText("ATMOSFÉRA Latte");
    await expect(ticket).toContainText("Note: Extra hot lid, please");
    await ticket.getByRole("button", { name: "Start preparing" }).click();
    await expect(page.getByRole("status").filter({ hasText: "We are making it now." })).toBeVisible();
    await expect(current).toContainText("Preparing your order");

    await ticket.getByRole("button", { name: "Mark ready" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Your coffee is ready." })).toBeVisible();
    await expect(current).toContainText("Ready for pickup");

    await ticket.getByRole("button", { name: "Complete" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Enjoy." })).toBeVisible();
    await expect(staff.page.getByRole("region", { name: "Recently completed" })).toContainText("Camila Test");
    await staff.context.close();

    // The order is in this device's history, and the bag is empty again.
    await open(page, "/profile?view=orders");
    await expect(page.getByRole("dialog")).toContainText("ATMOSFÉRA Latte");
    await open(page, "/bag");
    await expect(page.getByText("Your bag is empty.")).toBeVisible();
    expect(orderId).toBeTruthy();
    expect(errors).toEqual([]);
  });

  test("a declined sandbox payment keeps the order unpaid, and approving it afterwards works", async ({ page }) => {
    await addDrink(page, "flat-white");
    await open(page, "/bag");
    await fillContact(page);
    await page.getByRole("button", { name: /^Pay \$/ }).click();
    const sheet = page.getByRole("dialog", { name: "Confirm payment" });
    await sheet.getByRole("radio", { name: "Decline" }).click();
    await sheet.getByRole("button", { name: /^Pay \$/ }).click();
    await expect(sheet.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/bag$/);
    await sheet.getByRole("radio", { name: "Approve" }).click();
    await sheet.getByRole("button", { name: /^Pay \$/ }).click();
    await expect(page).toHaveURL(/\/orders\//);
    await expect(page.getByRole("status").filter({ hasText: "We have your order." })).toBeVisible();
  });

  test("search, dietary filters and favorites narrow the menu", async ({ page }) => {
    await open(page, "/order");
    await page.getByRole("tab", { name: "Matcha" }).click();
    await expect(page.getByRole("link", { name: /^Strawberry Matcha/ })).toBeVisible();
    await page.getByPlaceholder("Search the menu").fill("croissant");
    await expect(page.getByText("1 result")).toBeVisible();
    await expect(page.getByRole("link", { name: /^Butter Croissant/ })).toBeVisible();
    await page.getByPlaceholder("Search the menu").fill("zzzz");
    await expect(page.getByText("Nothing matches.")).toBeVisible();
    await page.getByRole("button", { name: "Clear all" }).click();

    await page.getByRole("button", { name: "Add to favorites" }).first().click();
    await page.getByRole("button", { name: /^Filters/ }).click();
    await page.getByRole("switch", { name: "Favorites only" }).click();
    await page.getByRole("button", { name: "Show results" }).click();
    await expect(page.getByText("1 result")).toBeVisible();
  });

  test("a saved ritual becomes the one-tap “Your usual?” on Home", async ({ page }) => {
    await addDrink(page, "spanish-latte", async () => {
      await page.getByRole("radiogroup", { name: "Temperature" }).getByRole("radio", { name: "Iced" }).click();
      await page.getByRole("radiogroup", { name: "Size" }).getByRole("radio", { name: /16 oz/ }).click();
      await page.getByRole("radiogroup", { name: "Milk" }).getByRole("radio", { name: /Oat/ }).click();
      await page.getByRole("switch", { name: "Make this my daily ritual" }).click();
    });
    await open(page, "/bag");
    await page.getByRole("button", { name: /^Remove / }).click();
    await open(page, "/");
    const ritual = page.locator("div").filter({ has: page.getByRole("heading", { name: "Your usual?" }) }).last();
    await expect(ritual).toContainText("Iced Spanish Latte");
    await expect(ritual).toContainText("16 oz");
    await expect(ritual).toContainText("Oat");
    await ritual.getByRole("button", { name: /Order again/ }).click();
    await expect(page).toHaveURL(/\/bag$/);
    await expect(page.getByRole("heading", { name: "Spanish Latte" })).toBeVisible();
  });
});

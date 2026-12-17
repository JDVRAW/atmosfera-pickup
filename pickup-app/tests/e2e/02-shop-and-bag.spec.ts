import { expect, test } from "@playwright/test";
import { addDrink, fillContact, open, payInSandbox, staffPage } from "./helpers";

test.describe("Merchandise and the shared bag", () => {
  test("product page enforces size selection and shows sold-out variants", async ({ page }) => {
    await open(page, "/shop");
    await page.getByRole("link", { name: /^Heavyweight Oversized Tee/ }).first().click();
    await expect(page).toHaveURL(/\/shop\/heavyweight-oversized-tee$/);

    await page.getByRole("button", { name: /^Add to bag/ }).click();
    await expect(page.getByText("Select a size to continue.")).toBeVisible();

    // Stone / XL is seeded with zero stock.
    await page.getByRole("radio", { name: "Stone" }).click();
    await expect(page.getByRole("radio", { name: "XL, sold out" })).toBeDisabled();

    // Size guide, material and care are all reachable.
    await page.getByRole("button", { name: "Size guide" }).click();
    await expect(page.getByRole("dialog", { name: "Size guide" })).toContainText("Chest");
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Care" }).click();
    await expect(page.getByText("Cold wash inside out.")).toBeVisible();

    // Quantity cannot exceed the stock of the chosen variant (M has 3).
    await page.getByRole("radio", { name: "M", exact: true }).click();
    const qty = page.getByRole("group", { name: "Quantity" });
    await qty.getByRole("button", { name: "Increase" }).click();
    await qty.getByRole("button", { name: "Increase" }).click();
    await expect(qty.getByRole("button", { name: "Increase" })).toBeDisabled();
    await expect(page.getByRole("button", { name: /^Add to bag/ })).toContainText("$174.00");
  });

  test("coffee and shipped merchandise check out together with separate fulfilment, a promo code and stock deduction", async ({ page, browser, baseURL, request }) => {
    const stockBefore = await variantStock(request, "TEE-BONE-L");

    await addDrink(page, "cold-brew");
    await open(page, "/shop/heavyweight-oversized-tee");
    await page.getByRole("radio", { name: "Bone" }).click();
    await page.getByRole("radio", { name: "L", exact: true }).click();
    await page.getByRole("radio", { name: /Ship to me/ }).click();
    await page.getByRole("button", { name: /^Add to bag/ }).click();

    await open(page, "/bag");
    const pickup = page.getByRole("region", { name: "Store pickup" });
    const shipping = page.getByRole("region", { name: "Shipping" });
    await expect(pickup).toContainText("Cold Brew");
    await expect(shipping).toContainText("Heavyweight Oversized Tee");
    await expect(shipping).toContainText("Bone");

    // Unknown codes are rejected; ATELIER takes 15% off merchandise only.
    await page.getByPlaceholder("Discount code").fill("nope");
    await page.getByRole("region", { name: "Discounts" }).getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("We do not recognise that code.")).toBeVisible();
    await page.getByPlaceholder("Discount code").fill("atelier");
    await page.getByRole("region", { name: "Discounts" }).getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("15% off merchandise")).toBeVisible();
    const summary = page.getByRole("region", { name: "Order summary" });
    await expect(summary).toContainText("−$8.70");
    await expect(summary).toContainText("Shipping");

    // Shipping address is required because one item ships.
    await fillContact(page, "Mateo Test", "mateo@example.com");
    await page.getByRole("button", { name: /^Pay \$/ }).click();
    await expect(page.getByText("Enter your street address.")).toBeVisible();
    await page.getByLabel(/^Street address/).fill("Calle Prueba 12");
    await page.getByLabel(/^City/).fill("Ciudad de México");
    await page.getByLabel(/^Postal code/).fill("06700");

    await payInSandbox(page);
    await expect(page.getByText("Ships in 3–5 days")).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "We have your order." })).toBeVisible();

    // Inventory was reserved on payment, and the manager sees the address on the ticket queue.
    expect(await variantStock(request, "TEE-BONE-L")).toBe(stockBefore - 1);
    const staff = await staffPage(browser, baseURL!, "manager");
    const ticket = staff.page.getByRole("article", { name: /for Mateo Test/ });
    await expect(ticket).toContainText("Heavyweight Oversized Tee");
    await expect(ticket).toContainText("Ships");
    await staff.context.close();
  });

  test("a merchandise-only order with store pickup can be switched to shipping in the bag", async ({ page }) => {
    await open(page, "/shop/market-tote");
    await page.getByRole("button", { name: /^Add to bag/ }).click();
    await open(page, "/bag");
    await expect(page.getByRole("region", { name: "Store pickup" })).toContainText("Market Tote");
    await page.getByRole("button", { name: "Ship instead" }).click();
    await expect(page.getByRole("region", { name: "Shipping" })).toContainText("Market Tote");
    await expect(page.getByRole("region", { name: "Store pickup" })).toHaveCount(0);
    // No coffee in the bag, so no tip prompt.
    await expect(page.getByText("Tip for the bar (optional)")).toHaveCount(0);
  });

  test("members-only pieces are locked for guests", async ({ page }) => {
    await open(page, "/shop/black-label-crew");
    await expect(page.getByRole("link", { name: "Sign in for member access" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Add to bag/ })).toHaveCount(0);
  });
});

async function variantStock(request: import("@playwright/test").APIRequestContext, sku: string) {
  const data = await (await request.get("/api/bootstrap")).json();
  for (const p of data.catalog.merch) for (const v of p.variants) if (v.sku === sku) return v.stock as number;
  throw new Error(`No variant ${sku}`);
}

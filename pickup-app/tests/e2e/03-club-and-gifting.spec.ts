import { expect, test } from "@playwright/test";
import { addDrink, fillContact, open, payInSandbox, signInCustomer } from "./helpers";

test.describe("ATMOSFÉRA Club, rewards and gifting", () => {
  test("a member sees their card, redeems a reward at checkout and their points update", async ({ page }) => {
    await signInCustomer(page);
    await open(page, "/rewards");
    await expect(page.getByText("Sofía Marín").first()).toBeVisible();
    await expect(page.getByText("1,180").first()).toBeVisible();
    await expect(page.getByText("Inner Circle").first()).toBeVisible();
    await page.getByRole("button", { name: "Show member code" }).click();
    await expect(page.getByRole("img", { name: "Membership QR code" })).toBeVisible();

    await addDrink(page, "atmosfera-latte");
    await open(page, "/bag");
    const rewards = page.getByRole("radiogroup", { name: "Redeem a reward" });
    // 2,200-point reward is out of reach at 1,180 points.
    await expect(rewards.getByRole("radio", { name: /Bag of beans/ })).toBeDisabled();
    await rewards.getByRole("radio", { name: /Pastry of your choice/ }).click();
    const summary = page.getByRole("region", { name: "Order summary" });
    await expect(summary).toContainText("Reward");
    await expect(summary).toContainText("−$5.00");
    // $5.75 − $5.00 = $0.75, tax $0.06.
    await expect(page.getByRole("button", { name: "Pay $0.81" })).toBeVisible();
    await payInSandbox(page);
    await expect(page.getByRole("status").filter({ hasText: "We have your order." })).toBeVisible();

    // 1,180 − 600 redeemed + 9 earned (Inner Circle earns 1.25×).
    await open(page, "/rewards");
    await expect(page.getByText("589").first()).toBeVisible();
  });

  test("a new member can join, and the Club explains itself to guests", async ({ page }) => {
    await open(page, "/rewards");
    await expect(page.getByRole("heading", { name: "A quieter kind of loyalty." })).toBeVisible();
    await page.getByRole("link", { name: "Join the Club" }).click();
    await page.getByLabel(/^Name/).fill("Nuevo Miembro");
    await page.getByLabel(/^Email/).fill(`nuevo-${Date.now()}@example.com`);
    await page.getByLabel(/^Password/).fill("short");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
    await page.getByLabel(/^Password/).fill("a-long-test-password");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/rewards$/);
    await expect(page.getByText("Nuevo Miembro")).toBeVisible();
    await expect(page.getByText(/^ATM /)).toBeVisible();
  });

  test("a gift card can be bought, appears in the buyer's cards, and pays for a later order", async ({ page }) => {
    await signInCustomer(page);
    await open(page, "/gift");
    await page.getByRole("button", { name: /^Add to bag/ }).click();
    await expect(page.getByText("Who is it for?")).toBeVisible();
    await page.getByLabel(/^Recipient name/).fill("Ana Regalo");
    await page.getByLabel(/^Recipient email/).fill("ana@example.com");
    await page.getByRole("button", { name: /^Add to bag/ }).click();
    await expect(page).toHaveURL(/\/bag$/);
    await expect(page.getByRole("region", { name: "Delivered by email" })).toContainText("Digital gift card");
    // Gift cards are not taxed and are never a pickup item.
    await expect(page.getByRole("button", { name: "Pay $25.00" })).toBeVisible();
    await payInSandbox(page);
    await expect(page.getByRole("status").filter({ hasText: "Thank you. Your order is confirmed." })).toBeVisible();
    await expect(page.getByText("Sent by email")).toBeVisible();

    // The issued code is listed for the buyer.
    await open(page, "/profile?view=giftcards");
    const row = page.getByRole("dialog").getByRole("listitem").filter({ hasText: "Ana Regalo" });
    await expect(row).toContainText("$25.00");
    const code = (await row.locator("span.t-num").first().innerText()).trim();
    expect(code).toMatch(/^ATMO-/);

    // Redeem it: the card covers the whole order, so no payment sheet is shown.
    await addDrink(page, "cortado");
    await open(page, "/bag");
    await page.getByPlaceholder("Gift card code").fill("ATMO-0000-0000");
    await page.getByRole("region", { name: "Payment" }).getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("That gift card has no balance or does not exist.")).toBeVisible();
    await page.getByPlaceholder("Gift card code").fill(code);
    await page.getByRole("region", { name: "Payment" }).getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("Balance $25.00")).toBeVisible();
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page).toHaveURL(/\/orders\//);
    await expect(page.getByRole("status").filter({ hasText: "We have your order." })).toBeVisible();

    await open(page, "/profile?view=giftcards");
    const after = page.getByRole("dialog").getByRole("listitem").filter({ hasText: "Ana Regalo" });
    await expect(after).not.toContainText("$25.00");
  });

  test("guest checkout with a seeded gift card that only covers part of the total charges the rest", async ({ page }) => {
    await open(page, "/shop/stoneware-cup");
    await page.getByRole("button", { name: /^Add to bag/ }).click();
    await addDrink(page, "atmosfera-latte");
    await open(page, "/bag");
    await fillContact(page);
    await page.getByPlaceholder("Gift card code").fill("ATMO-GIFT-2500");
    await page.getByRole("region", { name: "Payment" }).getByRole("button", { name: "Apply" }).click();
    const summary = page.getByRole("region", { name: "Order summary" });
    await expect(summary).toContainText("Gift card");
    await expect(summary).toContainText("−$25.00");
    await expect(summary).toContainText("Due now");
    await expect(page.getByRole("button", { name: /^Pay \$/ })).toBeVisible();
    await payInSandbox(page);
    await expect(page.getByRole("status").filter({ hasText: "We have your order." })).toBeVisible();
  });
});

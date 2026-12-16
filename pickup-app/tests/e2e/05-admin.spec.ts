import { expect, test } from "@playwright/test";
import { addDrink, fillContact, open, payInSandbox, staffApi, staffPage } from "./helpers";

test.describe("Admin and barista dashboard", () => {
  test("the dashboard is protected and each role only sees what it may use", async ({ page, browser, baseURL, request }) => {
    // Signed out: redirected to the staff login. Customers are refused.
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
    await page.getByLabel("Email").fill("sofia@atmosfera.cafe");
    await page.getByLabel("Password").fill("atmosfera");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("This account does not have staff access.")).toBeVisible();
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Email or password is incorrect")).toBeVisible();

    const sections = (p: import("@playwright/test").Page) => p.getByRole("navigation", { name: "Dashboard sections" }).getByRole("link");

    const barista = await staffPage(browser, baseURL!, "barista");
    await expect(sections(barista.page)).toHaveText(["Orders", "Menu"]);
    // A hand-typed URL for a section the role lacks falls back to what it can see.
    await barista.page.goto("/admin?tab=refunds");
    await expect(barista.page.getByRole("heading", { name: "Live orders" })).toBeVisible();
    expect((await barista.context.request.get("/api/admin/analytics")).status()).toBe(403);
    expect((await barista.context.request.patch("/api/admin/stock", { data: { sku: "TEE-BONE-S", stock: 99 } })).status()).toBe(403);
    await barista.context.close();

    const manager = await staffPage(browser, baseURL!, "manager");
    await expect(sections(manager.page)).toHaveText([/Orders/, /Menu/, /Inventory/, /Stores/, /Customers/, /Promotions/, /Analytics/, /Refunds/]);
    expect((await manager.context.request.patch("/api/admin/settings", { data: { taxRate: 0 } })).status()).toBe(403);
    await manager.context.close();

    const owner = await staffPage(browser, baseURL!, "owner");
    await expect(sections(owner.page)).toHaveCount(9);
    await owner.context.close();

    // The API refuses anonymous callers outright.
    expect((await request.get("/api/admin/overview")).status()).toBe(401);
  });

  test("marking a drink sold out reaches the customer app and blocks a stale bag at checkout", async ({ page, browser, baseURL }) => {
    await addDrink(page, "espresso-tonic");

    const staff = await staffPage(browser, baseURL!, "barista");
    await staff.page.getByRole("link", { name: "Menu" }).click();
    const toggle = staff.page.getByRole("switch", { name: "Espresso Tonic available" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "false");

    try {
      await open(page, "/order/espresso-tonic");
      await expect(page.getByRole("button", { name: "Unavailable" })).toBeDisabled();
      await open(page, "/bag");
      await expect(page.getByText("Some items changed since you added them.")).toBeVisible();
      await expect(page.getByText("No longer available.")).toBeVisible();
      await expect(page.getByRole("button", { name: /^Pay \$/ })).toBeDisabled();
      await page.getByRole("button", { name: "Remove unavailable items" }).click();
      await expect(page.getByText("Your bag is empty.")).toBeVisible();
    } finally {
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-checked", "true");
      await staff.context.close();
    }
  });

  test("manager edits a price and stock; the customer app reflects each one", async ({ page, browser, baseURL }) => {
    const staff = await staffPage(browser, baseURL!, "manager");
    const admin = staff.page;

    // Price
    await admin.getByRole("link", { name: "Menu" }).click();
    const row = admin.getByRole("listitem").filter({ hasText: "Cardamom Bun" });
    await row.getByRole("button", { name: "Edit" }).click();
    const form = admin.getByRole("dialog", { name: "Cardamom Bun" });
    const original = await form.getByLabel("Base price (USD)").inputValue();
    await form.getByLabel("Base price (USD)").fill("5.25");
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(form).toBeHidden();
    await open(page, "/order/cardamom-bun");
    await expect(page.getByRole("button", { name: /^Add to bag/ })).toContainText("$5.25");

    // Stock: selling out a variant shows on the product page and raises the low-stock badge.
    await admin.getByRole("link", { name: /Inventory/ }).click();
    const stock = admin.getByLabel("Stock for CAP-BONE-ONE SIZE");
    const before = await stock.inputValue();
    await stock.fill("0");
    await stock.press("Enter");
    await expect(admin.getByRole("status").filter({ hasText: "Low stock" })).toContainText("Washed Six-Panel Cap");
    await open(page, "/shop/washed-six-panel-cap");
    await page.getByRole("radio", { name: "Bone" }).click();
    await expect(page.getByRole("button", { name: "Sold out" })).toBeDisabled();

    // Restore what this test changed.
    await stock.fill(before);
    await stock.press("Enter");
    await admin.getByRole("link", { name: "Menu" }).click();
    await admin.getByRole("listitem").filter({ hasText: "Cardamom Bun" }).getByRole("button", { name: "Edit" }).click();
    await admin.getByRole("dialog", { name: "Cardamom Bun" }).getByLabel("Base price (USD)").fill(original);
    await admin.getByRole("dialog", { name: "Cardamom Bun" }).getByRole("button", { name: "Save changes" }).click();
    await expect(admin.getByRole("dialog", { name: "Cardamom Bun" })).toBeHidden();
    await staff.context.close();
  });

  test("owner creates a promotion that works at checkout, then refunds the order: stock and status are restored", async ({ page, browser, baseURL, request }) => {
    const staff = await staffPage(browser, baseURL!, "owner");
    const admin = staff.page;
    await admin.getByRole("link", { name: "Promotions" }).click();
    await admin.getByLabel("Code", { exact: true }).fill("OPENING20");
    await admin.getByLabel("Percent", { exact: true }).fill("20");
    await admin.getByLabel("Description (English)").fill("20% off opening week");
    await admin.getByLabel("Descripción (Español)").fill("20% en la semana de apertura");
    await admin.getByRole("button", { name: "Create" }).click();
    await expect(admin.getByRole("listitem").filter({ hasText: "OPENING20" })).toContainText("20% off · everything");

    const stockBefore = await variantStock(request, "TOTE-NATURAL-ONE SIZE");
    await open(page, "/shop/market-tote");
    await page.getByRole("button", { name: /^Add to bag/ }).click();
    await addDrink(page, "flat-white");
    await open(page, "/bag");
    await page.getByPlaceholder("Discount code").fill("opening20");
    await page.getByRole("region", { name: "Discounts" }).getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("20% off opening week")).toBeVisible();
    await fillContact(page, "Refund Test", "refund@example.com");
    const orderId = await payInSandbox(page);
    expect(await variantStock(request, "TOTE-NATURAL-ONE SIZE")).toBe(stockBefore - 1);

    // Sales reflect the paid order.
    await admin.getByRole("link", { name: "Analytics" }).click();
    await expect(admin.getByRole("heading", { name: "Sales" })).toBeVisible();
    await expect(admin.getByRole("list").filter({ hasText: "Market Tote" }).first()).toContainText("Flat White");

    // Refund it (two-step confirm), and the customer sees it immediately.
    await admin.getByRole("link", { name: "Refunds" }).click();
    const item = admin.getByRole("listitem").filter({ hasText: "Refund Test" });
    await item.getByRole("button", { name: "Refund" }).click();
    await item.getByRole("button", { name: /^Refund \$/ }).click();
    await expect(page.getByRole("status").filter({ hasText: "This order was refunded." })).toBeVisible();
    expect(await variantStock(request, "TOTE-NATURAL-ONE SIZE")).toBe(stockBefore);
    const { order } = await (await request.get(`/api/orders/${orderId}`)).json();
    expect(order.status).toBe("refunded");

    // Clean up the code (two-step delete).
    await admin.getByRole("link", { name: "Promotions" }).click();
    const promo = admin.getByRole("listitem").filter({ hasText: "OPENING20" });
    await promo.getByRole("button", { name: "Delete" }).click();
    await promo.getByRole("button", { name: "Confirm delete" }).click();
    await expect(admin.getByText("OPENING20")).toHaveCount(0);
    await staff.context.close();
  });

  test("owner tunes Club rules and sees customers", async ({ browser, baseURL }) => {
    const staff = await staffPage(browser, baseURL!, "owner");
    const admin = staff.page;
    await admin.getByRole("link", { name: "Rewards" }).click();
    await expect(admin.getByRole("heading", { name: "Rewards" })).toBeVisible();
    await expect(admin.getByLabel("Points per dollar")).toHaveValue("10");
    await expect(admin.getByText("Inner Circle").first()).toBeVisible();

    await admin.getByRole("link", { name: "Customers" }).click();
    await admin.getByPlaceholder("Search name or email").fill("sofia");
    await expect(admin.getByText("sofia@atmosfera.cafe")).toBeVisible();

    await admin.getByRole("link", { name: "Stores" }).click();
    await expect(admin.getByRole("heading", { name: "Stores" })).toBeVisible();
    await expect(admin.getByLabel("Monday opens").first()).toBeVisible();
    await expect(admin.getByLabel("Tax rate (%)")).toHaveValue(/8\.25/);
    await staff.context.close();
  });
});

test.describe("Server-side integrity", () => {
  test("the server prices the bag itself, rejects tampered totals and unknown items", async ({ request }) => {
    const line = { lineId: "t1", kind: "coffee", productId: "c-atmosfera-latte", selections: { temperature: "hot", size: "12", milk: "oat", espresso: "double", sweetness: "25" }, quantity: 1, unitPrice: 1, total: 1 };
    const quote = await (await request.post("/api/quote", { data: { lines: [line], storeId: "roma", pickup: { asap: true } } })).json();
    expect(quote.lines[0].unitPrice).toBe(650);
    expect(quote.totals.subtotal).toBe(650);

    const base = { lines: [line], storeId: "roma", pickup: { asap: true }, customer: { name: "Tamper Test", email: "tamper@example.com" }, paymentMethod: "card" };
    const cheap = await request.post("/api/checkout", { data: { ...base, expectedTotal: 1 } });
    expect(cheap.status()).toBe(409);
    expect((await cheap.json()).code).toBe("total_changed");

    const ghost = await request.post("/api/quote", { data: { lines: [{ ...line, productId: "c-does-not-exist" }], storeId: "roma", pickup: { asap: true } } });
    expect((await ghost.json()).issues).toHaveLength(1);

    // An unpaid order cannot be advanced by a customer, and cannot be paid twice.
    const ok = await (await request.post("/api/checkout", { data: { ...base, expectedTotal: quote.totals.total } })).json();
    expect(ok.paid).toBe(false);
    expect((await request.post(`/api/admin/orders/${ok.orderId}`, { data: { action: "ready" } })).status()).toBe(401);
    expect((await request.post("/api/payments/sandbox", { data: { orderId: ok.orderId, method: "card", outcome: "approve" } })).ok()).toBeTruthy();
    // Confirming twice is idempotent: the order is only ever paid once.
    const again = await (await request.post("/api/payments/sandbox", { data: { orderId: ok.orderId, method: "card", outcome: "approve" } })).json();
    expect(again.order.history.filter((h: { status: string }) => h.status === "received")).toHaveLength(1);

    // Staff cannot skip stages: received → ready is refused.
    await staffApi(request, "barista");
    expect((await request.post(`/api/admin/orders/${ok.orderId}`, { data: { action: "ready" } })).ok()).toBeFalsy();
    expect((await request.post(`/api/admin/orders/${ok.orderId}`, { data: { action: "preparing" } })).ok()).toBeTruthy();
  });

  test("pickup windows respect capacity: a full window is no longer offered", async ({ request }) => {
    await staffApi(request, "manager");
    const stores = (await (await request.get("/api/bootstrap")).json()).stores as { id: string; capacityPerSlot: number }[];
    const condesa = stores.find((s) => s.id === "condesa")!;
    try {
      expect((await request.patch("/api/admin/stores/condesa", { data: { capacityPerSlot: 1 } })).ok()).toBeTruthy();
      const line = { lineId: "c1", kind: "coffee", productId: "c-americano", selections: {}, quantity: 1 };
      const input = { lines: [line], storeId: "condesa", pickup: { asap: true } };
      const first = await (await request.post("/api/quote", { data: input })).json();
      const placed = await (await request.post("/api/checkout", { data: { ...input, customer: { name: "Capacity Test", email: "cap@example.com" }, paymentMethod: "card", expectedTotal: first.totals.total } })).json();
      await request.post("/api/payments/sandbox", { data: { orderId: placed.orderId, method: "card", outcome: "approve" } });
      const second = await (await request.post("/api/quote", { data: input })).json();
      expect(second.pickupAt).not.toBe(first.pickupAt);
      expect(second.slots.find((s: { at: string }) => s.at === first.pickupAt).available).toBe(false);
    } finally {
      await request.patch("/api/admin/stores/condesa", { data: { capacityPerSlot: condesa.capacityPerSlot } });
    }
  });
});

async function variantStock(request: import("@playwright/test").APIRequestContext, sku: string) {
  const data = await (await request.get("/api/bootstrap")).json();
  for (const p of data.catalog.merch) for (const v of p.variants) if (v.sku === sku) return v.stock as number;
  throw new Error(`No variant ${sku}`);
}

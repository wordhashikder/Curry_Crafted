import { afterEach, describe, expect, it, vi } from "vitest";
import { handleApi } from "./handler";

const call = (method: string, path: string, body?: unknown, cookies: Record<string, string> = {}) =>
  handleApi({ method, path, query: new URLSearchParams(), body, cookies });

type Product = { id: number; range: "chilled" | "frozen"; pricePence: number; available: boolean; variants: { id: string; pricePence: number }[] };
const products = async () => ((await call("GET", "/api/catalog/products")).data as { products: Product[] }).products;
const line = (p: Product, qty: number) => ({ key: `p${p.id}:${p.variants[0].id}`, type: "product", productId: p.id, variantId: p.variants[0].id, qty });

describe("storefront API", () => {
  afterEach(() => vi.useRealTimers());
  it("is healthy and serves the catalogue", async () => {
    expect((await call("GET", "/api/health")).status).toBe(200);
    const all = await products();
    expect(all.length).toBeGreaterThan(10);
    expect(all.every((p) => p.pricePence > 0 && p.variants.length > 0)).toBe(true);
  });

  it("rejects unknown routes", async () => {
    expect((await call("GET", "/api/nope")).status).toBe(404);
  });

  describe("postcodes", () => {
    it("accepts a chilled-delivery postcode", async () => {
      const r = await call("POST", "/api/postcode", { postcode: "dy9 8du" });
      expect(r.status).toBe(200);
      expect((r.data as { result: { postcode: string; chilled: boolean } }).result).toMatchObject({ postcode: "DY9 8DU", chilled: true });
      expect(r.cookies[0].name).toBe("cc_postcode");
    });
    it("marks other UK postcodes frozen-only", async () => {
      const r = await call("POST", "/api/postcode", { postcode: "SW1A 1AA" });
      expect((r.data as { result: { chilled: boolean; frozen: boolean } }).result).toMatchObject({ chilled: false, frozen: true });
    });
    it("rejects nonsense", async () => {
      expect((await call("POST", "/api/postcode", { postcode: "nope" })).status).toBe(422);
    });
  });

  describe("basket quote", () => {
    it("blocks an empty basket", async () => {
      const q = (await call("POST", "/api/cart/quote", { lines: [] })).data as { quote: { canCheckout: boolean; blockers: string[] } };
      expect(q.quote.canCheckout).toBe(false);
      expect(q.quote.blockers.length).toBeGreaterThan(0);
    });
    it("ignores client-supplied prices and enforces the chilled minimum", async () => {
      const chilled = (await products()).find((p) => p.range === "chilled" && p.available)!;
      const q = (await call("POST", "/api/cart/quote", { lines: [{ ...line(chilled, 1), unitPricePence: 1 }], postcode: "DY9 8DU" })).data as {
        quote: { subtotalPence: number; canCheckout: boolean };
      };
      expect(q.quote.subtotalPence).toBe(chilled.variants[0].pricePence);
      expect(q.quote.canCheckout).toBe(false); // below the £20 minimum
    });
    it("allows checkout once the minimum is met", async () => {
      const chilled = (await products()).find((p) => p.range === "chilled" && p.available)!;
      const qty = Math.ceil(2000 / chilled.variants[0].pricePence);
      const q = (await call("POST", "/api/cart/quote", { lines: [line(chilled, qty)], postcode: "DY9 8DU" })).data as { quote: { canCheckout: boolean } };
      expect(q.quote.canCheckout).toBe(true);
    });
    it("won't deliver chilled food outside the chilled area", async () => {
      const chilled = (await products()).find((p) => p.range === "chilled" && p.available)!;
      const q = (await call("POST", "/api/cart/quote", { lines: [line(chilled, 5)], postcode: "SW1A 1AA" })).data as { quote: { canCheckout: boolean } };
      expect(q.quote.canCheckout).toBe(false);
    });
    it("survives malformed input", async () => {
      for (const lines of [null, "x", [null], [{}], [{ type: "product", productId: "abc", qty: -3 }]]) {
        expect((await call("POST", "/api/cart/quote", { lines })).status).toBe(200);
      }
    });
  });

  describe("auth", () => {
    it("signs the demo customer in with a session cookie", async () => {
      const r = await call("POST", "/api/auth/login", { email: "Demo@CurryCrafted.test", password: "Curry1234!" });
      expect(r.status).toBe(200);
      const session = r.cookies.find((c) => c.name === "cc_session");
      expect(session?.value).toBeTruthy();
      const me = await call("GET", "/api/auth/me", undefined, { cc_session: session!.value });
      expect((me.data as { user: { email: string } | null }).user?.email).toBe("demo@currycrafted.test");
    });
    it("gives the same generic error for a wrong password and an unknown email", async () => {
      const wrong = await call("POST", "/api/auth/login", { email: "demo@currycrafted.test", password: "nope" });
      const unknown = await call("POST", "/api/auth/login", { email: "ghost@example.com", password: "nope" });
      expect(wrong.status).toBe(401);
      expect(unknown.data).toEqual(wrong.data);
    });
    it("validates fields", async () => {
      expect((await call("POST", "/api/auth/login", { email: "x", password: "" })).status).toBe(422);
    });
    it("keeps account data private without a session", async () => {
      expect((await call("GET", "/api/account/orders")).status).toBe(401);
      expect((await call("GET", "/api/account/rewards")).status).toBe(401);
    });
  });

  describe("payment", () => {
    it("rejects unknown orders", async () => {
      expect((await call("POST", "/api/checkout/pay", { reference: "CC-NOPE" })).status).toBe(404);
    });
  });

  describe("click & collect", () => {
    type Slot = { id: string; label: string; available: boolean };
    type Day = { date: string; open: boolean; slots: Slot[] };
    const collectionDays = async () => ((await call("GET", "/api/schedule")).data as { schedule: { collection: Day[] } }).schedule.collection;
    const firstBookable = async (skip = 0) => {
      const options = (await collectionDays()).flatMap((d) => d.slots.filter((s) => s.available).map((s) => ({ date: d.date, slotId: s.id })));
      return options[skip];
    };
    const customer = { name: "Collect Tester", email: "collect@example.com", phone: "07123 456789" };
    const key = () => `collect-${Math.random().toString(36).slice(2)}-${Date.now()}`;
    const checkout = async (extra: Record<string, unknown>, lines: unknown[]) =>
      call("POST", "/api/checkout", { lines, customer, fulfilment: "collection", address: { line1: "", line2: "", city: "", postcode: "" }, idempotencyKey: key(), ...extra });

    it("quotes a collection basket with no postcode, no delivery charge and no delivery minimum", async () => {
      const chilled = (await products()).find((p) => p.range === "chilled" && p.available)!;
      const q = (await call("POST", "/api/cart/quote", { lines: [line(chilled, 1)], fulfilment: "collection" })).data as {
        quote: { fulfilment: string; canCheckout: boolean; deliveryPence: number; totalPence: number; subtotalPence: number };
      };
      expect(q.quote.fulfilment).toBe("collection");
      expect(q.quote.canCheckout).toBe(true); // a single dish, no postcode: impossible for chilled delivery
      expect(q.quote.deliveryPence).toBe(0);
      expect(q.quote.totalPence).toBe(q.quote.subtotalPence);
    });

    it("ignores any postcode for a collection quote, even one that can't be delivered to", async () => {
      const chilled = (await products()).find((p) => p.range === "chilled" && p.available)!;
      const q = (await call("POST", "/api/cart/quote", { lines: [line(chilled, 1)], postcode: "SW1A 1AA", fulfilment: "collection" })).data as { quote: { canCheckout: boolean; postcode: unknown } };
      expect(q.quote.canCheckout).toBe(true);
      expect(q.quote.postcode).toBeNull();
    });

    it("leaves delivery quotes exactly as before, and treats unknown modes as delivery", async () => {
      const chilled = (await products()).find((p) => p.range === "chilled" && p.available)!;
      for (const fulfilment of [undefined, "delivery", "pickup", 5]) {
        const q = (await call("POST", "/api/cart/quote", { lines: [line(chilled, 1)], postcode: "DY9 8DU", fulfilment })).data as { quote: { fulfilment: string; canCheckout: boolean } };
        expect(q.quote.fulfilment).toBe("delivery");
        expect(q.quote.canCheckout).toBe(false); // still below the chilled delivery minimum
      }
    });

    it("publishes bookable collection days and slots", async () => {
      const days = await collectionDays();
      expect(days.length).toBeGreaterThan(0);
      expect(await firstBookable()).toBeTruthy();
    });

    it("places and pays a collection order without an address, and keeps the saved delivery postcode", async () => {
      const chilled = (await products()).find((p) => p.range === "chilled" && p.available)!;
      const frozen = (await products()).find((p) => p.range === "frozen" && p.available)!;
      const slot = (await firstBookable())!;
      const lines = [line(chilled, 1), line(frozen, 1)];
      const quote = ((await call("POST", "/api/cart/quote", { lines, fulfilment: "collection" })).data as { quote: { totalPence: number } }).quote;
      const placed = await checkout({ collectionDate: slot.date, collectionSlotId: slot.slotId, expectedTotalPence: quote.totalPence }, lines);
      expect(placed.status).toBe(200);
      expect(placed.cookies.some((c) => c.name === "cc_postcode")).toBe(false); // a delivery postcode isn't overwritten or cleared
      const { reference } = placed.data as { reference: string };
      const cookie = placed.cookies.find((c) => c.name !== "cc_postcode")!;

      const paid = await call("POST", "/api/checkout/pay", { reference, cardNumber: "4242 4242 4242 4242", expiry: "12/34", cvc: "123" }, { [cookie.name]: cookie.value });
      expect(paid.status).toBe(200);
      const order = ((await call("GET", `/api/orders/${reference}`, undefined, { [cookie.name]: cookie.value })).data as {
        order: { fulfilment: string; collectionDate: string; collectionSlotLabel: string; chilledDate: string | null; frozenDispatchDate: string | null; chilledDeliveryPence: number; frozenDeliveryPence: number; address: { line1: string; postcode: string }; paymentStatus: string };
      }).order;
      expect(order).toMatchObject({ fulfilment: "collection", collectionDate: slot.date, chilledDate: null, frozenDispatchDate: null, chilledDeliveryPence: 0, frozenDeliveryPence: 0, paymentStatus: "paid" });
      expect(order.address).toMatchObject({ line1: "", postcode: "" });
      expect(order.collectionSlotLabel).toContain(String(Number(slot.date.slice(8, 10)))); // the day of the month appears in the label
    });

    it("requires a collection slot, and rejects slots that don't exist", async () => {
      const chilled = (await products()).find((p) => p.range === "chilled" && p.available)!;
      const lines = [line(chilled, 1)];
      const total = ((await call("POST", "/api/cart/quote", { lines, fulfilment: "collection" })).data as { quote: { totalPence: number } }).quote.totalPence;
      expect((await checkout({ expectedTotalPence: total }, lines)).status).toBe(422);
      expect((await checkout({ collectionDate: "2020-01-01", collectionSlotId: "am", expectedTotalPence: total }, lines)).status).toBe(422);
      const slot = (await firstBookable())!;
      expect((await checkout({ collectionDate: slot.date, collectionSlotId: "nope", expectedTotalPence: total }, lines)).status).toBe(422);
    });

    it("refuses a stale total, so prices can't be changed from the browser", async () => {
      const chilled = (await products()).find((p) => p.range === "chilled" && p.available)!;
      const slot = (await firstBookable())!;
      const r = await checkout({ collectionDate: slot.date, collectionSlotId: slot.slotId, expectedTotalPence: 1 }, [line(chilled, 1)]);
      expect(r.status).toBe(409);
    });

    it("stops booking a collection slot once its capacity is reached", async () => {
      const chilled = (await products()).find((p) => p.range === "chilled" && p.available)!;
      const lines = [line(chilled, 1)];
      const total = ((await call("POST", "/api/cart/quote", { lines, fulfilment: "collection" })).data as { quote: { totalPence: number } }).quote.totalPence;
      const slot = (await firstBookable(1))!; // a slot no other test books
      const capacity = 12;
      for (let i = 0; i < capacity; i++) {
        expect((await checkout({ collectionDate: slot.date, collectionSlotId: slot.slotId, expectedTotalPence: total }, lines)).status).toBe(200);
      }
      const over = await checkout({ collectionDate: slot.date, collectionSlotId: slot.slotId, expectedTotalPence: total }, lines);
      expect(over.status).toBe(409);
      expect((over.data as { error: string }).error).toMatch(/slot/i); // the checkout UI reloads the schedule on this wording
    });

    it("enforces the collection lead time on the server", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-12-01T09:00:00Z")); // Tuesday 9am in London
      try {
        const days = await collectionDays();
        const tue = days.find((d) => d.date === "2026-12-01")!;
        const wed = days.find((d) => d.date === "2026-12-02")!;
        expect(tue.open).toBe(false); // every Tuesday slot is under 24 hours away
        expect(tue.slots.every((s) => !s.available)).toBe(true);
        expect(wed.slots.map((s) => s.available)).toEqual([true, true, true]); // 25h, 28h and 31h away
        const chilled = (await products()).find((p) => p.range === "chilled" && p.available)!;
        const lines = [line(chilled, 1)];
        const total = ((await call("POST", "/api/cart/quote", { lines, fulfilment: "collection" })).data as { quote: { totalPence: number } }).quote.totalPence;
        const tooSoon = await checkout({ collectionDate: "2026-12-01", collectionSlotId: "pm", expectedTotalPence: total }, lines);
        expect(tooSoon.status).toBe(409);
      } finally {
        vi.useRealTimers();
      }
    });

    it("still requires a full valid address for delivery orders", async () => {
      const chilled = (await products()).find((p) => p.range === "chilled" && p.available)!;
      const r = await call("POST", "/api/checkout", { lines: [line(chilled, 5)], customer, idempotencyKey: key(), address: { line1: "", line2: "", city: "", postcode: "" } });
      expect(r.status).toBe(422);
      expect((r.data as { fields: Record<string, string> }).fields).toHaveProperty("line1");
      expect((r.data as { fields: Record<string, string> }).fields).toHaveProperty("postcode");
    });
  });
});

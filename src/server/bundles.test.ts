import { describe, expect, it } from "vitest";
import { handleApi } from "./handler";
import { db } from "./store";

/* Meal bundles: catalogue, server-side validation and pricing, basket quote, checkout and order creation. */

const call = (method: string, path: string, body?: unknown, cookies: Record<string, string> = {}) =>
  handleApi({ method, path, query: new URLSearchParams(), body, cookies });

type Product = { id: number; slug: string; range: "chilled" | "frozen"; category: string; pricePence: number; available: boolean; variants: { id: string; pricePence: number }[] };
type Bundle = { id: number; slug: string; name: string; range: "chilled" | "frozen"; mainsCount: number; sidesCount: number; pricePence: number; saveUpToPence: number };
type Pricing = {
  valid: boolean;
  problems: string[];
  items: { productId: number; qty: number; kind: string; unitPricePence: number }[];
  bundlePricePence: number;
  separatelyPence: number;
  savingPence: number;
  mainsSelected: number;
  sidesSelected: number;
};
type QuoteLine = { key: string; type: string; purchasable: boolean; eligible: boolean; issue: string | null; qty: number; lineTotalPence: number; unitPricePence: number; contents: { productId: number; qty: number; kind?: string }[] | null; bundle?: { savingPence: number; separatelyPence: number } };
type Quote = { lines: QuoteLine[]; subtotalPence: number; totalPence: number; deliveryPence: number; canCheckout: boolean; blockers: string[]; chilled: { status: string } | null; frozen: { status: string } | null };

const MAINS = ["chicken", "lamb", "vegetarian"];
const products = async () => ((await call("GET", "/api/catalog/products")).data as { products: Product[] }).products;
const bundles = async () => ((await call("GET", "/api/catalog/bundles")).data as { bundles: Bundle[] }).bundles;
const bySlug = async (slug: string) => (await bundles()).find((b) => b.slug === slug)!;

/** Picks the most expensive available dishes (so the bundle always saves money), cycling when more are needed. */
async function fill(b: Bundle, opts: { cheap?: boolean } = {}) {
  const all = (await products()).filter((p) => p.range === b.range && p.available);
  const sort = (list: Product[]) => list.sort((x, y) => (opts.cheap ? x.pricePence - y.pricePence : y.pricePence - x.pricePence));
  const mains = sort(all.filter((p) => MAINS.includes(p.category)));
  const sides = sort(all.filter((p) => !MAINS.includes(p.category)));
  const picks = new Map<number, number>();
  for (let i = 0; i < b.mainsCount; i++) picks.set(mains[i % mains.length].id, (picks.get(mains[i % mains.length].id) ?? 0) + 1);
  for (let i = 0; i < b.sidesCount; i++) picks.set(sides[i % sides.length].id, (picks.get(sides[i % sides.length].id) ?? 0) + 1);
  return { selections: [...picks].map(([productId, qty]) => ({ productId, qty })), mains, sides, all };
}

const price = async (body: unknown, cookies: Record<string, string> = {}) => {
  const r = await call("POST", "/api/bundles/price", body, cookies);
  return { status: r.status, ...(r.data as { pricing: Pricing; delivery: { status: string; message: string }; canAdd: boolean }) };
};
const quote = async (lines: unknown[], postcode: string | null) => ((await call("POST", "/api/cart/quote", { lines, postcode })).data as { quote: Quote }).quote;
const bundleLine = (b: Bundle, selections: unknown, qty = 1, key = `b:${b.id}:${Math.random().toString(36).slice(2)}`) => ({ key, type: "bundle", bundleId: b.id, selections, qty });

describe("bundle catalogue", () => {
  it("offers the three designed bundles in both chilled and frozen", async () => {
    const all = await bundles();
    for (const range of ["chilled", "frozen"] as const) {
      const mine = all.filter((b) => b.range === range);
      expect(mine.map((b) => [b.name, b.mainsCount, b.sidesCount])).toEqual([
        ["The Solo Supper", 1, 1],
        ["Dinner for Two", 2, 2],
        ["The Family Table", 4, 4],
      ]);
    }
  });

  it("matches the design's chilled prices and 'save up to' figures", async () => {
    const chilled = (await bundles()).filter((b) => b.range === "chilled");
    expect(chilled.map((b) => b.pricePence)).toEqual([975, 1895, 3595]);
    expect(chilled.map((b) => b.saveUpToPence)).toEqual([270, 595, 1385]);
  });

  it("works out 'save up to' from live product prices", async () => {
    for (const b of await bundles()) {
      const { mains, sides } = await fill(b);
      const max = mains[0].pricePence * b.mainsCount + sides[0].pricePence * b.sidesCount;
      expect(b.saveUpToPence).toBe(Math.max(0, max - b.pricePence));
    }
  });
});

describe("POST /api/bundles/price", () => {
  it.each(["solo-supper", "dinner-for-two", "family-table", "frozen-solo-supper", "frozen-dinner-for-two", "frozen-family-table"])("accepts a complete %s and prices it from the catalogue", async (slug) => {
    const b = await bySlug(slug);
    const { selections, all } = await fill(b);
    const r = await price({ bundleId: b.id, selections, postcode: b.range === "chilled" ? "DY9 8DU" : "SW1A 1AA" });
    expect(r.status).toBe(200);
    expect(r.pricing.valid).toBe(true);
    expect(r.pricing.mainsSelected).toBe(b.mainsCount);
    expect(r.pricing.sidesSelected).toBe(b.sidesCount);
    const expected = selections.reduce((s, sel) => s + all.find((p) => p.id === sel.productId)!.pricePence * sel.qty, 0);
    expect(r.pricing.separatelyPence).toBe(expected);
    expect(r.pricing.bundlePricePence).toBe(b.pricePence);
    expect(r.pricing.savingPence).toBe(expected - b.pricePence);
    expect(r.pricing.savingPence).toBeGreaterThan(0);
    expect(r.canAdd).toBe(true);
  });

  it("reproduces the design's Family Table example: £41.95 separately, £35.95 bundle, £6.00 saved", async () => {
    const b = await bySlug("family-table");
    const ps = await products();
    const id = (slug: string) => ps.find((p) => p.slug === slug)!.id;
    const selections = ["butter-chicken", "chicken-tikka-masala", "lamb-rogan-josh", "tarka-dal", "jeera-basmati-rice", "butter-naan", "onion-bhajis", "mint-raita"].map((s) => ({ productId: id(s), qty: 1 }));
    const r = await price({ bundleId: b.id, selections, postcode: "DY9 8DU" });
    expect(r.pricing).toMatchObject({ valid: true, separatelyPence: 4195, bundlePricePence: 3595, savingPence: 600 });
    // Mains are listed before sides.
    expect(r.pricing.items.map((i) => i.kind)).toEqual(["main", "main", "main", "main", "side", "side", "side", "side"]);
  });

  it("counts quantities, so the same dish can fill several slots", async () => {
    const b = await bySlug("dinner-for-two");
    const { mains, sides } = await fill(b);
    const r = await price({ bundleId: b.id, selections: [{ productId: mains[0].id, qty: 2 }, { productId: sides[0].id, qty: 1 }, { productId: sides[0].id, qty: 1 }], postcode: "DY9 8DU" });
    expect(r.pricing.valid).toBe(true);
    expect(r.pricing.items).toHaveLength(2);
    expect(r.pricing.separatelyPence).toBe(mains[0].pricePence * 2 + sides[0].pricePence * 2);
  });

  it("rejects too few mains or sides (incomplete bundle)", async () => {
    const b = await bySlug("family-table");
    const { selections } = await fill(b);
    const r = await price({ bundleId: b.id, selections: selections.slice(1) });
    expect(r.pricing.valid).toBe(false);
    expect(r.canAdd).toBe(false);
    expect(r.pricing.problems.join(" ")).toMatch(/Choose .*more/);
  });

  it("rejects too many mains", async () => {
    const b = await bySlug("solo-supper");
    const { mains, sides } = await fill(b);
    const r = await price({ bundleId: b.id, selections: [{ productId: mains[0].id, qty: 2 }, { productId: sides[0].id, qty: 1 }] });
    expect(r.pricing.valid).toBe(false);
    expect(r.pricing.problems[0]).toMatch(/Too many mains/);
  });

  it("rejects too many sides", async () => {
    const b = await bySlug("dinner-for-two");
    const { mains, sides } = await fill(b);
    const r = await price({ bundleId: b.id, selections: [{ productId: mains[0].id, qty: 2 }, { productId: sides[0].id, qty: 3 }] });
    expect(r.pricing.valid).toBe(false);
    expect(r.pricing.problems[0]).toMatch(/Too many sides/);
  });

  it("never mixes chilled and frozen dishes in one bundle", async () => {
    const b = await bySlug("solo-supper");
    const frozenMain = (await products()).find((p) => p.range === "frozen" && MAINS.includes(p.category) && p.available)!;
    const { sides } = await fill(b);
    const r = await price({ bundleId: b.id, selections: [{ productId: frozenMain.id, qty: 1 }, { productId: sides[0].id, qty: 1 }] });
    expect(r.pricing.valid).toBe(false);
    expect(r.pricing.problems.join(" ")).toMatch(/chilled bundle and can only contain chilled dishes/);
  });

  it("rejects unavailable and unknown dishes", async () => {
    const b = await bySlug("frozen-solo-supper");
    const out = (await products()).find((p) => !p.available)!; // garden vegetable curry is out of stock in the seed
    const { sides } = await fill(b);
    expect((await price({ bundleId: b.id, selections: [{ productId: out.id, qty: 1 }, { productId: sides[0].id, qty: 1 }] })).pricing.valid).toBe(false);
    expect((await price({ bundleId: b.id, selections: [{ productId: 99999, qty: 1 }, { productId: sides[0].id, qty: 1 }] })).pricing.valid).toBe(false);
  });

  it("ignores any price or discount sent by the browser", async () => {
    const b = await bySlug("dinner-for-two");
    const { selections } = await fill(b);
    const honest = await price({ bundleId: b.id, selections });
    const sneaky = await price({ bundleId: b.id, pricePence: 1, savingPence: 99999, selections: selections.map((s) => ({ ...s, unitPricePence: 1 })) });
    expect(sneaky.pricing).toEqual(honest.pricing);
  });

  it("returns 404 for an unknown bundle and survives malformed selections", async () => {
    expect((await price({ bundleId: 424242, selections: [] })).status).toBe(404);
    const b = await bySlug("solo-supper");
    for (const selections of [null, "x", [null], [{}], [{ productId: "abc", qty: -3 }], Array.from({ length: 500 }, () => ({ productId: 1, qty: 1 }))]) {
      const r = await price({ bundleId: b.id, selections });
      expect(r.status).toBe(200);
      expect(r.pricing.valid).toBe(false);
    }
  });

  describe("delivery rules", () => {
    it("allows a chilled bundle to a chilled postcode", async () => {
      const b = await bySlug("solo-supper");
      const r = await price({ bundleId: b.id, selections: (await fill(b)).selections, postcode: "DY9 8DU" });
      expect(r.delivery.status).toBe("ok");
      expect(r.canAdd).toBe(true);
    });
    it("refuses a chilled bundle outside the chilled area with a clear message", async () => {
      const b = await bySlug("solo-supper");
      const r = await price({ bundleId: b.id, selections: (await fill(b)).selections, postcode: "EH1 1YZ" });
      expect(r.delivery.status).toBe("ineligible");
      expect(r.delivery.message).toMatch(/Chilled delivery isn't available for EH1 1YZ/);
      expect(r.canAdd).toBe(false);
    });
    it("asks for a postcode before a chilled bundle when none is known", async () => {
      const b = await bySlug("solo-supper");
      const r = await price({ bundleId: b.id, selections: (await fill(b)).selections });
      expect(r.delivery.status).toBe("unchecked");
    });
    it("uses the saved postcode cookie when the body has none", async () => {
      const b = await bySlug("solo-supper");
      const r = await price({ bundleId: b.id, selections: (await fill(b)).selections }, { cc_postcode: "EH1 1YZ" });
      expect(r.delivery.status).toBe("ineligible");
    });
    it("delivers frozen bundles UK-wide", async () => {
      const b = await bySlug("frozen-family-table");
      for (const postcode of ["EH1 1YZ", "SW1A 1AA", "DY9 8DU", null]) {
        expect((await price({ bundleId: b.id, selections: (await fill(b)).selections, postcode })).delivery.status).toBe("ok");
      }
    });
  });
});

describe("bundles in the basket quote", () => {
  it("keeps every chosen dish on the basket line, with its kind and price", async () => {
    const b = await bySlug("family-table");
    const { selections } = await fill(b);
    const q = await quote([bundleLine(b, selections)], "DY9 8DU");
    const line = q.lines[0];
    expect(line).toMatchObject({ type: "bundle", purchasable: true, eligible: true, unitPricePence: b.pricePence, lineTotalPence: b.pricePence });
    expect(line.contents!.reduce((s, c) => s + c.qty, 0)).toBe(8);
    expect(line.contents!.every((c) => c.kind === "main" || c.kind === "side")).toBe(true);
    expect(line.bundle!.savingPence).toBe(line.bundle!.separatelyPence - b.pricePence);
  });

  it("refuses an incomplete bundle and blocks checkout", async () => {
    const b = await bySlug("family-table");
    const { selections } = await fill(b);
    const q = await quote([bundleLine(b, selections.slice(0, 2))], "DY9 8DU");
    expect(q.lines[0].purchasable).toBe(false);
    expect(q.lines[0].issue).toMatch(/Choose/);
    expect(q.canCheckout).toBe(false);
    expect(q.subtotalPence).toBe(0);
  });

  it("adds multiple bundles as separate lines and totals them correctly", async () => {
    const solo = await bySlug("solo-supper");
    const two = await bySlug("dinner-for-two");
    const family = await bySlug("family-table");
    const lines = [bundleLine(solo, (await fill(solo)).selections), bundleLine(two, (await fill(two, { cheap: true })).selections, 2), bundleLine(family, (await fill(family)).selections)];
    const q = await quote(lines, "DY9 8DU");
    expect(q.lines).toHaveLength(3);
    const subtotal = solo.pricePence + two.pricePence * 2 + family.pricePence;
    expect(q.subtotalPence).toBe(subtotal);
    expect(q.deliveryPence).toBe(0); // over the £40 free chilled delivery threshold
    expect(q.totalPence).toBe(subtotal);
    expect(q.canCheckout).toBe(true);
  });

  it("removing a bundle drops it from the totals", async () => {
    const solo = await bySlug("solo-supper");
    const family = await bySlug("family-table");
    const a = bundleLine(solo, (await fill(solo)).selections);
    const c = bundleLine(family, (await fill(family)).selections);
    const both = await quote([a, c], "DY9 8DU");
    const one = await quote([c], "DY9 8DU");
    expect(both.subtotalPence - one.subtotalPence).toBe(solo.pricePence);
    expect(one.lines.map((l) => l.key)).toEqual([c.key]);
  });

  it("applies the chilled minimum and delivery charge to bundles", async () => {
    const solo = await bySlug("solo-supper");
    const q = await quote([bundleLine(solo, (await fill(solo)).selections)], "DY9 8DU");
    expect(q.canCheckout).toBe(false);
    expect(q.blockers.join(" ")).toMatch(/£20.00 chilled minimum/);
    const two = await bySlug("dinner-for-two");
    const q2 = await quote([bundleLine(two, (await fill(two)).selections, 2)], "DY9 8DU");
    expect(q2.canCheckout).toBe(true);
    expect(q2.subtotalPence).toBe(two.pricePence * 2);
    expect(q2.deliveryPence).toBe(399); // £37.90 is under the £40 free chilled delivery threshold
    const q3 = await quote([bundleLine(two, (await fill(two)).selections, 1), bundleLine(solo, (await fill(solo)).selections)], "DY9 8DU");
    expect(q3.subtotalPence).toBe(two.pricePence + solo.pricePence);
    expect(q3.deliveryPence).toBe(399);
  });

  it("blocks chilled bundles outside the chilled area but lets frozen through", async () => {
    const chilled = await bySlug("family-table");
    const frozen = await bySlug("frozen-family-table");
    const q = await quote([bundleLine(chilled, (await fill(chilled)).selections), bundleLine(frozen, (await fill(frozen)).selections)], "EH1 1YZ");
    expect(q.lines[0].eligible).toBe(false);
    expect(q.lines[1].eligible).toBe(true);
    expect(q.chilled!.status).toBe("ineligible");
    expect(q.frozen!.status).toBe("ok");
    expect(q.canCheckout).toBe(false);
    const frozenOnly = await quote([bundleLine(frozen, (await fill(frozen)).selections)], "EH1 1YZ");
    expect(frozenOnly.canCheckout).toBe(true);
  });

  it("caps bundle quantity per line", async () => {
    const b = await bySlug("frozen-family-table");
    const q = await quote([bundleLine(b, (await fill(b)).selections, 50)], "SW1A 1AA");
    expect(q.lines[0].qty).toBe(6);
  });
});

describe("checkout and order creation with bundles", () => {
  const checkout = async (lines: unknown[], postcode: string, extra: Record<string, unknown> = {}) => {
    const q = await quote(lines, postcode);
    let chilledDate: string | undefined;
    let chilledSlotId: string | undefined;
    if (q.chilled) {
      const sched = (await call("GET", "/api/schedule")).data as { schedule: { chilled: { date: string; open: boolean; slots: { id: string; available: boolean }[] }[] } };
      const day = sched.schedule.chilled.find((d) => d.open && d.slots.some((s) => s.available))!;
      chilledDate = day.date;
      chilledSlotId = day.slots.find((s) => s.available)!.id;
    }
    return call("POST", "/api/checkout", {
      customer: { name: "Test Customer", email: "test@example.com", phone: "07700 900123" },
      address: { line1: "1 Test Street", city: "Stourbridge", postcode },
      lines,
      idempotencyKey: `test-${Math.random().toString(36).slice(2)}-${Date.now()}`,
      expectedTotalPence: q.totalPence,
      chilledDate,
      chilledSlotId,
      ...extra,
    });
  };

  it("creates and pays an order holding two different bundles, keeping each bundle's dishes", async () => {
    const family = await bySlug("family-table");
    const two = await bySlug("dinner-for-two");
    const famSel = (await fill(family)).selections;
    const twoSel = (await fill(two, { cheap: true })).selections;
    const lines = [bundleLine(family, famSel), bundleLine(two, twoSel)];
    const r = await checkout(lines, "DY9 8DU");
    expect(r.status).toBe(200);
    const { reference, totalPence } = r.data as { reference: string; totalPence: number };
    expect(totalPence).toBe(family.pricePence + two.pricePence); // £54.90 is over the free delivery threshold
    // The checkout response remembers the order in a cookie, which the payment call must carry.
    const remembered = Object.fromEntries(r.cookies.map((c) => [c.name, c.value]));

    const pay = await call("POST", "/api/checkout/pay", { reference, cardNumber: "4242 4242 4242 4242", expiry: "12/39", cvc: "123", name: "Test Customer" }, remembered);
    expect(pay.status).toBe(200);

    const order = db().orders.find((o) => o.reference === reference)!;
    expect(order.paymentStatus).toBe("paid");
    const items = db().orderItems.filter((i) => i.orderId === order.id);
    expect(items).toHaveLength(2);
    expect(items.every((i) => i.kind === "bundle")).toBe(true);
    const fam = items.find((i) => i.refId === family.id)!;
    expect(fam.unitPricePence).toBe(family.pricePence);
    expect(fam.contents!.map((c) => ({ productId: c.productId, qty: c.qty })).sort((a, b) => a.productId - b.productId)).toEqual([...famSel].sort((a, b) => a.productId - b.productId));
  });

  it("refuses to create an order containing an incomplete bundle", async () => {
    const family = await bySlug("family-table");
    const r = await checkout([bundleLine(family, (await fill(family)).selections.slice(0, 1)), bundleLine(await bySlug("dinner-for-two"), (await fill(await bySlug("dinner-for-two"))).selections, 2)], "DY9 8DU");
    expect(r.status).toBe(409);
  });

  it("refuses a chilled bundle order to a non-chilled postcode", async () => {
    const family = await bySlug("family-table");
    const r = await checkout([bundleLine(family, (await fill(family)).selections)], "EH1 1YZ");
    expect(r.status).toBe(409);
    expect((r.data as { error: string }).error).toMatch(/chilled/i);
  });

  it("rejects a tampered total", async () => {
    const b = await bySlug("frozen-family-table");
    const r = await checkout([bundleLine(b, (await fill(b)).selections)], "SW1A 1AA", { expectedTotalPence: 1 });
    expect(r.status).toBe(409);
  });

  it("creates a UK-wide frozen bundle order", async () => {
    const b = await bySlug("frozen-family-table");
    const r = await checkout([bundleLine(b, (await fill(b)).selections)], "EH1 1YZ");
    expect(r.status).toBe(200);
    const order = db().orders.find((o) => o.reference === (r.data as { reference: string }).reference)!;
    expect(order.subtotalPence).toBe(b.pricePence);
    expect(order.frozenEstimate).toBeTruthy();
  });
});

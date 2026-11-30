import { describe, expect, it } from "vitest";
import { getBundles, getProducts } from "@/server/catalog";
import { countPicks, draftStatus, eligibleDishes, maxReachableStep, sanitiseDraft, selectionsOf, setPick, type BundleDraft } from "./bundle-draft";

/* The builder's client-side rules: selection limits, quantity changes, step gating and draft restore. */

const products = getProducts();
const bundles = getBundles(products);
const find = (slug: string) => bundles.find((b) => b.slug === slug)!;

function draftFor(slug: string): BundleDraft {
  const b = find(slug);
  return { range: b.range, bundleId: b.id, picks: {}, step: 1 };
}

describe("bundle builder rules", () => {
  it("only lists dishes from the chosen range", () => {
    for (const range of ["chilled", "frozen"] as const) {
      const { mains, sides } = eligibleDishes(products, range);
      expect([...mains, ...sides].every((p) => p.range === range)).toBe(true);
      expect(mains.length).toBeGreaterThan(0);
      expect(sides.length).toBeGreaterThan(0);
    }
  });

  it.each([
    ["solo-supper", 1, 1],
    ["dinner-for-two", 2, 2],
    ["family-table", 4, 4],
    ["frozen-family-table", 4, 4],
  ])("%s stops at %i mains and %i sides", (slug, mainsCount, sidesCount) => {
    const d = draftFor(slug);
    const { mains, sides } = eligibleDishes(products, d.range);
    const avail = (l: typeof mains) => l.filter((p) => p.available);
    let picks = d.picks;
    for (let i = 0; i < 10; i++) picks = setPick(picks, avail(mains)[i % avail(mains).length], (picks[avail(mains)[i % avail(mains).length].id] ?? 0) + 1, mains, mainsCount);
    for (let i = 0; i < 10; i++) picks = setPick(picks, avail(sides)[i % avail(sides).length], (picks[avail(sides)[i % avail(sides).length].id] ?? 0) + 1, sides, sidesCount);
    expect(countPicks(mains, picks)).toBe(mainsCount);
    expect(countPicks(sides, picks)).toBe(sidesCount);
    const s = draftStatus({ ...d, picks }, bundles, products);
    expect(s.complete).toBe(true);
    expect(maxReachableStep(s)).toBe(3);
  });

  it("changes quantities up and down and removes a dish at zero", () => {
    const d = draftFor("family-table");
    const { mains } = eligibleDishes(products, d.range);
    const dish = mains.find((p) => p.available)!;
    let picks = setPick({}, dish, 3, mains, 4);
    expect(picks[dish.id]).toBe(3);
    picks = setPick(picks, dish, 5, mains, 4); // over the limit: unchanged
    expect(picks[dish.id]).toBe(3);
    picks = setPick(picks, dish, 1, mains, 4);
    expect(picks[dish.id]).toBe(1);
    picks = setPick(picks, dish, 0, mains, 4);
    expect(dish.id in picks).toBe(false);
  });

  it("won't pick an unavailable dish", () => {
    const out = products.find((p) => !p.available)!;
    const { mains } = eligibleDishes(products, out.range);
    expect(setPick({}, out, 1, mains, 4)).toEqual({});
  });

  it("can't skip ahead of an unfinished step", () => {
    const d = draftFor("dinner-for-two");
    expect(maxReachableStep(draftStatus({ ...d, bundleId: null }, bundles, products))).toBe(0);
    expect(maxReachableStep(draftStatus(d, bundles, products))).toBe(1);
    const { mains } = eligibleDishes(products, d.range);
    const picks = setPick({}, mains[0], 2, mains, 2);
    expect(maxReachableStep(draftStatus({ ...d, picks }, bundles, products))).toBe(2);
  });

  it("estimates bought-separately and saving from product prices", () => {
    const d = draftFor("family-table");
    const id = (slug: string) => products.find((p) => p.slug === slug)!.id;
    const picks = Object.fromEntries(["butter-chicken", "chicken-tikka-masala", "lamb-rogan-josh", "tarka-dal", "jeera-basmati-rice", "butter-naan", "onion-bhajis", "mint-raita"].map((s) => [id(s), 1]));
    const s = draftStatus({ ...d, picks }, bundles, products);
    expect(s.separatelyPence).toBe(4195);
    expect(s.savingPence).toBe(600);
    expect(selectionsOf({ ...d, picks }, products)).toHaveLength(8);
  });

  it("restores a saved draft but drops anything that no longer fits", () => {
    const d = draftFor("solo-supper");
    const { mains, sides } = eligibleDishes(products, d.range);
    const ok = sanitiseDraft({ ...d, picks: { [mains[0].id]: 1, [sides[0].id]: 1 }, step: 3 }, bundles, products)!;
    expect(ok.step).toBe(3);
    // Overfilled: picks are cleared and the customer goes back to choosing mains.
    const over = sanitiseDraft({ ...d, picks: { [mains[0].id]: 5 }, step: 3 }, bundles, products)!;
    expect(over.picks).toEqual({});
    expect(over.step).toBe(1);
    // Frozen dish in a chilled draft is ignored.
    const frozenMain = eligibleDishes(products, "frozen").mains[0];
    const mixed = sanitiseDraft({ ...d, picks: { [frozenMain.id]: 1 }, step: 2 }, bundles, products)!;
    expect(mixed.picks).toEqual({});
    // Bundle from the other range or garbage: start again.
    expect(sanitiseDraft({ range: "frozen", bundleId: d.bundleId, picks: {}, step: 2 }, bundles, products)!.bundleId).toBeNull();
    expect(sanitiseDraft("nope", bundles, products)).toBeNull();
  });
});

/*
 * Client-side bundle builder state: pure helpers shared by the builder UI and its unit tests.
 * Nothing here is trusted for pricing. The server re-validates and re-prices every bundle
 * (POST /api/bundles/price and the basket quote).
 */
import { MAIN_CATEGORIES, type BundleDTO, type BundleSelection, type ProductDTO, type Range } from "./types";

export type Picks = Record<number, number>;
export type BundleDraft = { range: Range; bundleId: number | null; picks: Picks; step: number };

export const DRAFT_KEY = "cc_bundle_draft_v1";
export const STEPS = ["Choose a bundle", "Select mains", "Select sides", "Review"] as const;

export const isMain = (p: Pick<ProductDTO, "category">) => MAIN_CATEGORIES.includes(p.category);

/** Dishes a bundle of this range can hold: same range only, mains or sides. Unavailable dishes are listed but can't be picked. */
export function eligibleDishes(products: ProductDTO[], range: Range) {
  const pool = products.filter((p) => p.range === range);
  return { mains: pool.filter(isMain), sides: pool.filter((p) => !isMain(p)) };
}

export function countPicks(list: ProductDTO[], picks: Picks): number {
  return list.reduce((sum, p) => sum + (picks[p.id] ?? 0), 0);
}

/**
 * Sets one dish's quantity while respecting the bundle's limit for that dish type.
 * Returns the unchanged picks when the change would overfill the bundle or the dish can't be picked.
 */
export function setPick(picks: Picks, product: ProductDTO, qty: number, group: ProductDTO[], limit: number): Picks {
  const want = Math.max(0, Math.floor(qty));
  if (want > 0 && !product.available) return picks;
  const others = countPicks(group, picks) - (picks[product.id] ?? 0);
  if (others + want > limit) return picks;
  const next = { ...picks };
  if (want === 0) delete next[product.id];
  else next[product.id] = want;
  return next;
}

export type DraftStatus = {
  bundle: BundleDTO | null;
  mainsHave: number;
  sidesHave: number;
  mainsNeed: number;
  sidesNeed: number;
  mainsDone: boolean;
  sidesDone: boolean;
  complete: boolean;
  /** Client estimate only, for instant feedback. The review step shows the server's figures. */
  separatelyPence: number;
  savingPence: number;
};

export function draftStatus(draft: BundleDraft, bundles: BundleDTO[], products: ProductDTO[]): DraftStatus {
  const bundle = bundles.find((b) => b.id === draft.bundleId && b.range === draft.range) ?? null;
  const { mains, sides } = eligibleDishes(products, draft.range);
  const mainsHave = countPicks(mains, draft.picks);
  const sidesHave = countPicks(sides, draft.picks);
  const mainsNeed = bundle?.mainsCount ?? 0;
  const sidesNeed = bundle?.sidesCount ?? 0;
  const mainsDone = Boolean(bundle) && mainsHave === mainsNeed;
  const sidesDone = Boolean(bundle) && sidesHave === sidesNeed;
  const separatelyPence = [...mains, ...sides].reduce((sum, p) => sum + p.pricePence * (draft.picks[p.id] ?? 0), 0);
  return {
    bundle,
    mainsHave,
    sidesHave,
    mainsNeed,
    sidesNeed,
    mainsDone,
    sidesDone,
    complete: mainsDone && sidesDone,
    separatelyPence,
    savingPence: bundle ? separatelyPence - bundle.pricePence : 0,
  };
}

/** The furthest step a customer may open: they can't skip ahead of an unfinished step. */
export function maxReachableStep(status: DraftStatus): number {
  if (!status.bundle) return 0;
  if (!status.mainsDone) return 1;
  if (!status.sidesDone) return 2;
  return 3;
}

export function selectionsOf(draft: BundleDraft, products: ProductDTO[]): BundleSelection[] {
  const { mains, sides } = eligibleDishes(products, draft.range);
  return [...mains, ...sides].filter((p) => (draft.picks[p.id] ?? 0) > 0).map((p) => ({ productId: p.id, qty: draft.picks[p.id] }));
}

/**
 * Cleans a draft restored from browser storage (or anything else untrusted) against today's catalogue:
 * drops unknown, unavailable or wrong-range dishes, drops picks that overfill the bundle, and clamps the step.
 */
export function sanitiseDraft(raw: unknown, bundles: BundleDTO[], products: ProductDTO[]): BundleDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const range: Range = r.range === "frozen" ? "frozen" : "chilled";
  const bundle = bundles.find((b) => b.id === r.bundleId && b.range === range) ?? null;
  const { mains, sides } = eligibleDishes(products, range);
  let picks: Picks = {};
  const rawPicks = r.picks && typeof r.picks === "object" ? (r.picks as Record<string, unknown>) : {};
  for (const p of [...mains, ...sides]) {
    const q = Number(rawPicks[p.id]);
    if (!Number.isInteger(q) || q <= 0 || !p.available) continue;
    picks[p.id] = q;
  }
  if (!bundle || countPicks(mains, picks) > bundle.mainsCount || countPicks(sides, picks) > bundle.sidesCount) picks = {};
  const draft: BundleDraft = { range, bundleId: bundle?.id ?? null, picks, step: 0 };
  const wanted = Number.isInteger(r.step) ? (r.step as number) : 0;
  draft.step = Math.max(0, Math.min(wanted, maxReachableStep(draftStatus(draft, bundles, products))));
  return draft;
}

import type { BundleContent, BundleDTO, BundlePricing, PostcodeResult, ProductDTO } from "@/lib/types";
import { MAIN_CATEGORIES } from "@/lib/types";
import { checkPostcode, getBundles, getProducts } from "./catalog";
import { count, isObject, whole } from "./util";

/*
 * Bundle validation and pricing: the single source of truth for what a bundle contains and what it costs.
 * The browser only sends a bundle id and { productId, qty } pairs. Names, prices, the bundle price, the
 * "bought separately" value and the saving are always worked out here from the catalogue.
 * Used by the basket quote (and therefore checkout and order creation) and by POST /api/bundles/price.
 */

/** Upper bound on how many selection rows are read from a request, so a hostile payload can't make us loop forever. */
const MAX_SELECTION_ROWS = 40;
/** A bundle line can be ordered up to this many times. */
export const MAX_BUNDLES_PER_LINE = 6;

export function bundleKind(product: Pick<ProductDTO, "category">): "main" | "side" {
  return MAIN_CATEGORIES.includes(product.category) ? "main" : "side";
}

/**
 * Validates and prices one bundle's selections.
 * `valid` is true only when every dish exists, is in stock, is in the bundle's range, and the bundle holds
 * exactly the required number of mains and sides.
 */
export function priceBundle(bundle: BundleDTO, rawSelections: unknown, products: ProductDTO[] = getProducts()): BundlePricing {
  const productById = new Map(products.map((p) => [p.id, p]));
  const problems: string[] = [];
  // Merge duplicate rows for the same dish, ignoring anything malformed.
  const merged = new Map<number, number>();
  for (const sel of (Array.isArray(rawSelections) ? rawSelections : []).slice(0, MAX_SELECTION_ROWS)) {
    if (!isObject(sel)) continue;
    const id = whole(sel.productId);
    const qty = whole(sel.qty);
    if (id === null || qty === null || qty <= 0) continue;
    merged.set(id, Math.min(99, (merged.get(id) ?? 0) + qty));
  }

  const items: BundleContent[] = [];
  let mains = 0;
  let sides = 0;
  for (const [id, qty] of merged) {
    const p = productById.get(id);
    if (!p) {
      problems.push("A dish in this bundle is no longer on our menu. Rebuild the bundle to continue.");
      continue;
    }
    if (!p.available) {
      problems.push(`${p.name} is currently unavailable. Rebuild the bundle to continue.`);
      continue;
    }
    // Bundles are never mixed-range: chilled and frozen are fulfilled separately.
    if (p.range !== bundle.range) {
      problems.push(`This is a ${bundle.range} bundle and can only contain ${bundle.range} dishes.`);
      continue;
    }
    const kind = bundleKind(p);
    if (kind === "main") mains += qty;
    else sides += qty;
    items.push({ productId: p.id, name: p.name, qty, kind, unitPricePence: p.pricePence, image: p.image, variantLabel: p.variants[0]?.label ?? null });
  }
  // Mains first, then sides, each in catalogue order: stable for the basket, the order and the receipt.
  const order = new Map(products.map((p, i) => [p.id, i]));
  items.sort((a, b) => (a.kind === b.kind ? (order.get(a.productId) ?? 0) - (order.get(b.productId) ?? 0) : a.kind === "main" ? -1 : 1));

  if (mains > bundle.mainsCount) problems.push(`Too many mains: this bundle holds ${count(bundle.mainsCount, "main")}.`);
  else if (mains < bundle.mainsCount) problems.push(`Choose ${count(bundle.mainsCount - mains, "more main")}.`);
  if (sides > bundle.sidesCount) problems.push(`Too many sides: this bundle holds ${count(bundle.sidesCount, "side")}.`);
  else if (sides < bundle.sidesCount) problems.push(`Choose ${count(bundle.sidesCount - sides, "more side")}.`);

  const separatelyPence = items.reduce((sum, it) => sum + (it.unitPricePence ?? 0) * it.qty, 0);
  return {
    bundleId: bundle.id,
    range: bundle.range,
    mainsCount: bundle.mainsCount,
    sidesCount: bundle.sidesCount,
    mainsSelected: mains,
    sidesSelected: sides,
    items,
    valid: problems.length === 0,
    problems: [...new Set(problems)],
    bundlePricePence: bundle.pricePence,
    separatelyPence,
    // Negative when the chosen dishes cost less on their own than the bundle price; the UI never shows a negative saving.
    savingPence: separatelyPence - bundle.pricePence,
  };
}

/** Delivery check for a bundle's range at a postcode, using the same rules as the basket. */
export function bundleDelivery(range: BundleDTO["range"], rawPostcode: unknown): { status: "ok" | "unchecked" | "ineligible"; message: string; postcode: PostcodeResult | null } {
  let pc: PostcodeResult | null = null;
  if (rawPostcode) {
    const checked = checkPostcode(rawPostcode);
    pc = checked.valid ? checked.result : null;
  }
  if (range === "chilled") {
    if (!pc) return { status: "unchecked", message: "Chilled bundles are delivered to selected postcodes. Check your postcode to add this bundle.", postcode: null };
    if (!pc.chilled) return { status: "ineligible", message: `Chilled delivery isn't available for ${pc.postcode}. Try a frozen bundle, delivered UK-wide.`, postcode: pc };
    return { status: "ok", message: `Chilled delivery is available for ${pc.postcode}.`, postcode: pc };
  }
  if (pc && !pc.frozen) return { status: "ineligible", message: pc.frozenNote || `Frozen delivery isn't available for ${pc.postcode}.`, postcode: pc };
  return { status: "ok", message: pc ? `Frozen delivery is available for ${pc.postcode} by tracked courier.` : "Frozen bundles are delivered UK-wide by tracked courier.", postcode: pc };
}

export function findBundle(rawId: unknown, bundles: BundleDTO[] = getBundles()): BundleDTO | null {
  const id = whole(rawId);
  return bundles.find((b) => b.id === id) ?? null;
}

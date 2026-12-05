import type { ProductDTO } from "./types";

/*
 * Front-end demonstration data for the Group orders page. Group ordering (one shared link, everyone picks,
 * one payment) isn't built yet, so these groups are samples. Every dish is a real catalogue product, priced
 * from today's menu when the page loads.
 */

type GroupLine = { slug: string; qty: number };

const OPEN_GROUP = {
  name: "Khanas club",
  code: "CC-XOZU-LH2M",
  openedDaysAgo: 5,
  members: [
    { name: "Imran", items: 2 },
    { name: "Sumon", items: 0 },
  ],
};

const SAVED_GROUPS: { id: string; name: string; members: number; lines: GroupLine[] }[] = [
  { id: "khanas-club", name: "Khanas club", members: 2, lines: [{ slug: "onion-bhajis", qty: 1 }, { slug: "lamb-madras", qty: 1 }] },
  { id: "friday-curry-club", name: "Friday curry club", members: 6, lines: [{ slug: "butter-chicken", qty: 6 }, { slug: "lamb-bhuna", qty: 4 }, { slug: "dal-makhani", qty: 5 }] },
  { id: "office-lunch", name: "Office lunch — Solent", members: 11, lines: [{ slug: "chicken-tikka-masala", qty: 6 }, { slug: "chicken-madras", qty: 5 }, { slug: "saag-paneer", qty: 4 }] },
];

export type GroupDish = { productId: number; variantId: string; name: string; range: "chilled" | "frozen"; qty: number; pricePence: number; available: boolean; maxPerOrder: number };
export type SavedGroup = { id: string; name: string; members: number; items: number; totalPence: number; dishes: GroupDish[] };
export type OpenGroup = { name: string; code: string; openedAt: string; members: { name: string; items: number }[] };

export function demoGroups(products: ProductDTO[], now = new Date()): { open: OpenGroup; saved: SavedGroup[] } {
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const saved = SAVED_GROUPS.map((g) => {
    const dishes = g.lines.flatMap(({ slug, qty }) => {
      const p = bySlug.get(slug);
      if (!p) return [];
      const v = p.variants[0];
      return [{ productId: p.id, variantId: v.id, name: p.name, range: p.range, qty, pricePence: v.pricePence, available: p.available, maxPerOrder: p.maxPerOrder }];
    });
    return {
      id: g.id,
      name: g.name,
      members: g.members,
      items: dishes.reduce((s, d) => s + d.qty, 0),
      totalPence: dishes.reduce((s, d) => s + d.qty * d.pricePence, 0),
      dishes,
    };
  });
  return {
    open: { name: OPEN_GROUP.name, code: OPEN_GROUP.code, openedAt: new Date(now.getTime() - OPEN_GROUP.openedDaysAgo * 86_400_000).toISOString(), members: OPEN_GROUP.members },
    saved,
  };
}

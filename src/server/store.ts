import { scryptSync, randomBytes, timingSafeEqual } from "crypto";
import seed from "./seed.json";
import type { Fulfilment, StoreConfig, Variant, Nutrition } from "@/lib/types";

/*
 * The whole "database": plain in-memory collections, seeded from seed.json.
 *
 * Nothing external is needed (no Python, no PostgreSQL). Data lives in the Node
 * process, so accounts, orders and rewards created while browsing are reset when
 * the dev server restarts. The catalogue, delivery rules and copy always come from
 * seed.json, which is the one file to edit to change products, prices or rules.
 */

export type ProductRec = {
  id: number;
  slug: string;
  name: string;
  range: "chilled" | "frozen";
  category: string;
  shortDescription: string;
  description: string;
  image: string;
  gallery: string[];
  variants: Variant[];
  dietary: string[];
  spiceLevel: number;
  ingredients: string;
  allergens: string[];
  mayContain: string[];
  nutrition: Nutrition | null;
  storage: string;
  preparation: string[];
  servings: string;
  active: boolean;
  inStock: boolean;
  maxPerOrder: number;
  popularity: number;
  featured: boolean;
  createdAt: Date;
};

export type BundleRec = {
  id: number;
  slug: string;
  name: string;
  description: string;
  image: string;
  range: "chilled" | "frozen";
  serves: string;
  mainsCount: number;
  sidesCount: number;
  pricePence: number;
  sortOrder: number;
  active: boolean;
};

export type UserRec = {
  id: number;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  referralCode: string;
  referredByUserId: number | null;
  marketingEmail: boolean;
  marketingSms: boolean;
};

export type AddressRec = { id: number; userId: number; label: string; line1: string; line2: string; city: string; postcode: string; isDefault: boolean };

export type OrderRec = {
  id: number;
  reference: string;
  idempotencyKey: string;
  userId: number | null;
  name: string;
  email: string;
  phone: string;
  address: { line1: string; line2: string; city: string; postcode: string };
  status: string;
  paymentStatus: string;
  paymentMode: string;
  subtotalPence: number;
  promoCode: string | null;
  discountPence: number;
  rewardPointsRedeemed: number;
  rewardDiscountPence: number;
  chilledDeliveryPence: number;
  frozenDeliveryPence: number;
  totalPence: number;
  pointsEarned: number;
  chilledDate: string | null;
  chilledSlotId: string | null;
  chilledSlotLabel: string | null;
  /** "delivery" (default) or "collection" (Click & Collect: the address fields are empty and nothing is dispatched). */
  fulfilment: Fulfilment;
  collectionDate: string | null;
  collectionSlotId: string | null;
  collectionSlotLabel: string | null;
  frozenDispatchDate: string | null;
  frozenEstimate: string | null;
  createdAt: Date;
  paidAt: Date | null;
};

export type OrderItemRec = {
  id: number;
  orderId: number;
  kind: string;
  refId: number;
  variantId: string | null;
  name: string;
  image: string;
  range: string;
  variantLabel: string | null;
  quantity: number;
  unitPricePence: number;
  lineTotalPence: number;
  contents: { productId: number; name: string; qty: number }[] | null;
};

export type RewardTx = { id: number; userId: number; orderId: number | null; kind: string; points: number; description: string; expiresAt: Date | null; createdAt: Date };
export type ReferralRec = { id: number; referrerUserId: number; referredUserId: number; status: string; rewardPoints: number; createdAt: Date; qualifiedAt: Date | null };
export type PromoRec = { code: string; kind: "percent" | "fixed"; value: number; minSpendPence: number; description: string; active: boolean };
export type FrozenRestrictionRec = { id: number; prefix: string; kind: string; surchargePence: number; note: string };

export type Store = {
  config: StoreConfig;
  products: ProductRec[];
  bundles: BundleRec[];
  chilledPostcodes: { prefix: string; active: boolean }[];
  frozenRestrictions: FrozenRestrictionRec[];
  promoCodes: PromoRec[];
  users: UserRec[];
  sessions: Map<string, { userId: number; expires: number }>;
  addresses: AddressRec[];
  orders: OrderRec[];
  orderItems: OrderItemRec[];
  rewardTx: RewardTx[];
  referrals: ReferralRec[];
  newsletter: Set<string>;
  contactMessages: { name: string; email: string; topic: string; message: string; createdAt: Date }[];
  seq: Record<string, number>;
};

export function nextId(s: Store, table: string): number {
  s.seq[table] = (s.seq[table] ?? 0) + 1;
  return s.seq[table];
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hex] = stored.split(":");
  if (!salt || !hex) return false;
  const expected = Buffer.from(hex, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const DAY = 86_400_000;

function build(): Store {
  const s: Store = {
    config: seed.config as StoreConfig,
    products: [],
    bundles: [],
    chilledPostcodes: seed.chilledPostcodes.map((prefix) => ({ prefix, active: true })),
    frozenRestrictions: [],
    promoCodes: seed.promoCodes.map((p) => ({ ...p, kind: p.kind as PromoRec["kind"], active: true })),
    users: [],
    sessions: new Map(),
    addresses: [],
    orders: [],
    orderItems: [],
    rewardTx: [],
    referrals: [],
    newsletter: new Set(),
    contactMessages: [],
    seq: {},
  };

  for (const p of seed.products) {
    const { daysAgo, ...rest } = p;
    s.products.push({ ...(rest as unknown as Omit<ProductRec, "id" | "createdAt">), id: nextId(s, "products"), createdAt: new Date(Date.now() - daysAgo * DAY) });
  }
  for (const b of seed.bundles) {
    s.bundles.push({ ...(b as Omit<BundleRec, "id" | "active">), id: nextId(s, "bundles"), active: true });
  }
  for (const r of seed.frozenRestrictions) {
    s.frozenRestrictions.push({ ...r, id: nextId(s, "frozen_restrictions") });
  }

  // A ready-made demo customer so the account area can be explored straight away.
  const demo: UserRec = {
    id: nextId(s, "users"),
    name: "Demo Customer",
    email: "demo@currycrafted.test",
    phone: "07700 900123",
    passwordHash: hashPassword("Curry1234!"),
    referralCode: "DEMO-CURRY",
    referredByUserId: null,
    marketingEmail: true,
    marketingSms: false,
  };
  s.users.push(demo);
  const now = new Date();
  s.rewardTx.push({
    id: nextId(s, "reward_transactions"),
    userId: demo.id,
    orderId: null,
    kind: "earn",
    points: 250,
    description: "Welcome bonus",
    expiresAt: new Date(now.getTime() + 365 * DAY),
    createdAt: now,
  });
  seedDemoAddresses(s, demo);
  seedDemoOrders(s, demo, now);
  seedDemoReferrals(s, demo, now);
  return s;
}

/** Two saved addresses for the demo customer, both inside the chilled delivery area (DY / B6x postcodes). */
function seedDemoAddresses(s: Store, user: UserRec) {
  const samples = [
    { label: "Home", line1: "12 Bridge Street", line2: "", city: "Stourbridge", postcode: "DY8 1AB", isDefault: true },
    { label: "Work", line1: "Jubilee House, 3 The Square", line2: "", city: "Dudley", postcode: "DY1 1HP", isDefault: false },
  ];
  for (const a of samples) s.addresses.push({ ...a, id: nextId(s, "addresses"), userId: user.id });
}

/*
 * Two sample referrals for the demo customer: one friend whose qualifying first order earned the
 * referral reward, and one who has joined but not ordered yet. Points follow the existing referral rules.
 */
function seedDemoReferrals(s: Store, user: UserRec, now: Date) {
  const rules = s.config.referral;
  const expiryMonths = s.config.rewards.expiryMonths;
  const friends = [
    { name: "Dev Patel", email: "dev.patel@example.test", daysAgo: 6, qualified: true },
    { name: "Alice Wren", email: "alice.wren@example.test", daysAgo: 2, qualified: false },
  ];
  for (const f of friends) {
    const createdAt = new Date(now.getTime() - f.daysAgo * DAY);
    const friend: UserRec = {
      id: nextId(s, "users"),
      name: f.name,
      email: f.email,
      phone: "",
      passwordHash: hashPassword(randomBytes(12).toString("hex")),
      referralCode: `REF-${randomBytes(3).toString("hex").toUpperCase()}`,
      referredByUserId: user.id,
      marketingEmail: false,
      marketingSms: false,
    };
    s.users.push(friend);
    const qualifiedAt = f.qualified ? new Date(createdAt.getTime() + DAY) : null;
    s.referrals.push({
      id: nextId(s, "referrals"),
      referrerUserId: user.id,
      referredUserId: friend.id,
      status: f.qualified ? "qualified" : "registered",
      rewardPoints: f.qualified ? rules.referrerPoints : 0,
      createdAt,
      qualifiedAt,
    });
    if (qualifiedAt) {
      const expiresAt = new Date(new Date(qualifiedAt).setUTCMonth(qualifiedAt.getUTCMonth() + expiryMonths));
      s.rewardTx.push({ id: nextId(s, "reward_transactions"), userId: user.id, orderId: null, kind: "referral", points: rules.referrerPoints, description: "Referral reward: your friend placed a qualifying order", expiresAt, createdAt: qualifiedAt });
      s.rewardTx.push({ id: nextId(s, "reward_transactions"), userId: friend.id, orderId: null, kind: "referral", points: rules.friendPoints, description: "Welcome reward for joining through a friend", expiresAt, createdAt: qualifiedAt });
    }
  }
}

/*
 * Three sample orders for the demo customer, so the account dashboard (overview, orders, order details)
 * has something to show. Every dish is a real catalogue product at its current price; points follow the
 * same rule as checkout. Demo data only: nothing here is billed.
 */
function seedDemoOrders(s: Store, user: UserRec, now: Date) {
  const products = new Map(s.products.map((p) => [p.slug, p]));
  const longDay = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "long", day: "numeric", month: "long" }).format(d);
  const isoDay = (d: Date) => d.toISOString().slice(0, 10);
  const home = s.addresses.find((a) => a.userId === user.id && a.isDefault);
  const address = home ? { line1: home.line1, line2: home.line2, city: home.city, postcode: home.postcode } : { line1: "", line2: "", city: "", postcode: "" };
  const rules = s.config.rewards;
  const samples: {
    reference: string;
    status: string;
    fulfilment: Fulfilment;
    placedDaysAgo: number;
    slotInDays: number;
    slotLabel: string;
    lines: [slug: string, qty: number][];
  }[] = [
    { reference: "CC-24831", status: "confirmed", fulfilment: "collection", placedDaysAgo: 1, slotInDays: 2, slotLabel: "10am – 1pm", lines: [["balti-lamb", 2], ["mushroom-pulao-rice", 1]] },
    { reference: "CC-24817", status: "preparing", fulfilment: "delivery", placedDaysAgo: 3, slotInDays: 1, slotLabel: "10am – 1pm", lines: [["lamb-madras", 2], ["butter-chicken", 1], ["tarka-dal", 1], ["butter-naan", 1], ["jeera-basmati-rice", 1]] },
    { reference: "CC-24798", status: "delivered", fulfilment: "delivery", placedDaysAgo: 12, slotInDays: -10, slotLabel: "1pm – 4pm", lines: [["chicken-tikka-masala", 2], ["jeera-basmati-rice", 2], ["popadoms", 1], ["mango-lassi", 1]] },
  ];
  for (const sample of samples) {
    const createdAt = new Date(now.getTime() - sample.placedDaysAgo * DAY);
    const slotDate = new Date(now.getTime() + sample.slotInDays * DAY);
    const slotLabel = `${longDay(slotDate)}, ${sample.slotLabel}`;
    const lines = sample.lines.flatMap(([slug, qty]) => {
      const p = products.get(slug);
      return p ? [{ p, qty, variant: p.variants[0] }] : [];
    });
    const subtotalPence = lines.reduce((sum, l) => sum + l.variant.pricePence * l.qty, 0);
    const collecting = sample.fulfilment === "collection";
    const chilled = s.config.delivery.chilled;
    const chilledDeliveryPence = collecting || (chilled.freeOverPence !== null && subtotalPence >= chilled.freeOverPence) ? 0 : chilled.chargePence;
    const pointsEarned = Math.floor(subtotalPence / 100) * rules.pointsPerPound * (rules.doublePoints.active ? 2 : 1);
    const order: OrderRec = {
      id: nextId(s, "orders"),
      reference: sample.reference,
      idempotencyKey: `demo-${sample.reference}`,
      userId: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      address: collecting ? { line1: "", line2: "", city: "", postcode: "" } : address,
      status: sample.status,
      paymentStatus: "paid",
      paymentMode: "demo",
      subtotalPence,
      promoCode: null,
      discountPence: 0,
      rewardPointsRedeemed: 0,
      rewardDiscountPence: 0,
      chilledDeliveryPence,
      frozenDeliveryPence: 0,
      totalPence: subtotalPence + chilledDeliveryPence,
      pointsEarned,
      chilledDate: collecting ? null : isoDay(slotDate),
      chilledSlotId: collecting ? null : "demo",
      chilledSlotLabel: collecting ? null : slotLabel,
      fulfilment: sample.fulfilment,
      collectionDate: collecting ? isoDay(slotDate) : null,
      collectionSlotId: collecting ? "demo" : null,
      collectionSlotLabel: collecting ? slotLabel : null,
      frozenDispatchDate: null,
      frozenEstimate: null,
      createdAt,
      paidAt: createdAt,
    };
    s.orders.push(order);
    for (const l of lines) {
      s.orderItems.push({
        id: nextId(s, "order_items"),
        orderId: order.id,
        kind: "product",
        refId: l.p.id,
        variantId: l.variant.id,
        name: l.p.name,
        image: l.p.image,
        range: l.p.range,
        variantLabel: l.variant.label,
        quantity: l.qty,
        unitPricePence: l.variant.pricePence,
        lineTotalPence: l.variant.pricePence * l.qty,
        contents: null,
      });
    }
    s.rewardTx.push({
      id: nextId(s, "reward_transactions"),
      userId: user.id,
      orderId: order.id,
      kind: "earn",
      points: pointsEarned,
      description: `Earned on order ${order.reference}${rules.doublePoints.active ? " (double points)" : ""}`,
      expiresAt: new Date(new Date(createdAt).setUTCMonth(createdAt.getUTCMonth() + rules.expiryMonths)),
      createdAt,
    });
  }
}

const g = globalThis as typeof globalThis & { __ccStore?: Store };

/** One store per Node process, shared by server components and API route handlers (and kept across hot reloads). */
export function db(): Store {
  return (g.__ccStore ??= build());
}

import { formatShortDay, type DashboardOrder } from "./dashboard";
import type { Plan } from "./dashboard-demo";

/*
 * Front-end demonstration of account notifications. There is no notifications backend yet, so the list is
 * built from the customer's real activity (orders, points) plus their demo meal plan. Read state lives in
 * the browser (see dashboard-demo.ts).
 */

export type PointsEntry = { id: number; kind: string; points: number; description: string; createdAt: string };

export type DashboardNotification = { id: string; title: string; body: string; at: string };

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export function buildNotifications(orders: DashboardOrder[], history: PointsEntry[], plans: Plan[]): DashboardNotification[] {
  const list: DashboardNotification[] = [];

  for (const o of orders) {
    const placed = new Date(o.placedAt).getTime();
    const where = o.fulfilment === "collection" ? "Collection" : "Delivery";
    list.push({
      id: `order-confirmed:${o.reference}`,
      title: `Order ${o.reference} confirmed`,
      body: `Payment received. ${where}${o.slotLabel ? ` on ${o.slotLabel}` : " details are in My orders"}.`,
      at: o.placedAt,
    });
    if (o.status === "in_production") {
      list.push({ id: `order-production:${o.reference}`, title: `Order ${o.reference} is in production`, body: "Your order is being cooked.", at: new Date(placed + 12 * HOUR).toISOString() });
    }
    if (o.status === "completed") {
      list.push({
        id: `order-completed:${o.reference}`,
        title: `Order ${o.reference} ${o.fulfilment === "collection" ? "collected" : "delivered"}`,
        body: "Enjoyed it? You can leave a review from My orders.",
        at: new Date(placed + 2 * DAY).toISOString(),
      });
    }
  }

  for (const h of history) {
    if (h.points <= 0 || (h.kind !== "earn" && h.kind !== "referral")) continue;
    list.push({ id: `points:${h.id}`, title: `${h.points.toLocaleString("en-GB")} loyalty points added`, body: `${h.description}.`, at: h.createdAt });
  }

  for (const p of plans) {
    if (p.status !== "active") continue;
    const next = new Date(p.nextBox).getTime();
    list.push({
      id: `plan:${p.id}:${p.nextBox}`,
      title: `Your ${p.name} renews ${formatShortDay(p.nextBox)}`,
      body: "Skip or pause it from Plans if you're away.",
      // Sent three days before the box, but never dated in the future (start of today at the latest).
      at: new Date(Math.min(next - 3 * DAY, new Date().setUTCHours(0, 0, 0, 0))).toISOString(),
    });
  }

  return list.sort((a, b) => b.at.localeCompare(a.at));
}

import type { OrderItemRow, OrderRow } from "./orders";

/*
 * Customer dashboard helpers shared by the server pages and the client views.
 * The order data itself is unchanged: these only map it onto the names used in the dashboard design.
 */

export type DashboardStatus = "new" | "in_production" | "packed" | "ready" | "completed" | "cancelled";

/** Order statuses as the dashboard shows them (design names), mapped from the order's stored status. */
const STATUS_MAP: Record<string, DashboardStatus> = {
  confirmed: "new",
  preparing: "in_production",
  dispatched: "packed",
  ready: "ready",
  delivered: "completed",
  collected: "completed",
  cancelled: "cancelled",
};

export const DASHBOARD_STATUS_LABELS: Record<DashboardStatus, string> = {
  new: "New",
  in_production: "In production",
  packed: "Packed",
  ready: "Ready to collect",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const STATUS_FILTERS: DashboardStatus[] = ["new", "in_production", "packed", "ready", "completed", "cancelled"];

export function dashboardStatus(status: string): DashboardStatus {
  return STATUS_MAP[status] ?? "new";
}

/** Orders that are still on their way to the customer (shown as "In progress" on the overview). */
export function isInProgress(status: string): boolean {
  const s = dashboardStatus(status);
  return s !== "completed" && s !== "cancelled";
}

/** An order as the dashboard client views receive it (dates as ISO strings, so it crosses the server/client boundary cleanly). */
export type DashboardOrder = {
  reference: string;
  status: DashboardStatus;
  paid: boolean;
  fulfilment: "delivery" | "collection";
  placedAt: string;
  address: { line1: string; line2: string; city: string; postcode: string };
  slotLabel: string | null;
  subtotalPence: number;
  discountPence: number;
  rewardDiscountPence: number;
  deliveryPence: number;
  totalPence: number;
  pointsEarned: number;
  items: { name: string; quantity: number; lineTotalPence: number }[];
};

export function toDashboardOrder(order: OrderRow, items: OrderItemRow[]): DashboardOrder {
  const collecting = order.fulfilment === "collection";
  return {
    reference: order.reference,
    status: dashboardStatus(order.status),
    paid: order.paymentStatus === "paid",
    fulfilment: collecting ? "collection" : "delivery",
    placedAt: order.createdAt.toISOString(),
    address: order.address,
    slotLabel: collecting ? order.collectionSlotLabel : (order.chilledSlotLabel ?? order.frozenEstimate),
    subtotalPence: order.subtotalPence,
    discountPence: order.discountPence,
    rewardDiscountPence: order.rewardDiscountPence,
    deliveryPence: order.chilledDeliveryPence + order.frozenDeliveryPence,
    totalPence: order.totalPence,
    pointsEarned: order.pointsEarned,
    items: items.map((i) => ({ name: i.name, quantity: i.quantity, lineTotalPence: i.lineTotalPence })),
  };
}

const LONDON = "Europe/London";

/** "28 Nov 2026, 12:19" */
export function formatPlaced(iso: string): string {
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat("en-GB", { timeZone: LONDON, day: "numeric", month: "short", year: "numeric" }).format(d);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: LONDON, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  return `${date}, ${time}`;
}

/** "Fri 13 Feb" */
export function formatShortDay(iso: string): string {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: LONDON, weekday: "short", day: "numeric", month: "short" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("weekday")} ${get("day")} ${get("month")}`;
}

export function itemCount(order: DashboardOrder): number {
  return order.items.reduce((sum, i) => sum + i.quantity, 0);
}

/** "2× Balti Lamb · 1× Mushroom Pulao Rice +2 more" */
export function itemSummary(order: DashboardOrder, shown = 3): string {
  const head = order.items.slice(0, shown).map((i) => `${i.quantity}× ${i.name}`).join(" · ");
  const rest = order.items.length - shown;
  return rest > 0 ? `${head} +${rest} more` : head;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

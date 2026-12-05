import type { Metadata } from "next";
import { NotificationsView } from "@/components/dashboard/notifications-view";
import { requireUser } from "@/lib/auth";
import { getConfig } from "@/lib/config";
import { toDashboardOrder } from "@/lib/dashboard";
import { getOrdersForUser, getRewardSummary } from "@/lib/orders";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  await requireUser("/account/notifications");
  const [orders, rewards, config] = await Promise.all([getOrdersForUser(), getRewardSummary(), getConfig()]);
  return (
    <NotificationsView
      orders={orders.map(({ order, items }) => toDashboardOrder(order, items))}
      history={rewards.history.map((h) => ({ id: h.id, kind: h.kind, points: h.points, description: h.description, createdAt: h.createdAt.toISOString() }))}
      contactEmail={config.contact.email}
    />
  );
}

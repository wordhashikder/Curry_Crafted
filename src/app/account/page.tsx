import type { Metadata } from "next";
import { DashboardOverview } from "@/components/dashboard/overview";
import { requireUser } from "@/lib/auth";
import { getConfig } from "@/lib/config";
import { isInProgress, toDashboardOrder } from "@/lib/dashboard";
import { getOrdersForUser, getRewardSummary } from "@/lib/orders";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My account" };

export default async function AccountOverview() {
  await requireUser();
  const [orders, rewards, config] = await Promise.all([getOrdersForUser(), getRewardSummary(), getConfig()]);
  return (
    <DashboardOverview
      orders={orders.map(({ order, items }) => toDashboardOrder(order, items))}
      lifetimeSpentPence={orders.reduce((sum, { order }) => sum + order.totalPence, 0)}
      inProgress={orders.filter(({ order }) => isInProgress(order.status)).length}
      points={rewards.balance}
      pointsPerPound={config.rewards.pointsPerPound}
    />
  );
}

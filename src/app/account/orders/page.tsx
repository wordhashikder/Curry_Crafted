import type { Metadata } from "next";
import { OrdersView } from "@/components/dashboard/orders-view";
import { requireUser } from "@/lib/auth";
import { getConfig } from "@/lib/config";
import { toDashboardOrder } from "@/lib/dashboard";
import { getOrdersForUser } from "@/lib/orders";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My orders" };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ order?: string | string[] }> }) {
  await requireUser("/account/orders");
  const [orders, config, params] = await Promise.all([getOrdersForUser(), getConfig(), searchParams]);
  const initialOrder = typeof params.order === "string" ? params.order : null;
  return (
    <OrdersView
      orders={orders.map(({ order, items }) => toDashboardOrder(order, items))}
      pickupName={config.collection.location.name}
      initialOrder={initialOrder}
    />
  );
}

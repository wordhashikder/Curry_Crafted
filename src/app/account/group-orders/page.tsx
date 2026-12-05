import type { Metadata } from "next";
import { GroupOrdersView } from "@/components/dashboard/group-orders-view";
import { requireUser } from "@/lib/auth";
import { getProducts } from "@/lib/catalog";
import { demoGroups } from "@/lib/dashboard-groups";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Group orders" };

export default async function GroupOrdersPage() {
  await requireUser("/account/group-orders");
  const { open, saved } = demoGroups(await getProducts());
  return <GroupOrdersView open={open} saved={saved} />;
}

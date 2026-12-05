import type { Metadata } from "next";
import { PlansView } from "@/components/dashboard/plans-view";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My plans" };

export default async function PlansPage() {
  await requireUser("/account/plans");
  return <PlansView />;
}

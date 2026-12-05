import type { Metadata } from "next";
import { AddressesView } from "@/components/dashboard/addresses-view";
import { requireUser } from "@/lib/auth";
import { getAddresses } from "@/lib/orders";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My addresses" };

export default async function AddressesPage() {
  await requireUser("/account/addresses");
  const addresses = await getAddresses();
  return <AddressesView initial={addresses} />;
}

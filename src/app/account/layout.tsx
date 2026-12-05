import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ReorderButton, SignOutButton } from "@/components/account-ui";
import { dashBtn } from "@/components/dashboard/buttons";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { getCurrentUser } from "@/lib/auth";
import { initials, toDashboardOrder } from "@/lib/dashboard";
import { getOrdersForUser, getRewardSummary } from "@/lib/orders";

export const dynamic = "force-dynamic";

/** Shared customer dashboard layout: greeting header and sidebar navigation for every /account page. */
export default async function AccountLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const [orders, rewards] = await Promise.all([getOrdersForUser(), getRewardSummary()]);
  const latest = orders[0]?.order.reference;

  return (
    <div className="pb-14 lg:pb-16">
      <header className="container-x">
        <div className="flex flex-col gap-5 border-b border-[#e6dec9] py-7 sm:flex-row sm:items-center sm:justify-between md:py-9">
          <div className="flex items-center gap-4 md:gap-5">
            <span aria-hidden="true" className="display grid h-12 w-12 flex-none place-items-center rounded-full bg-forest text-lg text-gold md:h-14 md:w-14 md:text-xl">
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-[#a68346]">Your account</p>
              <p className="display mt-1 text-[1.75rem] text-forest md:text-[2.5rem]">Good to see you, {user.name.split(" ")[0]}.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/account/rewards" className="inline-flex h-[2.125rem] items-center rounded-md bg-[#efe4cf] px-4 text-[0.7rem] font-bold uppercase tracking-[0.06em] text-[#ac7c1d] transition-colors hover:bg-[#e8d9bb]">
              {rewards.balance.toLocaleString("en-GB")} points
            </Link>
            {latest ? (
              <ReorderButton reference={latest} label="Order again" showIcon={false} className={dashBtn("gold-deep", "sm", "px-5")} />
            ) : (
              <Link href="/shop" className={dashBtn("gold-deep", "sm", "px-5")}>Order again</Link>
            )}
            <SignOutButton className={dashBtn("outline-dark", "sm", "px-5")} />
          </div>
        </div>
      </header>
      <div className="container-x grid gap-6 pt-6 md:pt-8 lg:grid-cols-[18.875rem_minmax(0,1fr)] lg:gap-8">
        <DashboardSidebar
          orders={orders.map(({ order, items }) => toDashboardOrder(order, items))}
          history={rewards.history.map((h) => ({ id: h.id, kind: h.kind, points: h.points, description: h.description, createdAt: h.createdAt.toISOString() }))}
        />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { dashBtn } from "@/components/dashboard/buttons";
import { CopyButton } from "@/components/dashboard/copy-button";
import { dashCard } from "@/components/dashboard/form";
import { cx } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getConfig } from "@/lib/config";
import { formatShortDay, initials } from "@/lib/dashboard";
import { getRewardSummary } from "@/lib/orders";
import { formatPrice } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Refer a friend" };

/** Refer a friend: the customer's code and link, and their referral activity (existing referral rules and data). */
export default async function ReferPage() {
  const user = await requireUser("/account/refer");
  const [summary, config, h] = await Promise.all([getRewardSummary(), getConfig(), headers()]);
  const { referral } = config;
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000").split(",")[0].trim();
  const proto = (h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")).split(",")[0].trim();
  const link = `${process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? `${proto}://${host}`}/register?ref=${user.referralCode}`;

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Refer a friend</h1>
      <section className="rounded-xl border border-[#ead9b3] bg-[linear-gradient(110deg,#f6ead0_0%,#f3e5c6_55%,#efdcb6_100%)] p-6 sm:p-8">
        <p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-[#ac7c1d]">Your referral code</p>
        <p className="display mt-3 break-all text-[2.25rem] font-normal text-forest sm:text-[2.5rem]">{user.referralCode}</p>
        <p className="mt-3 max-w-2xl text-[0.92rem] leading-relaxed text-charcoal/80">
          Share the link. When a friend&apos;s first order is {formatPrice(referral.minQualifyingOrderPence)} or more, you get {referral.referrerPoints} points and they get {referral.friendPoints} points.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <CopyButton value={link} label="Copy referral link" copiedMessage="Referral link copied to your clipboard." className={dashBtn("gold", "lg", "shadow-[0_10px_20px_-12px_rgba(172,124,29,0.8)]")} />
          <Link href="/shop" className={dashBtn("outline", "lg", "border-forest/25 bg-transparent")}>Spend your points</Link>
        </div>
      </section>

      <section aria-labelledby="referral-activity" className={cx(dashCard, "p-6 sm:p-8")}>
        <h2 id="referral-activity" className="display text-[1.75rem] font-normal text-charcoal sm:text-[2rem]">Referral activity</h2>
        {summary.referrals.length === 0 ? (
          <p className="mt-5 text-sm text-charcoal/70">No one has joined with your link yet. Share it and your referrals will appear here.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#ece6d8]">
            {summary.referrals.map(({ referral: row, friendName }) => {
              const rewarded = row.status === "qualified";
              return (
                <li key={row.id} className="flex items-center gap-4 py-4">
                  <span aria-hidden="true" className="grid h-10 w-10 flex-none place-items-center rounded-full bg-[#efece5] text-[0.75rem] font-semibold text-charcoal/70">{initials(friendName)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.95rem] font-semibold text-charcoal">{friendName}</p>
                    <p className="mt-0.5 text-[0.78rem] text-charcoal/55">{formatShortDay(row.createdAt.toISOString())}</p>
                  </div>
                  <span className={cx("rounded-md px-2.5 py-1 text-[0.62rem] font-bold uppercase tracking-[0.06em]", rewarded ? "bg-[#e1ede5] text-[#2f6b4a]" : "bg-[#e6eef5] text-[#2f5d80]")}>
                    {rewarded ? "Rewarded" : "Joined"}
                  </span>
                  <span className={cx("w-12 flex-none text-right text-[0.95rem] tabular-nums", rewarded ? "font-semibold text-charcoal" : "text-charcoal/40")}>{rewarded ? `+${row.rewardPoints}` : "–"}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

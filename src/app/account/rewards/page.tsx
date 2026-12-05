import type { Metadata } from "next";
import { dashCard } from "@/components/dashboard/form";
import { cx } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getConfig } from "@/lib/config";
import { formatShortDay } from "@/lib/dashboard";
import { getRewardSummary } from "@/lib/orders";
import { formatPrice } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Loyalty" };

function StatCard({ label, value, sub, tone }: { label: string; value: string; sub: string; tone: "gold" | "forest" | "green" }) {
  const tones = { gold: "bg-[#d6a44c] text-forest", forest: "bg-forest text-white", green: "bg-[#3f7350] text-white" };
  return (
    <div className={cx("relative overflow-hidden rounded-xl px-7 pb-6 pt-7", tones[tone])}>
      <span aria-hidden="true" className={cx("pointer-events-none absolute -right-8 -top-12 h-40 w-40 rounded-full", tone === "gold" ? "bg-[#b98a37]/60" : "bg-black/15")} />
      <p className={cx("relative text-[0.68rem] font-bold uppercase tracking-[0.16em]", tone === "gold" ? "text-forest/75" : "text-white/80")}>{label}</p>
      <p className="display relative mt-4 text-[2.5rem] leading-none">{value}</p>
      <p className={cx("relative mt-2.5 text-[0.82rem]", tone === "gold" ? "text-forest/75" : "text-white/75")}>{sub}</p>
    </div>
  );
}

/** Loyalty: balance, earn rate, referral reward, progress to the next reward and points history (existing rules and data). */
export default async function LoyaltyPage() {
  await requireUser("/account/rewards");
  const [summary, config] = await Promise.all([getRewardSummary(), getConfig()]);
  const r = config.rewards;
  // The same reward tiers customers can redeem at checkout: multiples of the minimum redemption.
  const tiers = [1, 2, 5].map((m) => ({ points: r.minRedeemPoints * m, value: r.minRedeemPoints * m * r.pointValuePence }));
  const next = tiers.find((t) => t.points > summary.balance) ?? null;
  const top = tiers[tiers.length - 1];
  const target = next ?? top;
  const pct = Math.min(100, Math.round((summary.balance / target.points) * 100));

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Loyalty</h1>
      <div className="grid gap-4 sm:grid-cols-3 sm:gap-5">
        <StatCard tone="gold" label="Point balance" value={summary.balance.toLocaleString("en-GB")} sub={`worth ${formatPrice(summary.balance * r.pointValuePence)}`} />
        <StatCard
          tone="forest"
          label="Earn rate"
          value={`${r.pointsPerPound} / £1`}
          sub={r.doublePoints.active ? r.doublePoints.label : `point${r.pointsPerPound === 1 ? "" : "s"} per £1 spent on food`}
        />
        <StatCard tone="green" label="Referral reward" value={`${config.referral.referrerPoints} pts`} sub="per friend" />
      </div>

      <section aria-labelledby="next-reward" className={cx(dashCard, "p-6 sm:p-8")}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="next-reward" className="display text-[1.75rem] font-normal text-charcoal sm:text-[2rem]">Next reward</h2>
            <p className="mt-2 text-[0.92rem] text-charcoal/70">
              {next
                ? `${(next.points - summary.balance).toLocaleString("en-GB")} points to ${formatPrice(next.value)} off your order.`
                : `You have enough points for ${formatPrice(top.value)} off. Use them at checkout.`}
            </p>
          </div>
          <p className="mt-2 text-[0.92rem] tabular-nums text-charcoal/80">{pct}%</p>
        </div>
        <div className="mt-6 h-2 overflow-hidden rounded-full bg-[#ece8de]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Progress to next reward">
          <div className="h-full rounded-full bg-[#d6a44c]" style={{ width: `${pct}%` }} />
        </div>
      </section>

      <section aria-labelledby="points-history" className={cx(dashCard, "p-6 sm:p-8")}>
        <h2 id="points-history" className="display text-[1.75rem] font-normal text-charcoal sm:text-[2rem]">Points history</h2>
        {summary.history.length === 0 ? (
          <p className="mt-5 text-sm text-charcoal/70">No points activity yet. Your first order will start your balance.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#ece6d8]">
            {summary.history.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="text-[0.95rem] font-medium text-charcoal">{h.description}</p>
                  <p className="mt-1 text-[0.8rem] text-[#a68346]">{formatShortDay(h.createdAt.toISOString())}</p>
                </div>
                <p className={cx("flex-none text-[0.95rem] font-semibold tabular-nums", h.points < 0 ? "text-[#c0392b]" : "text-charcoal")}>
                  {h.points > 0 ? `+${h.points.toLocaleString("en-GB")}` : h.points.toLocaleString("en-GB").replace("-", "−")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

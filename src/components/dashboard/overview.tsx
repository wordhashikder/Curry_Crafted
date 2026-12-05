"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { formatPrice } from "@/lib/types";
import { formatPlaced, formatShortDay, itemCount, type DashboardOrder } from "@/lib/dashboard";
import { nextActivePlan, useDashboardDemo } from "@/lib/dashboard-demo";
import { ReorderButton } from "../account-ui";
import { cx } from "../ui";
import { dashBtn } from "./buttons";
import { StatusChip } from "./status-chip";

type Props = {
  orders: DashboardOrder[];
  lifetimeSpentPence: number;
  inProgress: number;
  points: number;
  pointsPerPound: number;
};

const Arrow = () => <span aria-hidden="true" className="text-[0.8rem] text-charcoal/45 transition-transform group-hover:translate-x-0.5">→</span>;

function StatCard({ label, value, sub, tone }: { label: string; value: string; sub: ReactNode; tone: "forest" | "gold" | "green" | "amber" }) {
  const tones = {
    forest: "bg-forest text-white [--glow:rgba(68,108,80,0.45)]",
    gold: "bg-[#ecc66c] text-forest [--glow:rgba(255,236,180,0.55)]",
    green: "bg-[#446c50] text-white [--glow:rgba(120,170,135,0.45)]",
    amber: "bg-[#ac7c1d] text-white [--glow:rgba(220,170,80,0.5)]",
  };
  const labelTone = { forest: "text-white/80", gold: "text-forest/75", green: "text-white/85", amber: "text-white/85" };
  return (
    <div className={cx("relative overflow-hidden rounded-xl px-5 pb-4 pt-5", tones[tone])}>
      <span aria-hidden="true" className="pointer-events-none absolute -right-6 -top-10 h-40 w-40 rounded-full bg-[radial-gradient(circle,var(--glow)_0%,transparent_70%)]" />
      <p className={cx("relative text-[0.66rem] font-bold uppercase tracking-[0.18em]", labelTone[tone])}>{label}</p>
      <p className="display relative mt-3.5 text-[2rem] leading-none">{value}</p>
      <div className={cx("relative mt-2 text-[0.8rem]", tone === "gold" ? "text-forest/80" : "text-white/85")}>{sub}</div>
    </div>
  );
}

export function DashboardOverview({ orders, lifetimeSpentPence, inProgress, points, pointsPerPound }: Props) {
  const { plans, skip } = useDashboardDemo();
  const activePlans = plans.filter((p) => p.status === "active");
  const next = nextActivePlan(plans);
  const recent = orders.slice(0, 3);
  const latest = orders[0];

  const quickRow =
    "group flex h-[2.375rem] w-full items-center justify-between rounded-md border border-[#ece6d8] bg-white px-4 text-[0.82rem] font-medium text-forest transition-colors hover:border-[#d9b867] hover:bg-[#fdfaf2]";

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Overview</h1>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard tone="forest" label="Lifetime orders" value={String(orders.length)} sub={`${formatPrice(lifetimeSpentPence)} spent`} />
        <StatCard
          tone="gold"
          label="Loyalty points"
          value={points.toLocaleString("en-GB")}
          sub={<span className="inline-flex rounded bg-[#d6b664] px-2 py-0.5 text-[0.7rem] font-semibold text-forest" title={`${pointsPerPound} point per £1 spent`}>{pointsPerPound}/£1</span>}
        />
        <StatCard tone="green" label="Active plans" value={String(activePlans.length)} sub={next ? `Next ${formatShortDay(next.nextBox)}` : "No boxes scheduled"} />
        <StatCard tone="amber" label="In progress" value={String(inProgress)} sub={`order${inProgress === 1 ? "" : "s"} being cooked`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19.25rem]">
        <section aria-labelledby="recent-orders" className="self-start rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(15,36,24,0.04),0_10px_30px_-18px_rgba(15,36,24,0.2)] sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <h2 id="recent-orders" className="display text-[1.5rem] text-forest sm:text-[1.75rem]">Recent orders</h2>
            <Link href="/account/orders" className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold uppercase tracking-[0.12em] text-charcoal/70 transition-colors hover:text-forest">
              All orders <span aria-hidden="true">→</span>
            </Link>
          </div>
          {recent.length ? (
            <ul className="mt-6 space-y-3.5">
              {recent.map((o) => {
                const count = itemCount(o);
                return (
                  <li key={o.reference}>
                    <Link
                      href={`/account/orders?order=${encodeURIComponent(o.reference)}`}
                      className="flex items-center justify-between gap-4 rounded-lg border border-[#ece6d8] px-4 py-4 transition-colors hover:border-[#d9b867] sm:px-5"
                    >
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-[0.95rem] font-bold text-forest">{o.reference}</span>
                          <StatusChip status={o.status} />
                        </span>
                        <span className="mt-1 block text-[0.8rem] text-charcoal/55">
                          {formatPlaced(o.placedAt)} · {count} item{count === 1 ? "" : "s"}
                        </span>
                      </span>
                      <span className="flex-none text-[0.95rem] font-bold tabular-nums text-forest">{formatPrice(o.totalPence)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-6 rounded-lg border border-dashed border-forest/20 p-8 text-center">
              <p className="display text-xl text-forest">No orders yet</p>
              <Link href="/shop" className={dashBtn("gold-deep", "md", "mt-4")}>Browse the menu</Link>
            </div>
          )}
        </section>

        <div className="space-y-6">
          <section aria-labelledby="next-delivery" className="on-dark rounded-2xl bg-forest p-6 text-white">
            <p className="text-[0.66rem] font-bold uppercase tracking-[0.18em] text-gold">Next delivery</p>
            {next ? (
              <>
                <h2 id="next-delivery" className="display mt-3 text-[1.6rem] sm:text-[1.75rem]">{next.name}</h2>
                <p className="mt-1.5 text-[0.8rem] text-white/65">
                  {formatShortDay(next.nextBox)} · {next.frequencyLabel}
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button type="button" onClick={() => skip(next.id)} className={dashBtn("gold", "sm")}>Skip this box</button>
                  <Link href="/account/plans" className={dashBtn("dark", "sm")}>Manage</Link>
                </div>
              </>
            ) : (
              <>
                <h2 id="next-delivery" className="display mt-3 text-[1.6rem]">No box scheduled</h2>
                <p className="mt-1.5 text-[0.8rem] text-white/65">None of your plans are active right now.</p>
                <div className="mt-5">
                  <Link href="/account/plans" className={dashBtn("dark", "sm")}>Manage</Link>
                </div>
              </>
            )}
          </section>

          <section aria-labelledby="quick-actions" className="rounded-2xl bg-white p-6 shadow-[0_1px_2px_rgba(15,36,24,0.04),0_10px_30px_-18px_rgba(15,36,24,0.2)]">
            <h2 id="quick-actions" className="text-[0.66rem] font-bold uppercase tracking-[0.18em] text-[#ac7c1d]">Quick actions</h2>
            <ul className="mt-5 space-y-2.5">
              <li>
                {latest ? (
                  <ReorderButton reference={latest.reference} label="Repeat last order" showIcon={false} className={quickRow} trailing={<Arrow />} />
                ) : (
                  <Link href="/shop" className={quickRow}>Repeat last order <Arrow /></Link>
                )}
              </li>
              <li>
                <Link href="/account/group-orders" className={quickRow}>Start a group order <Arrow /></Link>
              </li>
              <li>
                <Link href="/account/addresses" className={quickRow}>Manage addresses <Arrow /></Link>
              </li>
              <li>
                <Link href="/account/rewards" className={quickRow}>See rewards <Arrow /></Link>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

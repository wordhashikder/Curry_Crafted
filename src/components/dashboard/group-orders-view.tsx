"use client";

import { useState } from "react";
import { formatShortDay } from "@/lib/dashboard";
import type { GroupDish, OpenGroup, SavedGroup } from "@/lib/dashboard-groups";
import { formatPrice, type CartLine } from "@/lib/types";
import { Modal } from "../client-ui";
import { useStore } from "../store";
import { Icon, Notice, RangeBadge, cx } from "../ui";
import { dashBtn } from "./buttons";
import { dashCard } from "./form";

type Checked = GroupDish & { status: "available" | "unavailable" | "chilled-unchecked" | "not-deliverable"; reason: string | null };

/** Group orders (front-end demonstration: group ordering itself isn't built yet). */
export function GroupOrdersView({ open, saved }: { open: OpenGroup; saved: SavedGroup[] }) {
  const { toast } = useStore();
  const [repeating, setRepeating] = useState<SavedGroup | null>(null);

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Group orders</h1>
      <section className="on-dark flex flex-col gap-5 rounded-xl bg-forest px-6 py-7 text-white sm:flex-row sm:items-center sm:justify-between sm:px-9 sm:py-9">
        <div>
          <h2 className="display text-[2rem] font-normal sm:text-[2.25rem]">Run a group order</h2>
          <p className="mt-2 text-[0.95rem] text-white/70">Share one link. Everyone picks. You pay once.</p>
        </div>
        <button
          type="button"
          onClick={() => toast("Group ordering is coming soon. For now you can repeat one of your saved group orders below.", "info")}
          className={dashBtn("gold", "lg", "flex-none shadow-[0_10px_24px_-12px_rgba(236,198,108,0.7)]")}
        >
          Open group ordering
        </button>
      </section>

      <section aria-labelledby="open-group" className={cx(dashCard, "p-6 sm:p-7")}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="open-group" className="display text-[1.6rem] font-normal text-charcoal sm:text-[1.75rem]">{open.name}</h2>
          <span className="rounded-md bg-[#e1ede5] px-2 py-0.5 text-[0.62rem] font-bold uppercase leading-4 tracking-[0.06em] text-[#2f6b4a]">Open</span>
        </div>
        <p className="mt-2 text-[0.85rem] text-charcoal/60">
          {open.members.length} members · code {open.code} · opened {formatShortDay(open.openedAt)}
        </p>
        <ul className="mt-5 divide-y divide-[#ece6d8]">
          {open.members.map((m) => (
            <li key={m.name} className="flex items-center justify-between gap-4 py-3 text-[0.92rem] text-charcoal">
              {m.name}
              <span className="text-[0.8rem] text-charcoal/55">
                {m.items} item{m.items === 1 ? "" : "s"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="saved-groups">
        <h2 id="saved-groups" className="mt-2 text-[0.72rem] font-bold uppercase tracking-[0.16em] text-[#ac7c1d]">Saved group orders</h2>
        <ul className="mt-4 grid gap-5 md:grid-cols-2">
          {saved.map((g) => (
            <li key={g.id} className={cx(dashCard, "p-6")}>
              <h3 className="display text-[1.6rem] font-normal text-charcoal">{g.name}</h3>
              <p className="mt-2 text-[0.85rem] text-charcoal/60">
                {g.members} members · {g.items} items · last total {formatPrice(g.totalPence)}
              </p>
              <p className="mt-3 text-[0.85rem] text-charcoal/70">{g.dishes.map((d) => d.name).join(" · ")}</p>
              <button type="button" onClick={() => setRepeating(g)} aria-haspopup="dialog" className={dashBtn("gold", "sm", "mt-6")}>
                Repeat this order
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-[0.8rem] text-charcoal/55">Repeating checks today&apos;s prices, availability and delivery to your postcode before anything reaches your basket.</p>
      </section>

      {repeating && <RepeatModal group={repeating} onClose={() => setRepeating(null)} />}
    </div>
  );
}

function RepeatModal({ group, onClose }: { group: SavedGroup; onClose: () => void }) {
  const { postcode, requestPostcode, addLines, setDrawerOpen, toast } = useStore();

  const checked: Checked[] = group.dishes.map((d) => {
    if (!d.available) return { ...d, status: "unavailable", reason: "Not available today" };
    if (d.range === "chilled") {
      if (!postcode) return { ...d, status: "chilled-unchecked", reason: "Check your postcode to confirm chilled delivery" };
      if (!postcode.chilled) return { ...d, status: "not-deliverable", reason: `Chilled delivery isn't available for ${postcode.postcode}` };
    } else if (postcode && !postcode.frozen) {
      return { ...d, status: "not-deliverable", reason: `Frozen delivery isn't available for ${postcode.postcode}` };
    }
    return { ...d, status: "available", reason: null };
  });
  const ready = checked.filter((d) => d.status === "available");
  const needsPostcode = checked.some((d) => d.status === "chilled-unchecked");

  const add = () => {
    const lines: CartLine[] = ready.map((d) => ({ key: `p:${d.productId}:${d.variantId}`, type: "product", productId: d.productId, variantId: d.variantId, qty: Math.min(d.qty, d.maxPerOrder) }));
    addLines(lines);
    onClose();
    setDrawerOpen(true);
    toast(`${lines.length} dish${lines.length === 1 ? "" : "es"} from ${group.name} added to your basket.`);
  };

  return (
    <Modal open onClose={onClose} title={`Repeat ${group.name}`} wide>
      <p className="text-sm leading-relaxed text-charcoal/80">
        We&apos;ve checked each dish against today&apos;s menu, prices and delivery to {postcode ? <strong className="text-forest">{postcode.postcode}</strong> : "your area"}.
      </p>
      <ul className="mt-4 divide-y divide-forest/10 rounded-2xl bg-white px-4">
        {checked.map((d) => {
          const ok = d.status === "available";
          return (
            <li key={d.productId} className="flex items-start gap-3 py-3.5">
              <span className={cx("mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-full", ok ? "bg-forest text-gold" : "bg-danger-soft text-danger")}>
                <Icon name={ok ? "check" : "close"} className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1 text-sm">
                <p className={cx("font-semibold", ok ? "text-forest" : "text-charcoal/60")}>
                  {d.qty} × {d.name}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                  <RangeBadge range={d.range} size="sm" />
                  {!ok && <span className="font-semibold text-danger">{d.reason}</span>}
                </p>
              </div>
              <span className="text-sm font-semibold tabular-nums text-forest">{formatPrice(d.pricePence * d.qty)}</span>
            </li>
          );
        })}
      </ul>
      {needsPostcode && (
        <Notice className="mt-4" title="Chilled dishes need a postcode check">
          <button
            type="button"
            onClick={() => {
              onClose();
              requestPostcode(undefined, "Check your postcode, then choose Repeat this order again to add your chilled dishes.");
            }}
            className="font-semibold text-forest underline underline-offset-4"
          >
            Check your postcode
          </button>{" "}
          to confirm chilled delivery, then repeat the order again.
        </Notice>
      )}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={add} disabled={ready.length === 0} className={dashBtn("gold", "lg", "flex-1")}>
          {ready.length === 0 ? "Nothing available to add" : `Add ${ready.length} available dish${ready.length === 1 ? "" : "es"} to basket`}
        </button>
        <button type="button" onClick={onClose} className={dashBtn("outline-dark", "lg")}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}

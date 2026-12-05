"use client";

import { useEffect, useState, type FormEvent } from "react";
import { formatPrice } from "@/lib/types";
import {
  DASHBOARD_STATUS_LABELS,
  STATUS_FILTERS,
  formatPlaced,
  itemSummary,
  type DashboardOrder,
  type DashboardStatus,
} from "@/lib/dashboard";
import { useDashboardDemo, type Review } from "@/lib/dashboard-demo";
import { ReorderButton } from "../account-ui";
import { useDialog } from "../client-ui";
import { useStore } from "../store";
import { Icon, cx } from "../ui";
import { dashBtn } from "./buttons";
import { StatusChip } from "./status-chip";

type Filter = "all" | DashboardStatus;

/** Where the order goes: "Delivered to 12 Bridge Street, Winchester" or "Collected from Curry Crafted kitchen". */
function destination(order: DashboardOrder, pickupName: string): string {
  if (order.fulfilment === "collection") return `Collected from ${pickupName}`;
  return `Delivered to ${[order.address.line1, order.address.city].filter(Boolean).join(", ")}`;
}

function setOrderParam(reference: string | null) {
  const url = new URL(window.location.href);
  if (reference) url.searchParams.set("order", reference);
  else url.searchParams.delete("order");
  window.history.replaceState(window.history.state, "", url);
}

export function OrdersView({ orders, pickupName, initialOrder }: { orders: DashboardOrder[]; pickupName: string; initialOrder: string | null }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [openRef, setOpenRef] = useState<string | null>(() =>
    initialOrder && orders.some((o) => o.reference === initialOrder.toUpperCase()) ? initialOrder.toUpperCase() : null,
  );
  const [reviewRef, setReviewRef] = useState<string | null>(null);
  const { reviews, addReview } = useDashboardDemo();
  const { toast } = useStore();

  const counts = Object.fromEntries(STATUS_FILTERS.map((s) => [s, orders.filter((o) => o.status === s).length])) as Record<DashboardStatus, number>;
  const shown = filter === "all" ? orders : orders.filter((o) => o.status === filter);
  const open = orders.find((o) => o.reference === openRef) ?? null;

  const openDetails = (reference: string) => {
    setOpenRef(reference);
    setOrderParam(reference);
  };
  const closeDetails = () => {
    setOpenRef(null);
    setOrderParam(null);
  };

  const tabs: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "All", count: orders.length },
    ...STATUS_FILTERS.map((s) => ({ id: s, label: DASHBOARD_STATUS_LABELS[s], count: counts[s] })),
  ];

  return (
    <div>
      <h1 className="sr-only">My orders</h1>
      <div role="group" aria-label="Filter orders by status" className="no-scrollbar overflow-x-auto rounded-lg bg-[#ede8dd] p-1.5">
        <ul className="flex min-w-max gap-1">
          {tabs.map((t) => {
            const active = filter === t.id;
            return (
              <li key={t.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(t.id)}
                  className={cx(
                    "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-4 text-[0.82rem] transition-colors",
                    active ? "bg-forest font-semibold text-white" : "text-charcoal hover:bg-white/70",
                  )}
                >
                  {t.label}
                  <span
                    className={cx(
                      "grid h-4 min-w-4 place-items-center rounded-full px-1 text-[0.62rem] font-semibold tabular-nums",
                      active ? "bg-[#ecc66c] text-forest" : "bg-[#dcd6c8] text-charcoal/70",
                    )}
                  >
                    {t.count}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-6 space-y-4" aria-live="polite">
        {shown.map((o) => (
          <article key={o.reference} className="rounded-xl bg-white p-5 shadow-[0_1px_2px_rgba(15,36,24,0.04),0_10px_30px_-18px_rgba(15,36,24,0.2)] sm:p-7">
            <div className="flex flex-col gap-5 md:flex-row md:items-stretch md:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <h2 className="display text-[1.6rem] font-normal text-charcoal sm:text-[1.85rem]">{o.reference}</h2>
                  <span className="flex gap-2">
                    <StatusChip status={o.status} />
                    {o.paid && <StatusChip status="paid" />}
                  </span>
                </div>
                <p className="mt-3 text-[0.85rem] leading-relaxed text-charcoal/65">
                  Placed {formatPlaced(o.placedAt)} · {destination(o, pickupName)}
                  {o.slotLabel && ` · ${o.slotLabel}`}
                </p>
                <p className="mt-2 text-[0.85rem] text-charcoal/65">{itemSummary(o)}</p>
              </div>
              <div className="flex flex-none flex-row items-end justify-between gap-4 md:flex-col md:items-end">
                <div className="md:text-right">
                  <p className="display text-[1.75rem] leading-none text-charcoal sm:text-[1.9rem]">{formatPrice(o.totalPence)}</p>
                  {o.pointsEarned > 0 && <p className="mt-1.5 text-[0.72rem] text-charcoal/55">{o.pointsEarned} points earned</p>}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => openDetails(o.reference)} className={dashBtn("outline", "sm")} aria-haspopup="dialog">
                    Details
                  </button>
                  <ReorderButton reference={o.reference} label="Reorder" showIcon={false} className={dashBtn("gold", "sm")} />
                </div>
              </div>
            </div>
          </article>
        ))}
        {shown.length === 0 && (
          <div className="rounded-xl border border-dashed border-forest/20 bg-white p-10 text-center">
            <p className="display text-xl text-forest">{orders.length ? "No orders with this status" : "No orders yet"}</p>
            <p className="mt-2 text-sm text-charcoal/65">{orders.length ? "Choose another filter to see your other orders." : "Orders you place while signed in will appear here."}</p>
          </div>
        )}
      </div>

      {open && (
        <OrderDrawer
          order={open}
          pickupName={pickupName}
          review={reviews[open.reference] ?? null}
          onClose={closeDetails}
          onReview={() => setReviewRef(open.reference)}
          reviewOpen={!!reviewRef}
        />
      )}
      {reviewRef && (
        <ReviewModal
          reference={reviewRef}
          onClose={() => setReviewRef(null)}
          onSubmit={(review) => {
            addReview(reviewRef, review);
            setReviewRef(null);
            toast("Thank you. Your review has been posted.");
          }}
        />
      )}
    </div>
  );
}

/**
 * Height of the visible site header, so the drawer and review overlay start below it (as in the design)
 * instead of covering it. The header is sticky and shrinks when compact, so it is measured live.
 */
function useHeaderOffset(): number {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    const header = document.querySelector("body > header, header.sticky");
    if (!header) return;
    const measure = () => setOffset(Math.max(0, Math.round(header.getBoundingClientRect().bottom)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
    };
  }, []);
  return offset;
}

/* ------------------------------------------------------------------ */
/* Order details drawer                                                 */
/* ------------------------------------------------------------------ */

function OrderDrawer({
  order,
  pickupName,
  review,
  onClose,
  onReview,
  reviewOpen,
}: {
  order: DashboardOrder;
  pickupName: string;
  review: Review | null;
  onClose: () => void;
  onReview: () => void;
  reviewOpen: boolean;
}) {
  // While the review modal is open it owns Escape and focus.
  const ref = useDialog(true, reviewOpen ? () => {} : onClose);
  const collecting = order.fulfilment === "collection";
  const canReview = order.status === "completed";
  const top = useHeaderOffset();

  return (
    <div className="fixed inset-x-0 bottom-0 top-0 z-[65]" style={{ top }}>
      <button type="button" aria-label="Close order details" tabIndex={-1} onClick={onClose} className="absolute inset-0 h-full w-full cursor-default bg-forest/10" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-drawer-title"
        className="absolute inset-y-0 right-0 transition-transform duration-500 ease-[var(--ease-expo)] starting:translate-x-full flex w-full flex-col overflow-y-auto bg-[#fcfaf5] px-6 pb-8 pt-7 shadow-[-24px_0_60px_-30px_rgba(15,36,24,0.45)] sm:w-[27.5rem] sm:px-8 sm:pt-8"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="order-drawer-title" className="display text-[1.75rem] font-normal text-charcoal">Order {order.reference}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 flex-none place-items-center rounded-full border border-forest/15 text-forest transition-colors hover:bg-forest hover:text-white">
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <StatusChip status={order.status} size="md" />
          {order.paid && <StatusChip status="paid" size="md" />}
          <StatusChip status="web" size="md" />
        </div>

        <div className="mt-6 rounded-xl bg-[#f0ece1] px-5 py-5">
          <p className="text-[0.95rem] font-bold text-forest">{collecting ? "Collection" : "Delivery"}</p>
          <p className="mt-1.5 text-[0.85rem] leading-relaxed text-[#ac7c1d]">
            {collecting ? (
              <>{pickupName}</>
            ) : (
              <>
                {[order.address.line1, order.address.line2, order.address.city].filter(Boolean).join(", ")}
                <br />
                {order.address.postcode}
              </>
            )}
            {order.slotLabel && (
              <>
                <br />
                {order.slotLabel}
              </>
            )}
          </p>
        </div>

        <ul className="mt-6 space-y-3.5">
          {order.items.map((item, i) => (
            <li key={i} className="flex items-start justify-between gap-4 text-[0.92rem] text-forest">
              <span>
                {item.quantity}× {item.name}
              </span>
              <span className="tabular-nums">{formatPrice(item.lineTotalPence)}</span>
            </li>
          ))}
        </ul>

        <dl className="mt-6 space-y-2 border-t border-[#e6dfcf] pt-5 text-[0.82rem] text-charcoal/65">
          <div className="flex justify-between gap-4">
            <dt>Subtotal</dt>
            <dd className="tabular-nums">{formatPrice(order.subtotalPence)}</dd>
          </div>
          {order.discountPence > 0 && (
            <div className="flex justify-between gap-4">
              <dt>Discount</dt>
              <dd className="tabular-nums">−{formatPrice(order.discountPence)}</dd>
            </div>
          )}
          {order.rewardDiscountPence > 0 && (
            <div className="flex justify-between gap-4">
              <dt>Reward points</dt>
              <dd className="tabular-nums">−{formatPrice(order.rewardDiscountPence)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt>{collecting ? "Collection" : "Delivery"}</dt>
            <dd className="tabular-nums">{order.deliveryPence ? formatPrice(order.deliveryPence) : "Free"}</dd>
          </div>
        </dl>

        <div className="mt-7 flex items-baseline justify-between gap-4">
          <p className="display text-[1.75rem] font-normal text-charcoal">Total</p>
          <p className="display text-[1.75rem] font-normal tabular-nums text-charcoal">{formatPrice(order.totalPence)}</p>
        </div>
        <p className="mt-2 text-[0.75rem] text-charcoal/55">
          Placed {formatPlaced(order.placedAt)}
          {order.pointsEarned > 0 && ` · ${order.pointsEarned} loyalty points`}
        </p>

        <div className="mt-10 grid gap-3 sm:mt-20 sm:grid-cols-2">
          {canReview &&
            (review ? (
              <button type="button" disabled className={dashBtn("outline-dark", "lg", "w-full")}>
                Review posted
              </button>
            ) : (
              <button type="button" onClick={onReview} aria-haspopup="dialog" className={dashBtn("outline-dark", "lg", "w-full")}>
                Give Review
              </button>
            ))}
          <ReorderButton
            reference={order.reference}
            label="Reorder these items"
            showIcon={false}
            className={dashBtn("gold", "lg", cx("w-full", !canReview && "sm:col-span-2"))}
          />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Review modal                                                         */
/* ------------------------------------------------------------------ */

function ReviewModal({ reference, onClose, onSubmit }: { reference: string; onClose: () => void; onSubmit: (r: Omit<Review, "createdAt">) => void }) {
  const ref = useDialog(true, onClose);
  const top = useHeaderOffset();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [headline, setHeadline] = useState("");
  const [reflections, setReflections] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!rating) return setError("Choose an overall rating.");
    onSubmit({ rating, headline: headline.trim(), reflections: reflections.trim() });
  };

  const shown = hover || rating;
  const field = "w-full rounded-md bg-[#f6f3ee] px-4 py-3 text-[0.82rem] leading-relaxed text-charcoal placeholder:text-charcoal/55 focus:outline-none focus:ring-2 focus:ring-gold/60";

  return (
    <div className="fixed inset-x-0 bottom-0 top-0 z-[75] flex items-end justify-center sm:items-center sm:p-6" style={{ top }}>
      <div className="fade-in absolute inset-0 bg-forest/60 backdrop-blur-[3px]" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={`Review order ${reference}`}
        className="toast relative max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-6 shadow-[var(--shadow-lift)] sm:max-w-[23.75rem] sm:rounded-xl"
      >
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-charcoal/50 transition-colors hover:bg-forest/5 hover:text-forest">
          <Icon name="close" className="h-4 w-4" />
        </button>
        <form onSubmit={submit} noValidate>
          <p className="flex items-center gap-2 text-[0.66rem] font-bold uppercase tracking-[0.06em] text-[#ac7c1d]">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#ac7c1d]" />
            Share your taste feedback
          </p>

          <fieldset className="mt-5">
            <legend className="text-[0.66rem] font-bold uppercase tracking-[0.04em] text-forest">Overall rating</legend>
            <div role="radiogroup" aria-label="Overall rating" className="mt-1.5 flex gap-1" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={`${n} star${n === 1 ? "" : "s"}`}
                  onClick={() => {
                    setRating(n);
                    setError(null);
                  }}
                  onMouseEnter={() => setHover(n)}
                  className="grid h-8 w-8 place-items-center rounded text-[#ac7c1d] transition-transform hover:scale-110"
                >
                  <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
                    <path
                      d="M12 2.8l2.8 5.9l6.4.8l-4.7 4.4l1.2 6.4L12 17.2l-5.7 3.1l1.2-6.4L2.8 9.5l6.4-.8L12 2.8z"
                      fill={n <= shown ? "currentColor" : "none"}
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              ))}
            </div>
            {error && (
              <p role="alert" className="mt-1 text-[0.75rem] font-medium text-danger">
                {error}
              </p>
            )}
          </fieldset>

          <label htmlFor="review-headline" className="mt-3 block text-[0.66rem] font-bold uppercase tracking-[0.04em] text-forest">
            Headline impression
          </label>
          <textarea
            id="review-headline"
            rows={2}
            maxLength={140}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="Legitimate fine-dining restaurant standard at home on a Tuesday evening."
            className={cx(field, "mt-2 resize-none")}
          />

          <label htmlFor="review-reflections" className="mt-4 block text-[0.66rem] font-bold uppercase tracking-[0.04em] text-forest">
            Tasting reflections
          </label>
          <textarea
            id="review-reflections"
            rows={8}
            maxLength={2000}
            value={reflections}
            onChange={(e) => setReflections(e.target.value)}
            placeholder="I am usually skeptical of premade gourmet curries claiming artisan heritage, but this completely reset my expectations. The chicken retains incredible moisture—tender to the fork without disintegrating. The acidity from the sun-ripened tomatoes cuts through the butter cleanly, so you don't feel weighed down."
            className={cx(field, "mt-2 resize-y")}
          />

          <button type="submit" className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2.5 rounded-md bg-forest text-[0.8rem] font-semibold uppercase tracking-[0.06em] text-white transition-colors hover:bg-forest-700">
            Post your review
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 4l15 8l-15 8l2.5-8L5 4zM7.5 12H13" />
            </svg>
          </button>
        </form>
      </div>
    </div>
  );
}

"use client";

import { useRef, useState, type CSSProperties } from "react";
import type { Testimonial } from "@/lib/testimonials";
import { Icon, cx } from "./ui";

const AVATAR_TONES: Record<Testimonial["tone"], string> = {
  forest: "bg-forest",
  bronze: "bg-gold-deep",
  emerald: "bg-forest-700",
};

/** "Priya & Ravi S." -> "PR", "Amina K." -> "AK" */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}]/gu, "").charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function Stars({ rating }: { rating: number }) {
  return (
    <p className="flex gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {[0, 1, 2, 3, 4].map((n) => (
        <Icon key={n} name="star" className={cx("h-[1.1rem] w-[1.1rem]", n < rating ? "fill-[#f9d85b] text-[#d9ae35]" : "text-gold-muted/50")} />
      ))}
    </p>
  );
}

function TestimonialCard({ t }: { t: Testimonial }) {
  return (
    <>
      <div className="flex items-center gap-4">
        <span className={cx("display grid h-12 w-12 flex-none place-items-center rounded-full text-xl font-semibold text-cream", AVATAR_TONES[t.tone])} aria-hidden="true">
          {initials(t.name)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <p className="text-lg font-semibold leading-tight text-forest">{t.name}</p>
            <p className="mt-0.5 flex flex-none items-center gap-2 text-xs text-charcoal/65">
              <span className="h-1 w-1 flex-none rounded-full bg-charcoal/30" aria-hidden="true" />
              {t.reviewed.replace(/^Reviewed\s+/i, "")}
            </p>
          </div>
          <div className="mt-1">
            <Stars rating={t.rating} />
          </div>
        </div>
      </div>
      <blockquote className="mt-6">
        <p className="display text-[1.1rem] font-bold leading-[1.4] tracking-[-0.01em] text-forest">&ldquo;{t.title}&rdquo;</p>
        <p className="mt-3 text-[0.95rem] leading-[1.65] tracking-[0.015em] text-charcoal/75">{t.body}</p>
      </blockquote>
    </>
  );
}

/**
 * "Words From the Table." review carousel. Shows three reviews side by side on desktop, two on tablets and one on phones.
 * The arrows (and a swipe on touch screens) move one review at a time and wrap around, so they always have somewhere to go.
 * Every slot stacks all reviews in the same grid cell and shows one, so the cards keep the height of the longest review and
 * the page never jumps while navigating.
 */
export function TestimonialCarousel({ items }: { items: Testimonial[] }) {
  const [start, setStart] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const touchX = useRef<number | null>(null);
  const count = items.length;
  const canMove = count > 1;

  const go = (step: 1 | -1) => {
    if (!canMove) return;
    setDir(step);
    setStart((s) => (s + step + count) % count);
  };

  // Slot 0 is always shown, slot 1 from md, slot 2 from lg. Never show more slots than there are reviews.
  const slots = [0, 1, 2].slice(0, Math.min(3, count));
  const slotClass = ["grid", "hidden md:grid", "hidden lg:grid"];

  const arrow = (step: 1 | -1, className: string) => (
    <button
      type="button"
      onClick={() => go(step)}
      disabled={!canMove}
      aria-label={step === -1 ? "Previous review" : "Next review"}
      className={cx(
        "h-10 w-10 place-items-center rounded-full bg-white text-forest shadow-[0_2px_10px_-2px_rgba(15,36,24,0.25)] ring-1 ring-forest/5 transition-[scale,box-shadow] duration-300 hover:scale-105 hover:shadow-[0_6px_18px_-4px_rgba(15,36,24,0.3)] active:scale-95 disabled:opacity-40 disabled:hover:scale-100",
        className,
      )}
    >
      <Icon name={step === -1 ? "chevron-left" : "chevron-right"} className="h-5 w-5 stroke-[2.4]" />
    </button>
  );

  return (
    <div role="region" aria-roledescription="carousel" aria-label="Customer reviews" className="relative">
      <p className="sr-only" aria-live="polite">
        {`Showing review ${start + 1} of ${count}`}
      </p>
      <div
        className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
        onTouchStart={(e) => {
          touchX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const from = touchX.current;
          touchX.current = null;
          const to = e.changedTouches[0]?.clientX;
          if (from == null || to == null || Math.abs(to - from) < 40) return;
          go(to < from ? 1 : -1);
        }}
      >
        {slots.map((slot) => {
          const active = (start + slot) % count;
          return (
            <div key={slot} className={slotClass[slot]}>
              {items.map((t, i) => {
                const shown = i === active;
                return (
                  <article
                    key={t.id}
                    aria-hidden={!shown}
                    inert={!shown}
                    style={{ "--dir": dir } as CSSProperties}
                    className={cx(
                      "col-start-1 row-start-1 flex flex-col rounded-[1.25rem] bg-white p-7 shadow-[var(--shadow-card)] transition-[opacity,translate] duration-500 ease-[var(--ease-expo)] motion-reduce:transition-none md:p-8 xl:p-10",
                      shown ? "visible opacity-100" : "invisible translate-x-[calc(var(--dir)*1.5rem)] opacity-0",
                    )}
                  >
                    <TestimonialCard t={t} />
                  </article>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Desktop: arrows sit either side of the cards (outside them when there is room, as in the design). */}
      {arrow(-1, "absolute left-0 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 lg:grid min-[1360px]:-left-7")}
      {arrow(1, "absolute right-0 top-1/2 hidden translate-x-1/2 -translate-y-1/2 lg:grid min-[1360px]:-right-7")}

      {/* Phones and tablets: arrows centred under the cards so they never cover text or run off screen. */}
      <div className="mt-8 flex justify-center gap-3 lg:hidden">
        {arrow(-1, "grid")}
        {arrow(1, "grid")}
      </div>
    </div>
  );
}

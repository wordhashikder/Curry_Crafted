"use client";

import { useRef, useState, type CSSProperties } from "react";
import { Reveal } from "@/components/client-ui";
import { Eyebrow, Icon, cx } from "@/components/ui";

type TableReview = {
  id: string;
  name: string;
  initials: string;
  /** Avatar colour behind the initials, as in the design. */
  avatar: string;
  rating: number;
  when: string;
  title: string;
  body: string;
};

/**
 * Review copy from the supplied design. Replace these with real, approved customer reviews (with consent)
 * before launch: the section intro promises that every review shown has been checked.
 */
const REVIEWS: TableReview[] = [
  {
    id: "amina-k",
    name: "Amina K.",
    initials: "AK",
    avatar: "bg-forest",
    rating: 5,
    when: "3 days ago",
    title: "The spice depth is unlike any chilled curry we’ve ever bought. True 8-hour hand craftsmanship.",
    body: "We received our Saturday dispatch in dry ice and left it to gently temper before heating on the stovetop on low heat for 14 minutes. The gravy didn’t split—the cultured butter emulsified with the smoked Kashmiri chilies beautifully. The char on the chicken thighs tasted like authentic tandoor clay ovens, not liquid smoke.",
  },
  {
    id: "david-m",
    name: "David M.",
    initials: "DM",
    avatar: "bg-[#7a5418]",
    rating: 5,
    when: "3 days ago",
    title: "Legitimate fine-dining restaurant standard at home on a Tuesday evening.",
    body: "I am usually skeptical of premade gourmet curries claiming artisan heritage, but this completely reset my expectations. The chicken retains incredible moisture—tender to the fork without disintegrating. The acidity from the sun-ripened tomatoes cuts through the butter cleanly, so you don’t feel weighed down.",
  },
  {
    id: "priya-ravi-s",
    name: "Priya & Ravi S.",
    initials: "PR",
    avatar: "bg-forest-700",
    rating: 5,
    when: "3 days ago",
    title: "Tastes like it simmered for 8 hours on a slow flame — sensational naan pairing.",
    body: "Growing up with grandmothers who hand-ground whole cumin and green cardamom on stone silbattas, we are tough judges. Curry Crafted captured that layered release of spices where the clove and mace announce themselves only at the back of the throat. Truly exceptional culinary discipline.",
  },
];

function Stars({ rating }: { rating: number }) {
  return (
    <p className="flex gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {[0, 1, 2, 3, 4].map((n) => (
        <Icon key={n} name="star" className={cx("h-4 w-4", n < rating ? "fill-[#f6cf4f] text-[#d9a92e]" : "text-gold-muted/50")} />
      ))}
    </p>
  );
}

function ReviewCard({ r }: { r: TableReview }) {
  return (
    <>
      <div className="flex items-start gap-3">
        <span className={cx("display grid h-11 w-11 flex-none place-items-center rounded-full text-lg text-cream", r.avatar)} aria-hidden="true">
          {r.initials}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <p className="text-base font-semibold leading-tight text-charcoal">{r.name}</p>
            <p className="flex flex-none items-center gap-2 pt-0.5 text-xs text-charcoal/60">
              <span className="h-1 w-1 rounded-full bg-charcoal/30" aria-hidden="true" />
              {r.when}
            </p>
          </div>
          <div className="mt-1">
            <Stars rating={r.rating} />
          </div>
        </div>
      </div>
      <blockquote className="mt-6">
        <p className="display text-[1.05rem] font-bold leading-[1.45] text-forest md:text-[1.1rem]">&ldquo;{r.title}&rdquo;</p>
        <p className="mt-2.5 text-[0.95rem] leading-[1.65] text-charcoal/75">{r.body}</p>
      </blockquote>
    </>
  );
}

/**
 * Home page "Words From the Table." reviews. Three cards side by side on desktop, two on tablets and one on phones.
 * The arrows (and a swipe on touch screens) move one review at a time and wrap around. Each slot stacks every review
 * in the same grid cell and shows one, so cards keep the height of the longest review and the page never jumps.
 */
export function WordsFromTheTable() {
  const items = REVIEWS;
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

  // Slot 0 is always shown, slot 1 from md, slot 2 from lg.
  const slots = [0, 1, 2].slice(0, Math.min(3, count));
  const slotClass = ["grid", "hidden md:grid", "hidden lg:grid"];

  const arrow = (step: 1 | -1, className: string) => (
    <button
      type="button"
      onClick={() => go(step)}
      disabled={!canMove}
      aria-label={step === -1 ? "Previous review" : "Next review"}
      className={cx(
        "h-10 w-10 place-items-center rounded-full bg-white text-forest shadow-[0_2px_10px_-2px_rgba(15,36,24,0.25)] ring-1 ring-forest/5 transition-[scale,box-shadow] duration-300 hover:scale-105 hover:shadow-[0_6px_18px_-4px_rgba(15,36,24,0.3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep active:scale-95 disabled:opacity-40",
        className,
      )}
    >
      <Icon name={step === -1 ? "chevron-left" : "chevron-right"} className="h-5 w-5 stroke-[2.4]" />
    </button>
  );

  return (
    <section className="overflow-x-clip py-20 md:py-28" aria-labelledby="table-reviews-heading">
      <div className="container-x">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">Customer rewards</Eyebrow>
          <h2 id="table-reviews-heading" className="display mt-4 text-[clamp(2.1rem,4.6vw,3.75rem)] font-bold text-forest">
            Words From the Table.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-charcoal/75 md:text-base">Every review is checked by our team before it’s published — so nothing here is invented.</p>
        </Reveal>

        <Reveal delay={120} className="mt-10 md:mt-12">
          <div role="region" aria-roledescription="carousel" aria-label="Customer reviews" className="relative lg:px-14 min-[1400px]:px-0">
            <p className="sr-only" aria-live="polite">{`Showing review ${start + 1} of ${count}`}</p>
            <div
              className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5"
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
                    {items.map((r, i) => {
                      const shown = i === active;
                      return (
                        <article
                          key={r.id}
                          aria-hidden={!shown}
                          inert={!shown}
                          style={{ "--dir": dir } as CSSProperties}
                          className={cx(
                            "col-start-1 row-start-1 flex flex-col rounded-[1.25rem] bg-white p-7 shadow-[var(--shadow-card)] transition-[opacity,translate] duration-500 ease-[var(--ease-expo)] motion-reduce:transition-none md:p-8",
                            shown ? "visible opacity-100" : "invisible translate-x-[calc(var(--dir)*1.5rem)] opacity-0",
                          )}
                        >
                          <ReviewCard r={r} />
                        </article>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Desktop: arrows either side of the cards, as in the design. */}
            {arrow(-1, "absolute left-0 top-1/2 hidden -translate-y-1/2 lg:grid min-[1400px]:-left-14")}
            {arrow(1, "absolute right-0 top-1/2 hidden -translate-y-1/2 lg:grid min-[1400px]:-right-14")}

            {/* Phones and tablets: arrows centred under the cards so they never cover text. */}
            <div className="mt-7 flex justify-center gap-3 lg:hidden">
              {arrow(-1, "grid")}
              {arrow(1, "grid")}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

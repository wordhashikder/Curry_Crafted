"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  DRAFT_KEY,
  STEPS,
  draftStatus,
  eligibleDishes,
  isMain,
  maxReachableStep,
  sanitiseDraft,
  selectionsOf,
  setPick as applyPick,
  type BundleDraft,
} from "@/lib/bundle-draft";
import { ALLERGENS, formatPrice, type BundleDTO, type BundlePricing, type ProductDTO, type Range } from "@/lib/types";
import { bundleContents } from "./blocks";
import { QuantitySelector } from "./client-ui";
import { ChilledStatus } from "./postcode";
import { useStore } from "./store";
import { DietaryTags, Icon, Notice, RangeBadge, SpiceLevel, btn, cx } from "./ui";

type Delivery = { status: "ok" | "unchecked" | "ineligible"; message: string };
type ServerCheck = { key: string; pricing: BundlePricing; delivery: Delivery; canAdd: boolean };

function Meter({ label, have, need }: { label: string; have: number; need: number }) {
  const pct = need === 0 ? 100 : Math.min(100, Math.round((have / need) * 100));
  const done = need > 0 && have === need;
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold text-cream">{label}</span>
        <span className={cx("flex items-center gap-1.5 tabular-nums", done ? "text-gold" : "text-cream/75")}>
          {done && (
            <span key="done" className="pop inline-flex">
              <Icon name="check" className="h-4 w-4" />
            </span>
          )}
          {have} of {need}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-cream/15" role="progressbar" aria-valuemin={0} aria-valuemax={need} aria-valuenow={have} aria-label={`${label} selected`}>
        <div className="progress-fill h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function allergenText(p: ProductDTO): string {
  if (!p.allergens.length) return "No major allergens";
  return `Contains ${p.allergens.map((a) => (ALLERGENS[a] ?? a).replace("Cereals containing gluten", "gluten").toLowerCase()).join(", ")}`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function BundleBuilder({ bundles, products, initialSlug, initialRange }: { bundles: BundleDTO[]; products: ProductDTO[]; initialSlug?: string; initialRange?: Range }) {
  const { addBundle, setDrawerOpen, postcode } = useStore();
  const preset = bundles.find((b) => b.slug === initialSlug) ?? null;
  const [draft, setDraft] = useState<BundleDraft>({ range: preset?.range ?? initialRange ?? "chilled", bundleId: preset?.id ?? null, picks: {}, step: preset ? 1 : 0 });
  const [restored, setRestored] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const [check, setCheck] = useState<ServerCheck | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const topRef = useRef<HTMLOListElement>(null);

  const { range, picks, step } = draft;
  const status = draftStatus(draft, bundles, products);
  const { bundle, mainsHave, sidesHave, mainsNeed, sidesNeed, complete } = status;
  const { mains, sides } = useMemo(() => eligibleDishes(products, range), [products, range]);
  const chosen = [...mains, ...sides].filter((p) => (picks[p.id] ?? 0) > 0);
  const selections = selectionsOf(draft, products);
  const checkKey = bundle ? JSON.stringify([bundle.id, selections, postcode?.postcode ?? null]) : "";
  const serverCheck = check && check.key === checkKey ? check : null;
  const chilledBlocked = range === "chilled" && Boolean(postcode) && !postcode!.chilled;
  const frozenBlocked = range === "frozen" && Boolean(postcode) && !postcode!.frozen;
  const deliveryBlocked = chilledBlocked || frozenBlocked;

  // Restore an unfinished bundle from this browser session (unless a link asked for a specific bundle or range).
  useEffect(() => {
    queueMicrotask(() => {
      if (!initialSlug && !initialRange) {
        try {
          const saved = sanitiseDraft(JSON.parse(window.sessionStorage.getItem(DRAFT_KEY) ?? "null"), bundles, products);
          if (saved) setDraft(saved);
        } catch {
          /* storage unavailable or corrupt: start fresh */
        }
      }
      setRestored(true);
    });
  }, [bundles, products, initialSlug, initialRange]);

  useEffect(() => {
    if (!restored) return;
    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* private mode */
    }
  }, [draft, restored]);

  // The review step always shows the server's own validation and prices.
  useEffect(() => {
    if (step !== 3 || !bundle || !complete) return;
    const ctrl = new AbortController();
    fetch("/api/bundles/price", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ bundleId: bundle.id, selections, postcode: postcode?.postcode ?? null }),
      signal: ctrl.signal,
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "We couldn't check this bundle.");
        setCheck({ key: checkKey, pricing: data.pricing, delivery: data.delivery, canAdd: data.canAdd });
        setCheckError(null);
      })
      .catch((e: Error) => {
        if (!ctrl.signal.aborted) setCheckError(e.message || "We couldn't check this bundle. Check your connection and try again.");
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, checkKey]);

  const goTo = (next: number) => {
    const target = Math.max(0, Math.min(next, maxReachableStep(status)));
    setDraft((d) => ({ ...d, step: target }));
    const top = topRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight * 0.6) topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const chooseRange = (r: Range) => {
    if (r === range) return;
    // Chilled and frozen are never mixed in one bundle, so switching range starts the bundle again.
    setDraft({ range: r, bundleId: null, picks: {}, step: 0 });
  };
  const chooseBundle = (b: BundleDTO) => {
    setAdded(null);
    setDraft((d) => {
      const s = draftStatus(d, bundles, products);
      // Keep existing choices only if they still fit the new bundle's limits.
      const keep = s.mainsHave <= b.mainsCount && s.sidesHave <= b.sidesCount;
      return { ...d, bundleId: b.id, picks: keep ? d.picks : {} };
    });
  };
  const changePick = (p: ProductDTO, qty: number) =>
    setDraft((d) => {
      const group = isMain(p) ? mains : sides;
      const limit = isMain(p) ? (bundle?.mainsCount ?? 0) : (bundle?.sidesCount ?? 0);
      return { ...d, picks: applyPick(d.picks, p, qty, group, limit) };
    });

  const remaining = !bundle
    ? "Choose a bundle to begin."
    : mainsHave < mainsNeed
      ? `Choose ${plural(mainsNeed - mainsHave, "more main")}.`
      : sidesHave < sidesNeed
        ? `Choose ${plural(sidesNeed - sidesHave, "more side")}.`
        : "Your bundle is complete.";

  const canNext = step === 0 ? Boolean(bundle) && !deliveryBlocked : step === 1 ? status.mainsDone : step === 2 ? status.sidesDone : complete;
  const reachable = maxReachableStep(status);

  const add = async () => {
    if (!bundle || !complete || adding) return;
    setAdding(true);
    setCheckError(null);
    try {
      // Final server check right before the bundle enters the basket.
      const res = await fetch("/api/bundles/price", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bundleId: bundle.id, selections, postcode: postcode?.postcode ?? null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "We couldn't check this bundle.");
      setCheck({ key: checkKey, pricing: data.pricing, delivery: data.delivery, canAdd: data.canAdd });
      if (!data.pricing.valid) {
        setCheckError(data.pricing.problems[0] ?? "This bundle isn't complete yet.");
        return;
      }
      if (data.delivery.status === "ineligible") {
        setCheckError(data.delivery.message);
        return;
      }
      const name = bundle.name;
      addBundle(bundle, selections, () => {
        setAdded(name);
        setDraft({ range, bundleId: null, picks: {}, step: 0 });
      });
    } catch (e) {
      setCheckError((e as Error).message || "We couldn't add this bundle. Check your connection and try again.");
    } finally {
      setAdding(false);
    }
  };

  const separately = serverCheck?.pricing.separatelyPence ?? status.separatelyPence;
  const saving = complete ? (serverCheck?.pricing.savingPence ?? status.savingPence) : 0;

  const picker = (list: ProductDTO[], have: number, need: number, noun: string) => (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="display text-3xl text-forest md:text-4xl">
            Select your {noun}
            {need === 1 ? "" : "s"}
          </h2>
          <p className="mt-1.5 text-sm text-charcoal/75" aria-live="polite">
            {have === need ? `All ${need} chosen. You can swap by removing one first.` : `Choose ${need - have} more. You can pick the same dish more than once.`}
          </p>
        </div>
        <span className={cx("rounded-chip px-4 py-2 text-sm font-bold tabular-nums", have === need ? "bg-forest text-gold" : "bg-forest/10 text-forest")} data-testid={`${noun}-count`}>
          {have} / {need}
        </span>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {list.map((p) => {
          const qty = picks[p.id] ?? 0;
          return (
            <li key={p.id} data-testid={`dish-${p.slug}`} className={cx("flex gap-4 rounded-2xl border bg-white p-3 transition-all duration-300", qty > 0 ? "border-forest shadow-[var(--shadow-card)]" : "border-forest/10", !p.available && "opacity-55")}>
              <div className="relative h-24 w-24 flex-none overflow-hidden rounded-xl bg-forest">
                <Image src={p.image} alt="" fill sizes="96px" className={cx("object-cover", !p.available && "grayscale")} />
                {qty > 0 && (
                  <span key={qty} className="pop absolute right-1.5 top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-gold px-1 text-xs font-bold text-forest">
                    {qty}
                  </span>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold leading-snug text-forest">{p.name}</p>
                  <span className="flex-none text-xs tabular-nums text-charcoal/60">{formatPrice(p.pricePence)}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <SpiceLevel level={p.spiceLevel} showLabel={false} />
                  <DietaryTags dietary={p.dietary} />
                </div>
                <p className="mt-1 text-[0.7rem] leading-snug text-charcoal/65">{allergenText(p)}</p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                  <Link href={`/products/${p.slug}`} target="_blank" className="text-xs font-semibold text-forest underline underline-offset-4">
                    Allergens &amp; details<span className="sr-only"> for {p.name} (opens in a new tab)</span>
                  </Link>
                  {!p.available ? (
                    <span className="text-xs font-semibold text-charcoal/60">Unavailable</span>
                  ) : qty === 0 ? (
                    <button type="button" disabled={have >= need} onClick={() => changePick(p, 1)} className={btn("outline", "sm")} aria-label={`Add ${p.name}`}>
                      <Icon name="plus" className="h-4 w-4" /> Add
                    </button>
                  ) : (
                    <QuantitySelector size="sm" min={0} value={qty} max={qty + (need - have)} onChange={(q) => changePick(p, q)} label={`${p.name} quantity`} />
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );

  const reviewItems = serverCheck?.pricing.items ?? chosen.map((p) => ({ productId: p.id, name: p.name, qty: picks[p.id], kind: isMain(p) ? ("main" as const) : ("side" as const), unitPricePence: p.pricePence, image: p.image, variantLabel: p.variants[0]?.label ?? null }));

  const primaryAction =
    step < 3 ? (
      <button type="button" disabled={!canNext} onClick={() => goTo(step + 1)} className={btn("gold", "md", "w-full")}>
        Continue to {STEPS[step + 1].toLowerCase()} <Icon name="arrow-right" className="h-4 w-4" />
      </button>
    ) : (
      <button type="button" disabled={!complete || adding || deliveryBlocked || (serverCheck !== null && !serverCheck.pricing.valid)} onClick={add} className={btn("gold", "md", "w-full")}>
        {adding ? "Adding…" : "Add bundle to basket"}
      </button>
    );

  return (
    <div className="pb-28 lg:pb-0">
      {/* Progress */}
      <ol ref={topRef} className="no-scrollbar -mx-5 flex scroll-mt-28 gap-2 overflow-x-auto px-5 md:mx-0 md:px-0" aria-label="Bundle steps">
        {STEPS.map((label, i) => {
          const state = i === step ? "current" : i < step ? "done" : "todo";
          return (
            <li key={label} className="flex-1">
              <button
                type="button"
                disabled={i > reachable}
                onClick={() => goTo(i)}
                aria-current={state === "current" ? "step" : undefined}
                className={cx(
                  "flex h-14 w-full min-w-[9.5rem] items-center gap-3 rounded-btn border px-4 text-left text-sm font-semibold transition-all duration-500 ease-[var(--ease-expo)]",
                  state === "current" && "border-forest bg-forest text-cream",
                  state === "done" && "border-forest/20 bg-sage text-forest",
                  state === "todo" && "border-forest/10 bg-white text-charcoal/55",
                )}
              >
                <span className={cx("grid h-7 w-7 flex-none place-items-center rounded-full text-xs font-bold", state === "current" ? "bg-gold text-forest" : state === "done" ? "bg-forest text-gold" : "bg-forest/10 text-forest/60")}>
                  {state === "done" ? <Icon name="check" className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span className="whitespace-nowrap">{label}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem] lg:gap-10">
        <div key={step} className="fade-up min-w-0" style={{ animationDelay: "0ms" }}>
          {added && step === 0 && (
            <Notice tone="success" title={`${added} added to your basket`} className="mb-6">
              <button type="button" onClick={() => setDrawerOpen(true)} className="font-semibold text-forest underline underline-offset-4">
                View basket
              </button>{" "}
              or build another below.
            </Notice>
          )}

          {step === 0 && (
            <div>
              <h2 className="display text-3xl text-forest md:text-4xl">Choose your bundle</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-charcoal/75">Bundles are built from one range at a time, because chilled and frozen meals are delivered separately.</p>
              <div className="mt-5 inline-grid grid-cols-2 gap-1 rounded-btn bg-forest/5 p-1" role="group" aria-label="Bundle range">
                {(["chilled", "frozen"] as const).map((r) => (
                  <button key={r} type="button" aria-pressed={range === r} onClick={() => chooseRange(r)} className={cx("flex h-11 items-center gap-2 rounded-md px-6 text-sm font-semibold capitalize transition-colors", range === r ? "bg-forest text-cream" : "text-forest hover:bg-forest/10")}>
                    <Icon name={r === "chilled" ? "drop" : "snowflake"} className={cx("h-4 w-4", range === r && "text-gold")} /> {r}
                  </button>
                ))}
              </div>
              {range === "chilled" ? (
                <ChilledStatus className="mt-4" />
              ) : (
                <p className="mt-4 flex items-center gap-2 text-sm text-charcoal/80">
                  <Icon name="truck" className="h-4 w-4 text-forest" /> {frozenBlocked ? (postcode!.frozenNote ?? `Frozen delivery isn't available for ${postcode!.postcode}.`) : "Frozen bundles are delivered UK-wide by tracked courier."}
                </p>
              )}
              {chilledBlocked && (
                <Notice tone="error" className="mt-4">
                  We don&apos;t deliver chilled meals to {postcode!.postcode} yet.{" "}
                  <button type="button" onClick={() => chooseRange("frozen")} className="font-semibold underline underline-offset-4">
                    Build a frozen bundle
                  </button>{" "}
                  instead: frozen is delivered UK-wide.
                </Notice>
              )}

              <div role="radiogroup" aria-label="Bundle size" className="mt-6 grid gap-4 md:grid-cols-3">
                {bundles
                  .filter((b) => b.range === range)
                  .map((b) => {
                    const active = b.id === draft.bundleId;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`bundle-${b.slug}`}
                        onClick={() => chooseBundle(b)}
                        className={cx("group flex flex-col overflow-hidden rounded-3xl border-2 bg-white text-left transition-all duration-500 ease-[var(--ease-expo)] hover:-translate-y-1", active ? "border-forest shadow-[var(--shadow-lift)]" : "border-transparent shadow-[var(--shadow-card)]")}
                      >
                        <span className="relative block aspect-[16/10] w-full overflow-hidden bg-forest">
                          <Image src={b.image} alt="" fill sizes="(min-width: 768px) 300px, 100vw" className="object-cover transition-transform duration-[1200ms] group-hover:scale-105" />
                          <span className="absolute left-3 top-3 rounded-chip bg-cream/95 px-3 py-1 text-[0.66rem] font-bold uppercase tracking-wider text-forest">{b.serves}</span>
                          {active && (
                            <span className="pop absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-gold text-forest">
                              <Icon name="check" className="h-4 w-4" />
                            </span>
                          )}
                        </span>
                        <span className="flex flex-1 flex-col p-5">
                          <span className="display text-2xl text-forest">{b.name}</span>
                          <span className="mt-1 text-sm text-charcoal/75">{bundleContents(b)}</span>
                          <span className="mt-4 flex items-end justify-between gap-2">
                            <span className="text-xl font-bold tabular-nums text-forest">{formatPrice(b.pricePence)}</span>
                            {b.saveUpToPence > 0 && <span className="text-xs font-semibold text-charcoal/70">Save up to {formatPrice(b.saveUpToPence)}</span>}
                          </span>
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {step === 1 && bundle && picker(mains, mainsHave, mainsNeed, "main")}
          {step === 2 && bundle && picker(sides, sidesHave, sidesNeed, "side")}

          {step === 3 && bundle && (
            <div>
              <h2 className="display text-3xl text-forest md:text-4xl">Review your {bundle.name}</h2>
              <p className="mt-1.5 text-sm text-charcoal/75">Check everything looks right, then add the bundle to your basket.</p>
              <ul className="mt-6 divide-y divide-forest/10 rounded-3xl bg-white px-5 shadow-[var(--shadow-card)]" data-testid="review-list">
                {(["main", "side"] as const).map((kind) => {
                  const rows = reviewItems.filter((it) => it.kind === kind);
                  if (!rows.length) return null;
                  return [
                    <li key={`${kind}-head`} className="flex items-center justify-between pb-1 pt-4 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-gold-deep">
                      <span>
                        {kind === "main" ? "Mains" : "Sides"} · {rows.reduce((sum, r) => sum + r.qty, 0)}
                      </span>
                      <button type="button" onClick={() => goTo(kind === "main" ? 1 : 2)} className="text-xs font-semibold normal-case tracking-normal text-forest underline underline-offset-4">
                        Change {kind}s
                      </button>
                    </li>,
                    ...rows.map((it) => (
                      <li key={it.productId} className="flex items-center gap-4 py-4">
                        <span className="relative h-14 w-14 flex-none overflow-hidden rounded-xl bg-forest sm:h-16 sm:w-16">
                          {it.image && <Image src={it.image} alt="" fill sizes="64px" className="object-cover" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-forest">{it.name}</span>
                          <span className="text-xs text-charcoal/65">
                            {kind === "main" ? "Main" : "Side"}
                            {it.variantLabel ? ` · ${it.variantLabel}` : ""}
                            {it.qty > 1 && it.unitPricePence !== undefined ? ` · ${formatPrice(it.unitPricePence)} each` : ""}
                          </span>
                        </span>
                        <span className="text-sm font-semibold tabular-nums text-forest">× {it.qty}</span>
                        <span className="w-16 text-right text-sm tabular-nums text-charcoal/65">{formatPrice((it.unitPricePence ?? 0) * it.qty)}</span>
                      </li>
                    )),
                  ];
                })}
              </ul>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-forest/10 bg-white p-5">
                  <p className="eyebrow text-gold-deep">Delivery</p>
                  <p className="mt-2 flex items-center gap-2 font-semibold text-forest">
                    <Icon name={range === "chilled" ? "drop" : "snowflake"} className="h-4 w-4" /> {range === "chilled" ? "Chilled bundle" : "Frozen bundle"}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-charcoal/75" data-testid="review-delivery">
                    {serverCheck?.delivery.message ??
                      (range === "chilled" ? "Delivered to selected postcodes on the day and time slot you choose at checkout." : "Delivered UK-wide by tracked courier.")}
                  </p>
                  {range === "chilled" && <ChilledStatus className="mt-2" />}
                </div>
                <dl className="rounded-2xl border border-forest/10 bg-white p-5 text-sm" data-testid="review-totals">
                  <div className="flex justify-between text-charcoal/75">
                    <dt>Bought separately</dt>
                    <dd className="tabular-nums">{formatPrice(separately)}</dd>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between">
                    <dt className="font-semibold text-forest">Bundle price</dt>
                    <dd className="text-xl font-bold tabular-nums text-forest">{formatPrice(bundle.pricePence)}</dd>
                  </div>
                  <div className={cx("mt-3 flex justify-between rounded-xl px-3 py-2 font-bold", saving > 0 ? "bg-gold-metal text-forest" : "bg-forest/5 text-charcoal/75")}>
                    <dt>{saving > 0 ? "You save" : "Saving"}</dt>
                    <dd className="tabular-nums">{saving > 0 ? formatPrice(saving) : "None with these dishes"}</dd>
                  </div>
                  {serverCheck && <p className="mt-2 text-[0.7rem] text-charcoal/55">Prices confirmed with today&apos;s menu.</p>}
                </dl>
              </div>

              {checkError && (
                <Notice tone="error" className="mt-5">
                  {checkError}
                </Notice>
              )}
              {serverCheck && !serverCheck.pricing.valid && !checkError && (
                <Notice tone="error" className="mt-5">
                  {serverCheck.pricing.problems[0]}
                </Notice>
              )}

              <button type="button" onClick={() => goTo(1)} className="mt-5 text-sm font-semibold text-forest underline underline-offset-4">
                Change my selection
              </button>
            </div>
          )}
        </div>

        {/* Summary: sticky on the right from 1024px, below the step content on smaller screens. */}
        <aside aria-label="Bundle summary" data-testid="bundle-summary" className="on-dark h-fit rounded-3xl bg-forest p-6 text-cream lg:sticky lg:top-24">
          <div className="flex items-center justify-between gap-3">
            <p className="eyebrow text-gold">Your bundle</p>
            <RangeBadge range={range} size="sm" />
          </div>
          <p className="display mt-3 text-3xl">{bundle?.name ?? "Not chosen yet"}</p>
          {bundle && (
            <div className="mt-6 space-y-5">
              <Meter label="Mains" have={mainsHave} need={mainsNeed} />
              <Meter label="Sides" have={sidesHave} need={sidesNeed} />
            </div>
          )}
          {chosen.length > 0 && (
            <ul className="mt-6 space-y-1.5 border-t border-cream/15 pt-5 text-sm text-cream/85">
              {chosen.map((p) => (
                <li key={p.id} className="flex justify-between gap-3">
                  <span className="truncate">{p.name}</span>
                  <span className="tabular-nums text-cream/65">× {picks[p.id]}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-6 flex items-start gap-2 text-sm text-cream/80" aria-live="polite">
            <Icon name={complete ? "check" : "info"} className="mt-0.5 h-4 w-4 flex-none text-gold" /> {deliveryBlocked && bundle ? `${range === "chilled" ? "Chilled" : "Frozen"} delivery isn't available for ${postcode!.postcode}.` : remaining}
          </p>
          {bundle && (
            <dl className="mt-5 space-y-1.5 border-t border-cream/15 pt-5 text-sm" data-testid="summary-prices">
              {chosen.length > 0 && (
                <div className="flex justify-between text-cream/70">
                  <dt>Bought separately{complete ? "" : " (so far)"}</dt>
                  <dd className="tabular-nums">{formatPrice(separately)}</dd>
                </div>
              )}
              <div className="flex items-baseline justify-between">
                <dt className="font-semibold">Bundle price</dt>
                <dd className="text-2xl font-bold tabular-nums">{formatPrice(bundle.pricePence)}</dd>
              </div>
              {saving > 0 && (
                <div key={saving} className="pop flex justify-between rounded-xl bg-gold-metal px-3 py-2 font-bold text-forest">
                  <dt>You save</dt>
                  <dd className="tabular-nums">{formatPrice(saving)}</dd>
                </div>
              )}
              {complete && saving <= 0 && <p className="pt-1 text-xs text-cream/65">These dishes cost less bought separately. Swap in a few favourites to make the bundle worth it.</p>}
            </dl>
          )}
          <div className="mt-6">{primaryAction}</div>
        </aside>
      </div>

      {/* Mobile action bar */}
      <div className="on-dark fixed inset-x-0 bottom-0 z-30 border-t border-gold/30 bg-forest p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-cream lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">
              {bundle ? `${bundle.name} · ${formatPrice(bundle.pricePence)}` : "Choose a bundle"}
              {saving > 0 && <span className="ml-2 text-gold">Save {formatPrice(saving)}</span>}
            </p>
            <p className="truncate text-xs text-cream/75" aria-live="polite">
              {bundle ? `${mainsHave}/${mainsNeed} mains · ${sidesHave}/${sidesNeed} sides · ${remaining}` : remaining}
            </p>
          </div>
          {step < 3 ? (
            <button type="button" disabled={!canNext} onClick={() => goTo(step + 1)} className={btn("gold", "md", "flex-none")}>
              Next <Icon name="arrow-right" className="h-4 w-4" />
            </button>
          ) : (
            <button type="button" disabled={!complete || adding || deliveryBlocked} onClick={add} className={btn("gold", "md", "flex-none")}>
              Add to basket
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

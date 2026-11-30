"use client";

import Image from "next/image";
import Link from "next/link";
import type { ProductDTO } from "@/lib/types";
import { CLICK_AND_COLLECT_HREF } from "@/lib/click-and-collect";
import { Reveal } from "./client-ui";
import { AddButton } from "./product-card";
import { useStore } from "./store";
import { DietaryTags, Icon, Price, SpiceLevel, btn, cx } from "./ui";

export type HomeCardLabel = "featured" | "popular";

/**
 * Product card for the homepage "Discover Your New Favourite." grid, following the updated homepage design:
 * merchandising label on the top-left of the photo, and when a dish can't be delivered to the visitor's postcode a
 * "Not available in …" note plus a Click & Collect button instead of the disabled add button.
 *
 * Homepage only. Shop, collection and product pages keep using the shared ProductCard unchanged.
 * Basket behaviour is the shared AddButton, so adding to the basket works exactly as everywhere else.
 */
export function HomeProductCard({ product, index = 0, label }: { product: ProductDTO; index?: number; label?: HomeCardLabel }) {
  const { postcode } = useStore();
  const href = `/products/${product.slug}`;
  const multi = product.variants.length > 1;
  const undeliverable = product.available && postcode && (product.range === "chilled" ? !postcode.chilled : !postcode.frozen);

  return (
    <Reveal as="article" delay={(index % 4) * 80} className="group relative flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-card)] transition-[box-shadow,transform] duration-500 ease-[var(--ease-expo)] hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
      <Link href={href} className="relative block aspect-[4/3.4] overflow-hidden bg-forest" tabIndex={-1} aria-hidden="true">
        <Image
          src={product.image}
          alt=""
          fill
          sizes="(min-width: 1280px) 300px, (min-width: 768px) 33vw, (min-width: 480px) 50vw, 100vw"
          className={cx("object-cover transition-transform duration-[1200ms] ease-[var(--ease-expo)] group-hover:scale-[1.08]", !product.available && "opacity-60 grayscale")}
        />
        <span className="absolute inset-0 bg-gradient-to-t from-forest/40 via-transparent to-transparent" />
      </Link>
      {!product.available ? (
        <span className="absolute left-3 top-3 rounded-chip bg-charcoal px-3 py-1.5 text-[0.62rem] font-bold uppercase tracking-wider text-cream">Unavailable</span>
      ) : (
        label && <span className="absolute left-3 top-3 rounded-chip bg-gold px-3 py-1.5 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-forest shadow-sm">{label === "featured" ? "Featured" : "Popular"}</span>
      )}

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <SpiceLevel level={product.spiceLevel} />
          <DietaryTags dietary={product.dietary} />
        </div>
        <h3 className="display mt-3 text-[1.45rem] text-forest">
          <Link href={href} className="underline-offset-4 hover:underline">
            {product.name}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-charcoal/75">{product.shortDescription}</p>
        {undeliverable && (
          <p className="mt-3 self-start rounded-chip border border-forest/15 px-3 py-1 text-xs text-charcoal/60">Not available in {postcode.outward}</p>
        )}
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <div>
            <Price pence={product.pricePence} from={multi} className="text-lg" />
            <p className="text-xs text-charcoal/60">{product.variants[0]?.label}</p>
          </div>
          {undeliverable ? (
            <Link href={CLICK_AND_COLLECT_HREF} className={btn("gold", "sm", "flex-none")} aria-label={`Click and Collect: ${product.name}`}>
              Click &amp; Collect
            </Link>
          ) : (
            <AddButton product={product} />
          )}
        </div>
        <Link href={href} className="mt-4 inline-flex items-center gap-1.5 self-start border-t border-forest/10 pt-3 text-xs font-semibold uppercase tracking-[0.16em] text-forest underline-offset-4 hover:underline">
          View details <span className="sr-only">for {product.name}</span>
          <Icon name="arrow-right" className="h-3.5 w-3.5" />
        </Link>
      </div>
    </Reveal>
  );
}

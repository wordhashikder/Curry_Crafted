import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/client-ui";
import { Eyebrow, cx } from "@/components/ui";
import type { ProductDTO as Product } from "@/lib/types";

/** Starters and Rice & Naan both live in the shop's "Sides" category, so they are told apart by dish name. */
const STARTER_PATTERN = /bhaji|samosa|pakora|tikki/i;
const RICE_NAAN_PATTERN = /rice|naan/i;

type MenuCategory = {
  label: string;
  image: string;
  /** Where the circle links to. Left out while there are no dishes to show. */
  href?: string;
  count?: (products: Product[]) => number;
  /** Nudges the photo inside the circle. */
  position?: string;
};

const MENU_CATEGORIES: MenuCategory[] = [
  { label: "All", image: "/images/bundle-thali.jpg", href: "/shop", count: (ps) => ps.length },
  { label: "Chicken", image: "/images/products/chicken-jalfrezi.jpg", href: "/shop?category=chicken", count: (ps) => ps.filter((p) => p.category === "chicken").length },
  { label: "Lamb", image: "/images/products/lamb-bhuna.jpg", href: "/shop?category=lamb", count: (ps) => ps.filter((p) => p.category === "lamb").length },
  { label: "Vegetarian", image: "/images/products/garden-vegetable-curry.jpg", href: "/shop?category=vegetarian", count: (ps) => ps.filter((p) => p.category === "vegetarian").length },
  { label: "Starters", image: "/images/products/onion-bhajis.jpg", href: "/shop?category=sides", count: (ps) => ps.filter((p) => p.category === "sides" && STARTER_PATTERN.test(p.name)).length },
  { label: "Rice & Naan", image: "/images/products/jeera-basmati-rice.jpg", href: "/shop?category=sides", count: (ps) => ps.filter((p) => p.category === "sides" && RICE_NAAN_PATTERN.test(p.name)).length },
  // No desserts or drinks are on the menu yet. These two photos are cropped from the existing thali photo
  // (its gulab jamun and mango lassi) and show "Soon" until real products are added.
  { label: "Desserts", image: "/images/categories/desserts.jpg" },
  { label: "Drinks", image: "/images/categories/drinks.jpg" },
];

/** Home page "Menu" strip: eight circular category shortcuts on dark green, directly under the delivery check. */
export function MenuCategories({ products }: { products: Product[] }) {
  return (
    <section className="on-dark relative overflow-hidden border-b border-gold-muted/60 bg-forest py-14 text-cream md:py-20" aria-labelledby="menu-categories-heading">
      <div className="container-x relative">
        <Reveal>
          <Eyebrow tone="light">Menu</Eyebrow>
          <h2 id="menu-categories-heading" className="display mt-4 text-[clamp(2.1rem,4.6vw,3.75rem)] text-cream">
            Enjoy your favorite dishes.
          </h2>
          <p className="mt-3 max-w-4xl text-sm leading-relaxed text-gold-soft/85 md:text-[0.95rem]">
            The same recipes and the same care, prepared two ways: chilled for this week, or frozen for whenever you need them.
          </p>
        </Reveal>
        <ul className="mt-9 grid grid-cols-4 gap-x-3 gap-y-6 sm:gap-x-6 md:mt-10 lg:flex lg:flex-wrap lg:justify-center lg:gap-x-3.5 xl:gap-x-9">
          {MENU_CATEGORIES.map((c, i) => {
            const count = c.count?.(products);
            const featured = i === 0;
            const inner = (
              <>
                <span
                  className={cx(
                    "relative block aspect-square w-full overflow-hidden rounded-full bg-forest-800 ring-1 transition-[box-shadow,transform] duration-500 ease-[var(--ease-expo)] lg:w-[6.5rem] xl:w-28",
                    featured ? "ring-2 ring-gold-muted ring-offset-2 ring-offset-forest" : "ring-cream/10",
                    c.href && "group-hover:-translate-y-1 group-hover:ring-2 group-hover:ring-gold-muted group-focus-visible:ring-2 group-focus-visible:ring-gold",
                  )}
                >
                  <Image src={c.image} alt="" fill sizes="(min-width: 1280px) 112px, (min-width: 1024px) 104px, 22vw" className="object-cover transition-transform duration-700 ease-[var(--ease-expo)] group-hover:scale-110" style={c.position ? { objectPosition: c.position } : undefined} />
                  <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-forest/90 via-forest/45 to-transparent" aria-hidden="true" />
                  <span className="absolute inset-x-0 bottom-[12%] text-center text-xs font-semibold text-cream sm:text-sm">
                    {count !== undefined ? (
                      <>
                        {count}
                        <span className="sr-only"> {count === 1 ? "dish" : "dishes"}</span>
                      </>
                    ) : (
                      <span className="text-[0.6rem] uppercase tracking-[0.14em] text-gold-soft sm:text-[0.65rem]">Soon</span>
                    )}
                  </span>
                </span>
                <span className="mt-2.5 block text-center text-xs font-medium leading-tight text-gold transition-colors group-hover:text-gold-soft sm:text-sm md:text-base">{c.label}</span>
              </>
            );
            return (
              <li key={c.label} className="min-w-0">
                {c.href ? (
                  <Link href={c.href} className="group block rounded-2xl outline-none">
                    {inner}
                  </Link>
                ) : (
                  <div className="block" aria-label={`${c.label}, coming soon`} role="group">
                    {inner}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

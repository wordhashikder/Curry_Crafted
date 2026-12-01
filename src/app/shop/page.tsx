import type { Metadata } from "next";
import Link from "next/link";
import { Catalogue } from "@/components/catalogue";
import { Icon, PageHero, btn } from "@/components/ui";
import { getProducts } from "@/lib/catalog";
import { categoryLabel } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Shop all chilled & frozen meals" };

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string; range?: string }> }) {
  const sp = await searchParams;
  const products = await getProducts();
  const category = sp.category ?? "all";
  const range = sp.range === "chilled" || sp.range === "frozen" ? sp.range : "all";
  return (
    <>
      <PageHero
        image={{ src: "/images/hero-shop.jpg", position: "10% 50%", mobilePosition: "100% 50%", scene: true }}
        crumbs={[{ label: "Home", href: "/" }, { label: "Shop" }]}
        eyebrow="The full menu"
        title={
          <>
            Shop <em className="text-gold-metal">Every Dish.</em>
          </>
        }
        intro="Curries, sides and accompaniments from our kitchen. Every dish is clearly marked Chilled or Frozen, because the two ranges are delivered differently."
      >
        <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-5">
          <Link href="/collect" className={btn("outline-light", "lg")}>
            <Icon name="bag" className="h-4 w-4" />
            Click &amp; Collect
          </Link>
          <p className="max-w-sm text-sm leading-snug text-cream/80">Prefer to pick up? Order online, skip the postcode and delivery charge, and collect from our kitchen.</p>
        </div>
      </PageHero>
      <section className="container-x py-10 md:py-14">
        <h2 className="sr-only">{category !== "all" ? `${categoryLabel(category)} dishes` : "All products"}</h2>
        <Catalogue key={`${category}-${range}-${sp.q ?? ""}`} products={products} initialCategory={category} initialQuery={sp.q ?? ""} initialRange={range} />
      </section>
    </>
  );
}

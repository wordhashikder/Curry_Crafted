import type { Metadata } from "next";
import { Catalogue } from "@/components/catalogue";
import { Icon, PageHero } from "@/components/ui";
import { getProducts } from "@/lib/catalog";
import { getConfig } from "@/lib/config";
import { categoryLabel, listWeekdays } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Click & Collect",
  description: "Order online, pay securely and collect your chilled and frozen curries straight from our kitchen. No postcode needed.",
};

/*
 * Click & Collect: the same menu as /shop, without the delivery postcode rules.
 * Customers add to the basket, check out, pay, and collect the parcel from the kitchen.
 */
export default async function CollectPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string; range?: string }> }) {
  const sp = await searchParams;
  const [products, config] = await Promise.all([getProducts(), getConfig()]);
  const { collection, contact } = config;
  const category = sp.category ?? "all";
  const range = sp.range === "chilled" || sp.range === "frozen" ? sp.range : "all";

  const steps = [
    { icon: "bag", title: "Add to basket", body: "Choose any dish from the full menu. No postcode needed." },
    { icon: "calendar", title: "Pick a collection slot", body: `Collection ${listWeekdays(collection.collectionWeekdays)}, with at least ${collection.leadHours} hours' notice.` },
    { icon: "pin", title: "Pay and collect", body: "Pay securely online, then collect your parcel from our kitchen." },
  ];

  return (
    <>
      <PageHero
        image={{ src: "/images/hero-collect.jpg", position: "20% 60%", mobilePosition: "85% 60%", scene: true }}
        crumbs={[{ label: "Home", href: "/" }, { label: "Click & Collect" }]}
        eyebrow="Order online. Collect in person."
        title={
          <>
            Click <em className="text-gold-metal">&amp; Collect.</em>
          </>
        }
        intro="The same handcrafted menu, ready when you are. No postcode and no delivery charge: add your dishes, check out, pay, and collect the food parcel directly from our kitchen."
      />
      <section className="container-x pt-10 md:pt-14" aria-labelledby="collect-how">
        <h2 id="collect-how" className="sr-only">
          How Click &amp; Collect works
        </h2>
        <div className="grid gap-4 rounded-3xl bg-white p-5 shadow-[var(--shadow-card)] md:grid-cols-3 md:p-7">
          {steps.map((s, i) => (
            <div key={s.title} className="flex items-start gap-4">
              <span className="grid h-11 w-11 flex-none place-items-center rounded-tile bg-forest text-gold">
                <Icon name={s.icon} className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-charcoal/55">Step {i + 1}</p>
                <p className="font-semibold text-forest">{s.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-charcoal/75">{s.body}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 flex items-start gap-2 text-sm text-charcoal/75">
          <Icon name="pin" className="mt-0.5 h-4 w-4 flex-none text-forest" />
          <span>
            <strong className="text-forest">{collection.location.name}</strong>: {contact.address}. {collection.location.instructions}
          </span>
        </p>
      </section>
      <section className="container-x py-10 md:py-14">
        <h2 className="sr-only">{category !== "all" ? `${categoryLabel(category)} dishes` : "All products"}</h2>
        <Catalogue key={`${category}-${range}-${sp.q ?? ""}`} products={products} initialCategory={category} initialQuery={sp.q ?? ""} initialRange={range} collect />
      </section>
    </>
  );
}

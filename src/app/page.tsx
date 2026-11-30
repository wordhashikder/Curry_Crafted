import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { AmbientVideo } from "@/components/ambient-video";
import { BundleCard, SectionHeading } from "@/components/blocks";
import { Reveal } from "@/components/client-ui";
import { HomeHeroVideo } from "@/components/home-hero-video";
import { HomeProductCard, type HomeCardLabel } from "@/components/home-product-card";
import { ChilledStatus, PostcodeChecker } from "@/components/postcode";
import { SchedulePreview } from "@/components/schedule";
import { TestimonialCarousel } from "@/components/testimonial-carousel";
import { Eyebrow, Icon, RangeBadge, btn } from "@/components/ui";
import { getBundles, getProducts } from "@/lib/catalog";
import { CLICK_AND_COLLECT_HREF } from "@/lib/click-and-collect";
import { getConfig } from "@/lib/config";
import { testimonials } from "@/lib/testimonials";
import { formatPrice, formatPriceShort, hourLabel, listWeekdays, type ProductDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Supplied photography for the homepage bundle cards, by bundle slug. Bundles without an entry keep their catalogue image. */
const BUNDLE_PHOTOS: Record<string, { src: string; alt: string; position?: string }> = {
  "solo-supper": { src: "/images/home/bundle-solo-supper.jpg", alt: "A curry, pilau rice, naan, a sweet and a Curry Crafted mango lassi served for one", position: "50% 55%" },
  "dinner-for-two": { src: "/images/home/bundle-dinner-for-two.jpg", alt: "Curries, rice, sides, chutneys and naan laid out on a board for two", position: "50% 40%" },
  "family-table": { src: "/images/bundle-feast.jpg", alt: "A family spread of curries, rice, samosas, raita and naan" },
};

/** How many of the most popular dishes in the whole catalogue may carry a "Popular" label (same rule as the shop). */
const POPULAR_RANK = 6;

/** Homepage card labels: the lead signature dish is "Featured"; others are "Popular" only if they really rank in the top dishes. */
function homeLabels(all: ProductDTO[], shown: ProductDTO[]): Map<ProductDTO["id"], HomeCardLabel> {
  const top = new Set([...all].sort((a, b) => b.popularity - a.popularity).slice(0, POPULAR_RANK).map((p) => p.id));
  return new Map(shown.map((p, i) => [p.id, i > 0 && top.has(p.id) ? "popular" : "featured"]));
}

/** Small bowl icon for the "Enjoy food" hero point (not part of the shared icon set). */
function BowlIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M3 12h18a9 9 0 0 1-18 0zM8 20h8M9 8c0-1.5 1-1.5 1-3M13 8c0-1.5 1-1.5 1-3" />
    </svg>
  );
}

function Hero() {
  return (
    <section className="on-dark relative overflow-hidden bg-forest text-cream">
      <HomeHeroVideo />

      <div className="container-x relative grid items-center min-h-[calc(100svh-7.5rem)] gap-2 pb-[27rem] pt-14 md:pb-[30rem] lg:pb-40 lg:grid-cols-12 lg:gap-6 lg:pt-16">
        <div className="relative z-10 lg:col-span-6">
          <div className="fade-up" style={{ "--i": -2 } as CSSProperties}>
            <Eyebrow tone="light">Chilled &amp; frozen, made to order ahead</Eyebrow>
          </div>
          <h1 className="display mt-6 text-[clamp(3rem,8.2vw,6.6rem)] leading-[0.96] text-cream">
            <span className="hero-line" style={{ "--i": 0 } as CSSProperties}>
              <span>Real Flavour.</span>
            </span>
            <span className="hero-line" style={{ "--i": 1 } as CSSProperties}>
              <span className="italic text-gold-metal pr-[0.12em]">Ready When</span>
            </span>
            <span className="hero-line" style={{ "--i": 2 } as CSSProperties}>
              <span className="italic text-gold-metal pr-[0.12em]">You Are.</span>
            </span>
          </h1>
          <p className="fade-up mt-7 max-w-xl text-base leading-relaxed text-cream/85 md:text-lg" style={{ "--i": 4 } as CSSProperties}>
            Discover handcrafted chilled meals and frozen favourites, prepared with care and delivered straight to your door.
          </p>
          <div className="fade-up mt-9 flex flex-col gap-3 sm:flex-row" style={{ "--i": 5 } as CSSProperties}>
            <Link href="/chilled" className={btn("gold", "lg", "group")}>
              Shop Chilled Meals
              <Icon name="arrow-right" className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
            {/* Outlined gold variant: same size as the gold button (inset ring adds no width), transparent until hover. */}
            <Link href={CLICK_AND_COLLECT_HREF} className={btn("ghost", "lg", "group bg-transparent! text-gold! ring-1 ring-gold ring-inset hover:bg-gold/10! focus-visible:bg-gold/10!")}>
              Click and Collect
              <Icon name="arrow-right" className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>
          <ul className="fade-up mt-12 grid max-w-xl grid-cols-3 gap-4 border-t border-cream/15 pt-6 text-xs leading-snug text-cream/75 sm:text-sm" style={{ "--i": 7 } as CSSProperties}>
            <li>
              <Icon name="drop" className="mb-2 h-5 w-5 text-gold" />
              <strong className="block font-semibold text-cream">Chilled</strong>
              Selected postcodes
            </li>
            <li>
              <Icon name="calendar" className="mb-2 h-5 w-5 text-gold" />
              <strong className="block font-semibold text-cream">Order ahead</strong>
              Choose your day
            </li>
            <li>
              <BowlIcon className="mb-2 h-5 w-5 text-gold" />
              <strong className="block font-semibold text-cream">Enjoy Food</strong>
              Choose your food
            </li>
          </ul>
        </div>

      </div>
    </section>
  );
}

export default async function HomePage() {
  const [products, bundles, config] = await Promise.all([getProducts(), getBundles(), getConfig()]);
  const featured = products.filter((p) => p.featured && p.available).slice(0, 8);
  const labels = homeLabels(products, featured);
  const homeBundles = bundles.filter((b) => b.range === "chilled").slice(0, 3);
  const { rewards, referral, chilledSchedule, frozenSchedule, delivery } = config;

  const rewardCards = [
    { icon: "star", title: "Earn reward points", body: `Collect ${rewards.pointsPerPound} point${rewards.pointsPerPound === 1 ? "" : "s"} for every £1 you spend on food, automatically, on every order.` },
    { icon: "gift", title: "Redeem customer rewards", body: `Turn points into money off at checkout. ${rewards.minRedeemPoints} points is worth ${formatPrice(rewards.minRedeemPoints * rewards.pointValuePence)}.` },
    { icon: "users", title: "Refer a friend", body: `Share your link. When a friend places a qualifying first order you receive ${referral.referrerPoints} points and they receive ${referral.friendPoints}.` },
    { icon: "tag", title: "Exclusive offers", body: "Members hear first about new dishes, seasonal specials and member-only offers, if they choose to receive our emails." },
  ];

  return (
    <>
      <Hero />

      {/* 2. Postcode checker */}
      <section className="relative z-10 -mt-20 pb-16 md:-mt-24 md:pb-24 lg:pb-32" aria-labelledby="postcode-heading">
        <div className="container-x">
          <Reveal className="grid gap-8 rounded-[2rem] bg-white p-6 shadow-[var(--shadow-lift)] ring-1 ring-gold-muted/30 md:p-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4">
              <Eyebrow>Delivery check</Eyebrow>
              <h2 id="postcode-heading" className="display mt-4 text-[clamp(2rem,4vw,3rem)] text-forest">
                Can We Deliver to You?
              </h2>
              <p className="mt-4 text-base leading-relaxed text-charcoal/80">Enter your postcode to discover which Curry Crafted meals are available in your area.</p>
            </div>
            <div className="lg:col-span-8">
              <PostcodeChecker id="home-postcode" />
            </div>
          </Reveal>
        </div>
      </section>

      {/* 3. Build your meal (bundles), directly after the hero and delivery check */}
      <section className="on-dark relative overflow-hidden bg-forest py-20 text-cream md:py-28" aria-labelledby="bundles-heading">
        <div className="grain absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="container-x relative">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <Reveal className="lg:col-span-5">
              <SectionHeading tone="light" eyebrow="Build your meal" title={<span id="bundles-heading">Make Every Meal a Little More Special.</span>} intro="Choose a bundle, pick the mains and sides you love, and save against buying them one by one. Your total updates as you build." />
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/bundles" className={btn("gold", "lg", "group")}>
                  Build Your Bundle
                  <Icon name="arrow-right" className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
              </div>
            </Reveal>
            <Reveal delay={120} className="relative aspect-[3/2] overflow-hidden rounded-[2rem] ring-1 ring-gold/30 lg:col-span-7">
              <Image src="/images/home/build-your-meal.jpg" alt="Curries, pilau and plain rice, chutneys, gulab jamun, naan and a Curry Crafted mango lassi on a wooden board" fill sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover object-[50%_42%]" />
            </Reveal>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {homeBundles.map((b, i) => (
              <Reveal key={b.id} delay={i * 100}>
                <BundleCard bundle={b} image={BUNDLE_PHOTOS[b.slug]?.src} imageAlt={BUNDLE_PHOTOS[b.slug]?.alt} imagePosition={BUNDLE_PHOTOS[b.slug]?.position} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Shop by collection */}
      <section className="container-x py-20 md:py-28" aria-labelledby="collections-heading">
        <Reveal>
          <SectionHeading eyebrow="Shop by collection" title={<span id="collections-heading">One kitchen. Two ways to enjoy it.</span>} intro="The same recipes and the same care, prepared two ways: chilled for this week, or frozen for whenever you need them." />
        </Reveal>
        <div className="mt-12 grid gap-6 lg:grid-cols-12">
          <Reveal as="article" className="group relative min-h-[34rem] overflow-hidden rounded-[2rem] bg-forest text-cream lg:col-span-7 lg:min-h-[44rem]">
            <Image src="/images/home/collection-chilled.jpg" alt="Bowls of chicken tikka masala, tarka dal and pilau rice with lime wedges and fresh coriander" fill sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover object-[50%_60%] transition-transform duration-[1600ms] ease-[var(--ease-expo)] group-hover:scale-[1.05]" />
            <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/45 to-transparent" />
            <RangeBadge range="chilled" className="absolute left-6 top-6" />
            <div className="on-dark absolute inset-x-0 bottom-0 p-6 md:p-10">
              <h3 className="display text-[clamp(2.2rem,4.5vw,3.6rem)]">The Chilled Collection</h3>
              <p className="mt-3 max-w-md text-base leading-relaxed text-cream/85">Cooked in small batches, blast chilled and delivered by our own refrigerated service on the day and time slot you choose.</p>
              <ChilledStatus tone="dark" className="mt-4" />
              <Link href="/chilled" className={btn("gold", "lg", "mt-6")}>
                Explore Chilled <Icon name="arrow-right" className="h-4 w-4" />
              </Link>
            </div>
          </Reveal>
          <Reveal as="article" delay={140} className="group relative min-h-[30rem] overflow-hidden rounded-[2rem] bg-forest text-cream lg:col-span-5 lg:mt-24 lg:min-h-[38rem]">
            <Image src="/images/collection-frozen.jpg" alt="Frozen curry and rice meal trays covered in frost" fill sizes="(min-width: 1024px) 42vw, 100vw" className="object-cover transition-transform duration-[1600ms] ease-[var(--ease-expo)] group-hover:scale-[1.05]" />
            <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/50 to-transparent" />
            <RangeBadge range="frozen" className="absolute left-6 top-6" />
            <div className="on-dark absolute inset-x-0 bottom-0 p-6 md:p-10">
              <h3 className="display text-[clamp(2.2rem,4.5vw,3.2rem)]">The Frozen Collection</h3>
              <p className="mt-3 max-w-md text-base leading-relaxed text-cream/85">Frozen within hours of cooking to hold every bit of flavour. Stock the freezer and dinner is always ready.</p>
              <p className="mt-4 flex items-start gap-2 text-sm text-cream/85">
                <Icon name="truck" className="mt-0.5 h-4 w-4 flex-none text-gold" /> Delivered UK-wide by tracked courier.
              </p>
              <Link href="/frozen" className={btn("gold", "lg", "mt-6")}>
                Explore Frozen <Icon name="arrow-right" className="h-4 w-4" />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 5. Featured signature dishes */}
      <section className="bg-cream-dark/60 py-20 md:py-28" aria-labelledby="featured-heading">
        <div className="container-x">
          <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <SectionHeading eyebrow="Signature dishes" title={<span id="featured-heading">Discover Your New Favourite.</span>} intro="The dishes our kitchen is proudest of, from slow-braised lamb to silky makhani." />
            <Link href="/shop" className={btn("outline", "md", "flex-none self-start md:self-auto")}>
              View the full menu <Icon name="arrow-right" className="h-4 w-4" />
            </Link>
          </Reveal>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((p, i) => (
              <HomeProductCard key={p.id} product={p} index={i} label={labels.get(p.id)} />
            ))}
          </div>
        </div>
      </section>

      {/* 6. Advance ordering */}
      <section className="container-x py-20 md:py-28" aria-labelledby="schedule-heading">
        <div className="grid items-start gap-12 lg:grid-cols-12">
          <Reveal className="lg:sticky lg:top-28 lg:col-span-5">
            <SectionHeading eyebrow="Advance ordering" title={<span id="schedule-heading">Your Meals. Your Schedule.</span>} intro="Curry Crafted isn't a takeaway. Everything is cooked to order, so you plan ahead and we do the rest." />
            <ol className="mt-8 space-y-5">
              {[
                { title: "Choose your dishes", body: "Mix chilled meals for this week with frozen favourites for later." },
                {
                  title: "Pick a chilled delivery slot",
                  body: `Chilled deliveries run ${listWeekdays(chilledSchedule.deliveryWeekdays)}. Order by ${hourLabel(chilledSchedule.cutoffHour)}, ${chilledSchedule.cutoffDaysBefore} day${chilledSchedule.cutoffDaysBefore === 1 ? "" : "s"} before.`,
                },
                {
                  title: "Frozen arrives by courier",
                  body: `Frozen orders are dispatched ${listWeekdays(frozenSchedule.dispatchWeekdays)} and usually arrive ${frozenSchedule.transitDaysMin === frozenSchedule.transitDaysMax ? frozenSchedule.transitDaysMin : `${frozenSchedule.transitDaysMin}–${frozenSchedule.transitDaysMax}`} working day${frozenSchedule.transitDaysMax === 1 ? "" : "s"} later. No time slot needed.`,
                },
              ].map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <span className="display grid h-11 w-11 flex-none place-items-center rounded-tile border border-gold-muted text-lg text-forest">{i + 1}</span>
                  <div>
                    <p className="font-semibold text-forest">{step.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-charcoal/75">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-8 text-sm text-charcoal/70">
              Minimum order {formatPriceShort(delivery.chilled.minOrderPence)} chilled, {formatPriceShort(delivery.frozen.minOrderPence)} frozen.{" "}
              <Link href="/delivery" className="font-semibold text-forest underline underline-offset-4">
                Full delivery information
              </Link>
            </p>
          </Reveal>
          <Reveal delay={120} className="lg:col-span-7">
            <SchedulePreview />
            <p className="mt-4 text-center text-xs text-charcoal/60">This is a live preview. You&apos;ll confirm your delivery day and slot at checkout.</p>
          </Reveal>
        </div>
      </section>

      {/* 7. Brand storytelling */}
      <section className="bg-cream-dark/60 py-20 md:py-28" aria-labelledby="story-heading">
        <div className="container-x">
          <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
            <Reveal className="relative aspect-[4/3] overflow-hidden rounded-[2rem] lg:col-span-7 lg:aspect-auto lg:min-h-[34rem]">
              <AmbientVideo src="/videos/home/home-kitchen.mp4" poster="/videos/home/home-kitchen-poster.jpg" alt="Curry Crafted chefs preparing and plating dishes in the kitchen" objectPosition="40% 50%" sizes="(min-width: 1024px) 58vw, 100vw" />
            </Reveal>
            <Reveal delay={100} className="flex flex-col justify-center lg:col-span-5 lg:pl-6">
              <SectionHeading eyebrow="Our kitchen" title={<span id="story-heading">Crafted with Care. Made for Everyday Living.</span>} />
              <p className="mt-6 text-base leading-relaxed text-charcoal/80 md:text-lg">
                We cook the way you would if you had the time: whole spices toasted and ground, onions browned slowly, sauces left to reduce until they taste right. Then we chill or freeze each dish at its best, so it reaches your table tasting the way it left our pan.
              </p>
              <Link href="/our-story" className={btn("primary", "lg", "mt-8 self-start")}>
                Read our story <Icon name="arrow-right" className="h-4 w-4" />
              </Link>
            </Reveal>
          </div>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:mt-8 lg:grid-cols-12 lg:gap-8">
            <Reveal className="relative aspect-[4/5] overflow-hidden rounded-[2rem] lg:col-span-4">
              <Image src="/images/chef-portrait.jpg" alt="A smiling Curry Crafted chef in the kitchen" fill sizes="(min-width: 1024px) 33vw, 50vw" className="object-cover object-[50%_25%]" />
              <p className="on-dark absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest/90 to-transparent p-6 pt-16 text-sm font-medium text-cream">Fresh ingredients and whole spices, prepared every morning.</p>
            </Reveal>
            <Reveal delay={100} className="relative aspect-[4/5] overflow-hidden rounded-[2rem] lg:col-span-4">
              <AmbientVideo src="/videos/unboxing.mp4" poster="/videos/unboxing-poster.jpg" alt="An insulated delivery box being opened to reveal sealed meal trays" sizes="(min-width: 1024px) 33vw, 50vw" />
              <p className="on-dark absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest/90 to-transparent p-6 pt-16 text-sm font-medium text-cream">Packed in insulated boxes to arrive at the right temperature.</p>
            </Reveal>
            <Reveal delay={200} className="relative flex min-h-[20rem] flex-col justify-between overflow-hidden rounded-[2rem] bg-forest p-8 text-cream sm:col-span-2 lg:col-span-4">
              <Icon name="sparkle" className="h-6 w-6 text-gold" />
              <p className="display my-10 text-3xl italic leading-tight text-cream md:text-[2.1rem]">Good curry can&apos;t be hurried. So we take our time, and give you yours back.</p>
              <p className="eyebrow mt-8 text-gold">The Curry Crafted kitchen</p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 8. Customer rewards */}
      <section className="bg-sage py-20 md:py-28" aria-labelledby="rewards-heading">
        <div className="container-x grid gap-12 lg:grid-cols-12">
          <Reveal className="lg:col-span-5">
            <SectionHeading eyebrow="Customer rewards" title={<span id="rewards-heading">A Little More Love in Every Order.</span>} intro="Create a free account and every order earns points towards money off the next one. No tiers, no fuss." />
            {rewards.doublePoints.active && (
              <div className="mt-7 flex items-start gap-4 rounded-2xl bg-forest p-5 text-cream ring-1 ring-gold/15">
                <span className="display flex h-14 w-14 flex-none items-center justify-center rounded-tile bg-gold-metal text-2xl font-semibold leading-none text-forest">2<span className="ml-0.5 text-base font-normal">×</span></span>
                <div>
                  <p className="eyebrow text-gold">Double-points promotion</p>
                  <p className="mt-1.5 font-semibold">{rewards.doublePoints.label}</p>
                  <p className="mt-1 text-sm text-cream/75">Applied automatically at checkout for members.</p>
                </div>
              </div>
            )}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href="/register" className={btn("primary", "lg", "group")}>
                Join Rewards
                <Icon name="arrow-right" className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
              <Link href="/login" className="text-sm font-semibold text-forest underline underline-offset-4">
                Already a member? Sign in
              </Link>
            </div>
            <p className="mt-6 text-xs text-charcoal/60">Reward rates shown are placeholders pending Curry Crafted&apos;s confirmed rewards policy.</p>
          </Reveal>
          <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
            {rewardCards.map((card, i) => (
              <Reveal key={card.title} delay={i * 90} className="rounded-2xl bg-white p-6 shadow-[var(--shadow-card)] md:p-7">
                <span className="grid h-12 w-12 place-items-center rounded-tile bg-forest text-gold">
                  <Icon name={card.icon} />
                </span>
                <h3 className="display mt-5 text-2xl text-forest">{card.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-charcoal/75">{card.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Testimonials: rendered only when approved reviews exist in src/lib/testimonials.ts */}
      {testimonials.length > 0 && (
        <section className="overflow-x-clip bg-sage py-20 md:py-28" aria-labelledby="reviews-heading">
          <div className="container-x">
            <Reveal>
              <SectionHeading align="center" eyebrow="Customer rewards" title={<span id="reviews-heading" className="font-bold">Words From the Table.</span>} />
              <p className="mx-auto mt-3 max-w-3xl text-center text-base leading-relaxed text-charcoal/80 md:text-lg">
                Every review is checked by our team before it’s published — so nothing here is invented.
              </p>
            </Reveal>
            <Reveal delay={120} className="mt-8">
              <TestimonialCarousel items={testimonials} />
            </Reveal>
          </div>
        </section>
      )}

      {/* 10. Final CTA */}
      <section className="on-dark relative overflow-hidden bg-forest text-cream" aria-labelledby="cta-heading">
        <AmbientVideo src="/videos/bowl-loop.mp4" poster="/videos/bowl-loop-poster.jpg" sizes="100vw" className="opacity-45" objectPosition="70% 50%" />
        <div className="absolute inset-0 bg-gradient-to-r from-forest via-forest/85 to-forest/40" />
        <div className="container-x relative py-24 md:py-36">
          <Reveal className="max-w-3xl">
            <Eyebrow tone="light">Order ahead</Eyebrow>
            <h2 id="cta-heading" className="display mt-5 text-[clamp(2.6rem,6.5vw,5.2rem)] text-cream">
              Good Food Is Always <em className="text-gold-metal pr-[0.12em]">Worth Planning For.</em>
            </h2>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/shop" className={btn("gold", "lg")}>
                Shop Now <Icon name="arrow-right" className="h-4 w-4" />
              </Link>
              <Link href="/bundles" className={btn("outline-light", "lg")}>
                Build a bundle
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

# Curry Crafted: standalone frontend

A self-contained Next.js storefront. No Python, no database, no required environment variables.

```bash
npm install
npm run dev        # http://localhost:3000
```

Needs Node.js 20.9 or newer. For a production build: `npm run build && npm start`.

## The design

The home page hero is a looping brand film of the steaming bowl (`public/videos/hero-1080.mp4` for large screens,
`hero-720.mp4` for phones and tablets), sitting over its own first frame (`public/images/hero-poster.jpg`, the LCP image) with
film grain, a vignette and a text scrim. The film is encoded as a seamless loop (its last second dissolves into its first), so it
plays as one continuous animation. Section order follows the Figma: hero, postcode check, build-your-meal bundles, collections,
signature dishes, advance ordering, our kitchen, rewards, reviews, final call to action.

- **Reduced motion, Save-Data, off-screen:** the film never loads or stops, leaving the poster. A visible *Pause motion* button covers WCAG 2.2.2.
- **Replacing the hero film:** encode a 16:9 file as H.264 with no audio and `+faststart`, make the last second dissolve into the
  first (ffmpeg `xfade`), and save a poster of the first frame. The bowl should sit on the right of the frame.
- **Logo:** `public/images/logo-navbar.png` is the horizontal "Royal White" lockup used in the header, mobile menu and
  checkout header. `logo.png` / `logo-light.png` are the stacked lockup (footer). The `Logo` component is in `src/components/ui.tsx`.
- **Theme:** emerald (`--color-forest`, `#0f2418`) with a metallic gold gradient sampled from the redesign. Use `bg-gold-metal`
  (buttons, badges) and `text-gold-metal` (headline accents). Solid buttons use the `btn-solid` class: the fill flows to a
  lighter shade on hover, and `src/components/magnetic-buttons.tsx` pulls them gently towards the cursor (mouse only, off for
  reduced motion). Shapes are small-radius rectangles via `--radius-btn`,
  `--radius-chip` and `--radius-tile` in `src/app/globals.css`; change them there to adjust every button, chip and tile at once.
- **Video is an enhancement.** `AmbientVideo` (`src/components/ambient-video.tsx`) shows a poster image first, downloads the
  file only when it nears the viewport, plays only while visible, and never loads for reduced-motion or Save-Data visitors.
- **Videos** live in `public/videos/` (`our-kitchen` for the home page Our Kitchen section, `kitchen` for the Our Story hero, `unboxing`, `bowl-loop`, `hero-1080` and `hero-720` for the home page hero), each with a `-poster.jpg`.
  Loops are crossfaded so they restart without a visible jump.

## Click & Collect

`/collect` is the full menu without delivery rules: customers add dishes, check out, pay, and collect the parcel from the kitchen.
There is one basket with one fulfilment method (`delivery` or `collection`), switched from the basket page or by adding from `/collect`.

- **Server is the source of truth.** `buildQuote` takes `fulfilment: "collection"`: no postcode, no delivery charge, no delivery
  minimum, and chilled and frozen dishes both allowed. Any other value is a normal delivery quote, so delivery is unchanged.
- **Collection slots** (`getCollectionDates` in `src/server/schedule.ts`) have a lead time and a per-slot capacity, both checked
  again when the order is created, with the same 30-minute hold on unpaid orders as delivery slots.
- **Orders** store `fulfilment`, `collectionDate`, `collectionSlotId` and `collectionSlotLabel`; collection orders hold no
  address, so a customer's saved delivery postcode is left alone. Checkout keeps the same six steps (step 2 shows the pick-up point,
  step 3 the collection slots), and the confirmation, account order pages and order cards show collection details.
- **Settings** are in `config.collection` in `src/server/seed.json`: `enabled`, `minOrderPence`, `leadHours`, `collectionWeekdays`,
  `slots` (with `startHour`), `capacityPerSlot`, `horizonDays` and the pick-up `location`. These are **sample values**. The pick-up
  address shown to customers is `config.contact.address`, which is still a placeholder until the real one is supplied.

## How the backend-free API works

The storefront API (`/api/*`) runs inside Next.js, in `src/server/`.

| File | What it does |
| --- | --- |
| `src/server/seed.json` | **All content**: products, prices, bundles, delivery postcodes, promo code, delivery rules, contact details |
| `src/server/store.ts` | In-memory data store, seeded from `seed.json` |
| `src/server/handler.ts` | API routes (catalogue, postcode, basket, auth, account, checkout, orders) |
| `src/server/pricing.ts`, `schedule.ts`, `catalog.ts`, `orders.ts` | Pricing, delivery slots, search, orders and rewards |
| `src/server/ratelimit.ts` | Per-client rate limiting |
| `src/lib/api.ts` | Server components call the API directly (no network hop) |
| `src/app/api/[...path]/route.ts` | Exposes the same API to the browser |

Accounts, orders and reward points live in memory and reset when the server restarts. To make them persistent, replace
`src/server/store.ts` with a real database; nothing else needs to change.

## Try it

| | |
| --- | --- |
| Demo account | `demo@currycrafted.test` / `Curry1234!` (250 reward points) |
| Chilled postcode | `DY9 8DU`. Any other valid UK postcode, e.g. `SW1A 1AA`, is frozen-only |
| Promo code | `WELCOME10` (10% off, £25 minimum) |
| Test card, success | `4242 4242 4242 4242`, any future expiry, any 3-digit CVC |
| Test card, declined | `4000 0000 0000 0002` |
| Minimums | Chilled £20, frozen £30 |

## Images

Real photography is in `public/images/` (hero, collections, story, bundles) and `public/images/products/`. 18 of the 22 dishes
have a real photo; Paneer Makhani, Keema Peas, Chana Masala and Spiced Mango Pickle are still generated placeholders. Replace
one by dropping a 1200x1200 JPEG with the same name into `public/images/products/` (and a 1000x758 `-detail.jpg` close-up);
no code change.

`PageHero` accepts an optional `image` (`{ src, position, side }`) for a photo behind the headline; the Shop and Meal Bundles
pages use `hero-shop.jpg` (a `scene` hero, like `/collect`) and `hero-bundles.jpg`. Other pages keep the plain forest hero. `/collect` uses `hero-collect.jpg` (the supplied banner, which has no baked-in title) with `scene: true`: on phones and tablets (below `lg`) the photo is a band above the copy, and on desktop the intro is kept clear of the phone and bag.

Gold headline text (`text-gold-metal`) pads its own paint box so italic descenders and swashes are never clipped; use that
utility, not a hand-rolled `background-clip: text`, for any new gradient text.

## Customer reviews

The home page hides the reviews section until `src/lib/testimonials.ts` contains real, approved reviews. Nothing is invented.

## Security

- **Content-Security-Policy** with a per-request nonce (`src/proxy.ts`), plus HSTS, `nosniff`, frame denial and a strict referrer and permissions policy (`next.config.ts`).
- **API guards:** JSON-only writes, same-origin check on every state-changing request, and rate limiting (15 requests a minute per client on login, register, payment and promo routes; more generous elsewhere).
- **Auth:** scrypt password hashing, hashed session tokens, `HttpOnly` + `SameSite=Lax` cookies (`Secure` over https).
- **Before going live:** the in-memory rate limiter is per instance; use a shared store if you run several. Payment is a demo flow, so connect a real provider (e.g. Stripe) before taking money.

## Configuration

Everything is optional; see `.env.example`. Set `NEXT_PUBLIC_SITE_URL` to your public URL so canonical links, the sitemap and social previews are correct.

## Scripts

| | |
| --- | --- |
| `npm run dev` / `build` / `start` | Develop, build, serve |
| `npm run check` | Typecheck, lint and tests in one go (what CI runs) |
| `npm test` | Vitest unit tests for the API, rate limiter and cookies |

CI (`.github/workflows/ci.yml`) runs the audit, typecheck, lint, tests and a production build on every push and pull request.

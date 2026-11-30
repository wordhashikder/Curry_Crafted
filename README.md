# Curry Crafted: frontend preview (local)

A self-contained Next.js storefront you can run on your own computer. It needs no database, no Python, no payment
account and no environment variables. A small mock API inside the project (`src/server/`) supplies the products,
prices, postcodes, accounts and orders so every page works.

This package is the **frontend only**. The admin dashboard, the production backend and database, real payments and
emails are future work (see "What is simulated" below).

---

## 1. What you need

- **Node.js 22 LTS** (version 22.12 or newer; Node 24 also works). Download the Windows installer (".msi") from
  <https://nodejs.org>. npm comes with it.
  The unit-test tool (Vitest 5) does not run on Node 20, so please use 22 or newer.
- About 600 MB of free disk space for `node_modules`.
- Any modern browser.

Check your version in **PowerShell** or **Command Prompt**:

```powershell
node -v     # should print v22.12 or higher
npm -v
```

## 2. Run it (Windows)

1. Unzip `curry-crafted-frontend.zip`, for example to `C:\Projects\`. You get a folder
   `C:\Projects\curry-crafted-frontend`. A short path without spaces is best.
2. Open PowerShell in that folder (in File Explorer: open the folder, type `powershell` in the address bar and press Enter).
3. Run:

```powershell
npm ci
npm run dev
```

4. Open <http://localhost:3000> in your browser.

Stop the server with `Ctrl + C`. Next time you only need `npm run dev`.

The same commands work on macOS and Linux. Every npm script is cross-platform; nothing needs bash.

### Optional: production mode

Faster pages, closer to how the live site behaves:

```powershell
npm run build
npm start
```

Then open <http://localhost:3000>.

### Optional: checks

```powershell
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm test            # unit and API tests (Vitest)
npm run check       # all three in one go
```

### Optional: settings

Nothing is required. To change the site URL used in share links and the sitemap, copy `.env.example` to `.env.local`
(`copy .env.example .env.local` in Command Prompt) and edit it.

### If something goes wrong

| Problem | Fix |
| --- | --- |
| `npm ci` complains that `package.json` and `package-lock.json` are out of sync | One of the two files was changed. Re-unzip the project into a fresh folder and run `npm ci` again. |
| `npm test` fails straight away with a syntax or engine error | You are on Node 20 or older. Install Node 22 LTS. |
| Port 3000 is already in use | `npx next dev -p 3001`, then open <http://localhost:3001> |
| PowerShell says "running scripts is disabled" when calling npm | Run the commands in **Command Prompt** instead, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once in PowerShell. |
| Pages look stale after you edit files | Stop the server, delete the `.next` folder, run `npm run dev` again. |
| You signed up or ordered, restarted the server and it's all gone | Expected: demo data lives in memory (see section 5). Your browser may still hold an old session cookie; just sign in again. |

---

## 3. Things to try

| | |
| --- | --- |
| Demo account | `demo@currycrafted.test` / `Curry1234!` (has 250 reward points). Or register a new account. |
| Chilled delivery postcode | `DY9 8DU`. Any other valid UK postcode, for example `SW1A 1AA` or `EH1 1YZ`, is frozen-only. |
| Promo code | `WELCOME10` (10% off orders of £25 or more) |
| Card that pays | `4242 4242 4242 4242`, any future expiry, any 3-digit code |
| Card that is declined | `4000 0000 0000 0002` |
| Minimum order | Chilled £20, frozen £30 |
| Meal bundles | `/bundles`: Solo Supper (1+1), Dinner for Two (2+2), Family Table (4+4), chilled and frozen |

On the payment step there are also "Fill successful card" and "Fill declined card" buttons.

## 4. What is included

**Pages**

| Area | Routes |
| --- | --- |
| Home | `/` (hero, postcode check, collections, featured dishes, bundles, delivery preview, story, rewards, reviews, closing call to action) |
| Shop | `/shop` (all dishes), `/chilled`, `/frozen`, `/search?q=…`, with category and dietary filters, sorting and search |
| Product details | `/products/[slug]` (gallery, add to basket, allergens, nutrition, "bought together") |
| Meal Bundles | `/bundles`, all four steps: choose bundle, mains, sides, review; then add to basket |
| Basket | Slide-out cart drawer and `/basket` (promo code, rewards, minimums, delivery progress) |
| Checkout | `/checkout`: information, address, delivery schedule, review, payment (demo), confirmation |
| Sign in and registration | `/login`, `/register` (with `?ref=` referral code), `/forgot-password` (screen only) |
| Account | `/account`, `/account/orders`, `/account/orders/[ref]`, `/account/addresses`, `/account/details`, `/account/preferences`, `/account/rewards`, `/account/refer` |
| Content | `/our-story`, `/contact`, `/delivery`, `/faqs`, `/food-information`, `/legal/privacy`, `/legal/terms`, `/legal/returns`, `/legal/cookies` |
| Other | 404 page, error pages, `sitemap.xml`, `robots.txt`, favicon and social share image |

**Shared parts:** header with Shop menu, live search and mobile menu; footer; postcode checker and modal; cart drawer;
all components in `src/components/`; fonts (Playfair Display and Manrope, installed from npm, so no Google Fonts
download is needed); all images and videos in `public/`; Tailwind styles and design tokens in `src/app/globals.css`.

**Project files:** `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`,
`postcss.config.mjs`, `vitest.config.ts`, `next-env.d.ts`, `.env.example`, `.gitignore`, and the CI workflow in
`.github/workflows/ci.yml` (only used if the project is put on GitHub).

**Not included on purpose:** `node_modules` and `.next` (created by `npm ci` and the build), the git history, logs,
screenshots and audit files.

## 5. What is simulated

These parts work in the browser so you can test the screens, but they are stand-ins for backend work still to come.

| Feature | How it behaves now | Needs later |
| --- | --- | --- |
| Accounts, orders, addresses, reward points, referrals | Stored in the running server's memory. **Everything resets when you stop the server.** The demo account is recreated on each start. | Real database |
| Payment | Demo card form; no money moves and no card data is stored. The page says "Demo payment mode". | Stripe (or another provider) |
| Forgot password | Checks the email format, then says reset emails aren't connected yet. Nothing is sent. | Reset tokens and email |
| Emails (order confirmation, welcome, etc.) | None are sent. | Email service |
| Contact form and newsletter sign-up | Validated and accepted, kept in memory only; nobody receives them. The contact page says so. | Inbox or CRM |
| Marketing preferences | Saved on the account, but no marketing system uses them. | Marketing integration |
| Products, prices, postcodes, delivery slots, promo code, reward rates, contact details | Read from `src/server/seed.json`. Several values are placeholders, and the footer shows a "Preview build" note. | Confirmed business data, admin dashboard |
| Customer reviews on the home page | The three reviews in `src/lib/testimonials.ts` are copied from the design and shown with a "Verified Order" label. They are **not** real reviews. | Real, consented reviews before launch |
| Product photos | 12 products use Curry Crafted's own photos (Butter Chicken, Chicken Tikka Masala, Chicken Korma, Chicken Jalfrezi, Chicken Biryani, Lamb Bhuna, Tarka Dal, Dal Makhani, Saag Paneer, Onion Bhajis, Steamed Basmati Rice, Garlic & Coriander Naan). The other 10 still show their previous placeholder or stock images because no original photo exists for them yet. Drop a file with the same name into `public/images/products/` to replace one (1000x1000 for the card, 1000x758 for `-detail`). | Photos for the remaining 10 products |
| FAQ wording | One answer says payments are processed by Stripe, which is not yet true. | Update when payments go live |
| Admin dashboard | Does not exist. | Future work |

## 6. How the mock API works

The browser calls `/api/*`, which runs inside Next.js from `src/server/`. Server-rendered pages call the same code
directly. Nothing outside the project is contacted.

| File | What it does |
| --- | --- |
| `src/server/seed.json` | All demo content: products, prices, bundles, postcodes, promo code, delivery rules, rewards, contact details |
| `src/server/store.ts` | In-memory data store, filled from `seed.json` on start |
| `src/server/handler.ts` | API routes (catalogue, postcode, basket quote, bundles, auth, account, checkout, orders, forms) |
| `src/server/pricing.ts`, `bundles.ts`, `schedule.ts`, `catalog.ts`, `orders.ts` | Pricing, bundle rules, delivery slots, search, orders and rewards |
| `src/server/ratelimit.ts`, `cookies.ts`, `util.ts` | Rate limiting, session cookies, helpers |
| `src/app/api/[...path]/route.ts` | Exposes the API to the browser (same-origin and JSON checks) |
| `src/lib/api.ts` | Lets server components call the API without a network hop |

When the real backend is ready, `src/server/` (mainly `store.ts`) is what gets replaced, with `src/lib/api.ts` and the
API route pointed at it. The pages and components don't need to change.

## 7. Security notes (for later)

- Content-Security-Policy with a per-request nonce (`src/proxy.ts`), plus HSTS, `nosniff`, frame denial, referrer and
  permissions policies (`next.config.ts`). Browsers ignore HSTS on `http://localhost`, so it doesn't affect local testing.
- API guards: JSON-only writes, same-origin check, rate limiting on login, register, payment and promo routes.
- Passwords are hashed with scrypt; sessions use `HttpOnly`, `SameSite=Lax` cookies (`Secure` over https).
- Before going live: the rate limiter is per server instance, and payment is a demo flow.

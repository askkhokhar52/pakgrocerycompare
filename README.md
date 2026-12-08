# PakGroceryCompare

A grocery price comparison platform for Pakistan (**PKR**). Scrapes public product listings from Pakistani online grocery stores, normalises pack sizes (`g`, `ml`, `pc`), stores price history in **Supabase Postgres**, and recommends the **best value per item** and **cheapest basket** (Best Mix vs. Single Store) in a **Next.js 15** web app.

---

## Folder Structure

```
pakgrocerycompare/
├─ .env.example
├─ .github/workflows/scrape.yml
├─ supabase/
│  └─ schema.sql
├─ scraper/                  # Node/TypeScript + Playwright + Supabase
│  ├─ NOTES.md               # Store discovery, robots.txt, selectors, samples
│  └─ src/
│     ├─ index.ts            # CLI: npm run scrape -- --store=all|mycart|...
│     ├─ qa.ts               # Data quality report
│     ├─ stores/             # mycart, naheed, kravemart, carrefour
│     └─ utils/parseSize.ts  # Unit/pack parser + tests
└─ web/                      # Next.js 15 (App Router), Tailwind, Recharts
   ├─ app/
   │  ├─ page.tsx            # Home + smart list input + store freshness
   │  ├─ compare/page.tsx    # Basket optimiser (Best Mix vs Single Store)
   │  ├─ product/[id]/       # Product detail + price history chart
   │  └─ api/                # /api/search & /api/compare
   └─ lib/recommend.ts       # Pure scoring & basket optimisation engine
```

---

## Setup Steps

### 1. Supabase Database
1. Create a Supabase project.
2. Open **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).
3. Copy `.env.example` to `.env` in `pakgrocerycompare/` and fill in:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (scraper only — never expose to `/web`)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Copy `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` into `web/.env.local`.

### 2. Scraper
```bash
cd scraper
npm install
npx playwright install chromium
npm test                                    # size parser unit tests
npm run scrape -- --store=mycart --limit=50 --dry-run
npm run scrape -- --store=all --max-pages=2 # writes to Supabase
npm run qa                                  # data quality report
```

### 3. Next.js Web App
```bash
cd web
npm install
npm test      # recommendation & parser unit tests
npm run dev   # http://localhost:3000
```

### 4. Deploy
- **Web (`/web`)**: Deploy to Vercel with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- **Scraper**: Enable `.github/workflows/scrape.yml` with repository secrets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

---

## Limitations & Next Steps

- **Store coverage**:
  - **MyCart** (`mycart.pk`) and **Naheed** (`naheed.pk`) are actively scraped with Playwright.
  - **KraveMart** (`kravemart.com`) is mobile-app-only (no public web catalog).
  - **Carrefour Pakistan** (`carrefour.pk`) blocks automated headless requests at the WAF/TLS layer (`ERR_HTTP2_PROTOCOL_ERROR`). Per project rules, bot protection is not bypassed.
- **City / delivery area variation**: Prices and stock on Pakistani grocery sites can vary by city (e.g. Karachi vs. Lahore). Default storefront locations are used.
- **Delivery fees**: Basket totals compare product prices only and do not include per-store delivery fees or minimum order thresholds.
- **Product matching**: Cross-store comparison matches items via Postgres `pg_trgm` full-text/fuzzy search and normalised pack sizes (`g`/`ml`/`pc`), rather than universal barcodes/GTINs.

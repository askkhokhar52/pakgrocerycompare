import { CheckCircle2, Clock, ListChecks, Scale, ShoppingCart } from 'lucide-react';
import { HomeSearch } from '@/components/HomeSearch';
import { StoreBadge } from '@/components/StoreBadge';
import { formatRelativeTime } from '@/lib/format';
import { getLatestScrapes } from '@/lib/supabase';

export const revalidate = 300;

export default async function HomePage() {
  const scrapes = await getLatestScrapes();

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      {/* Hero */}
      <section className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
          Pakistan Grocery Price Intelligence &middot; PKR
        </span>
        <h1 className="mx-auto mt-5 max-w-3xl text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl sm:leading-tight">
          Tell us what you need. We&apos;ll find the{' '}
          <span className="text-emerald-600 dark:text-emerald-400">cheapest way</span> to buy it.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 dark:text-slate-300 sm:text-lg">
          Enter a single item or your whole monthly ration list. We compare prices per kg, litre,
          and pack across Pakistani stores and optimise your basket.
        </p>

        <HomeSearch />
      </section>

      {/* Store Freshness Strip */}
      <section className="mt-12">
        <h2 className="text-center text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Tracked Stores &amp; Catalog Freshness
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {scrapes.map((store) => {
            const rel = formatRelativeTime(store.last_scraped_at);
            return (
              <div
                key={store.slug}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <StoreBadge slug={store.slug} />
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {store.in_stock_products > 0
                      ? `${store.in_stock_products.toLocaleString()} in-stock items`
                      : 'Unavailable / blocked'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    {rel.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="mt-16">
        <h2 className="text-center text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          How PakGroceryCompare Works
        </h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <ListChecks className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold">1. Type your grocery list</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Write natural quantities like &ldquo;2 kg basmati rice, 1.5L milk, 12 eggs&rdquo;.
              Separate items by commas or new lines.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
              <Scale className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold">2. Fair unit-price comparison</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              We normalise pack sizes into Rs/kg, Rs/L, and Rs/pc so a 900g pouch and a 1kg bag
              are compared fairly.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
              <ShoppingCart className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold">3. Best Mix vs. Single Store</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              See the cheapest single store for one-stop delivery, or split your basket for maximum
              savings.
            </p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          No account required &middot; 100% free &middot; Updated automatically
        </div>
      </section>
    </div>
  );
}

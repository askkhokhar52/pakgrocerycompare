import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CheckCircle2, ExternalLink, Package, XCircle } from 'lucide-react';
import { PriceHistoryChart } from '@/components/PriceHistoryChart';
import { StoreBadge } from '@/components/StoreBadge';
import { formatPKR, formatRelativeTime, formatUnitPrice } from '@/lib/format';
import { parseQueryItem } from '@/lib/parseSize';
import {
  getSupabaseAnonClient,
  PriceHistoryPoint,
  searchProductsRpc,
} from '@/lib/supabase';

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) {
    notFound();
  }

  const supabase = getSupabaseAnonClient();
  const { data: product, error } = await supabase
    .from('products')
    .select(
      'id, name, brand, category, url, image_url, current_price, original_price, discount_pct, in_stock, pack_qty_base, base_unit, pack_label, unit_price, last_scraped_at, stores(slug, name)'
    )
    .eq('id', productId)
    .single();

  if (error || !product) {
    notFound();
  }

  const storeObj = Array.isArray(product.stores) ? product.stores[0] : product.stores;
  const storeSlug = storeObj?.slug ?? 'mycart';

  const { data: historyData } = await supabase
    .from('price_history')
    .select('id, price, in_stock, recorded_at')
    .eq('product_id', productId)
    .order('recorded_at', { ascending: true })
    .limit(90);

  const history = (historyData ?? []) as PriceHistoryPoint[];
  const prices = history.map((h) => Number(h.price));
  const minPrice = prices.length > 0 ? Math.min(...prices) : Number(product.current_price);
  const maxPrice = prices.length > 0 ? Math.max(...prices) : Number(product.current_price);

  const parsed = parseQueryItem(product.name);
  const altRows = await searchProductsRpc(
    parsed.keywords.split(/\s+/).slice(0, 3).join(' '),
    20,
    product.base_unit ?? null
  );
  const cheaperAlts = altRows
    .filter((r) => {
      if (r.id === product.id) return false;
      if (product.unit_price && r.unit_price) {
        return Number(r.unit_price) < Number(product.unit_price);
      }
      return Number(r.current_price) < Number(product.current_price);
    })
    .slice(0, 5);

  const unitPriceVal =
    product.unit_price && product.base_unit
      ? product.base_unit === 'pc'
        ? Number(product.unit_price)
        : Number(product.unit_price) * 1000
      : undefined;
  const unitLabel = formatUnitPrice(unitPriceVal, product.base_unit);
  const freshness = formatRelativeTime(product.last_scraped_at);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-emerald-600 dark:text-slate-300"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to search
      </Link>

      <div className="mt-6 grid gap-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:grid-cols-3">
        <div className="relative flex h-64 items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
          {product.image_url ? (
            <Image
              src={product.image_url}
              alt={product.name}
              fill
              sizes="(max-width: 768px) 100vw, 300px"
              className="object-contain p-4"
            />
          ) : (
            <Package className="h-12 w-12 text-slate-300" />
          )}
        </div>

        <div className="flex flex-col justify-between md:col-span-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StoreBadge slug={storeSlug} />
              {product.category && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {product.category}
                </span>
              )}
              {product.in_stock ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> In Stock
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600">
                  <XCircle className="h-3.5 w-3.5" /> Out of Stock
                </span>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
              {product.name}
            </h1>

            <div className="mt-4 flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                {formatPKR(Number(product.current_price))}
              </span>
              {product.original_price &&
                Number(product.original_price) > Number(product.current_price) && (
                  <span className="text-base text-slate-400 line-through">
                    {formatPKR(Number(product.original_price))}
                  </span>
                )}
              {unitLabel && (
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  {unitLabel}
                </span>
              )}
              {product.pack_label && (
                <span className="text-xs text-slate-500">Pack: {product.pack_label}</span>
              )}
            </div>

            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Checked {freshness.label}
            </p>
          </div>

          <div className="mt-6">
            <a
              href={product.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              Open in store
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>

      {/* Price History */}
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Price History</h2>
          <div className="flex gap-4 text-xs text-slate-600 dark:text-slate-300">
            <span>
              Lowest: <strong className="text-emerald-600">{formatPKR(minPrice)}</strong>
            </span>
            <span>
              Highest: <strong>{formatPKR(maxPrice)}</strong>
            </span>
          </div>
        </div>
        <div className="mt-4">
          <PriceHistoryChart points={history} />
        </div>
      </section>

      {/* Cheaper Alternatives */}
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Cheaper Alternatives
        </h2>
        {cheaperAlts.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            This is already the lowest unit-price option found for this item.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {cheaperAlts.map((alt) => {
              const altUnit =
                alt.unit_price && alt.base_unit
                  ? formatUnitPrice(
                      alt.base_unit === 'pc' ? alt.unit_price : alt.unit_price * 1000,
                      alt.base_unit
                    )
                  : null;
              return (
                <div
                  key={alt.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <StoreBadge slug={alt.store_slug} />
                      <Link
                        href={`/product/${alt.id}`}
                        className="text-sm font-semibold hover:text-emerald-600"
                      >
                        {alt.name}
                      </Link>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatPKR(Number(alt.current_price))}
                      {altUnit ? ` · ${altUnit}` : ''}
                    </p>
                  </div>
                  <a
                    href={alt.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    Open <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

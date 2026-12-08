'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Package,
} from 'lucide-react';
import { formatPKR, formatRelativeTime, formatUnitPrice } from '@/lib/format';
import type { ItemResult, Option } from '@/lib/recommend';
import { StoreBadge } from './StoreBadge';

interface ItemCardProps {
  item: ItemResult;
  selectedOption?: Option;
  onSwap: (query: string, option: Option) => void;
}

type SortKey = 'score' | 'price' | 'unit' | 'discount';

export function ItemCard({ item, selectedOption, onSwap }: ItemCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('score');
  const [storeFilter, setStoreFilter] = useState<Record<string, boolean>>({});

  const active = selectedOption ?? item.recommended;

  const filteredAlternatives = useMemo(() => {
    const hasStoreFilter = Object.values(storeFilter).some(Boolean);
    const list = item.alternatives.filter((opt) => {
      if (hasStoreFilter && !storeFilter[opt.storeSlug]) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price') return a.price - b.price;
      if (sortBy === 'unit') {
        return (a.pricePerKgOrLitre ?? Infinity) - (b.pricePerKgOrLitre ?? Infinity);
      }
      if (sortBy === 'discount') return (b.discountPct ?? 0) - (a.discountPct ?? 0);
      return b.score - a.score;
    });
  }, [item.alternatives, sortBy, storeFilter]);

  if (!active) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Item: {item.query}
            </p>
            <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
              We couldn&apos;t find &ldquo;{item.parsed.keywords}&rdquo;
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Try a simpler word like &ldquo;rice&rdquo;, &ldquo;milk&rdquo;, &ldquo;oil&rdquo;,
              or &ldquo;sugar&rdquo;.
            </p>
          </div>
          <Package className="h-8 w-8 shrink-0 text-slate-300 dark:text-slate-700" />
        </div>
      </div>
    );
  }

  const unitLabel = formatUnitPrice(active.pricePerKgOrLitre, active.baseUnit);
  const freshness = formatRelativeTime(active.lastScrapedAt);

  const cheapestStorePrice = Math.min(
    ...item.storeComparison
      .map((s) => s.option?.price)
      .filter((p): p is number => typeof p === 'number')
  );

  const isBestPick = item.recommended?.productId === active.productId;
  const isBestValue = item.bestValue?.productId === active.productId;
  const isBestDeal = item.bestDeal?.productId === active.productId;
  const isClosest = item.closestQty?.productId === active.productId;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            For: {item.query}
          </span>
          {item.approximateMatch && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
              Approximate match
            </span>
          )}
        </div>
        <span
          className={`inline-flex items-center gap-1 text-xs ${
            freshness.isStale
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {freshness.isStale ? (
            <AlertTriangle className="h-3.5 w-3.5" />
          ) : (
            <Clock className="h-3.5 w-3.5" />
          )}
          Checked {freshness.label}
        </span>
      </div>

      {/* Main picked product */}
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
        <Link
          href={`/product/${active.productId}`}
          className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-950"
        >
          {active.imageUrl ? (
            <Image
              src={active.imageUrl}
              alt={active.name}
              fill
              sizes="96px"
              className="object-contain p-1.5"
            />
          ) : (
            <Package className="h-8 w-8 text-slate-300" />
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StoreBadge slug={active.storeSlug} />
            {isBestPick && (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                🏆 Best Pick
              </span>
            )}
            {isBestValue && (
              <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-semibold text-teal-800 dark:bg-teal-900/40 dark:text-teal-300">
                💰 Best Value
              </span>
            )}
            {isBestDeal && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                🏷️ Biggest Discount
              </span>
            )}
            {isClosest && (
              <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800 dark:bg-sky-900/40 dark:text-sky-300">
                📦 Closest to need
              </span>
            )}
          </div>

          <Link
            href={`/product/${active.productId}`}
            className="mt-2 block text-base font-semibold text-slate-900 hover:text-emerald-600 dark:text-white dark:hover:text-emerald-400"
          >
            {active.name}
          </Link>

          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{active.reason}</p>

          <div className="mt-3 flex flex-wrap items-baseline gap-3">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {formatPKR(active.price)}
            </span>
            {active.originalPrice && active.originalPrice > active.price && (
              <span className="text-sm text-slate-400 line-through">
                {formatPKR(active.originalPrice)}
              </span>
            )}
            {unitLabel && (
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {unitLabel}
              </span>
            )}
            {active.packsNeeded && active.packsNeeded > 1 && active.totalCost && (
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {active.packsNeeded} packs = {formatPKR(active.totalCost)}
              </span>
            )}
          </div>
        </div>

        <div className="no-print flex shrink-0 flex-row gap-2 sm:flex-col">
          <a
            href={active.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            Open in store
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          {item.alternatives.length > 1 && (
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Swap / Options ({item.alternatives.length})
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Mini Store Comparison Row */}
      <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-950/70 sm:grid-cols-4">
        {item.storeComparison.map((sc) => {
          const isCheapest = sc.option && sc.option.price === cheapestStorePrice;
          const scUnit = sc.option
            ? formatUnitPrice(sc.option.pricePerKgOrLitre, sc.option.baseUnit)
            : null;
          return (
            <div
              key={sc.storeSlug}
              className={`rounded-lg border p-2.5 text-xs ${
                isCheapest
                  ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/40'
                  : 'border-slate-200/70 bg-white dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {sc.storeName}
                </span>
                {isCheapest && (
                  <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    Lowest
                  </span>
                )}
              </div>
              {sc.option ? (
                <div className="mt-1">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {formatPKR(sc.option.price)}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {scUnit ?? sc.option.packLabel ?? 'Per pack'}
                  </p>
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-slate-400">Not found</p>
              )}
            </div>
          );
        })}
      </div>

      {/* Expandable options */}
      {expanded && (
        <div className="no-print mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-500 dark:text-slate-400">Filter:</span>
              {['mycart', 'naheed'].map((slug) => (
                <label key={slug} className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={Boolean(storeFilter[slug])}
                    onChange={(e) =>
                      setStoreFilter((prev) => ({ ...prev, [slug]: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="capitalize">{slug}</span>
                </label>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <label htmlFor={`sort-${item.query}`} className="font-semibold text-slate-500">
                Sort:
              </label>
              <select
                id={`sort-${item.query}`}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="score">Best match</option>
                <option value="price">Lowest price</option>
                <option value="unit">Lowest per kg/L</option>
                <option value="discount">Biggest discount</option>
              </select>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            {filteredAlternatives.map((opt) => {
              const isSelected = opt.productId === active.productId;
              const optUnit = formatUnitPrice(opt.pricePerKgOrLitre, opt.baseUnit);
              return (
                <div
                  key={opt.productId}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm ${
                    isSelected
                      ? 'border-emerald-400 bg-emerald-50/50 dark:border-emerald-700 dark:bg-emerald-950/30'
                      : 'border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/40'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <StoreBadge slug={opt.storeSlug} />
                      <Link
                        href={`/product/${opt.productId}`}
                        className="truncate font-medium hover:text-emerald-600"
                      >
                        {opt.name}
                      </Link>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatPKR(opt.price)}
                      {optUnit ? ` · ${optUnit}` : ''}
                      {opt.packLabel ? ` · ${opt.packLabel}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSelected}
                    onClick={() => onSwap(item.query, opt)}
                    className="rounded-lg border border-emerald-600 px-3 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-600 hover:text-white disabled:border-slate-300 disabled:text-slate-400 disabled:hover:bg-transparent dark:text-emerald-400"
                  >
                    {isSelected ? 'Selected' : 'Use this'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  Copy,
  Printer,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
} from 'lucide-react';
import { formatPKR } from '@/lib/format';
import { splitGroceryInput } from '@/lib/parseSize';
import type { CompareResponse, Option } from '@/lib/recommend';
import { ItemCard } from './ItemCard';
import { StoreBadge } from './StoreBadge';

type TabMode = 'best-mix' | 'single-store' | 'per-item';

function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    const start = display;
    const diff = value - start;
    if (Math.abs(diff) < 1) {
      setDisplay(value);
      return;
    }
    const startTime = performance.now();
    const duration = 350;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      setDisplay(Math.round(start + diff * t));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  return <>{formatPKR(display)}</>;
}

export function CompareView({
  initialQuery,
  initialBudget,
}: {
  initialQuery: string;
  initialBudget?: number;
}) {
  const router = useRouter();
  const [queryInput, setQueryInput] = useState(initialQuery);
  const [data, setData] = useState<CompareResponse | null>(null);
  const [loading, setLoading] = useState(Boolean(initialQuery));
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabMode>('best-mix');
  const [swaps, setSwaps] = useState<Record<string, Option>>({});
  const [copied, setCopied] = useState(false);

  const runCompare = useCallback(async (q: string, budget?: number) => {
    const items = splitGroceryInput(q);
    if (items.length === 0) {
      setData(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setSwaps({});
    if (typeof window !== 'undefined') {
      localStorage.setItem('pgc_last_query', q);
    }

    try {
      const res = await fetch('/api/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, budget }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to compare prices');
      }
      setData(json as CompareResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setQueryInput(initialQuery);
    if (initialQuery) {
      void runCompare(initialQuery, initialBudget);
    }
  }, [initialQuery, initialBudget, runCompare]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = queryInput.trim();
    if (!trimmed) return;
    const params = new URLSearchParams({ q: trimmed });
    if (initialBudget) params.set('budget', String(initialBudget));
    router.push(`/compare?${params.toString()}`);
  }

  function handleSwap(itemQuery: string, option: Option) {
    setSwaps((prev) => ({ ...prev, [itemQuery]: option }));
  }

  const liveTotals = useMemo(() => {
    if (!data) return null;
    let bestMixTotal = 0;
    const picks: Array<{ query: string; option: Option }> = [];

    for (const item of data.items) {
      const picked = swaps[item.query] ?? item.recommended ?? item.cheapestPack;
      if (picked) {
        picks.push({ query: item.query, option: picked });
        bestMixTotal += picked.totalCost ?? picked.price;
      }
    }

    const singleTotal = data.basket.bestSingleStore?.totalCost ?? bestMixTotal;
    const savingsAmount = Math.max(0, singleTotal - bestMixTotal);
    const savingsPct = singleTotal > 0 ? Number(((savingsAmount / singleTotal) * 100).toFixed(1)) : 0;

    return { bestMixTotal, picks, savingsAmount, savingsPct };
  }, [data, swaps]);

  function buildShareText(): string {
    if (!liveTotals) return '';
    const lines = liveTotals.picks.map(
      (p) => `- ${p.query}: ${p.option.name} (${p.option.storeSlug}) — ${formatPKR(p.option.totalCost ?? p.option.price)}`
    );
    lines.push(`\nTotal (Best Mix): ${formatPKR(liveTotals.bestMixTotal)}`);
    if (liveTotals.savingsAmount > 0) {
      lines.push(`Savings vs single store: ${formatPKR(liveTotals.savingsAmount)} (${liveTotals.savingsPct}%)`);
    }
    return lines.join('\n');
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(buildShareText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `PakGroceryCompare Basket:\n${buildShareText()}`
  )}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Inline search bar */}
      <form onSubmit={handleSearchSubmit} className="no-print flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="2 kg basmati rice, 1 litre milk, 12 eggs"
            aria-label="Grocery search query"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
        >
          Compare
        </button>
      </form>

      {/* Loading skeletons */}
      {loading && (
        <div className="mt-6 space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-48 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-48 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      )}

      {/* Error state */}
      {error && !loading && (
        <div className="mt-6 flex flex-col items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200 sm:flex-row">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <p className="text-sm font-medium">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => runCompare(queryInput, initialBudget)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Results */}
      {data && liveTotals && !loading && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-6 space-y-6">
          {/* Sticky Summary Bar */}
          <div className="sticky top-16 z-30 rounded-2xl border border-emerald-200 bg-white/95 p-4 shadow-md backdrop-blur dark:border-emerald-900/60 dark:bg-slate-900/95 sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="grid grid-cols-2 gap-4 sm:flex sm:items-center sm:gap-8">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Best Mix Total
                  </p>
                  <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    <AnimatedNumber value={liveTotals.bestMixTotal} />
                  </p>
                </div>

                {data.basket.bestSingleStore && (
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Best Single Store ({data.basket.bestSingleStore.storeName})
                    </p>
                    <p className="text-lg font-bold text-slate-800 dark:text-slate-100">
                      {formatPKR(data.basket.bestSingleStore.totalCost)}
                    </p>
                  </div>
                )}

                {liveTotals.savingsAmount > 0 && (
                  <div className="col-span-2 sm:col-span-1">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      Save {formatPKR(liveTotals.savingsAmount)} ({liveTotals.savingsPct}%)
                    </span>
                  </div>
                )}
              </div>

              <div className="no-print flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy list'}
                </button>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
              </div>
            </div>

            {data.basket.overBudget && data.basket.budgetSwapSuggestion && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                {data.basket.budgetSwapSuggestion}
              </p>
            )}
          </div>

          {/* Tabs */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
              {(
                [
                  { id: 'best-mix', label: 'Best Mix' },
                  { id: 'single-store', label: 'Single Store' },
                  { id: 'per-item', label: 'Per Item' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                    tab === t.id
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {data.basket.multiStoreNote}
            </p>
          </div>

          {/* Single Store Breakdown */}
          {tab === 'single-store' && (
            <div className="grid gap-4 md:grid-cols-2">
              {data.basket.singleStores.map((sb) => (
                <div
                  key={sb.storeSlug}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between">
                    <StoreBadge slug={sb.storeSlug} />
                    <span className="text-xs font-semibold text-slate-500">
                      {sb.itemsCovered}/{sb.totalItems} items found
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">
                    {sb.itemsCovered > 0 ? formatPKR(sb.totalCost) : '—'}
                  </p>
                  {sb.missingItems.length > 0 && (
                    <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                      Missing: {sb.missingItems.join(', ')}
                    </p>
                  )}
                  <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    {sb.picks.map((p) => (
                      <li key={p.query} className="flex justify-between gap-2">
                        <span className="truncate text-slate-600 dark:text-slate-300">
                          {p.option.name}
                        </span>
                        <span className="shrink-0 font-semibold">
                          {formatPKR(p.option.totalCost ?? p.option.price)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {/* Per-item cards (shown in Best Mix & Per Item) */}
          {tab !== 'single-store' && (
            <div className="space-y-4">
              {data.items.map((item) => (
                <ItemCard
                  key={item.query}
                  item={item}
                  selectedOption={swaps[item.query]}
                  onSwap={handleSwap}
                />
              ))}
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}

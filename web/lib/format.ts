import type { BaseUnit } from './parseSize';

export interface StoreMeta {
  slug: string;
  name: string;
  short: string;
  badgeClass: string;
  dotClass: string;
}

export const STORE_META: Record<string, StoreMeta> = {
  mycart: {
    slug: 'mycart',
    name: 'MyCart',
    short: 'MC',
    badgeClass: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300 border-sky-200 dark:border-sky-800',
    dotClass: 'bg-sky-500',
  },
  naheed: {
    slug: 'naheed',
    name: 'Naheed',
    short: 'NH',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    dotClass: 'bg-emerald-500',
  },
  kravemart: {
    slug: 'kravemart',
    name: 'KraveMart',
    short: 'KM',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    dotClass: 'bg-amber-500',
  },
  carrefour: {
    slug: 'carrefour',
    name: 'Carrefour',
    short: 'CF',
    badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
    dotClass: 'bg-indigo-500',
  },
};

export function getStoreMeta(slug: string): StoreMeta {
  return (
    STORE_META[slug] ?? {
      slug,
      name: slug,
      short: slug.slice(0, 2).toUpperCase(),
      badgeClass: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border-slate-200',
      dotClass: 'bg-slate-500',
    }
  );
}

const pkrFormatter = new Intl.NumberFormat('en-PK', {
  maximumFractionDigits: 0,
});

export function formatPKR(amount: number): string {
  return `Rs ${pkrFormatter.format(Math.round(amount))}`;
}

export function formatUnitPrice(
  pricePerKgOrLitre: number | undefined,
  baseUnit?: BaseUnit | null
): string | null {
  if (!pricePerKgOrLitre || !baseUnit) return null;
  const suffix = baseUnit === 'g' ? 'kg' : baseUnit === 'ml' ? 'L' : 'pc';
  return `${formatPKR(pricePerKgOrLitre)} / ${suffix}`;
}

export function formatRelativeTime(isoDate: string | null | undefined): {
  label: string;
  isStale: boolean;
} {
  if (!isoDate) return { label: 'Not scraped yet', isStale: true };
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  const isStale = hours >= 48;

  if (mins < 1) return { label: 'Just now', isStale };
  if (mins < 60) return { label: `${mins}m ago`, isStale };
  if (hours < 24) return { label: `${hours}h ago`, isStale };
  return { label: `${days}d ago`, isStale };
}

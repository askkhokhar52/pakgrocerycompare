import { formatPKR, formatUnitPrice, getStoreMeta } from './format';
import { BaseUnit, parseQueryItem } from './parseSize';
import type { SearchProductRow } from './supabase';

export interface Option {
  productId: number;
  storeSlug: string;
  name: string;
  imageUrl?: string;
  url: string;
  price: number;
  originalPrice?: number;
  discountPct?: number;
  packLabel?: string;
  packQtyBase?: number;
  baseUnit?: BaseUnit;
  pricePerKgOrLitre?: number;
  packsNeeded?: number;
  totalCost?: number;
  relevance: number;
  score: number;
  reason: string;
  lastScrapedAt: string;
}

export interface StoreBestOption {
  storeSlug: string;
  storeName: string;
  option?: Option;
}

export interface ItemResult {
  query: string;
  parsed: {
    keywords: string;
    wantQty?: number;
    unit?: BaseUnit;
    wantLabel?: string;
  };
  recommended?: Option;
  bestValue?: Option;
  cheapestPack?: Option;
  bestDeal?: Option;
  closestQty?: Option;
  storeComparison: StoreBestOption[];
  alternatives: Option[];
  approximateMatch: boolean;
}

export interface SingleStoreBasket {
  storeSlug: string;
  storeName: string;
  itemsCovered: number;
  totalItems: number;
  missingItems: string[];
  totalCost: number;
  picks: Array<{ query: string; option: Option }>;
}

export interface BasketSummary {
  bestMixTotal: number;
  bestMixPicks: Array<{ query: string; option: Option }>;
  bestSingleStore?: SingleStoreBasket;
  singleStores: SingleStoreBasket[];
  savingsAmount: number;
  savingsPct: number;
  multiStoreNote: string;
  budget?: number;
  overBudget: boolean;
  budgetSwapSuggestion?: string;
}

export interface CompareResponse {
  items: ItemResult[];
  basket: BasketSummary;
}

const MIN_RELEVANCE = 0.2;

function toPricePerKgOrLitre(row: SearchProductRow): number | undefined {
  if (!row.unit_price || !row.base_unit) return undefined;
  if (row.base_unit === 'g' || row.base_unit === 'ml') {
    return Number((row.unit_price * 1000).toFixed(2));
  }
  return Number(row.unit_price.toFixed(2));
}

function buildOption(
  row: SearchProductRow,
  wantQty?: number,
  score = 0,
  reason = ''
): Option {
  const pricePerKgOrLitre = toPricePerKgOrLitre(row);
  let packsNeeded: number | undefined;
  let totalCost = Number(row.current_price);

  if (wantQty && row.pack_qty_base && row.pack_qty_base > 0) {
    packsNeeded = Math.max(1, Math.ceil(wantQty / row.pack_qty_base));
    totalCost = Number((packsNeeded * Number(row.current_price)).toFixed(2));
  }

  return {
    productId: row.id,
    storeSlug: row.store_slug,
    name: row.name,
    imageUrl: row.image_url ?? undefined,
    url: row.url,
    price: Number(row.current_price),
    originalPrice: row.original_price ? Number(row.original_price) : undefined,
    discountPct: row.discount_pct ? Number(row.discount_pct) : undefined,
    packLabel: row.pack_label ?? undefined,
    packQtyBase: row.pack_qty_base ? Number(row.pack_qty_base) : undefined,
    baseUnit: row.base_unit ?? undefined,
    pricePerKgOrLitre,
    packsNeeded,
    totalCost,
    relevance: Number(row.relevance ?? 0),
    score,
    reason,
    lastScrapedAt: row.last_scraped_at,
  };
}

/**
 * Score & pick the best options for a single parsed grocery item from DB candidates.
 */
export function scoreItemCandidates(
  rawQuery: string,
  candidates: SearchProductRow[],
  approximateMatch = false,
  allStores: string[] = ['mycart', 'naheed', 'kravemart', 'carrefour']
): ItemResult {
  const parsed = parseQueryItem(rawQuery);
  const relevant = candidates.filter((c) => (c.relevance ?? 0) >= MIN_RELEVANCE);
  const pool = relevant.length > 0 ? relevant : candidates;

  if (pool.length === 0) {
    return {
      query: rawQuery,
      parsed: {
        keywords: parsed.keywords,
        wantQty: parsed.wantQty,
        unit: parsed.unit,
        wantLabel: parsed.wantLabel,
      },
      storeComparison: allStores.map((slug) => ({
        storeSlug: slug,
        storeName: getStoreMeta(slug).name,
      })),
      alternatives: [],
      approximateMatch,
    };
  }

  const withUnitPrice = pool.filter((r) => r.unit_price && r.unit_price > 0);
  const minUnitPrice =
    withUnitPrice.length > 0
      ? Math.min(...withUnitPrice.map((r) => Number(r.unit_price)))
      : Math.min(...pool.map((r) => Number(r.current_price)));
  const maxUnitPrice =
    withUnitPrice.length > 0
      ? Math.max(...withUnitPrice.map((r) => Number(r.unit_price)))
      : Math.max(...pool.map((r) => Number(r.current_price)));

  const scoredOptions: Option[] = pool.map((row) => {
    const unitVal = row.unit_price ? Number(row.unit_price) : Number(row.current_price);
    const unitRange = Math.max(1e-6, maxUnitPrice - minUnitPrice);
    // Lower unit price -> closer to 1.0
    const normUnitScore = 1 - (unitVal - minUnitPrice) / unitRange;

    let closenessScore = 0.5;
    if (parsed.wantQty && row.pack_qty_base && row.pack_qty_base > 0) {
      const ratio = Math.min(parsed.wantQty, row.pack_qty_base) / Math.max(parsed.wantQty, row.pack_qty_base);
      closenessScore = ratio;
    }

    const relScore = Math.min(1, Math.max(0, Number(row.relevance ?? 0.5)));
    const discScore = Math.min(1, Math.max(0, Number(row.discount_pct ?? 0) / 50));

    // Weighted score: 60% unit price, 20% closeness, 10% relevance, 10% discount
    const totalScore = Number(
      (0.6 * normUnitScore + 0.2 * closenessScore + 0.1 * relScore + 0.1 * discScore).toFixed(4)
    );

    const opt = buildOption(row, parsed.wantQty, totalScore);
    const unitStr = formatUnitPrice(opt.pricePerKgOrLitre, opt.baseUnit);

    if (unitStr && opt.packsNeeded && parsed.wantLabel) {
      opt.reason = `Best value at ${unitStr}; ${opt.packsNeeded} pack${opt.packsNeeded > 1 ? 's' : ''} cover${opt.packsNeeded === 1 ? 's' : ''} your ${parsed.wantLabel} need.`;
    } else if (unitStr) {
      opt.reason = `Strong unit price at ${unitStr} (${formatPKR(opt.price)} per pack).`;
    } else {
      opt.reason = `Best overall match at ${formatPKR(opt.price)}.`;
    }

    return opt;
  });

  scoredOptions.sort((a, b) => b.score - a.score || a.price - b.price);

  const recommended = scoredOptions[0];

  const withUnitOpts = scoredOptions.filter((o) => o.pricePerKgOrLitre !== undefined);
  const bestValue =
    withUnitOpts.length > 0
      ? [...withUnitOpts].sort((a, b) => (a.pricePerKgOrLitre ?? Infinity) - (b.pricePerKgOrLitre ?? Infinity))[0]
      : undefined;

  const cheapestPack = [...scoredOptions].sort((a, b) => a.price - b.price)[0];

  const discounted = scoredOptions.filter((o) => (o.discountPct ?? 0) > 0);
  const bestDeal =
    discounted.length > 0
      ? [...discounted].sort((a, b) => (b.discountPct ?? 0) - (a.discountPct ?? 0))[0]
      : undefined;

  let closestQty: Option | undefined;
  if (parsed.wantQty) {
    const withQty = scoredOptions.filter((o) => o.packQtyBase && o.packQtyBase > 0);
    if (withQty.length > 0) {
      closestQty = [...withQty].sort((a, b) => {
        const diffA = Math.abs((a.packQtyBase ?? 0) - parsed.wantQty!);
        const diffB = Math.abs((b.packQtyBase ?? 0) - parsed.wantQty!);
        if (diffA !== diffB) return diffA - diffB;
        return (a.pricePerKgOrLitre ?? a.price) - (b.pricePerKgOrLitre ?? b.price);
      })[0];
    }
  }

  const storeComparison: StoreBestOption[] = allStores.map((slug) => {
    const storeOpts = scoredOptions.filter((o) => o.storeSlug === slug);
    const best = storeOpts[0];
    return {
      storeSlug: slug,
      storeName: getStoreMeta(slug).name,
      option: best,
    };
  });

  return {
    query: rawQuery,
    parsed: {
      keywords: parsed.keywords,
      wantQty: parsed.wantQty,
      unit: parsed.unit,
      wantLabel: parsed.wantLabel,
    },
    recommended,
    bestValue,
    cheapestPack,
    bestDeal,
    closestQty,
    storeComparison,
    alternatives: scoredOptions.slice(0, 8),
    approximateMatch,
  };
}

/**
 * Compute Best Mix vs Single Store baskets across all item results.
 */
export function buildBasketComparison(
  items: ItemResult[],
  budget?: number,
  allStores: string[] = ['mycart', 'naheed', 'kravemart', 'carrefour']
): BasketSummary {
  const bestMixPicks: Array<{ query: string; option: Option }> = [];
  let bestMixTotal = 0;

  for (const item of items) {
    const pick = item.recommended ?? item.cheapestPack;
    if (pick) {
      bestMixPicks.push({ query: item.query, option: pick });
      bestMixTotal += pick.totalCost ?? pick.price;
    }
  }

  const singleStores: SingleStoreBasket[] = allStores.map((slug) => {
    const picks: Array<{ query: string; option: Option }> = [];
    const missingItems: string[] = [];
    let totalCost = 0;

    for (const item of items) {
      const match = item.storeComparison.find((s) => s.storeSlug === slug)?.option;
      if (match) {
        picks.push({ query: item.query, option: match });
        totalCost += match.totalCost ?? match.price;
      } else {
        missingItems.push(item.query);
      }
    }

    return {
      storeSlug: slug,
      storeName: getStoreMeta(slug).name,
      itemsCovered: picks.length,
      totalItems: items.length,
      missingItems,
      totalCost: Number(totalCost.toFixed(2)),
      picks,
    };
  });

  singleStores.sort((a, b) => {
    if (b.itemsCovered !== a.itemsCovered) return b.itemsCovered - a.itemsCovered;
    return a.totalCost - b.totalCost;
  });

  const bestSingleStore = singleStores.find((s) => s.itemsCovered > 0);
  const singleTotal = bestSingleStore?.totalCost ?? bestMixTotal;
  const savingsAmount = Math.max(0, Number((singleTotal - bestMixTotal).toFixed(2)));
  const savingsPct =
    singleTotal > 0 ? Number(((savingsAmount / singleTotal) * 100).toFixed(1)) : 0;

  const overBudget = Boolean(budget && budget > 0 && bestMixTotal > budget);
  let budgetSwapSuggestion: string | undefined;
  if (overBudget && budget) {
    const diff = bestMixTotal - budget;
    budgetSwapSuggestion = `Your best mix exceeds your ${formatPKR(budget)} budget by ${formatPKR(diff)}. Try swapping to smaller packs or "Cheapest Pack" options.`;
  }

  return {
    bestMixTotal: Number(bestMixTotal.toFixed(2)),
    bestMixPicks,
    bestSingleStore,
    singleStores,
    savingsAmount,
    savingsPct,
    multiStoreNote: 'Buying from multiple stores may add delivery fees.',
    budget,
    overBudget,
    budgetSwapSuggestion,
  };
}

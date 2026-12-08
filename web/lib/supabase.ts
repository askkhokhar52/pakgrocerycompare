import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { BaseUnit } from './parseSize';

export interface SearchProductRow {
  id: number;
  store_slug: string;
  store_name: string;
  name: string;
  brand: string | null;
  category: string | null;
  url: string;
  image_url: string | null;
  current_price: number;
  original_price: number | null;
  discount_pct: number | null;
  in_stock: boolean;
  pack_qty_base: number | null;
  base_unit: BaseUnit | null;
  pack_label: string | null;
  unit_price: number | null;
  last_scraped_at: string;
  relevance: number;
}

export interface LatestScrapeRow {
  slug: string;
  name: string;
  last_scraped_at: string | null;
  in_stock_products: number;
  total_products: number;
}

export interface PriceHistoryPoint {
  id: number;
  price: number;
  in_stock: boolean;
  recorded_at: string;
}

export function getSupabaseAnonClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function searchProductsRpc(
  q: string,
  maxResults = 80,
  wantUnit: BaseUnit | null = null
): Promise<SearchProductRow[]> {
  const supabase = getSupabaseAnonClient();
  const { data, error } = await supabase.rpc('search_products', {
    q,
    max_results: maxResults,
    want_unit: wantUnit,
  });

  if (error) {
    throw new Error(`Supabase search_products error: ${error.message}`);
  }
  return (data ?? []) as SearchProductRow[];
}

export async function getLatestScrapes(): Promise<LatestScrapeRow[]> {
  const supabase = getSupabaseAnonClient();
  const { data, error } = await supabase
    .from('v_latest_scrape')
    .select('slug, name, last_scraped_at, in_stock_products, total_products')
    .order('in_stock_products', { ascending: false });

  if (error) {
    return [];
  }
  return (data ?? []) as LatestScrapeRow[];
}

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from './config.js';
import { ScrapedProduct, StoreSlug } from './types.js';
import { logger } from './utils/logger.js';

export function createServiceClient(): SupabaseClient {
  const { url, serviceRoleKey } = getSupabaseConfig();
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getStoreId(
  supabase: SupabaseClient,
  slug: StoreSlug
): Promise<number> {
  const { data, error } = await supabase
    .from('stores')
    .select('id')
    .eq('slug', slug)
    .single();
  if (error || !data) {
    throw new Error(`Store not found in DB for slug=${slug}: ${error?.message}`);
  }
  return data.id as number;
}

export async function startScrapeRun(
  supabase: SupabaseClient,
  storeId: number
): Promise<number> {
  const { data, error } = await supabase
    .from('scrape_runs')
    .insert({ store_id: storeId, status: 'running' })
    .select('id')
    .single();
  if (error || !data) {
    throw new Error(`Failed to insert scrape_runs: ${error?.message}`);
  }
  return data.id as number;
}

export async function finishScrapeRun(
  supabase: SupabaseClient,
  runId: number,
  params: {
    status: 'success' | 'partial' | 'failed';
    productsSeen: number;
    productsSaved: number;
    productsSkipped: number;
    errorMessage?: string;
  }
): Promise<void> {
  const { error } = await supabase
    .from('scrape_runs')
    .update({
      status: params.status,
      products_seen: params.productsSeen,
      products_saved: params.productsSaved,
      products_skipped: params.productsSkipped,
      error_message: params.errorMessage ?? null,
      finished_at: new Date().toISOString(),
    })
    .eq('id', runId);
  if (error) {
    logger.error({ runId, error }, 'Failed to update scrape_runs');
  }
}

export async function upsertProductsBatch(
  supabase: SupabaseClient,
  storeId: number,
  items: ScrapedProduct[]
): Promise<number> {
  if (items.length === 0) return 0;
  const now = new Date().toISOString();
  const rows = items.map((p) => ({
    store_id: storeId,
    external_id: p.externalId,
    name: p.name,
    brand: p.brand ?? null,
    category: p.category ?? null,
    url: p.url,
    image_url: p.imageUrl ?? null,
    current_price: p.currentPrice,
    original_price: p.originalPrice ?? null,
    in_stock: p.inStock,
    pack_qty_base: p.packQtyBase ?? null,
    base_unit: p.baseUnit ?? null,
    pack_label: p.packLabel ?? null,
    last_scraped_at: now,
  }));

  const { error } = await supabase
    .from('products')
    .upsert(rows, { onConflict: 'store_id,external_id' });
  if (error) {
    throw new Error(`Batch upsert failed: ${error.message}`);
  }
  return rows.length;
}

/**
 * Mark products not seen in this run as out-of-stock, ONLY if the run saw
 * at least 70% of the previous total product count (safety guard against partial runs).
 */
export async function markUnseenOutOfStock(
  supabase: SupabaseClient,
  storeId: number,
  runStartedAtIso: string,
  seenCount: number
): Promise<void> {
  const { count: prevCount, error: countErr } = await supabase
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('store_id', storeId);

  if (countErr || prevCount === null) {
    logger.warn({ storeId, countErr }, 'Could not check previous product count');
    return;
  }

  if (prevCount > 0 && seenCount < prevCount * 0.7) {
    logger.info(
      { storeId, seenCount, prevCount },
      'Skipping out-of-stock sweep (<70% of previous catalog)'
    );
    return;
  }

  const { error } = await supabase
    .from('products')
    .update({ in_stock: false })
    .eq('store_id', storeId)
    .eq('in_stock', true)
    .lt('last_scraped_at', runStartedAtIso);

  if (error) {
    logger.warn({ storeId, error }, 'Failed to mark unseen products out of stock');
  }
}

import { createServiceClient } from './db.js';

interface QaProductRow {
  id: number;
  store_id: number;
  name: string;
  current_price: number;
  pack_qty_base: number | null;
  image_url: string | null;
  url: string;
}

interface StoreRow {
  id: number;
  slug: string;
  name: string;
}

function median(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(2))
    : sorted[mid];
}

async function main(): Promise<void> {
  const supabase = createServiceClient();
  const { data: stores, error: storeErr } = await supabase
    .from('stores')
    .select('id, slug, name')
    .order('id');
  if (storeErr || !stores) throw new Error(storeErr?.message ?? 'Failed to fetch stores');

  const storeMap = new Map((stores as StoreRow[]).map((s) => [s.id, s]));

  const allProducts: QaProductRow[] = [];
  let from = 0;
  const pageSize = 1000;
  while (true) {
    const { data, error } = await supabase
      .from('products')
      .select('id, store_id, name, current_price, pack_qty_base, image_url, url')
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    allProducts.push(...(data as QaProductRow[]));
    if (data.length < pageSize) break;
    from += pageSize;
  }

  console.log(`\n=== PakGroceryCompare Data Quality Report (${allProducts.length} total products) ===\n`);

  for (const store of stores as StoreRow[]) {
    const rows = allProducts.filter((p) => p.store_id === store.id);
    if (rows.length === 0) {
      console.log(`- ${store.name} (${store.slug}): 0 products`);
      continue;
    }

    const withSize = rows.filter((r) => r.pack_qty_base !== null).length;
    const withImg = rows.filter((r) => Boolean(r.image_url)).length;
    const prices = rows.map((r) => Number(r.current_price)).sort((a, b) => a - b);

    const nameCounts = new Map<string, number>();
    for (const r of rows) {
      const key = r.name.trim().toLowerCase();
      nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
    }
    const duplicateNames = [...nameCounts.values()].filter((c) => c > 1).length;

    console.log(`- ${store.name} (${store.slug}):`);
    console.log(`    Total: ${rows.length}`);
    console.log(`    With parsed size: ${withSize} (${((withSize / rows.length) * 100).toFixed(1)}%)`);
    console.log(`    With image: ${withImg} (${((withImg / rows.length) * 100).toFixed(1)}%)`);
    console.log(
      `    Price PKR — min: ${prices[0]}, median: ${median(prices)}, max: ${prices[prices.length - 1]}`
    );
    console.log(`    Duplicate names: ${duplicateNames}`);
  }

  const suspicious = allProducts
    .filter((p) => Number(p.current_price) < 5 || Number(p.current_price) > 100_000)
    .sort((a, b) => Number(b.current_price) - Number(a.current_price))
    .slice(0, 20);

  console.log(`\n=== Suspicious Prices (< Rs 5 or > Rs 100,000): ${suspicious.length} ===`);
  for (const s of suspicious) {
    const st = storeMap.get(s.store_id)?.slug ?? s.store_id;
    console.log(`  [${st}] Rs ${s.current_price} — ${s.name} (${s.url})`);
  }
}

main().catch((err) => {
  console.error('QA failed:', err);
  process.exit(1);
});

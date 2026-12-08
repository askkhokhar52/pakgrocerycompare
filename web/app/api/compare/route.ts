import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/rateLimit';
import { parseQueryItem } from '@/lib/parseSize';
import { buildBasketComparison, ItemResult, scoreItemCandidates } from '@/lib/recommend';
import { searchProductsRpc } from '@/lib/supabase';

const CompareBodySchema = z.object({
  items: z.array(z.string().trim().min(1).max(200)).min(1).max(30),
  budget: z.number().positive().max(1_000_000).optional(),
});

async function fetchItemResult(rawQuery: string): Promise<ItemResult> {
  const parsed = parseQueryItem(rawQuery);
  let rows = await searchProductsRpc(parsed.keywords, 80, parsed.unit ?? null);
  let approximateMatch = false;

  // Fallback 1: relax unit filter if no results
  if (rows.length === 0 && parsed.unit) {
    rows = await searchProductsRpc(parsed.keywords, 80, null);
    if (rows.length > 0) approximateMatch = true;
  }

  // Fallback 2: drop last word of keywords if multi-word query had no hits
  if (rows.length === 0) {
    const words = parsed.keywords.split(/\s+/).filter(Boolean);
    if (words.length > 1) {
      const shorter = words.slice(0, -1).join(' ');
      rows = await searchProductsRpc(shorter, 80, null);
      if (rows.length > 0) approximateMatch = true;
    }
  }

  return scoreItemCandidates(rawQuery, rows, approximateMatch);
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const rl = checkRateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests. Please wait a moment.' }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = CompareBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please provide 1 to 30 valid grocery items (max 200 chars each).' },
      { status: 400 }
    );
  }

  try {
    const itemResults = await Promise.all(parsed.data.items.map(fetchItemResult));
    const basket = buildBasketComparison(itemResults, parsed.data.budget);
    return NextResponse.json({ items: itemResults, basket });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Comparison failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

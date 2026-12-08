import { ScrapedProductSchema, StoreSlug, StoreSlugSchema } from './types.js';
import { StoreScraper } from './stores/base.js';
import { mycartScraper } from './stores/mycart.js';
import { kravemartScraper } from './stores/kravemart.js';
import { carrefourScraper } from './stores/carrefour.js';
import { naheedScraper } from './stores/naheed.js';
import {
  createServiceClient,
  finishScrapeRun,
  getStoreId,
  markUnseenOutOfStock,
  startScrapeRun,
  upsertProductsBatch,
} from './db.js';
import { logger } from './utils/logger.js';

const SCRAPERS: Record<StoreSlug, StoreScraper> = {
  mycart: mycartScraper,
  kravemart: kravemartScraper,
  carrefour: carrefourScraper,
  naheed: naheedScraper,
};

interface CliArgs {
  store: StoreSlug | 'all';
  limit?: number;
  maxPages?: number;
  dryRun: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  let store: StoreSlug | 'all' = 'all';
  let limit: number | undefined;
  let maxPages: number | undefined;
  let dryRun = false;

  for (const arg of argv) {
    if (arg.startsWith('--store=')) {
      const val = arg.slice('--store='.length);
      if (val === 'all') {
        store = 'all';
      } else {
        store = StoreSlugSchema.parse(val);
      }
    } else if (arg.startsWith('--limit=')) {
      const n = Number(arg.slice('--limit='.length));
      if (!Number.isFinite(n) || n <= 0) {
        throw new Error(`Invalid --limit value: ${arg}`);
      }
      limit = Math.floor(n);
    } else if (arg.startsWith('--max-pages=')) {
      const n = Number(arg.slice('--max-pages='.length));
      if (!Number.isFinite(n) || n <= 0) {
        throw new Error(`Invalid --max-pages value: ${arg}`);
      }
      maxPages = Math.floor(n);
    } else if (arg === '--dry-run') {
      dryRun = true;
    }
  }

  return { store, limit, maxPages, dryRun };
}

async function runStore(scraper: StoreScraper, args: CliArgs): Promise<void> {
  const runStartedAt = new Date().toISOString();
  const supabase = args.dryRun ? null : createServiceClient();
  let storeId: number | null = null;
  let runId: number | null = null;

  if (supabase) {
    storeId = await getStoreId(supabase, scraper.slug);
    runId = await startScrapeRun(supabase, storeId);
  }

  let seen = 0;
  let saved = 0;
  let skipped = 0;
  const batch: ReturnType<typeof ScrapedProductSchema.parse>[] = [];

  try {
    for await (const raw of scraper.scrape({
      limitProducts: args.limit,
      maxPagesPerCategory: args.maxPages,
    })) {
      seen++;
      const parsed = ScrapedProductSchema.safeParse(raw);
      if (!parsed.success) {
        skipped++;
        logger.debug(
          { store: scraper.slug, name: raw?.name, issues: parsed.error.issues },
          'Discarded invalid product'
        );
        continue;
      }

      if (args.dryRun) {
        saved++;
        console.log(JSON.stringify(parsed.data));
      } else {
        batch.push(parsed.data);
        if (batch.length >= 200 && supabase && storeId !== null) {
          saved += await upsertProductsBatch(supabase, storeId, batch.splice(0, batch.length));
        }
      }

      if (args.limit && saved >= args.limit) {
        break;
      }
    }

    if (!args.dryRun && batch.length > 0 && supabase && storeId !== null) {
      saved += await upsertProductsBatch(supabase, storeId, batch.splice(0, batch.length));
    }

    // Only sweep unseen products to out-of-stock on a full (non-limited) run
    if (!args.dryRun && !args.limit && supabase && storeId !== null) {
      await markUnseenOutOfStock(supabase, storeId, runStartedAt, seen);
    }

    if (supabase && runId !== null) {
      await finishScrapeRun(supabase, runId, {
        status: 'success',
        productsSeen: seen,
        productsSaved: saved,
        productsSkipped: skipped,
      });
    }

    logger.info(
      { store: scraper.slug, seen, saved, skipped, dryRun: args.dryRun },
      'Completed store scrape'
    );
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.error({ store: scraper.slug, err: errMsg, seen, saved, skipped }, 'Store scrape failed');

    if (supabase && runId !== null) {
      await finishScrapeRun(supabase, runId, {
        status: saved > 0 ? 'partial' : 'failed',
        productsSeen: seen,
        productsSaved: saved,
        productsSkipped: skipped,
        errorMessage: errMsg,
      });
    }
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const targets: StoreSlug[] =
    args.store === 'all'
      ? ['mycart', 'kravemart', 'carrefour', 'naheed']
      : [args.store];

  for (const slug of targets) {
    await runStore(SCRAPERS[slug], args);
  }
}

main().catch((err) => {
  logger.error({ err: String(err) }, 'Fatal scraper CLI error');
  process.exit(1);
});

import { chromium } from 'playwright';
import { ScrapedProduct } from '../types.js';
import { ScrapeOptions, StoreScraper } from './base.js';
import { parsePrice } from '../utils/parsePrice.js';
import { parseSize } from '../utils/parseSize.js';
import { politeDelay, USER_AGENT } from '../utils/http.js';
import { logger } from '../utils/logger.js';

const NAHEED_CATEGORIES: Array<{ name: string; url: string }> = [
  { name: 'Food Staples', url: 'https://www.naheed.pk/groceries-pets/food-staples' },
  { name: 'Dairy', url: 'https://www.naheed.pk/groceries-pets/dairy' },
  { name: 'Beverages', url: 'https://www.naheed.pk/groceries-pets/beverages' },
  { name: 'Fresh Products', url: 'https://www.naheed.pk/groceries-pets/fresh-products' },
  { name: 'Frozen', url: 'https://www.naheed.pk/groceries-pets/frozen-food-ice-cream' },
  { name: 'Breakfast', url: 'https://www.naheed.pk/groceries-pets/breakfast' },
  { name: 'Baking & Cooking', url: 'https://www.naheed.pk/groceries-pets/baking-cooking' },
  { name: 'Chocolates & Snacks', url: 'https://www.naheed.pk/groceries-pets/chocolates-snacks' },
  { name: 'Laundry & Household', url: 'https://www.naheed.pk/groceries-pets/laundry-household' },
  { name: 'Pet Care', url: 'https://www.naheed.pk/groceries-pets/pet-care' },
];

export const naheedScraper: StoreScraper = {
  slug: 'naheed',

  async *scrape(opts: ScrapeOptions): AsyncGenerator<ScrapedProduct> {
    const maxPages = opts.maxPagesPerCategory ?? 35;
    const limit = opts.limitProducts ?? Infinity;
    let emitted = 0;
    const seenIds = new Set<string>();

    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      userAgent: USER_AGENT,
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();

    try {
      for (const cat of NAHEED_CATEGORIES) {
        if (emitted >= limit) break;

        for (let p = 1; p <= maxPages; p++) {
          if (emitted >= limit) break;
          const pageUrl = p === 1 ? cat.url : `${cat.url}?p=${p}`;
          logger.info({ store: 'naheed', category: cat.name, page: p, url: pageUrl }, 'Fetching Naheed page');

          try {
            await page.goto(pageUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
            await page.waitForTimeout(1500);
          } catch (err) {
            logger.warn({ store: 'naheed', url: pageUrl, err: String(err) }, 'Page load failed, stopping category');
            break;
          }

          const rawItems = await page.evaluate(() => {
            const cards = [...document.querySelectorAll('li.product-item')];
            return cards.map((el) => {
              const nameLink = el.querySelector('a.product-item-link');
              const imgEl = el.querySelector('img.product-image-photo');
              const finalPriceEl = el.querySelector('[data-price-type="finalPrice"] .price, .special-price .price, .price');
              const oldPriceEl = el.querySelector('[data-price-type="oldPrice"] .price, .old-price .price');
              const skuEl = el.querySelector('[data-product-sku]');
              const pidEl = el.querySelector('[data-product-id]');
              const outOfStock = Boolean(el.querySelector('.stock.unavailable, .out-of-stock'));

              return {
                externalId:
                  skuEl?.getAttribute('data-product-sku') ||
                  pidEl?.getAttribute('data-product-id') ||
                  null,
                name: nameLink?.textContent?.trim() || '',
                url: nameLink?.getAttribute('href') || '',
                imageUrl: imgEl?.getAttribute('data-src') || imgEl?.getAttribute('src') || null,
                priceText: finalPriceEl?.textContent?.trim() || '',
                oldPriceText: oldPriceEl?.textContent?.trim() || null,
                inStock: !outOfStock,
              };
            });
          });

          if (rawItems.length === 0) {
            break;
          }

          for (const item of rawItems) {
            if (emitted >= limit) break;
            const currentPrice = parsePrice(item.priceText);
            if (!item.name || !item.url || !currentPrice) continue;

            const extId =
              item.externalId ||
              item.url.split('/').pop() ||
              item.name.toLowerCase().replace(/\s+/g, '-');

            if (seenIds.has(extId)) continue;
            seenIds.add(extId);

            const originalPrice = parsePrice(item.oldPriceText);
            const size = parseSize(item.name);

            emitted++;
            yield {
              storeSlug: 'naheed',
              externalId: extId,
              name: item.name,
              brand: null,
              category: cat.name,
              url: item.url.startsWith('http') ? item.url : `https://www.naheed.pk${item.url}`,
              imageUrl: item.imageUrl,
              currentPrice,
              originalPrice: originalPrice && originalPrice > currentPrice ? originalPrice : null,
              inStock: item.inStock,
              packQtyBase: size?.packQtyBase ?? null,
              baseUnit: size?.baseUnit ?? null,
              packLabel: size?.packLabel ?? null,
            };
          }

          const hasNext = await page.evaluate(() => Boolean(document.querySelector('.pages a.next')));
          if (!hasNext) break;
          await politeDelay(1500, 2800);
        }
      }
    } finally {
      await context.close();
      await browser.close();
    }
  },
};

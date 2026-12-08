import { chromium } from 'playwright';
import { ScrapedProduct } from '../types.js';
import { ScrapeOptions, StoreScraper } from './base.js';
import { parsePrice } from '../utils/parsePrice.js';
import { parseSize } from '../utils/parseSize.js';
import { politeDelay, USER_AGENT } from '../utils/http.js';
import { logger } from '../utils/logger.js';

const MYCART_CATEGORIES: Array<{ name: string; url: string }> = [
  { name: 'Groceries', url: 'https://www.mycart.pk/grocery.html' },
  { name: 'Fresh & Dairy', url: 'https://www.mycart.pk/fresh-dairy.html' },
  { name: 'Beverages', url: 'https://www.mycart.pk/beverages.html' },
  { name: 'Bakery & Snacks', url: 'https://www.mycart.pk/snacks.html' },
  { name: 'Baby & Kids', url: 'https://www.mycart.pk/baby.html' },
  { name: 'Home Essentials', url: 'https://www.mycart.pk/home.html' },
];

export const mycartScraper: StoreScraper = {
  slug: 'mycart',

  async *scrape(opts: ScrapeOptions): AsyncGenerator<ScrapedProduct> {
    const maxPages = opts.maxPagesPerCategory ?? 30;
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
      for (const cat of MYCART_CATEGORIES) {
        if (emitted >= limit) break;

        for (let p = 1; p <= maxPages; p++) {
          if (emitted >= limit) break;
          const pageUrl = p === 1 ? cat.url : `${cat.url}?p=${p}`;
          logger.info({ store: 'mycart', category: cat.name, page: p, url: pageUrl }, 'Fetching MyCart page');

          try {
            await page.goto(pageUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
            await page.waitForTimeout(1500);
          } catch (err) {
            logger.warn({ store: 'mycart', url: pageUrl, err: String(err) }, 'Page load failed, stopping category');
            break;
          }

          const rawItems = await page.evaluate(() => {
            const cards = [...document.querySelectorAll('.products-grid li.item')];
            return cards.map((el) => {
              const nameLink = el.querySelector('h2.product-name a');
              const imgEl = el.querySelector('.product-image img');
              const specialPriceEl = el.querySelector('.price-box .special-price .price');
              const regularPriceEl = el.querySelector('.price-box .regular-price .price, .price-box .price');
              const oldPriceEl = el.querySelector('.price-box .old-price .price');
              const priceIdEl = el.querySelector('[id^="product-price-"], [id^="old-price-"]');
              const addForm = el.querySelector('form[id^="addtocart_form_"]');
              const outOfStock = Boolean(el.querySelector('.availability.out-of-stock, .out-of-stock'));

              const priceId =
                priceIdEl?.getAttribute('id')?.replace(/^(?:product-price-|old-price-)/, '') ??
                addForm?.getAttribute('id')?.replace('addtocart_form_', '') ??
                null;

              return {
                externalId: priceId,
                name: nameLink?.textContent?.trim() || nameLink?.getAttribute('title')?.trim() || '',
                url: nameLink?.getAttribute('href') || '',
                imageUrl: imgEl?.getAttribute('data-src') || imgEl?.getAttribute('src') || null,
                priceText: (specialPriceEl ?? regularPriceEl)?.textContent?.trim() || '',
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
              item.url.split('/').pop()?.replace(/\.html$/, '') ||
              item.name.toLowerCase().replace(/\s+/g, '-');

            if (seenIds.has(extId)) continue;
            seenIds.add(extId);

            const originalPrice = parsePrice(item.oldPriceText);
            const size = parseSize(item.name);

            emitted++;
            yield {
              storeSlug: 'mycart',
              externalId: extId,
              name: item.name,
              brand: null,
              category: cat.name,
              url: item.url.startsWith('http') ? item.url : `https://www.mycart.pk${item.url}`,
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

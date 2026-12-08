import { ScrapedProduct } from '../types.js';
import { ScrapeOptions, StoreScraper } from './base.js';
import { logger } from '../utils/logger.js';

/**
 * Carrefour Pakistan (https://www.carrefour.pk/mafpak/en) blocks automated headless
 * browser and non-browser HTTP requests at the network/WAF layer (ERR_HTTP2_PROTOCOL_ERROR / timeouts).
 * Per project rules, we do not bypass bot protection and stop cleanly for this store.
 */
export const carrefourScraper: StoreScraper = {
  slug: 'carrefour',

  async *scrape(_opts: ScrapeOptions): AsyncGenerator<ScrapedProduct> {
    logger.warn(
      { store: 'carrefour' },
      'Carrefour Pakistan blocks automated scraping at the WAF/TLS layer. Skipping per ground rules.'
    );
  },
};

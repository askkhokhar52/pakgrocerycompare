import { ScrapedProduct } from '../types.js';
import { ScrapeOptions, StoreScraper } from './base.js';
import { logger } from '../utils/logger.js';

/**
 * KraveMart (https://kravemart.com/) is a mobile-app-only quick-commerce platform.
 * Their web domain is a WordPress marketing landing page with no public web catalog.
 * Per project rules, we do not attempt to reverse-engineer or access private mobile APIs.
 */
export const kravemartScraper: StoreScraper = {
  slug: 'kravemart',

  async *scrape(_opts: ScrapeOptions): AsyncGenerator<ScrapedProduct> {
    logger.warn(
      { store: 'kravemart' },
      'KraveMart has no public web product catalog (kravemart.com is a mobile-app landing page). Skipping.'
    );
  },
};

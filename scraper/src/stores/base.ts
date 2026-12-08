import { ScrapedProduct } from '../types.js';

export interface ScrapeOptions {
  maxPagesPerCategory?: number;
  limitProducts?: number;
}

export interface StoreScraper {
  slug: ScrapedProduct['storeSlug'];
  scrape(opts: ScrapeOptions): AsyncGenerator<ScrapedProduct>;
}

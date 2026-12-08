import { logger } from './logger.js';

export const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Polite random delay between 1.5s and 3.0s per request.
 */
export async function politeDelay(minMs = 1500, maxMs = 3000): Promise<void> {
  const delay = minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
  await sleep(delay);
}

/**
 * Fetch with 3x exponential backoff retry on network errors or 5xx/429.
 */
export async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  maxRetries = 3
): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const headers = new Headers(init.headers);
      if (!headers.has('User-Agent')) {
        headers.set('User-Agent', USER_AGENT);
      }
      if (!headers.has('Accept-Language')) {
        headers.set('Accept-Language', 'en-US,en;q=0.9');
      }

      const res = await fetch(url, { ...init, headers });
      if (res.status === 429 || res.status >= 500) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        const backoffMs = 1500 * Math.pow(2, attempt - 1);
        logger.warn({ url, attempt, backoffMs, err: String(err) }, 'Retrying fetch');
        await sleep(backoffMs);
      }
    }
  }
  throw lastErr;
}

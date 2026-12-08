# PakGroceryCompare — Scraper Discovery Notes

> **Important:** All scraping strictly respects `robots.txt`, rate limits (1.5–3s random jitter between requests, concurrency 1), and public product listing data only. No logins, no CAPTCHA bypassing, and no WAF evasion.

---

## 1. MyCart (`mycart`) — `https://www.mycart.pk/`

- **City / Delivery Area:** Default `Karachi` (displayed in header: *"Deliver to Karachi"*).
- **`/robots.txt` & Terms:** HTTP 200. Contains Cloudflare Content-Signal notice; no `Disallow` rules blocking `/grocery.html` or category/product pages.
- **Platform & Chosen Method:** **Magento 1** (`skin/frontend/smartwave/porto`). **DOM scraping via Playwright** (no public JSON API or JSON-LD product list on category pages).
- **Grocery Categories Crawled:**
  - `https://www.mycart.pk/grocery.html` (Groceries)
  - `https://www.mycart.pk/fresh-dairy.html` (Fresh & Dairy)
  - `https://www.mycart.pk/beverages.html` (Beverages)
  - `https://www.mycart.pk/snacks.html` (Bakery & Snacks)
  - `https://www.mycart.pk/baby.html` (Baby & Kids)
  - `https://www.mycart.pk/home.html` (Home Essentials)
- **Pagination:** Query parameter `?p=2`, `?p=3`, ... (48 products per page; stops when `.pages a.next` is absent).
- **Selectors:**
  - Card: `.products-grid li.item`
  - External ID: `[id^="product-price-"]` or `form[id^="addtocart_form_"]` numeric ID (fallback: URL slug)
  - Name & URL: `h2.product-name a`
  - Image: `.product-image img` (`data-src` / `src`)
  - Price: `.price-box .special-price .price` or `.price-box .regular-price .price`
  - Original price: `.price-box .old-price .price`
  - Stock: absence of `.availability.out-of-stock, .out-of-stock`
- **Anti-bot Behaviour:** None observed at 1.5–2.8s delay.
- **Sample 5 Parsed Products:**
  1. `Sugar - 1kg` | `Rs 170` | `1 kg` (`1000 g`) | `externalId: 3832` | `https://www.mycart.pk/grocery/sugar-1kg.html`
  2. `Al-Khubz Fine Atta - 10kg` | `Rs 2530` | `10 kg` (`10000 g`) | `externalId: 12591` | `https://www.mycart.pk/grocery/al-khubz-fine-atta-10kg.html`
  3. `National Turmeric Powder - 100gm` | `Rs 300` | `100 g` (`100 g`) | `externalId: 1888` | `https://www.mycart.pk/grocery/national-spices-turmeric-powder-100g.html`
  4. `National Iodized Refined Salt - 800gm` | `Rs 66` | `800 g` (`800 g`) | `externalId: 1894` | `https://www.mycart.pk/grocery/national-salt-iodized-800g.html`
  5. `Daal Moong (Washed) - 500gm` | `Rs 253` | `500 g` (`500 g`) | `externalId: 3798` | `https://www.mycart.pk/grocery/daal-moong-washed-500g.html`

---

## 2. Naheed (`naheed`) — `https://www.naheed.pk/groceries-pets`

- **City / Delivery Area:** National / Karachi default (`naheed.pk` serves Karachi & nationwide).
- **`/robots.txt` & Terms:** HTTP 200. Standard Magento 2 `Disallow` rules for `/catalog/category/view/`, `/catalog/product/view/`, `/catalogsearch/`, `/checkout/`, `/*?*product_list_mode=`, etc. Clean SEO category URLs under `/groceries-pets/...` and `?p=N` pagination are **allowed**.
- **Platform & Chosen Method:** **Magento 2** (`NaheedSupermarket/Npk`). **DOM scraping via Playwright** (note: `?p=2&is_scroll=1` also returns `{ categoryProducts: "<html...>" }`, and standard `?p=N` pages render `li.product-item` cards cleanly).
- **Grocery Categories Crawled:**
  - `https://www.naheed.pk/groceries-pets/food-staples`
  - `https://www.naheed.pk/groceries-pets/dairy`
  - `https://www.naheed.pk/groceries-pets/beverages`
  - `https://www.naheed.pk/groceries-pets/fresh-products`
  - `https://www.naheed.pk/groceries-pets/frozen-food-ice-cream`
  - `https://www.naheed.pk/groceries-pets/breakfast`
  - `https://www.naheed.pk/groceries-pets/baking-cooking`
  - `https://www.naheed.pk/groceries-pets/chocolates-snacks`
  - `https://www.naheed.pk/groceries-pets/laundry-household`
  - `https://www.naheed.pk/groceries-pets/pet-care`
- **Pagination:** Query parameter `?p=2`, `?p=3`, ... (stops when `.pages a.next` is absent).
- **Selectors:**
  - Card: `li.product-item`
  - External ID: `[data-product-sku]` or `[data-product-id]`
  - Name & URL: `a.product-item-link`
  - Image: `img.product-image-photo` (`data-src` / `src`)
  - Price: `[data-price-type="finalPrice"] .price`
  - Original price: `[data-price-type="oldPrice"] .price`
  - Stock: absence of `.stock.unavailable, .out-of-stock`
- **Anti-bot Behaviour:** None observed at 1.5–2.8s delay.
- **Sample 5 Parsed Products:**
  1. `Fresh Street Himalayan Pink Salt, Onion, 125g` | `Rs 510` | `125 g` | `SKU: IC-1250651` | `https://www.naheed.pk/fresh-street-himalayan-pink-salt-onion-125g`
  2. `Fresh Street Himalayan Pink Salt, Oregano, 125g` | `Rs 510` | `125 g` | `SKU: IC-1250652` | `https://www.naheed.pk/fresh-street-himalayan-pink-salt-oregano-125g`
  3. `Fresh Street Himalayan Pink Salt, Lemon, 125g` | `Rs 510` | `125 g` | `SKU: IC-1250653` | `https://www.naheed.pk/fresh-street-himalayan-pink-salt-lemon-125g`
  4. `Naheed Daal Trio 500g - (Mong, Masoor & Channa Daal)` | `Rs 615` | `500 g` | `SKU: BND-N01` | `https://www.naheed.pk/naheed-daal-trio-500g-mong-masoor-and-channa-daal`
  5. `Naheed Daal Trio 1 KG - (Mong, Masoor & Channa Daal)` | `Rs 1230` | `1 kg` (`1000 g`) | `SKU: BND-N02` | `https://www.naheed.pk/naheed-daal-trio-1-kg-mong-masoor-and-channa-daal`

---

## 3. KraveMart (`kravemart`) — `https://kravemart.com/` — **NOT SCRAPABLE (No Web Storefront)**

- **`/robots.txt`:** HTTP 200 (`Disallow:` empty, WordPress + Yoast).
- **Finding:** `https://kravemart.com/` is strictly a **WordPress marketing landing page** promoting the KraveMart mobile app (iOS/Android). There is no public web storefront or product catalog on `kravemart.com` (subdomains `app.kravemart.com`, `shop.kravemart.com`, `order.kravemart.com` do not resolve).
- **Action Taken:** Stopped cleanly (`kravemart.ts` logs a warning and yields 0 products).

---

## 4. Carrefour Pakistan (`carrefour`) — `https://www.carrefour.pk/mafpak/en` — **BLOCKED (Bot Protection)**

- **`/robots.txt`:** HTTP 200 (`Disallow: *?currentPage=*`, `/cart`, `/checkout`, `/login`, `/search=*`, `/*.html`, etc.).
- **Finding:** Automated headless Playwright requests to `https://www.carrefour.pk/mafpak/en` fail at the network/WAF layer (`net::ERR_HTTP2_PROTOCOL_ERROR` with HTTP/2, and `Timeout 20000ms` with `--disable-http2`).
- **Action Taken:** Per ground rules ("If a site blocks us, stop, log it, and tell me"), we do not bypass WAF/bot protection. `carrefour.ts` logs the block and yields 0 products.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseQueryItem, parseSize, splitGroceryInput } from './parseSize';
import { buildBasketComparison, scoreItemCandidates } from './recommend';
import type { SearchProductRow } from './supabase';

function makeRow(overrides: Partial<SearchProductRow>): SearchProductRow {
  return {
    id: 1,
    store_slug: 'mycart',
    store_name: 'MyCart',
    name: 'Basmati Rice 1kg',
    brand: null,
    category: 'Groceries',
    url: 'https://www.mycart.pk/rice.html',
    image_url: null,
    current_price: 350,
    original_price: null,
    discount_pct: null,
    in_stock: true,
    pack_qty_base: 1000,
    base_unit: 'g',
    pack_label: '1 kg',
    unit_price: 0.35,
    last_scraped_at: new Date().toISOString(),
    relevance: 0.8,
    ...overrides,
  };
}

describe('splitGroceryInput & parseQueryItem', () => {
  it('splits comma, newline, plus, and "and" lists', () => {
    const items = splitGroceryInput('2 kg rice, 1 litre milk\n12 eggs + sugar and tea');
    assert.deepEqual(items, ['2 kg rice', '1 litre milk', '12 eggs', 'sugar', 'tea']);
  });

  it('extracts kg quantity and remaining keywords', () => {
    const parsed = parseQueryItem('2 kg basmati rice');
    assert.equal(parsed.keywords, 'basmati rice');
    assert.equal(parsed.wantQty, 2000);
    assert.equal(parsed.unit, 'g');
  });

  it('extracts litre quantity and remaining keywords', () => {
    const parsed = parseQueryItem('1.5 litre cooking oil');
    assert.equal(parsed.keywords, 'cooking oil');
    assert.equal(parsed.wantQty, 1500);
    assert.equal(parsed.unit, 'ml');
  });

  it('extracts bare egg count as pieces', () => {
    const parsed = parseQueryItem('12 eggs');
    assert.equal(parsed.keywords, 'eggs');
    assert.equal(parsed.wantQty, 12);
    assert.equal(parsed.unit, 'pc');
  });

  it('handles items without quantity', () => {
    const parsed = parseQueryItem('cooking oil');
    assert.equal(parsed.keywords, 'cooking oil');
    assert.equal(parsed.wantQty, undefined);
    assert.equal(parsed.unit, undefined);
  });

  it('parses multiplier packs in web parseSize', () => {
    assert.deepEqual(parseSize('Olpers 6 x 250ml'), {
      packQtyBase: 1500,
      baseUnit: 'ml',
      packLabel: '6 x 250 ml',
    });
  });
});

describe('scoreItemCandidates', () => {
  it('picks lowest unit price as bestValue and computes packsNeeded', () => {
    const candidates: SearchProductRow[] = [
      makeRow({
        id: 1,
        store_slug: 'mycart',
        name: 'Basmati Rice 1kg',
        current_price: 380,
        pack_qty_base: 1000,
        unit_price: 0.38,
      }),
      makeRow({
        id: 2,
        store_slug: 'naheed',
        store_name: 'Naheed',
        name: 'Basmati Rice 2kg',
        current_price: 640,
        pack_qty_base: 2000,
        pack_label: '2 kg',
        unit_price: 0.32,
      }),
    ];

    const res = scoreItemCandidates('2 kg basmati rice', candidates);
    assert.equal(res.bestValue?.productId, 2);
    assert.equal(res.recommended?.productId, 2);
    assert.equal(res.recommended?.packsNeeded, 1);
    assert.equal(res.recommended?.totalCost, 640);
    assert.equal(res.cheapestPack?.productId, 1);
  });

  it('calculates multiple packs needed when pack is smaller than wanted quantity', () => {
    const candidates = [
      makeRow({
        id: 10,
        name: 'Guard Rice 1kg',
        current_price: 350,
        pack_qty_base: 1000,
        unit_price: 0.35,
      }),
    ];
    const res = scoreItemCandidates('5 kg rice', candidates);
    assert.equal(res.recommended?.packsNeeded, 5);
    assert.equal(res.recommended?.totalCost, 1750);
  });

  it('identifies bestDeal by highest discount_pct', () => {
    const candidates = [
      makeRow({ id: 1, current_price: 300, unit_price: 0.3, discount_pct: 5 }),
      makeRow({
        id: 2,
        store_slug: 'naheed',
        current_price: 290,
        original_price: 400,
        discount_pct: 27.5,
        unit_price: 0.29,
      }),
    ];
    const res = scoreItemCandidates('1 kg rice', candidates);
    assert.equal(res.bestDeal?.productId, 2);
  });

  it('filters out low-relevance noise when high-relevance candidates exist', () => {
    const candidates = [
      makeRow({ id: 1, name: 'Basmati Rice 1kg', relevance: 0.85, current_price: 350, unit_price: 0.35 }),
      makeRow({ id: 2, name: 'Rice Crackers 50g', relevance: 0.05, current_price: 50, unit_price: 1.0 }),
    ];
    const res = scoreItemCandidates('1 kg rice', candidates);
    assert.equal(res.alternatives.length, 1);
    assert.equal(res.recommended?.productId, 1);
  });

  it('handles empty candidate list gracefully', () => {
    const res = scoreItemCandidates('zzzqqq', []);
    assert.equal(res.recommended, undefined);
    assert.equal(res.alternatives.length, 0);
    assert.equal(res.storeComparison.length, 4);
  });

  it('populates storeComparison with best option per store', () => {
    const candidates = [
      makeRow({ id: 1, store_slug: 'mycart', current_price: 350, unit_price: 0.35 }),
      makeRow({ id: 2, store_slug: 'naheed', current_price: 320, unit_price: 0.32 }),
    ];
    const res = scoreItemCandidates('1 kg rice', candidates);
    const mc = res.storeComparison.find((s) => s.storeSlug === 'mycart');
    const nh = res.storeComparison.find((s) => s.storeSlug === 'naheed');
    assert.equal(mc?.option?.price, 350);
    assert.equal(nh?.option?.price, 320);
  });
});

describe('buildBasketComparison', () => {
  it('computes Best Mix savings vs best Single Store and flags over-budget', () => {
    const rice = scoreItemCandidates('1 kg rice', [
      makeRow({ id: 1, store_slug: 'mycart', current_price: 400, unit_price: 0.4 }),
      makeRow({ id: 2, store_slug: 'naheed', current_price: 300, unit_price: 0.3 }),
    ]);
    const oil = scoreItemCandidates('1 litre oil', [
      makeRow({
        id: 3,
        store_slug: 'mycart',
        name: 'Oil 1L',
        base_unit: 'ml',
        current_price: 500,
        unit_price: 0.5,
      }),
      makeRow({
        id: 4,
        store_slug: 'naheed',
        name: 'Oil 1L',
        base_unit: 'ml',
        current_price: 650,
        unit_price: 0.65,
      }),
    ]);

    const basket = buildBasketComparison([rice, oil], 700, ['mycart', 'naheed']);
    // Best mix = Naheed rice (300) + MyCart oil (500) = 800
    // Best single store = MyCart (900) vs Naheed (950)
    assert.equal(basket.bestMixTotal, 800);
    assert.equal(basket.bestSingleStore?.storeSlug, 'mycart');
    assert.equal(basket.bestSingleStore?.totalCost, 900);
    assert.equal(basket.savingsAmount, 100);
    assert.equal(basket.overBudget, true);
    assert.ok(basket.budgetSwapSuggestion);
  });

  it('ranks single store with more covered items first', () => {
    const rice = scoreItemCandidates('1 kg rice', [
      makeRow({ id: 1, store_slug: 'mycart', current_price: 300, unit_price: 0.3 }),
      makeRow({ id: 2, store_slug: 'naheed', current_price: 350, unit_price: 0.35 }),
    ]);
    const milk = scoreItemCandidates('1 litre milk', [
      makeRow({
        id: 3,
        store_slug: 'naheed',
        name: 'Milk 1L',
        base_unit: 'ml',
        current_price: 280,
        unit_price: 0.28,
      }),
    ]);

    const basket = buildBasketComparison([rice, milk], undefined, ['mycart', 'naheed']);
    assert.equal(basket.bestSingleStore?.storeSlug, 'naheed');
    assert.equal(basket.bestSingleStore?.itemsCovered, 2);
  });
});

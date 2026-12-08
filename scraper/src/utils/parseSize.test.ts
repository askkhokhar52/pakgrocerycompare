import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseSize } from './parseSize.js';

describe('parseSize', () => {
  it('parses kilogram variants', () => {
    assert.deepEqual(parseSize('Basmati Rice 1 kg'), {
      packQtyBase: 1000,
      baseUnit: 'g',
      packLabel: '1 kg',
    });
    assert.deepEqual(parseSize('Sugar 1kg'), {
      packQtyBase: 1000,
      baseUnit: 'g',
      packLabel: '1 kg',
    });
    assert.deepEqual(parseSize('Atta 5 Kg Bag'), {
      packQtyBase: 5000,
      baseUnit: 'g',
      packLabel: '5 kg',
    });
    assert.deepEqual(parseSize('Daal Chana 2.5 KGS'), {
      packQtyBase: 2500,
      baseUnit: 'g',
      packLabel: '2.5 kg',
    });
  });

  it('parses gram variants', () => {
    assert.deepEqual(parseSize('Butter 500g'), {
      packQtyBase: 500,
      baseUnit: 'g',
      packLabel: '500 g',
    });
    assert.deepEqual(parseSize('Tapal Danedar 190 gm'), {
      packQtyBase: 190,
      baseUnit: 'g',
      packLabel: '190 g',
    });
    assert.deepEqual(parseSize('National Salt 800 gms'), {
      packQtyBase: 800,
      baseUnit: 'g',
      packLabel: '800 g',
    });
    assert.deepEqual(parseSize('Black Pepper 50 grams'), {
      packQtyBase: 50,
      baseUnit: 'g',
      packLabel: '50 g',
    });
  });

  it('parses litre variants', () => {
    assert.deepEqual(parseSize('Nestle Milk 1.5 Litre'), {
      packQtyBase: 1500,
      baseUnit: 'ml',
      packLabel: '1.5 L',
    });
    assert.deepEqual(parseSize('Coke 1.5L Bottle'), {
      packQtyBase: 1500,
      baseUnit: 'ml',
      packLabel: '1.5 L',
    });
    assert.deepEqual(parseSize('Dalda Cooking Oil 5 ltr Pouch'), {
      packQtyBase: 5000,
      baseUnit: 'ml',
      packLabel: '5 L',
    });
    assert.deepEqual(parseSize('Sufi Oil 3 Liters'), {
      packQtyBase: 3000,
      baseUnit: 'ml',
      packLabel: '3 L',
    });
  });

  it('parses millilitre variants', () => {
    assert.deepEqual(parseSize('Juice 250ml'), {
      packQtyBase: 250,
      baseUnit: 'ml',
      packLabel: '250 ml',
    });
    assert.deepEqual(parseSize('Cream 200 ML'), {
      packQtyBase: 200,
      baseUnit: 'ml',
      packLabel: '200 ml',
    });
  });

  it('parses multiplier packs (N x SIZE and SIZE x N)', () => {
    assert.deepEqual(parseSize('Juice 6 x 200ml'), {
      packQtyBase: 1200,
      baseUnit: 'ml',
      packLabel: '6 x 200 ml',
    });
    assert.deepEqual(parseSize('Milk 6x200 ml'), {
      packQtyBase: 1200,
      baseUnit: 'ml',
      packLabel: '6 x 200 ml',
    });
    assert.deepEqual(parseSize('Pack of 6 (200ml)'), {
      packQtyBase: 1200,
      baseUnit: 'ml',
      packLabel: '6 x 200 ml',
    });
    assert.deepEqual(parseSize("Olper's Milk 1 Litre x 12"), {
      packQtyBase: 12000,
      baseUnit: 'ml',
      packLabel: '12 x 1 L',
    });
    assert.deepEqual(parseSize('Biscuits 12 x 45g'), {
      packQtyBase: 540,
      baseUnit: 'g',
      packLabel: '12 x 45 g',
    });
    assert.deepEqual(parseSize('Pack of 12 x 250 ml'), {
      packQtyBase: 3000,
      baseUnit: 'ml',
      packLabel: '12 x 250 ml',
    });
  });

  it('parses piece and dozen variants', () => {
    assert.deepEqual(parseSize('Eggs 12 pcs'), {
      packQtyBase: 12,
      baseUnit: 'pc',
      packLabel: '12 pc',
    });
    assert.deepEqual(parseSize('Diapers 24 pieces'), {
      packQtyBase: 24,
      baseUnit: 'pc',
      packLabel: '24 pc',
    });
    assert.deepEqual(parseSize('Farm Fresh 1 dozen eggs'), {
      packQtyBase: 12,
      baseUnit: 'pc',
      packLabel: '1 dozen',
    });
    assert.deepEqual(parseSize('Eggs dozen'), {
      packQtyBase: 12,
      baseUnit: 'pc',
      packLabel: '1 dozen',
    });
    assert.deepEqual(parseSize('Tea Bags Pack of 50'), {
      packQtyBase: 50,
      baseUnit: 'pc',
      packLabel: '50 pc',
    });
  });

  it('handles tricky product names and returns null when absent', () => {
    assert.deepEqual(parseSize('Dalda Cooking Oil 5 Litre Pouch'), {
      packQtyBase: 5000,
      baseUnit: 'ml',
      packLabel: '5 L',
    });
    assert.deepEqual(parseSize('Tapal Danedar 190g'), {
      packQtyBase: 190,
      baseUnit: 'g',
      packLabel: '190 g',
    });
    assert.equal(parseSize('Fresh Tomatoes'), null);
    assert.equal(parseSize(''), null);
    assert.equal(parseSize(null), null);
  });
});

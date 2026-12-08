import { BaseUnit } from '../types.js';

export interface ParsedSize {
  packQtyBase: number;
  baseUnit: BaseUnit;
  packLabel: string;
}

interface UnitSpec {
  unit: BaseUnit;
  factor: number;
  display: string;
}

const UNIT_MAP: Record<string, UnitSpec> = {
  kg: { unit: 'g', factor: 1000, display: 'kg' },
  kgs: { unit: 'g', factor: 1000, display: 'kg' },
  kilogram: { unit: 'g', factor: 1000, display: 'kg' },
  kilograms: { unit: 'g', factor: 1000, display: 'kg' },
  g: { unit: 'g', factor: 1, display: 'g' },
  gm: { unit: 'g', factor: 1, display: 'g' },
  gms: { unit: 'g', factor: 1, display: 'g' },
  gram: { unit: 'g', factor: 1, display: 'g' },
  grams: { unit: 'g', factor: 1, display: 'g' },

  l: { unit: 'ml', factor: 1000, display: 'L' },
  ltr: { unit: 'ml', factor: 1000, display: 'L' },
  ltrs: { unit: 'ml', factor: 1000, display: 'L' },
  liter: { unit: 'ml', factor: 1000, display: 'L' },
  liters: { unit: 'ml', factor: 1000, display: 'L' },
  litre: { unit: 'ml', factor: 1000, display: 'L' },
  litres: { unit: 'ml', factor: 1000, display: 'L' },
  ml: { unit: 'ml', factor: 1, display: 'ml' },
  mls: { unit: 'ml', factor: 1, display: 'ml' },
  milliliter: { unit: 'ml', factor: 1, display: 'ml' },
  millilitre: { unit: 'ml', factor: 1, display: 'ml' },

  pc: { unit: 'pc', factor: 1, display: 'pc' },
  pcs: { unit: 'pc', factor: 1, display: 'pc' },
  piece: { unit: 'pc', factor: 1, display: 'pc' },
  pieces: { unit: 'pc', factor: 1, display: 'pc' },
  pack: { unit: 'pc', factor: 1, display: 'pc' },
  packs: { unit: 'pc', factor: 1, display: 'pc' },
  sachet: { unit: 'pc', factor: 1, display: 'pc' },
  sachets: { unit: 'pc', factor: 1, display: 'pc' },
  tablet: { unit: 'pc', factor: 1, display: 'pc' },
  tablets: { unit: 'pc', factor: 1, display: 'pc' },
  tab: { unit: 'pc', factor: 1, display: 'pc' },
  tabs: { unit: 'pc', factor: 1, display: 'pc' },
  capsule: { unit: 'pc', factor: 1, display: 'pc' },
  capsules: { unit: 'pc', factor: 1, display: 'pc' },
  egg: { unit: 'pc', factor: 1, display: 'pc' },
  eggs: { unit: 'pc', factor: 1, display: 'pc' },
  roll: { unit: 'pc', factor: 1, display: 'pc' },
  rolls: { unit: 'pc', factor: 1, display: 'pc' },
  sheet: { unit: 'pc', factor: 1, display: 'pc' },
  sheets: { unit: 'pc', factor: 1, display: 'pc' },
  bag: { unit: 'pc', factor: 1, display: 'pc' },
  bags: { unit: 'pc', factor: 1, display: 'pc' },
  tea_bag: { unit: 'pc', factor: 1, display: 'pc' },
  dozen: { unit: 'pc', factor: 12, display: 'dozen' },
  doz: { unit: 'pc', factor: 12, display: 'dozen' },
};

const UNIT_PATTERN = Object.keys(UNIT_MAP)
  .sort((a, b) => b.length - a.length)
  .join('|');

// Matches multiplier forms:
// 1) "6 x 200ml", "6x200 ml", "12 * 250g"
// 2) "1 Litre x 12", "200ml x 6"
// 3) "Pack of 6 (200ml)", "Pack of 12 x 250 ml", "Pack of 6 200ml"
const MULT_BEFORE_RE = new RegExp(
  `\\b(\\d+(?:\\.\\d+)?)\\s*[xX×*]\\s*(\\d+(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})\\b`,
  'i'
);
const MULT_AFTER_RE = new RegExp(
  `\\b(\\d+(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})\\s*[xX×*]\\s*(\\d+(?:\\.\\d+)?)\\b`,
  'i'
);
const PACK_OF_WITH_SIZE_RE = new RegExp(
  `\\bpack\\s+of\\s+(\\d+)\\s*(?:\\(|[xX×*]|-|\\s)\\s*(\\d+(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})\\)?\\b`,
  'i'
);
const PACK_OF_ONLY_RE = /\bpack\s+of\s+(\d+)\b/i;
const DOZEN_WORD_RE = /\b(?:(\d+(?:\.\d+)?)\s*)?(dozen|doz)\b/i;
const SINGLE_SIZE_RE = new RegExp(
  `\\b(\\d+(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})\\b`,
  'gi'
);

function formatNum(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(3)));
}

/**
 * Parse pack size and unit from a product name or size string.
 * Returns normalized base quantity (g, ml, pc) and human-readable packLabel.
 * Prefers multiplier expressions (e.g. "6 x 200ml") over single-unit tokens.
 */
export function parseSize(input: string | null | undefined): ParsedSize | null {
  if (!input) return null;
  const text = input.replace(/,/g, '').trim();
  if (!text) return null;

  // 1) "Pack of 6 (200ml)" or "Pack of 6 x 200ml"
  const packWithSize = text.match(PACK_OF_WITH_SIZE_RE);
  if (packWithSize) {
    const count = Number(packWithSize[1]);
    const qty = Number(packWithSize[2]);
    const spec = UNIT_MAP[packWithSize[3].toLowerCase()];
    if (spec && count > 0 && qty > 0) {
      return {
        packQtyBase: Number((count * qty * spec.factor).toFixed(3)),
        baseUnit: spec.unit,
        packLabel: `${formatNum(count)} x ${formatNum(qty)} ${spec.display}`,
      };
    }
  }

  // 2) "6 x 200ml"
  const multBefore = text.match(MULT_BEFORE_RE);
  if (multBefore) {
    const count = Number(multBefore[1]);
    const qty = Number(multBefore[2]);
    const spec = UNIT_MAP[multBefore[3].toLowerCase()];
    if (spec && count > 0 && qty > 0) {
      return {
        packQtyBase: Number((count * qty * spec.factor).toFixed(3)),
        baseUnit: spec.unit,
        packLabel: `${formatNum(count)} x ${formatNum(qty)} ${spec.display}`,
      };
    }
  }

  // 3) "1 Litre x 12"
  const multAfter = text.match(MULT_AFTER_RE);
  if (multAfter) {
    const qty = Number(multAfter[1]);
    const spec = UNIT_MAP[multAfter[2].toLowerCase()];
    const count = Number(multAfter[3]);
    if (spec && count > 0 && qty > 0) {
      return {
        packQtyBase: Number((count * qty * spec.factor).toFixed(3)),
        baseUnit: spec.unit,
        packLabel: `${formatNum(count)} x ${formatNum(qty)} ${spec.display}`,
      };
    }
  }

  // 4) Single size tokens (prefer weight/volume g/ml over pc if multiple appear)
  const matches = [...text.matchAll(SINGLE_SIZE_RE)];
  if (matches.length > 0) {
    const parsedCandidates = matches
      .map((m) => {
        const qty = Number(m[1]);
        const spec = UNIT_MAP[m[2].toLowerCase()];
        if (!spec || !(qty > 0)) return null;
        return { qty, spec };
      })
      .filter((x): x is { qty: number; spec: UnitSpec } => x !== null);

    const preferred =
      parsedCandidates.find((c) => c.spec.unit === 'g' || c.spec.unit === 'ml') ??
      parsedCandidates[0];

    if (preferred) {
      const { qty, spec } = preferred;
      const label =
        spec.display === 'dozen'
          ? `${formatNum(qty)} dozen`
          : `${formatNum(qty)} ${spec.display}`;
      return {
        packQtyBase: Number((qty * spec.factor).toFixed(3)),
        baseUnit: spec.unit,
        packLabel: label,
      };
    }
  }

  // 5) Bare "dozen" (e.g. "dozen eggs")
  const dozenMatch = text.match(DOZEN_WORD_RE);
  if (dozenMatch) {
    const qty = dozenMatch[1] ? Number(dozenMatch[1]) : 1;
    if (qty > 0) {
      return {
        packQtyBase: Number((qty * 12).toFixed(3)),
        baseUnit: 'pc',
        packLabel: `${formatNum(qty)} dozen`,
      };
    }
  }

  // 6) "Pack of 6" without inner unit
  const packOnly = text.match(PACK_OF_ONLY_RE);
  if (packOnly) {
    const count = Number(packOnly[1]);
    if (count > 0) {
      return {
        packQtyBase: count,
        baseUnit: 'pc',
        packLabel: `${formatNum(count)} pc`,
      };
    }
  }

  return null;
}

import { z } from 'zod';

export const StoreSlugSchema = z.enum(['mycart', 'kravemart', 'carrefour', 'naheed']);
export type StoreSlug = z.infer<typeof StoreSlugSchema>;

export const BaseUnitSchema = z.enum(['g', 'ml', 'pc']);
export type BaseUnit = z.infer<typeof BaseUnitSchema>;

export const ScrapedProductSchema = z.object({
  storeSlug: StoreSlugSchema,
  externalId: z.string().trim().min(1),
  name: z.string().trim().min(1),
  brand: z.string().trim().min(1).nullable().optional(),
  category: z.string().trim().min(1).nullable().optional(),
  url: z.string().url(),
  imageUrl: z.string().url().nullable().optional(),
  currentPrice: z.number().positive(),
  originalPrice: z.number().positive().nullable().optional(),
  inStock: z.boolean(),
  packQtyBase: z.number().positive().nullable().optional(),
  baseUnit: BaseUnitSchema.nullable().optional(),
  packLabel: z.string().trim().min(1).nullable().optional(),
});

export type ScrapedProduct = z.infer<typeof ScrapedProductSchema>;

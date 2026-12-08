import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load from scraper/.env, repo root .env, or workspace .env.local
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });

export function normalizeSupabaseUrl(raw: string | undefined, projectId?: string): string | undefined {
  const val = raw?.trim();
  if (val) {
    if (val.startsWith('http://') || val.startsWith('https://')) return val;
    if (!val.includes('.')) return `https://${val}.supabase.co`;
    return `https://${val}`;
  }
  return projectId ? `https://${projectId.trim()}.supabase.co` : undefined;
}

export function getSupabaseConfig(): { url: string; serviceRoleKey: string } {
  const projectId = process.env.SUPABASE_PROJECT_ID;
  const url = normalizeSupabaseUrl(
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL,
    projectId
  );
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) {
    throw new Error(
      'Missing SUPABASE_URL (or SUPABASE_PROJECT_ID) or SUPABASE_SERVICE_ROLE_KEY in environment (.env)'
    );
  }
  return { url, serviceRoleKey };
}

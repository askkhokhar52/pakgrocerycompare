'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatPKR } from '@/lib/format';
import type { PriceHistoryPoint } from '@/lib/supabase';

export function PriceHistoryChart({ points }: { points: PriceHistoryPoint[] }) {
  if (points.length <= 1) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
        Not enough history yet — check back after the next price update.
      </div>
    );
  }

  const chartData = points.map((pt) => ({
    date: new Date(pt.recorded_at).toLocaleDateString('en-PK', {
      month: 'short',
      day: 'numeric',
    }),
    price: Number(pt.price),
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="date" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `Rs ${v}`} width={72} />
          <Tooltip formatter={(val: number) => [formatPKR(val), 'Price']} />
          <Line
            type="monotone"
            dataKey="price"
            stroke="#059669"
            strokeWidth={2.5}
            dot={{ r: 4, fill: '#059669' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

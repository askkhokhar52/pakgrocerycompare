'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Sparkles, Wallet } from 'lucide-react';
import { motion } from 'framer-motion';

const PLACEHOLDER_EXAMPLES = [
  '2 kg basmati rice, 1 litre cooking oil, 12 eggs',
  '5 kg atta, 1 kg sugar, tapal tea, 2 litre milk',
  '500g butter, bread, jam, 12 eggs',
];

const QUICK_CHIPS: Array<{ label: string; items: string }> = [
  {
    label: 'Monthly ration',
    items: '5 kg atta, 2 kg basmati rice, 3 litre cooking oil, 2 kg sugar, tea, 1 kg daal',
  },
  {
    label: 'Breakfast essentials',
    items: '2 litre milk, 12 eggs, bread, butter, jam, tea',
  },
  {
    label: 'BBQ night',
    items: '2 kg chicken, tikka masala, charcoal, 1.5 litre cola, naan, ketchup',
  },
  {
    label: 'Baby care',
    items: 'baby diapers, baby wipes, baby lotion, cerelac',
  },
];

export function HomeSearch() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [budget, setBudget] = useState('');
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('pgc_last_query') : null;
    if (saved) setQuery(saved);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setPlaceholderIdx((i) => (i + 1) % PLACEHOLDER_EXAMPLES.length);
    }, 3500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [query]);

  function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    localStorage.setItem('pgc_last_query', trimmed);
    const params = new URLSearchParams({ q: trimmed });
    const b = Number(budget);
    if (budget && Number.isFinite(b) && b > 0) {
      params.set('budget', String(Math.round(b)));
    }
    router.push(`/compare?${params.toString()}`);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  return (
    <motion.form
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      onSubmit={handleSubmit}
      className="mx-auto mt-8 w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-4 shadow-lg shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none sm:p-6"
    >
      <label htmlFor="grocery-input" className="sr-only">
        Enter your grocery list
      </label>
      <textarea
        ref={textareaRef}
        id="grocery-input"
        rows={2}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={PLACEHOLDER_EXAMPLES[placeholderIdx]}
        className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-950"
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          Try:
        </span>
        {QUICK_CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => setQuery(chip.items)}
            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300"
          >
            {chip.label}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Wallet className="h-4 w-4 text-slate-400" />
          <label htmlFor="budget-input" className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Optional budget (Rs)
          </label>
          <input
            id="budget-input"
            type="number"
            min={0}
            step={50}
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            placeholder="e.g. 5000"
            className="w-28 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <button
          type="submit"
          disabled={!query.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus:ring-offset-slate-900"
        >
          Compare Prices
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </motion.form>
  );
}

import { CompareView } from '@/components/CompareView';

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; budget?: string }>;
}) {
  const params = await searchParams;
  const q = params.q?.trim() ?? '';
  const budgetNum = params.budget ? Number(params.budget) : undefined;
  const budget = budgetNum && Number.isFinite(budgetNum) && budgetNum > 0 ? budgetNum : undefined;

  return <CompareView initialQuery={q} initialBudget={budget} />;
}

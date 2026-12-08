export function Footer() {
  return (
    <footer className="no-print border-t border-slate-200 bg-white py-8 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="font-medium text-slate-700 dark:text-slate-300">
          PakGroceryCompare &middot; Currency: PKR
        </p>
        <p className="max-w-xl text-xs leading-relaxed">
          Prices are collected automatically and may differ from the store at checkout. Always
          verify on the store&apos;s website. Not affiliated with any listed retailer.
        </p>
      </div>
    </footer>
  );
}

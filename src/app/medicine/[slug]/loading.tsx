export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <div className="h-4 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-4 h-72 animate-pulse rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900" />
    </main>
  );
}

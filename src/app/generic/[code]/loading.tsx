import Mascot from "@/components/mascot";

export default function Loading() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 items-center justify-center px-5 py-24">
      <div className="flex flex-col items-center gap-4 text-slate-500 dark:text-slate-400">
        <Mascot size={64} loading />
        <p className="text-sm font-medium">Fetching the price &amp; molecule…</p>
      </div>
    </main>
  );
}

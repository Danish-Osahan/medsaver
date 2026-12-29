export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <div className="h-4 w-44 animate-pulse bg-[#121e18]" />
      <div className="mt-6 h-28 animate-pulse border border-[#6bff8e]/15 bg-[#0a120e]" />
      <div className="mt-6 h-56 animate-pulse border border-[#6bff8e]/15 bg-[#0a120e]" />
    </main>
  );
}

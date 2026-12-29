import Mascot from "@/components/mascot";

export default function Loading() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-5 py-24">
      <div className="flex flex-col items-center gap-4 text-[#9bb5a5]">
        <Mascot size={56} loading />
        <p className="font-mono-tech text-xs uppercase tracking-widest text-[#6bff8e]">
          Fetching PMBJP price &amp; molecule…
        </p>
      </div>
    </main>
  );
}

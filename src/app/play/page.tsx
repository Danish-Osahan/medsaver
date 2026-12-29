"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Molecule3D } from "@/components/molecules";
import { GAME_MOLECULES, type GameMolecule } from "@/lib/game-molecules";

const BEST_KEY = "medsaver_play_best";

type Round = { target: GameMolecule; options: GameMolecule[] };

function pick<T>(arr: T[], n: number): T[] {
  return [...arr].sort(() => Math.random() - 0.5).slice(0, n);
}

function newRound(avoidCid?: number): Round {
  const pool = GAME_MOLECULES.filter((m) => m.cid !== avoidCid);
  const target = pool[Math.floor(Math.random() * pool.length)];
  const decoys = pick(
    GAME_MOLECULES.filter((m) => m.cid !== target.cid),
    3
  );
  return { target, options: pick([target, ...decoys], 4) };
}

const emptySubscribe = () => () => {};

export default function PlayPage() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [round, setRound] = useState<Round>(() => newRound());
  const [picked, setPicked] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    return Number(localStorage.getItem(BEST_KEY) || 0);
  });
  const [copied, setCopied] = useState(false);

  const correct = picked === round.target.name;

  function choose(name: string) {
    if (picked) return;
    setPicked(name);
    if (name === round.target.name) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      if (nextStreak > best) {
        setBest(nextStreak);
        try {
          localStorage.setItem(BEST_KEY, String(nextStreak));
        } catch {
          // ignore
        }
      }
    } else {
      setStreak(0);
    }
  }

  function next() {
    setPicked(null);
    setRound(newRound(round.target.cid));
  }

  function share() {
    const text = `I got a streak of ${best} on MedSaver's Guess the Molecule! 🧪`;
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-5 py-6">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-sm font-medium text-slate-500 hover:text-emerald-700">
          ← Back
        </Link>
        <div className="flex items-center gap-3 text-sm font-bold">
          <span className="text-emerald-600">🔥 {streak}</span>
          <span className="text-slate-400">Best: {mounted ? best : 0}</span>
        </div>
      </div>

      <h1 className="mt-4 text-center text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
        Guess the Molecule
      </h1>
      <p className="mt-1 text-center text-sm text-slate-500">
        Rotate the 3D structure and name the active drug.
      </p>

      <div className="mt-5">
        {mounted ? (
          <Molecule3D key={round.target.cid} cid={round.target.cid} heightClass="h-[340px]" />
        ) : (
          <div className="h-[340px] animate-pulse rounded-xl bg-slate-100 dark:bg-slate-900" />
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {round.options.map((o) => {
          const isTarget = o.name === round.target.name;
          const isPicked = picked === o.name;
          const state = !picked
            ? "border-slate-200 bg-white hover:border-emerald-400 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-emerald-950/30"
            : isTarget
              ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
              : isPicked
                ? "border-red-400 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
                : "border-slate-200 bg-white opacity-50 dark:border-slate-700 dark:bg-slate-900";
          return (
            <button
              key={o.cid}
              onClick={() => choose(o.name)}
              disabled={!!picked}
              className={
                "rounded-xl border px-4 py-3.5 text-center font-bold text-slate-900 transition dark:text-white " +
                state
              }
            >
              {o.name}
            </button>
          );
        })}
      </div>

      {picked && (
        <div className="mt-5 text-center">
          <p
            className={
              "text-lg font-extrabold " +
              (correct ? "text-emerald-600 dark:text-emerald-400" : "text-red-500")
            }
          >
            {correct ? "Correct! 🎉" : `Nope — it's ${round.target.name}`}
          </p>
          <button
            onClick={next}
            className="mt-3 rounded-full bg-emerald-600 px-8 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 active:scale-95"
          >
            Next molecule →
          </button>
        </div>
      )}

      <div className="mt-8 text-center">
        <button
          onClick={share}
          className="text-sm font-semibold text-slate-500 underline-offset-4 hover:text-emerald-700 hover:underline dark:text-slate-400"
        >
          {copied ? "Copied! ✓" : "Share your best streak"}
        </button>
      </div>
    </main>
  );
}

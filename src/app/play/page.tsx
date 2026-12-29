"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Molecule3D } from "@/components/molecules";
import { GAME_MOLECULES, type GameMolecule } from "@/lib/game-molecules";

const BEST_KEY = "medsaver_best_streak";

function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

type Round = { target: GameMolecule; options: GameMolecule[] };

function newRound(): Round {
  const target = GAME_MOLECULES[Math.floor(Math.random() * GAME_MOLECULES.length)];
  const distractors = shuffle(GAME_MOLECULES.filter((m) => m.cid !== target.cid)).slice(0, 3);
  return { target, options: shuffle([target, ...distractors]) };
}

export default function Play() {
  const [round, setRound] = useState<Round | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setRound(newRound());
    setBest(Number(localStorage.getItem(BEST_KEY) || 0));
  }, []);

  const pick = (name: string) => {
    if (picked || !round) return;
    setPicked(name);
    if (name === round.target.name) {
      const s = streak + 1;
      setStreak(s);
      if (s > best) {
        setBest(s);
        localStorage.setItem(BEST_KEY, String(s));
      }
    } else {
      setStreak(0);
    }
  };

  const next = useCallback(() => {
    setPicked(null);
    setRound(newRound());
  }, []);

  const share = () => {
    const text = `I hit a ${best} streak on MedSaver's Guess the Molecule 🧪 — try it: ${typeof window !== "undefined" ? window.location.href : ""}`;
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const correct = picked && round && picked === round.target.name;

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-6">
      <div className="flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-emerald-700 dark:text-slate-400">
          ← Back
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            Streak <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{streak}</span>
          </span>
          <span className="text-slate-400">Best <span className="tabular-nums">{best}</span></span>
        </div>
      </div>

      <div className="mt-4 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Guess the Molecule 🧪</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Which medicine is this 3D structure? Drag to rotate.</p>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
        {round ? (
          <Molecule3D key={round.target.cid} cid={round.target.cid} heightClass="h-[300px] sm:h-[360px]" />
        ) : (
          <div className="grid h-[300px] place-items-center text-sm text-slate-400 sm:h-[360px]">Loading…</div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {round?.options.map((o) => {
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
              onClick={() => pick(o.name)}
              disabled={!!picked}
              className={"rounded-xl border px-4 py-3.5 text-center font-bold text-slate-900 transition dark:text-white " + state}
            >
              {o.name}
            </button>
          );
        })}
      </div>

      {picked && (
        <div className="mt-5 text-center">
          <p className={"text-lg font-extrabold " + (correct ? "text-emerald-600 dark:text-emerald-400" : "text-red-500")}>
            {correct ? "Correct! 🎉" : `Nope — it's ${round?.target.name}`}
          </p>
          <button onClick={next} className="mt-3 rounded-full bg-emerald-600 px-8 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 active:scale-95">
            Next molecule →
          </button>
        </div>
      )}

      <div className="mt-8 text-center">
        <button onClick={share} className="text-sm font-semibold text-slate-500 underline-offset-4 hover:text-emerald-700 hover:underline dark:text-slate-400">
          {copied ? "Copied! ✓" : "Share your best streak"}
        </button>
      </div>
    </main>
  );
}

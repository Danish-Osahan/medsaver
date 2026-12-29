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
    const text = `I got a streak of ${best} on MedSaver's Molecule ID!`;
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex items-center justify-between border-b border-[#6bff8e]/15 pb-4">
        <Link
          href="/"
          className="font-mono-tech text-xs font-medium uppercase tracking-wider text-[#9bb5a5] transition hover:text-[#6bff8e]"
        >
          ← Scanner Home
        </Link>
        <div className="font-mono-tech flex items-center gap-4 text-xs uppercase tracking-wider">
          <span className="font-bold text-[#6bff8e]">STREAK {streak}</span>
          <span className="text-[#769282]">BEST {mounted ? best : 0}</span>
        </div>
      </div>

      <div className="mt-6">
        <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6bff8e]">
          3D Spectroscopy Challenge
        </div>
        <h1 className="font-display mt-1 text-3xl font-extrabold uppercase tracking-tight text-[#edf5ef] sm:text-4xl">
          Molecule ID
        </h1>
        <p className="mt-1.5 text-sm text-[#9bb5a5]">
          Rotate the 3D conformer and identify the active pharmaceutical compound.
        </p>
      </div>

      <div className="reticle-box mt-6">
        {mounted ? (
          <Molecule3D key={round.target.cid} cid={round.target.cid} heightClass="h-[340px]" />
        ) : (
          <div className="h-[340px] animate-pulse border border-[#6bff8e]/20 bg-[#0a120e]" />
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {(mounted ? round.options : []).map((o) => {
          const isTarget = o.name === round.target.name;
          const isPicked = picked === o.name;
          const state = !picked
            ? "border-[#6bff8e]/20 bg-[#0a120e] text-[#edf5ef] hover:border-[#6bff8e] hover:bg-[#101e16]"
            : isTarget
              ? "border-[#6bff8e] bg-[#6bff8e]/15 text-[#6bff8e]"
              : isPicked
                ? "border-[#ff5c5c] bg-[#ff5c5c]/15 text-[#ff5c5c]"
                : "border-[#6bff8e]/10 bg-[#080d0a] text-[#769282] opacity-55";
          return (
            <button
              key={o.cid}
              onClick={() => choose(o.name)}
              disabled={!!picked}
              className={
                "font-display border px-4 py-3.5 text-left text-sm font-bold transition " + state
              }
            >
              {o.name}
            </button>
          );
        })}
      </div>

      {picked && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border border-[#6bff8e]/20 bg-[#0a120e] p-4">
          <p
            className={
              "font-display text-base font-extrabold " +
              (correct ? "text-[#6bff8e]" : "text-[#ff5c5c]")
            }
          >
            {correct ? "MATCH CONFIRMED" : `MISSED — ${round.target.name}`}
          </p>
          <button
            onClick={next}
            className="font-mono-tech border border-[#6bff8e] bg-[#6bff8e] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#041209] transition hover:bg-[#93ffad]"
          >
            Next compound →
          </button>
        </div>
      )}

      <div className="mt-8 text-center">
        <button
          onClick={share}
          className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[#769282] underline-offset-4 hover:text-[#6bff8e] hover:underline"
        >
          {copied ? "Copied to clipboard ✓" : "Share best streak"}
        </button>
      </div>
    </main>
  );
}

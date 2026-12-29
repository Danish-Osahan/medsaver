"use client";

const SFX_STORAGE_KEY = "medsaver_sfx_v1";
export const SFX_CHANGE_EVENT = "medsaver-sfx-change";

let audioCtx: AudioContext | null = null;

function isReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function getSfxEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(SFX_STORAGE_KEY) === "on";
  } catch {
    return false;
  }
}

export function setSfxEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SFX_STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(SFX_CHANGE_EVENT, { detail: enabled }));
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!getSfxEnabled() || isReducedMotion()) return null;
  try {
    if (!audioCtx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export type SfxKind = "click" | "scan" | "pill" | "coin" | "toggle";

/** Ultra-subtle synthesized optical UI sounds (0 KB assets, strictly opt-in). */
export function playSfx(kind: SfxKind): void {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  if (kind === "click") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.035);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    osc.start(now);
    osc.stop(now + 0.045);
  } else if (kind === "scan") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.06);
    gain.gain.setValueAtTime(0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.start(now);
    osc.stop(now + 0.08);
  } else if (kind === "pill") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.07);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.start(now);
    osc.stop(now + 0.085);
  } else if (kind === "coin") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1320, now + 0.045);
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.start(now);
    osc.stop(now + 0.15);
  } else if (kind === "toggle") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.05);
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.start(now);
    osc.stop(now + 0.065);
  }
}

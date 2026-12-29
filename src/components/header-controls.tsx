"use client";

import { useEffect, useState } from "react";
import { applyTheme, useThemeMode } from "@/lib/theme";
import { getSfxEnabled, playSfx, setSfxEnabled, SFX_CHANGE_EVENT } from "@/lib/sound";

export default function HeaderControls() {
  const theme = useThemeMode();
  const [sfx, setSfx] = useState(false);

  useEffect(() => {
    setSfx(getSfxEnabled());
    const onSfx = (e: Event) => {
      setSfx(Boolean((e as CustomEvent<boolean>).detail));
    };
    window.addEventListener(SFX_CHANGE_EVENT, onSfx);
    return () => window.removeEventListener(SFX_CHANGE_EVENT, onSfx);
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    applyTheme(next, true);
    playSfx("toggle");
  }

  function toggleSfx() {
    const next = !sfx;
    setSfxEnabled(next);
    setSfx(next);
    if (next) playSfx("toggle");
  }

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={toggleSfx}
        aria-pressed={sfx}
        aria-label={sfx ? "Disable subtle UI sound effects" : "Enable subtle UI sound effects"}
        title={sfx ? "UI sounds: ON" : "UI sounds: OFF"}
        className="font-mono-tech inline-flex items-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[10px] font-medium uppercase tracking-wider text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
      >
        <span
          aria-hidden="true"
          className={"inline-block h-1.5 w-1.5 rounded-full " + (sfx ? "bg-[var(--phosphor)]" : "bg-[var(--ink-muted)]/50")}
        />
        <span className="hidden sm:inline">{sfx ? "SFX ON" : "SFX"}</span>
      </button>

      <button
        type="button"
        onClick={toggleTheme}
        aria-pressed={theme === "light"}
        aria-label={theme === "light" ? "Switch to night-vision dark theme" : "Switch to daylight light theme"}
        title={theme === "light" ? "Switch to Dark (Night-Vision)" : "Switch to Light (Daylight)"}
        className="font-mono-tech inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[10px] font-medium uppercase tracking-wider text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
      >
        {theme === "light" ? (
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M13.5 9.8A5.5 5.5 0 0 1 6.2 2.5a5.5 5.5 0 1 0 7.3 7.3Z" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <circle cx="8" cy="8" r="3" />
            <path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" />
          </svg>
        )}
        <span className="hidden sm:inline">{theme === "light" ? "DARK" : "LIGHT"}</span>
      </button>
    </div>
  );
}
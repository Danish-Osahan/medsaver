"use client";

import { useThemeMode } from "@/lib/theme";

/**
 * Pure-CSS optical night-vision / daylight atmosphere.
 * Replaces the continuous full-viewport WebGL MeshGradient shader to eliminate
 * constant GPU fragment-shader load and reduce homepage JS bundle size.
 */
export default function ShaderHero() {
  const theme = useThemeMode();

  if (theme === "light") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(85% 70% at 76% 18%, rgba(10, 125, 62, 0.11), transparent 65%), radial-gradient(60% 55% at 18% 82%, rgba(181, 93, 0, 0.06), transparent 68%), linear-gradient(180deg, rgba(244, 247, 244, 0.96) 0%, rgba(235, 242, 237, 0.92) 100%)",
        }}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10"
      style={{
        background:
          "radial-gradient(82% 72% at 74% 22%, rgba(24, 118, 64, 0.28), transparent 64%), radial-gradient(58% 55% at 16% 78%, rgba(29, 68, 32, 0.22), transparent 68%), radial-gradient(45% 40% at 52% 48%, rgba(10, 44, 24, 0.24), rgba(7, 11, 9, 0.97) 75%)",
      }}
    />
  );
}

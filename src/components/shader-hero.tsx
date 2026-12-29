"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { MeshGradient } from "@paper-design/shaders-react";
import { useThemeMode } from "@/lib/theme";

const emptySubscribe = () => () => {};

export default function ShaderHero() {
  const theme = useThemeMode();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  if (theme === "light") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(85%_70%_at_75%_20%,rgba(10,125,62,0.10),rgba(244,247,244,0.96)_72%)]"
      />
    );
  }

  if (!mounted || reducedMotion) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(90%_80%_at_75%_20%,rgba(28,112,62,0.28),rgba(7,11,9,0.96)_70%)]"
      />
    );
  }

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-55">
      <MeshGradient
        colors={["#050a07", "#0a2416", "#165232", "#070b09", "#1d3816"]}
        distortion={0.75}
        swirl={0.45}
        speed={0.22}
        style={{ width: "100%", height: "100%" }}
      />
    </div>
  );
}
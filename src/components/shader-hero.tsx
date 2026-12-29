"use client";

import { useEffect, useState } from "react";
import { MeshGradient } from "@paper-design/shaders-react";

/** Animated hero background using paper.design's WebGL MeshGradient shader. */
export default function ShaderHero() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // static gradient during SSR / before mount to avoid hydration flash
  if (!mounted) {
    return <div className="absolute inset-0 -z-10 bg-gradient-to-br from-slate-800 via-emerald-900 to-slate-950" />;
  }

  return (
    <div className="absolute inset-0 -z-10">
      <MeshGradient
        colors={["#052e2b", "#0a6b4e", "#10b981", "#0b1220", "#083344"]}
        distortion={1}
        swirl={0.65}
        speed={0.4}
        style={{ width: "100%", height: "100%" }}
      />
    </div>
  );
}

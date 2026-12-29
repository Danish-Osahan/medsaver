"use client";

import { useEffect, useRef, useState } from "react";

/** Interactive 3D viewer (3Dmol.js), only mounted when the user taps "View in 3D". */
export function Molecule3D({
  cid,
  heightClass = "h-[340px]",
}: {
  cid: number;
  heightClass?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let dead = false;
    let viewer: { spin: (on: boolean) => void; clear: () => void } | null = null;
    const el = ref.current;
    if (!el) return;

    (async () => {
      try {
        const $3Dmol = await import("3dmol");
        const res = await fetch(
          `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${cid}/SDF?record_type=3d`
        );
        if (!res.ok) throw new Error("3D conformer unavailable");
        const sdf = await res.text();
        if (dead || !el) return;

        el.innerHTML = "";
        viewer = $3Dmol.createViewer(el, { backgroundColor: "0x0a120e", backgroundAlpha: 1 });
        (viewer as unknown as { addModel: (s: string, f: string) => void }).addModel(sdf, "sdf");
        (viewer as unknown as { setStyle: (a: object, b: object) => void }).setStyle(
          {},
          {
            stick: { radius: 0.14, colorscheme: "Jmol" },
            sphere: { scale: 0.28, colorscheme: "Jmol" },
          }
        );
        (viewer as unknown as { zoomTo: () => void }).zoomTo();
        (viewer as unknown as { render: () => void }).render();
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!reduced) viewer.spin(true);
        setStatus("ready");
      } catch {
        if (!dead) setStatus("error");
      }
    })();

    return () => {
      dead = true;
      try {
        viewer?.spin(false);
        viewer?.clear();
      } catch {
        // ignore cleanup errors
      }
    };
  }, [cid]);

  return (
    <div
      className={`relative overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-panel)] ${heightClass}`}
    >
      <div ref={ref} className="h-full w-full" />
      {status === "loading" && (
        <div className="font-mono-tech pointer-events-none absolute inset-0 flex items-center justify-center text-xs uppercase tracking-wider text-[var(--phosphor)]">
          Loading 3D conformer…
        </div>
      )}
      {status === "error" && (
        <div className="font-mono-tech pointer-events-none absolute inset-0 flex items-center justify-center px-4 text-center text-xs text-[var(--ink-muted)]">
          3D conformer unavailable from PubChem.
        </div>
      )}
    </div>
  );
}

function MoleculeCard({ cid, combo }: { cid: number; combo: boolean }) {
  const [show3d, setShow3d] = useState(false);

  if (show3d) {
    return (
      <div className="space-y-2">
        <Molecule3D
          cid={cid}
          heightClass={combo ? "h-[280px]" : "h-[340px] sm:h-[380px]"}
        />
        <div className="font-mono-tech flex items-center justify-between text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
          <span>Drag to rotate · scroll to zoom</span>
          <button
            type="button"
            onClick={() => setShow3d(false)}
            className="font-semibold text-[var(--phosphor)] hover:underline"
          >
            Back to 2D
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="reticle-box flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
      <div className="flex items-center justify-center bg-[var(--bg-panel-deep)] p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${cid}/PNG?image_size=400x260`}
          alt={`2D chemical structure for PubChem CID ${cid}`}
          width={400}
          height={260}
          loading="lazy"
          className="h-44 w-auto max-w-full object-contain molecule-img"
        />
      </div>
      <div className="mt-3 flex w-full items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
        <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
          PUBCHEM CID {cid}
        </span>
        <button
          type="button"
          onClick={() => setShow3d(true)}
          className="font-mono-tech border border-[var(--border-strong)] bg-[var(--phosphor-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--phosphor)] transition hover:bg-[var(--phosphor)] hover:text-[var(--phosphor-ink)]"
        >
          Inspect 3D
        </button>
      </div>
    </div>
  );
}

export default function MoleculeSection({
  molecule,
  cids,
}: {
  molecule: string;
  cids: number[];
}) {
  if (!cids.length) return null;
  const combo = cids.length > 1;
  return (
    <section className="border-t border-[var(--border-hairline)] py-6">
      <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--phosphor)]">
        Molecular Identity
      </div>
      <p className="mt-1.5 mb-4 text-sm text-[var(--ink-secondary)]">
        Every matched product contains the exact same active compound:{" "}
        <span className="font-semibold text-[var(--ink-primary)]">{molecule}</span>.
      </p>
      <div className={combo ? "grid grid-cols-1 gap-3 sm:grid-cols-2" : ""}>
        {cids.map((cid) => (
          <MoleculeCard key={cid} cid={cid} combo={combo} />
        ))}
      </div>
    </section>
  );
}

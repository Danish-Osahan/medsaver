"use client";

import { useEffect, useRef, useState } from "react";

/** Interactive 3D viewer (3Dmol.js), only mounted when the user taps "View in 3D". */
export function Molecule3D({
  cid,
  heightClass = "h-[360px]",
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
        viewer = $3Dmol.createViewer(el, { backgroundColor: "0xffffff", backgroundAlpha: 0 });
        (viewer as unknown as { addModel: (s: string, f: string) => void }).addModel(sdf, "sdf");
        (viewer as unknown as { setStyle: (a: object, b: object) => void }).setStyle(
          {},
          { stick: { radius: 0.14, colorscheme: "Jmol" }, sphere: { scale: 0.28, colorscheme: "Jmol" } }
        );
        (viewer as unknown as { zoomTo: () => void }).zoomTo();
        (viewer as unknown as { render: () => void }).render();
        viewer.spin(true);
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
    <div className={`relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 ${heightClass}`}>
      <div ref={ref} className="h-full w-full" />
      {status === "loading" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-medium text-slate-500">
          Loading interactive 3D structure…
        </div>
      )}
      {status === "error" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4 text-center text-xs text-slate-500">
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
          heightClass={combo ? "h-[300px]" : "h-[360px] sm:h-[400px]"}
        />
        <div className="flex items-center justify-between text-[0.72rem] text-slate-400">
          <span>Drag to rotate · scroll to zoom</span>
          <button
            type="button"
            onClick={() => setShow3d(false)}
            className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
          >
            Back to 2D
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-950/70">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${cid}/PNG?image_size=400x260`}
        alt={`2D chemical structure for PubChem CID ${cid}`}
        width={400}
        height={260}
        loading="lazy"
        className="h-44 w-auto max-w-full rounded-lg bg-white object-contain p-2"
      />
      <div className="mt-3 flex w-full items-center justify-between gap-2">
        <span className="text-[0.72rem] text-slate-500 dark:text-slate-400">
          PubChem CID {cid}
        </span>
        <button
          type="button"
          onClick={() => setShow3d(true)}
          className="rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
        >
          View interactive 3D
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
    <div className="border-b border-slate-200 px-6 py-6 dark:border-slate-700">
      <div className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        Same active molecule
      </div>
      <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">
        Every equivalent listed here contains the same active ingredient —{" "}
        <span className="font-semibold text-slate-900 dark:text-white">{molecule}</span>.
      </p>
      <div className={combo ? "grid grid-cols-1 gap-3 sm:grid-cols-2" : ""}>
        {cids.map((cid) => (
          <MoleculeCard key={cid} cid={cid} combo={combo} />
        ))}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";

/** Lazy 3D molecule viewer. 3Dmol is heavy + browser-only, so it's imported on mount. */
export function Molecule3D({ cid, heightClass }: { cid: number; heightClass: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let viewer: { clear?: () => void } | null = null;
    let cancelled = false;

    (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const $3Dmol: any = await import("3dmol");
        if (cancelled || !ref.current) return;
        viewer = $3Dmol.createViewer(ref.current, { backgroundColor: "0x0b1220" });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const v = viewer as any;
        $3Dmol.download(`cid:${cid}`, viewer, {}, () => {
          if (cancelled || !viewer) return;
          v.setStyle({}, { stick: { radius: 0.15 }, sphere: { scale: 0.3 } });
          v.zoomTo();
          v.render();
          v.zoom(1.1, 700);
          setStatus("ready");
        });
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
      try {
        viewer?.clear?.();
      } catch {
        /* noop */
      }
    };
  }, [cid]);

  return (
    <div className={"relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-[#0b1220] dark:border-slate-700 " + heightClass}>
      <div ref={ref} className="h-full w-full [&_canvas]:!static [&_canvas]:rounded-2xl" />
      {status !== "ready" && (
        <div className="absolute inset-0 grid place-items-center text-sm text-slate-400">
          {status === "loading" ? "Rendering 3D…" : "3D unavailable"}
        </div>
      )}
    </div>
  );
}

export default function MoleculeSection({ molecule, cids }: { molecule: string; cids: number[] }) {
  const combo = cids.length > 1;
  return (
    <div className="border-b border-slate-200 px-6 py-6 dark:border-slate-700">
      <div className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        The molecule you&apos;re paying for
      </div>
      <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">
        Every option below contains this exact active ingredient —{" "}
        <span className="font-semibold text-slate-900 dark:text-white">{molecule}</span>. Same
        chemistry, different price.
      </p>
      <div className={combo ? "grid grid-cols-1 gap-3 sm:grid-cols-2" : ""}>
        {cids.map((cid) => (
          <Molecule3D
            key={cid}
            cid={cid}
            heightClass={combo ? "h-[320px]" : "h-[420px] sm:h-[460px]"}
          />
        ))}
      </div>
      <p className="mt-3 text-center text-[0.7rem] text-slate-400 dark:text-slate-500">
        Interactive 3D structure from PubChem · drag to rotate, scroll to zoom
      </p>
    </div>
  );
}

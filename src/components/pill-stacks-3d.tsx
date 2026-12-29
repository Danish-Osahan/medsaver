"use client";

import { useEffect, useRef, useState } from "react";
import { THEME_CHANGE_EVENT, type ThemeMode } from "@/lib/theme";
import {
  createAdaptiveDpr,
  disposeObject3D,
  getInitialDpr,
  getQualityTier,
  registerManagedScene,
} from "@/lib/perf-3d";
import { computePillStacks, MAX_VISIBLE_PILLS } from "@/lib/pill-stack-scale";

type Props = {
  brandValue: number;
  genericValue: number;
  /** Daily dose; stack heights grow and shrink with it. */
  unitsPerDay?: number;
  dosageForm?: string;
  brandLabel?: string;
  genericLabel?: string;
};

type StackController = {
  setCounts: (brand: number, generic: number, animate: boolean) => void;
};

const DROP_MS = 520;
const LIFT_MS = 380;
const STAGGER_MS = 38;

function easeOutBack(t: number) {
  const c1 = 1.35;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
function easeInCubic(t: number) {
  return t * t * t;
}

export default function PillStacks3D({
  brandValue,
  genericValue,
  unitsPerDay = 1,
  dosageForm = "tablet",
  brandLabel = "BRANDED",
  genericLabel = "JAN AUSHADHI",
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<StackController | null>(null);
  const [ready, setReady] = useState(false);

  const scale = computePillStacks(brandValue, genericValue, unitsPerDay);
  const { brandCount, genericCount } = scale;
  const countsRef = useRef({ brandCount, genericCount });
  const shape = (dosageForm ?? "").toLowerCase().includes("capsule") ? "capsule" : "tablet";

  // Mount the scene once. Dose changes go through the controller, never a rebuild.
  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;
    const tier = getQualityTier();
    if (tier === "static") return;

    let disposed = false;
    let rafId = 0;
    let isActive = false;
    const cleanups: Array<() => void> = [];

    const timer = window.setTimeout(() => {
      import("three")
        .then((THREE) => {
          if (disposed || !container) return;
          const width = container.clientWidth || 340;
          const height = container.clientHeight || 220;

          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 60);
          camera.position.set(0, 2.35, 7.4);
          camera.lookAt(0, 1.05, 0);

          const initialDpr = getInitialDpr(tier);
          const renderer = new THREE.WebGLRenderer({
            antialias: tier === "high",
            alpha: true,
            powerPreference: "default",
          });
          renderer.setPixelRatio(initialDpr);
          renderer.setSize(width, height);
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.outputColorSpace = THREE.SRGBColorSpace;
          container.innerHTML = "";
          container.appendChild(renderer.domElement);
          renderer.domElement.style.display = "block";
          renderer.domElement.style.width = "100%";
          renderer.domElement.style.height = "100%";

          const key = new THREE.DirectionalLight(0xfff4e0, 2.3);
          key.position.set(3, 5, 4);
          scene.add(key);
          const rim = new THREE.DirectionalLight(0x6bff8e, 1.3);
          rim.position.set(-3, 2, -2);
          scene.add(rim);
          const hemi = new THREE.HemisphereLight(0xeef8f2, 0x0c1711, 0.8);
          scene.add(hemi);

          const applyLightTheme = (mode: ThemeMode) => {
            renderer.toneMappingExposure = mode === "light" ? 1.08 : 0.92;
            hemi.intensity = mode === "light" ? 1.35 : 0.72;
            requestRender();
          };

          const stage = new THREE.Group();
          scene.add(stage);

          const plinth = new THREE.Mesh(
            new THREE.BoxGeometry(3.4, 0.08, 1.3),
            new THREE.MeshStandardMaterial({ color: 0x16241d, metalness: 0.35, roughness: 0.5 })
          );
          plinth.position.y = -0.35;
          stage.add(plinth);

          // ---- Pill geometry -------------------------------------------------
          type Part = { geo: import("three").BufferGeometry; mat: import("three").Material };
          const CAP = MAX_VISIBLE_PILLS + 6; // headroom for pills still lifting away

          const tabletParts = (side: "brand" | "generic"): { parts: Part[]; step: number; base: number } => {
            const body = new THREE.MeshStandardMaterial(
              side === "brand"
                ? { color: 0xd99a2b, metalness: 0.32, roughness: 0.18 }
                : { color: 0x3ce878, emissive: 0x16a84a, emissiveIntensity: 0.24, metalness: 0.12, roughness: 0.16 }
            );
            const score = new THREE.MeshStandardMaterial({ color: 0x0b1510, roughness: 0.7 });
            const groove = new THREE.BoxGeometry(0.76, 0.02, 0.045);
            groove.translate(0, 0.065, 0);
            return {
              parts: [
                { geo: new THREE.CylinderGeometry(0.46, 0.48, 0.13, 22), mat: body },
                { geo: groove, mat: score },
              ],
              step: 0.145,
              base: -0.22,
            };
          };

          const capsuleParts = (side: "brand" | "generic"): { parts: Part[]; step: number; base: number } => {
            // Horizontal two-tone capsule: left half + right half, lying along X.
            const R = 0.17;
            const L = 0.3;
            const half = (sign: 1 | -1) => {
              const cyl = new THREE.CylinderGeometry(R, R, L, 20, 1, true);
              const dome = new THREE.SphereGeometry(R, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
              dome.translate(0, L, 0);
              // merge manually via BufferGeometryUtils-free approach: use a group geometry merge
              const merged = mergeGeos(THREE, [cyl, dome]);
              merged.rotateZ(sign === 1 ? -Math.PI / 2 : Math.PI / 2);
              return merged;
            };
            const mk = (color: number, emissive: number, ei: number) =>
              new THREE.MeshPhysicalMaterial({
                color,
                emissive,
                emissiveIntensity: ei,
                metalness: 0.05,
                roughness: 0.22,
                clearcoat: 0.8,
                clearcoatRoughness: 0.2,
              });
            const left = side === "brand" ? mk(0xe0a33a, 0x6b3f05, 0.12) : mk(0x3ce878, 0x16a84a, 0.2);
            const right = side === "brand" ? mk(0xf3d38a, 0x7a5510, 0.08) : mk(0xa8f5c4, 0x1f8a48, 0.12);
            return {
              parts: [
                { geo: half(-1), mat: left },
                { geo: half(1), mat: right },
              ],
              step: R * 2 * 0.92,
              base: -0.31 + R,
            };
          };

          type PillState = {
            y: number; // current offset from target (animation)
            scale: number;
            from: number;
            to: number;
            start: number;
            dur: number;
            mode: "idle" | "drop" | "lift";
            rot: number;
            jx: number;
            jz: number;
          };

          type Stack = {
            meshes: import("three").InstancedMesh[];
            pills: PillState[];
            count: number;
            x: number;
            step: number;
            base: number;
          };

          const dummy = new THREE.Object3D();

          const makeStack = (side: "brand" | "generic", x: number): Stack => {
            const spec = shape === "capsule" ? capsuleParts(side) : tabletParts(side);
            const meshes = spec.parts.map((p) => {
              const m = new THREE.InstancedMesh(p.geo, p.mat, CAP);
              m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
              m.count = 0;
              m.frustumCulled = false;
              stage.add(m);
              return m;
            });
            const pills: PillState[] = [];
            for (let i = 0; i < CAP; i++) {
              pills.push({
                y: 0,
                scale: 1,
                from: 0,
                to: 0,
                start: 0,
                dur: 1,
                mode: "idle",
                // Capsules stay aligned (slight alternating tilt); tablets spin a little per layer.
                rot:
                  shape === "capsule"
                    ? 0.32 + (i % 2 === 0 ? 0.06 : -0.06)
                    : i * (side === "brand" ? 0.35 : 0.42),
                jx: Math.sin(i * 1.7) * 0.025,
                jz: Math.cos(i * 1.3) * 0.025,
              });
            }
            return { meshes, pills, count: 0, x, step: spec.step, base: spec.base };
          };

          const brandStack = makeStack("brand", -0.88);
          const genericStack = makeStack("generic", 0.88);

          const writeStack = (s: Stack) => {
            let n = 0;
            for (let i = 0; i < CAP; i++) {
              const p = s.pills[i];
              const visible = i < s.count || p.mode === "lift";
              if (!visible) continue;
              const targetY = s.base + i * s.step;
              dummy.position.set(s.x + p.jx, targetY + p.y, p.jz);
              dummy.rotation.set(0, p.rot, shape === "capsule" ? 0 : 0);
              dummy.scale.setScalar(Math.max(0.0001, p.scale));
              dummy.updateMatrix();
              for (const m of s.meshes) m.setMatrixAt(n, dummy.matrix);
              n++;
            }
            for (const m of s.meshes) {
              m.count = n;
              m.instanceMatrix.needsUpdate = true;
            }
          };

          const reducedMotion = () =>
            typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

          let animating = false;

          const applyCounts = (s: Stack, next: number, animate: boolean, now: number) => {
            next = Math.max(0, Math.min(MAX_VISIBLE_PILLS, next));
            const prev = s.count;
            if (next === prev) return;
            if (!animate) {
              for (let i = 0; i < CAP; i++) {
                const p = s.pills[i];
                p.mode = "idle";
                p.y = 0;
                p.scale = 1;
              }
              s.count = next;
              return;
            }
            if (next > prev) {
              // Cancel lifts on pills that are coming back.
              for (let i = prev; i < next; i++) {
                const p = s.pills[i];
                p.mode = "drop";
                p.from = 1.6;
                p.to = 0;
                p.y = 1.6;
                p.scale = 1;
                p.start = now + (i - prev) * STAGGER_MS;
                p.dur = DROP_MS;
              }
              s.count = next;
            } else {
              // Pills above the new count lift off, top first.
              for (let i = next; i < prev; i++) {
                const p = s.pills[i];
                p.mode = "lift";
                p.from = p.y;
                p.to = 1.3;
                p.start = now + (prev - 1 - i) * STAGGER_MS;
                p.dur = LIFT_MS;
              }
              s.count = next;
            }
            animating = true;
          };

          const stepAnimations = (now: number) => {
            let busy = false;
            for (const s of [brandStack, genericStack]) {
              for (let i = 0; i < CAP; i++) {
                const p = s.pills[i];
                if (p.mode === "idle") continue;
                const t = (now - p.start) / p.dur;
                if (t < 0) {
                  busy = true;
                  continue;
                }
                if (t >= 1) {
                  p.y = p.mode === "lift" ? p.to : 0;
                  p.scale = p.mode === "lift" ? 0 : 1;
                  if (p.mode === "lift") p.scale = 0;
                  p.mode = "idle";
                  p.y = 0;
                  p.scale = 1;
                  continue;
                }
                busy = true;
                if (p.mode === "drop") {
                  const e = easeOutBack(t);
                  p.y = p.from + (p.to - p.from) * e;
                  p.scale = 1;
                } else {
                  const e = easeInCubic(t);
                  p.y = p.from + (p.to - p.from) * e;
                  p.scale = 1 - e;
                }
              }
            }
            return busy;
          };

          let dragging = false;
          let lastX = 0;
          let rotY = -0.22;
          let curY = -0.22;
          let needsRender = true;

          const dprGovernor = createAdaptiveDpr(renderer, initialDpr, () => {
            if (!disposed) {
              disposed = true;
              window.cancelAnimationFrame(rafId);
              setReady(false);
            }
          });

          const renderOnce = () => {
            writeStack(brandStack);
            writeStack(genericStack);
            stage.rotation.y = curY;
            renderer.render(scene, camera);
          };

          function requestRender() {
            needsRender = true;
            if (isActive && !disposed && !rafId) {
              rafId = window.requestAnimationFrame(tick);
            }
          }

          let lastTime = performance.now();
          const tick = (now: number) => {
            rafId = 0;
            if (disposed || !isActive) return;
            const dtMs = Math.min(100, now - lastTime);
            lastTime = now;
            dprGovernor.sample(dtMs);

            if (animating) {
              animating = stepAnimations(now);
              needsRender = true;
            }
            // Ease the orbit toward the drag target; stop once settled.
            const diff = rotY - curY;
            if (Math.abs(diff) > 0.0005) {
              curY += diff * 0.12;
              needsRender = true;
            } else {
              curY = rotY;
            }

            if (needsRender) {
              renderOnce();
              needsRender = false;
            }
            // Keep looping only while something is moving.
            if (animating || dragging || Math.abs(rotY - curY) > 0.0005) {
              rafId = window.requestAnimationFrame(tick);
            }
          };

          const onDown = (e: PointerEvent) => {
            dragging = true;
            lastX = e.clientX;
          };
          const onMove = (e: PointerEvent) => {
            if (!dragging) return;
            rotY += (e.clientX - lastX) * 0.01;
            requestRender();
            lastX = e.clientX;
          };
          const onUp = () => {
            dragging = false;
          };
          const onResize = () => {
            if (!container) return;
            const w = container.clientWidth || 340;
            const h = container.clientHeight || 220;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
            requestRender();
          };
          const onTheme = (e: Event) => {
            applyLightTheme((e as CustomEvent<ThemeMode>).detail === "light" ? "light" : "dark");
          };
          window.addEventListener(THEME_CHANGE_EVENT, onTheme);

          renderer.domElement.addEventListener("pointerdown", onDown);
          window.addEventListener("pointermove", onMove, { passive: true });
          window.addEventListener("pointerup", onUp, { passive: true });
          window.addEventListener("resize", onResize);

          // Initial drop-in of the starting stacks.
          const initial = countsRef.current;
          const now0 = performance.now();
          const snap = reducedMotion();
          applyCounts(brandStack, initial.brandCount, !snap, now0);
          applyCounts(genericStack, initial.genericCount, !snap, now0 + 120);
          if (snap) {
            brandStack.count = initial.brandCount;
            genericStack.count = initial.genericCount;
          }
          renderOnce();
          setReady(true);

          controllerRef.current = {
            setCounts: (b, g, animate) => {
              const now = performance.now();
              const go = animate && !reducedMotion();
              applyCounts(brandStack, b, go, now);
              applyCounts(genericStack, g, go, now);
              // Snap any pill frozen mid-flight (e.g. the intro drop) to its resting place.
              if (!go) {
                animating = false;
                for (const st of [brandStack, genericStack]) {
                  for (const p of st.pills) {
                    p.mode = "idle";
                    p.y = 0;
                    p.scale = 1;
                  }
                }
              }
              requestRender();
            },
          };
          // Counts may have changed before the scene finished loading.
          controllerRef.current.setCounts(countsRef.current.brandCount, countsRef.current.genericCount, false);

          const unregister = registerManagedScene(container, (active) => {
            isActive = active;
            if (active && !disposed) {
              lastTime = performance.now();
              requestRender();
            } else if (!active && rafId) {
              window.cancelAnimationFrame(rafId);
              rafId = 0;
            }
          });

          cleanups.push(() => {
            controllerRef.current = null;
            unregister();
            if (rafId) window.cancelAnimationFrame(rafId);
            renderer.domElement.removeEventListener("pointerdown", onDown);
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("resize", onResize);
            window.removeEventListener(THEME_CHANGE_EVENT, onTheme);
            disposeObject3D(scene);
            renderer.dispose();
          });
        })
        .catch(() => {});
    }, 80);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      cleanups.forEach((f) => f());
    };
  }, [shape]);

  // Dose / price changes: hand new counts to the scene.
  const firstRef = useRef(true);
  useEffect(() => {
    if (firstRef.current) {
      firstRef.current = false;
      return;
    }
    countsRef.current = { brandCount, genericCount };
    controllerRef.current?.setCounts(brandCount, genericCount, true);
  }, [brandCount, genericCount]);

  const ratio = brandCount > 0 ? genericCount / brandCount : 0.4;

  return (
    <div
      className="stage-radial relative h-[220px] w-full overflow-hidden border border-[var(--border-hairline)]"
      data-testid="pill-stacks"
      data-brand-pills={brandCount}
      data-generic-pills={genericCount}
      data-shape={shape}
    >
      {!ready && (
        <div className="flex h-full w-full items-end justify-center gap-12 px-6 pb-9 pt-6">
          <div className="flex flex-col items-center gap-1">
            <div
              className="w-12 bg-[var(--thermal)] transition-[height] duration-300 motion-reduce:transition-none"
              style={{ height: Math.max(8, Math.round(150 * (brandCount / MAX_VISIBLE_PILLS))) + "px" }}
            />
            <span className="font-mono-tech text-[10px] text-[var(--thermal)]">BRAND</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <div
              className="w-12 bg-[var(--phosphor)] transition-[height] duration-300 motion-reduce:transition-none"
              style={{ height: Math.max(8, Math.round(150 * (genericCount / MAX_VISIBLE_PILLS))) + "px" }}
            />
            <span className="font-mono-tech text-[10px] text-[var(--phosphor)]">PMBJP</span>
          </div>
        </div>
      )}
      <div
        ref={hostRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
        aria-label={"3D pill stacks comparing yearly cost of " + brandLabel + " vs " + genericLabel}
      />
      <div className="pointer-events-none absolute inset-x-3 bottom-2 flex items-center justify-between gap-2 font-mono-tech text-[10px] uppercase tracking-wider">
        <span className="bg-[var(--bg-surface)]/85 px-1.5 py-0.5 font-semibold text-[var(--thermal)]">
          {brandLabel}
        </span>
        <span className="bg-[var(--bg-surface)]/85 px-1.5 py-0.5 font-semibold text-[var(--phosphor)]">
          {genericLabel}
        </span>
      </div>
      <span className="sr-only">{Math.round(ratio * 100)}%</span>
    </div>
  );
}

/** Minimal geometry merge (position/normal/uv) so we don't pull in BufferGeometryUtils. */
function mergeGeos(
  THREE: typeof import("three"),
  geos: import("three").BufferGeometry[]
): import("three").BufferGeometry {
  const prepared = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const names = ["position", "normal", "uv"] as const;
  const out = new THREE.BufferGeometry();
  for (const name of names) {
    const arrays = prepared.map((g) => g.getAttribute(name) as import("three").BufferAttribute | undefined);
    if (arrays.some((a) => !a)) continue;
    const size = arrays[0]!.itemSize;
    const total = arrays.reduce((n, a) => n + a!.array.length, 0);
    const merged = new Float32Array(total);
    let off = 0;
    for (const a of arrays) {
      merged.set(a!.array as Float32Array, off);
      off += a!.array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(merged, size));
  }
  return out;
}

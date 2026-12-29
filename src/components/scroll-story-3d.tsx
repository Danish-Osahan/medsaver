"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { readCurrentTheme, THEME_CHANGE_EVENT, type ThemeMode } from "@/lib/theme";
import {
  createAdaptiveDpr,
  disposeObject3D,
  getInitialDpr,
  getQualityTier,
  loadCachedGlb,
  registerManagedScene,
} from "@/lib/perf-3d";

const STEPS = [
  {
    id: "01",
    tag: "BRANDED SEAL",
    title: "What you pay for at the counter",
    body: "Branded Dolo 650 sells at ₹2.28 per tablet — packaged in retail branding and distributor margins.",
    accent: "thermal" as const,
  },
  {
    id: "02",
    tag: "DISSECTION",
    title: "Crack the shell open",
    body: "Strip away the brand name and foil. Inside every tablet is one active pharmaceutical salt: Paracetamol IP 650 mg.",
    accent: "phosphor" as const,
  },
  {
    id: "03",
    tag: "MOLECULAR MATCH",
    title: "Identical salt. Identical strength.",
    body: "MedSaver matches exact salt composition, strength, and release form (IR/SR/ER) against the official PMBJP Jan Aushadhi catalog.",
    accent: "phosphor" as const,
  },
  {
    id: "04",
    tag: "VERDICT",
    title: "Same salt. 59% less.",
    body: "₹1.34 saved on every single tablet — about ₹1,467/year at 3 tablets/day on chronic or recurring courses.",
    accent: "phosphor" as const,
  },
];

export default function ScrollStory3D() {
  const sectionRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const progressPctRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef(0);

  // Only discrete stage transitions (0..3) trigger React renders — ZERO setState per scroll pixel!
  const [stageIdx, setStageIdx] = useState(0);
  const [showPrices, setShowPrices] = useState(false);
  const [showVerdict, setShowVerdict] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [ready3d, setReady3d] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduced(rm);
    if (rm) {
      setShowPrices(true);
      setShowVerdict(true);
      return;
    }

    let scrollRaf = 0;
    let lastStage = 0;
    let lastPrices = false;
    let lastVerdict = false;

    const applyScroll = () => {
      scrollRaf = 0;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const p = Math.max(0, Math.min(1, -rect.top / scrollable));
      progressRef.current = p;

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = "scaleX(" + p.toFixed(4) + ")";
      }
      if (progressPctRef.current) {
        progressPctRef.current.textContent = Math.round(p * 100) + "%";
      }

      const nextStage = Math.min(3, Math.floor(p * 4));
      if (nextStage !== lastStage) {
        lastStage = nextStage;
        setStageIdx(nextStage);
      }
      const nextPrices = p >= 0.52;
      if (nextPrices !== lastPrices) {
        lastPrices = nextPrices;
        setShowPrices(nextPrices);
      }
      const nextVerdict = p >= 0.78;
      if (nextVerdict !== lastVerdict) {
        lastVerdict = nextVerdict;
        setShowVerdict(nextVerdict);
      }
    };

    const onScroll = () => {
      if (!scrollRaf) scrollRaf = window.requestAnimationFrame(applyScroll);
    };

    applyScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (scrollRaf) window.cancelAnimationFrame(scrollRaf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    const container = hostRef.current;
    const section = sectionRef.current;
    if (!container || !section) return;
    const tier = getQualityTier();
    if (tier === "static") return;

    let disposed = false;
    let booted = false;
    let rafId = 0;
    let isActive = false;
    const cleanups: Array<() => void> = [];

    const boot = () => {
      if (booted || disposed) return;
      booted = true;

      import("three")
        .then(async (THREE) => {
          if (disposed || !container) return;

          const width = container.clientWidth || 460;
          const height = container.clientHeight || 380;
          const isMobile = window.innerWidth < 640;

          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(31, width / height, 0.1, 100);
          camera.position.set(0, 0.06, isMobile ? 6.5 : 5.6);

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

          let envRT: import("three").WebGLRenderTarget | null = null;
          if (tier === "high") {
            const pmrem = new THREE.PMREMGenerator(renderer);
            const envScene = new THREE.Scene();
            envScene.background = new THREE.Color(0x0c1310);
            const s1 = new THREE.Mesh(
              new THREE.PlaneGeometry(6.2, 0.9),
              new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.2, 1.5) })
            );
            s1.position.set(0, 4.4, 2.5);
            s1.lookAt(0, 0, 0);
            envScene.add(s1);
            const s2 = new THREE.Mesh(
              new THREE.PlaneGeometry(4.5, 1.2),
              new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 2.6, 1.3) })
            );
            s2.position.set(4.6, 0.2, 1.2);
            s2.lookAt(0, 0, 0);
            envScene.add(s2);
            envRT = pmrem.fromScene(envScene, 0.04);
            scene.environment = envRT.texture;
            disposeObject3D(envScene);
            pmrem.dispose();
          }

          const key = new THREE.DirectionalLight(0xfff4e0, tier === "high" ? 2.3 : 2.8);
          key.position.set(3.2, 4.5, 4.8);
          scene.add(key);
          const rim = new THREE.DirectionalLight(0x6bff8e, 1.8);
          rim.position.set(-4.2, 1.2, -3.5);
          scene.add(rim);
          const hemi = new THREE.HemisphereLight(0xeef8f2, 0x0c1711, 0.75);
          scene.add(hemi);

          const applyLightTheme = (mode: ThemeMode) => {
            renderer.toneMappingExposure = mode === "light" ? 1.12 : 0.92;
            hemi.intensity = mode === "light" ? 1.35 : 0.65;
          };
          applyLightTheme(readCurrentTheme());
          const onTheme = (e: Event) => {
            applyLightTheme((e as CustomEvent<ThemeMode>).detail === "light" ? "light" : "dark");
          };
          window.addEventListener(THEME_CHANGE_EVENT, onTheme);

          const stage = new THREE.Group();
          scene.add(stage);

          // Shared cached GLB — zero duplicate download or Draco decode
          const gltfScene = await loadCachedGlb("/models/capsule-hero.glb");
          if (disposed) {
            envRT?.dispose();
            renderer.dispose();
            return;
          }

          const capsulePivot = new THREE.Group();
          capsulePivot.rotation.z = -Math.PI * 0.5;
          stage.add(capsulePivot);

          const capGroup = new THREE.Group();
          const bodyGroup = new THREE.Group();
          capsulePivot.add(capGroup, bodyGroup);

          // Single-pass gold lacquer & translucent phosphor gelatin (NO transmission pass!)
          const goldCapMat = new THREE.MeshStandardMaterial({
            color: 0xd99a2b,
            emissive: 0x3a2206,
            emissiveIntensity: 0.16,
            metalness: 0.52,
            roughness: 0.18,
            envMapIntensity: 1.25,
          });
          const greenBodyMat = new THREE.MeshStandardMaterial({
            color: 0x3ce878,
            emissive: 0x0a6b28,
            emissiveIntensity: 0.36,
            metalness: 0.08,
            roughness: 0.12,
            envMapIntensity: 1.1,
            transparent: true,
            opacity: 0.56,
            depthWrite: false,
          });

          const meshes: import("three").Mesh[] = [];
          gltfScene.traverse((obj) => {
            if ((obj as import("three").Mesh).isMesh) meshes.push(obj as import("three").Mesh);
          });

          for (const mesh of meshes) {
            const n = mesh.name;
            if (n.includes("Cap_Amber")) {
              mesh.material = goldCapMat;
              capGroup.add(mesh);
            } else if (n.includes("Body_Green")) {
              mesh.material = greenBodyMat;
              bodyGroup.add(mesh);
            } else if (n.includes("Granules")) {
              bodyGroup.add(mesh);
            }
          }

          // Paracetamol molecule core (fast MeshStandardMaterial)
          const molGroup = new THREE.Group();
          stage.add(molGroup);
          const atomDefs = [
            { p: [0.0, 0.34, 0.0], c: 0x6bff8e, r: 0.085 },
            { p: [0.29, 0.17, 0.0], c: 0x6bff8e, r: 0.085 },
            { p: [0.29, -0.17, 0.0], c: 0x6bff8e, r: 0.085 },
            { p: [0.0, -0.34, 0.0], c: 0x6bff8e, r: 0.085 },
            { p: [-0.29, -0.17, 0.0], c: 0x6bff8e, r: 0.085 },
            { p: [-0.29, 0.17, 0.0], c: 0x6bff8e, r: 0.085 },
            { p: [0.0, 0.64, 0.05], c: 0xffb547, r: 0.095 },
            { p: [0.0, -0.64, -0.05], c: 0x4cc9ff, r: 0.09 },
            { p: [0.26, -0.82, 0.08], c: 0x6bff8e, r: 0.08 },
            { p: [0.54, -0.68, 0.02], c: 0xffb547, r: 0.095 },
          ];
          const atomMeshes: Array<{ mesh: import("three").Mesh; base: import("three").Vector3 }> = [];
          const sphereGeo = new THREE.SphereGeometry(1, 14, 12);
          const matCache = new Map<number, import("three").MeshStandardMaterial>();
          for (const a of atomDefs) {
            let mat = matCache.get(a.c);
            if (!mat) {
              mat = new THREE.MeshStandardMaterial({
                color: a.c,
                emissive: a.c,
                emissiveIntensity: 0.35,
                roughness: 0.2,
                metalness: 0.1,
              });
              matCache.set(a.c, mat);
            }
            const m = new THREE.Mesh(sphereGeo, mat);
            m.scale.setScalar(a.r);
            const base = new THREE.Vector3(a.p[0], a.p[1], a.p[2]);
            m.position.copy(base);
            molGroup.add(m);
            atomMeshes.push({ mesh: m, base });
          }

          const ringGeo = new THREE.TorusGeometry(1.48, 0.011, 10, 64);
          // Fade lower arc via vertex colors so the ring never fights bottom UI chrome
          const posAttr = ringGeo.attributes.position;
          const colors = new Float32Array(posAttr.count * 3);
          const cBright = new THREE.Color(0x6bff8e);
          const cDim = new THREE.Color(0x0b1a12);
          for (let i = 0; i < posAttr.count; i++) {
            const y = posAttr.getY(i);
            const tFade = Math.max(0, Math.min(1, (y + 1.1) / 2.2));
            const c = cDim.clone().lerp(cBright, tFade * tFade);
            colors[i * 3] = c.r;
            colors[i * 3 + 1] = c.g;
            colors[i * 3 + 2] = c.b;
          }
          ringGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
          const ring = new THREE.Mesh(
            ringGeo,
            new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.36 })
          );
          ring.rotation.x = Math.PI * 0.42;
          ring.position.y = 0.08;
          stage.add(ring);

          const onResize = () => {
            if (!container) return;
            const w = container.clientWidth || 460;
            const h = container.clientHeight || 380;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          };
          window.addEventListener("resize", onResize);

          let smoothP = progressRef.current;
          let lastTime = performance.now();
          let elapsed = 0;

          const dprGovernor = createAdaptiveDpr(renderer, initialDpr, () => {
            if (!disposed) {
              disposed = true;
              window.cancelAnimationFrame(rafId);
              setReady3d(false);
            }
          });

          const tick = (now: number) => {
            if (disposed || !isActive) {
              rafId = 0;
              return;
            }
            rafId = window.requestAnimationFrame(tick);

            const dtMs = Math.min(100, now - lastTime);
            lastTime = now;
            dprGovernor.sample(dtMs);
            const delta = dtMs / 1000;
            elapsed += delta;
            const t = elapsed;

            const diff = progressRef.current - smoothP;
            smoothP = Math.abs(diff) > 0.35 ? progressRef.current : smoothP + diff * (1 - Math.exp(-delta * 10));

            const splitFactor = Math.max(0, Math.min(1, (smoothP - 0.22) / 0.36));
            const expandFactor = Math.max(0, Math.min(1, (smoothP - 0.50) / 0.32));

            stage.rotation.y = smoothP * Math.PI * 1.35 + Math.sin(t * 0.5) * 0.08;
            stage.rotation.x = 0.14 + Math.sin(smoothP * Math.PI) * 0.18;

            capGroup.position.y = splitFactor * 0.92;
            bodyGroup.position.y = -splitFactor * 0.92;

            const molScale = 0.18 + splitFactor * 0.92 + expandFactor * 0.18;
            molGroup.scale.setScalar(molScale);
            molGroup.rotation.y = t * 0.8 + smoothP * 2.4;
            molGroup.rotation.z = Math.sin(t * 0.6) * 0.25;
            const spread = 1 + expandFactor * 0.42;
            for (const item of atomMeshes) {
              item.mesh.position.copy(item.base).multiplyScalar(spread);
            }

            ring.rotation.z = t * 0.25 + smoothP * 1.8;
            ring.scale.setScalar(0.85 + splitFactor * 0.28);

            renderer.render(scene, camera);
          };

          renderer.render(scene, camera);
          setReady3d(true);

          const unregister = registerManagedScene(container, (active) => {
            isActive = active;
            if (active && !disposed && !rafId) {
              lastTime = performance.now();
              rafId = window.requestAnimationFrame(tick);
            } else if (!active && rafId) {
              window.cancelAnimationFrame(rafId);
              rafId = 0;
            }
          });

          cleanups.push(() => {
            unregister();
            if (rafId) window.cancelAnimationFrame(rafId);
            window.removeEventListener("resize", onResize);
            window.removeEventListener(THEME_CHANGE_EVENT, onTheme);
            envRT?.dispose();
            disposeObject3D(scene);
            renderer.dispose();
          });
        })
        .catch(() => {});
    };

    // Defer creating this WebGL context until the user scrolls near the scroll-story section
    let bootObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      bootObserver = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            bootObserver?.disconnect();
            boot();
          }
        },
        { rootMargin: "240px 0px" }
      );
      bootObserver.observe(section);
    } else {
      boot();
    }

    return () => {
      disposed = true;
      bootObserver?.disconnect();
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="scroll-story"
      aria-label="Interactive capsule price dissection"
      className={"relative border-b border-[var(--border-hairline)] " + (reduced ? "py-10" : "min-h-[210vh] sm:min-h-[240vh]")}
    >
      <div className={reduced ? "mx-auto w-full max-w-6xl px-4 sm:px-6" : "sticky top-14 mx-auto flex min-h-[calc(100vh-3.5rem)] w-full max-w-6xl flex-col justify-center px-4 py-6 sm:px-6"}>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--phosphor)]">
              Scroll Dissection · Specimen 01 / Dolo 650
            </div>
            <h2 className="font-display mt-1 text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] sm:text-4xl">
              {showVerdict ? "Same salt. 59% less." : "Inside a ₹2.28 tablet"}
            </h2>
          </div>
          {!reduced && (
            <div className="font-mono-tech flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              <span>SCROLL PROGRESS</span>
              <div className="h-1.5 w-24 overflow-hidden bg-[var(--bg-panel)]">
                <div
                  ref={progressBarRef}
                  className="h-full w-full origin-left bg-[var(--phosphor)] will-change-transform"
                  style={{ transform: "scaleX(0)" }}
                />
              </div>
              <span ref={progressPctRef} className="tabular-nums text-[var(--phosphor)]">0%</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
          {/* 3D Scroll-Driven Stage */}
          <div className="reticle-box relative overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface)] lg:col-span-7">
            <div className="stage-radial relative h-[300px] w-full sm:h-[400px]">
              {!ready3d && (
                <div className="flex h-full w-full items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/capsule-poster.webp"
                    alt="Split pharmaceutical capsule showing Paracetamol molecule"
                    width={640}
                    height={640}
                    className="h-[84%] w-[84%] object-contain"
                  />
                </div>
              )}
              <div ref={hostRef} className="absolute inset-0" aria-hidden="true" />

            </div>

            {/* Price comparison row directly below the 3D stage — zero overlap with capsule or orbital ring */}
            <div
              className={"grid grid-cols-2 gap-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-panel-deep)] px-3 py-2.5 transition-opacity duration-300 sm:px-4 " + (showPrices ? "opacity-100" : "opacity-55")}
            >
              <div className="border border-[var(--thermal)]/45 bg-[var(--bg-surface)] px-3 py-2">
                <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[var(--thermal)]">
                  BRANDED · DOLO 650
                </div>
                <div className="font-mono-tech mt-0.5 text-base font-bold tabular-nums text-[var(--ink-primary)] sm:text-xl">
                  ₹2.28<span className="text-[11px] font-normal text-[var(--ink-secondary)]">/tab</span>
                </div>
              </div>
              <div className="border border-[var(--phosphor)]/50 bg-[var(--bg-surface)] px-3 py-2 text-right">
                <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[var(--phosphor)]">
                  JAN AUSHADHI #511
                </div>
                <div className="font-mono-tech mt-0.5 text-base font-bold tabular-nums text-[var(--phosphor)] sm:text-xl">
                  ₹0.94<span className="text-[11px] font-normal text-[var(--ink-secondary)]">/tab</span>
                </div>
              </div>
            </div>

            {/* Verdict banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-panel)] px-4 py-3">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono-tech text-lg font-bold tabular-nums text-[var(--phosphor)] sm:text-xl">
                  SAME SALT · 59% LESS
                </span>
                <span className="font-mono-tech hidden text-[10px] uppercase tracking-wider text-[var(--ink-muted)] sm:inline">
                  PARACETAMOL 650 MG · IR
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  href="/medicine/dolo-650-tablet"
                  className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-primary)] underline decoration-[var(--phosphor)] underline-offset-4 hover:text-[var(--phosphor)]"
                >
                  Full breakdown →
                </Link>
              </div>
            </div>
          </div>

          {/* 4-Step Story Beats */}
          <div className="flex flex-col gap-2.5 lg:col-span-5">
            {STEPS.map((s, idx) => {
              const isActive = reduced || idx === stageIdx;
              return (
                <div
                  key={s.id}
                  className={"border px-4 py-3.5 transition-all duration-300 " + (isActive ? "border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-panel)]" : "border-[var(--border-hairline)] bg-[var(--bg-panel)]/70 opacity-65")}
                >
                  <div className="font-mono-tech flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.15em]">
                    <span className={s.accent === "thermal" ? "text-[var(--thermal)]" : "text-[var(--phosphor)]"}>
                      {s.id} // {s.tag}
                    </span>
                    {isActive && !reduced && (
                      <span className="text-[var(--phosphor)]">ACTIVE</span>
                    )}
                  </div>
                  <h3 className="font-display mt-1 text-base font-bold text-[var(--ink-primary)]">
                    {s.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {s.body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

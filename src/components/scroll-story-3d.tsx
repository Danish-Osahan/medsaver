"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { readCurrentTheme, THEME_CHANGE_EVENT, type ThemeMode } from "@/lib/theme";

function canRun3D(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 2) {
    return false;
  }
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

const STEPS = [
  {
    id: "01",
    tag: "BRANDED SHELL",
    title: "Dolo 650 Tablet",
    body: "You pay ₹2.28 per tablet at retail MRP for Paracetamol 650 mg — packaging, brand recall, and distribution margin.",
    accent: "thermal" as const,
  },
  {
    id: "02",
    tag: "OPTICAL SPLIT",
    title: "Same active molecule",
    body: "Crack the shell open: inside is C₈H₉NO₂ (Paracetamol 650 mg), immediate release. Identical chemical structure and strength.",
    accent: "phosphor" as const,
  },
  {
    id: "03",
    tag: "PRICE DISSECTION",
    title: "₹2.28 vs ₹0.94 per tablet",
    body: "PMBJP Jan Aushadhi generic #511 carries the exact same 650 mg salt at ₹0.94/tab (₹14.07 for 15 tablets).",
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
  const progressRef = useRef(0);
  const [progress, setProgress] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [ready3d, setReady3d] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduced(rm);
    if (rm) return;

    const updateProgress = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const p = Math.max(0, Math.min(1, -rect.top / scrollable));
      progressRef.current = p;
      setProgress(p);
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, []);

  useEffect(() => {
    const container = hostRef.current;
    if (!container || !canRun3D()) return;

    let disposed = false;
    let rafId = 0;
    const cleanups: Array<() => void> = [];

    const boot = () => {
      Promise.all([
        import("three"),
        import("three/examples/jsm/loaders/GLTFLoader.js"),
        import("three/examples/jsm/loaders/DRACOLoader.js"),
      ])
        .then(async ([THREE, { GLTFLoader }, { DRACOLoader }]) => {
          if (disposed || !container) return;

          const width = container.clientWidth || 460;
          const height = container.clientHeight || 380;
          const isMobile = window.innerWidth < 640;

          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(31, width / height, 0.1, 100);
          camera.position.set(0, 0.06, isMobile ? 6.5 : 5.6);

          const renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
          });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
          renderer.setSize(width, height);
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.outputColorSpace = THREE.SRGBColorSpace;
          container.innerHTML = "";
          container.appendChild(renderer.domElement);
          renderer.domElement.style.display = "block";
          renderer.domElement.style.width = "100%";
          renderer.domElement.style.height = "100%";

          // Studio environment reflection
          const pmrem = new THREE.PMREMGenerator(renderer);
          const envScene = new THREE.Scene();
          envScene.background = new THREE.Color(0x0c1310);
          const stripGeo = new THREE.PlaneGeometry(6.2, 0.9);
          const s1 = new THREE.Mesh(stripGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.2, 1.5) }));
          s1.position.set(0, 4.4, 2.5);
          s1.lookAt(0, 0, 0);
          envScene.add(s1);
          const s2 = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 2.6, 1.3) }));
          s2.position.set(4.6, 0.2, 1.2);
          s2.lookAt(0, 0, 0);
          envScene.add(s2);
          const envRT = pmrem.fromScene(envScene, 0.04);
          scene.environment = envRT.texture;

          const key = new THREE.DirectionalLight(0xfff1dc, 2.2);
          key.position.set(3.2, 4.6, 4.0);
          scene.add(key);
          const rim = new THREE.DirectionalLight(0x6bff8e, 1.4);
          rim.position.set(-3.4, -1.8, -3.2);
          scene.add(rim);
          const hemi = new THREE.HemisphereLight(0xdff5e6, 0x101c15, 0.65);
          scene.add(hemi);

          const applyLightTheme = (mode: ThemeMode) => {
            if (mode === "light") {
              renderer.toneMappingExposure = 1.05;
              hemi.intensity = 1.25;
              key.intensity = 2.4;
              rim.intensity = 1.1;
            } else {
              renderer.toneMappingExposure = 0.85;
              hemi.intensity = 0.55;
              key.intensity = 2.1;
              rim.intensity = 1.4;
            }
          };
          applyLightTheme(readCurrentTheme());
          const onTheme = (e: Event) => {
            applyLightTheme((e as CustomEvent<ThemeMode>).detail === "light" ? "light" : "dark");
          };
          window.addEventListener(THEME_CHANGE_EVENT, onTheme);

          const stage = new THREE.Group();
          scene.add(stage);

          const dracoLoader = new DRACOLoader();
          dracoLoader.setDecoderPath("/draco/");
          const gltfLoader = new GLTFLoader();
          gltfLoader.setDRACOLoader(dracoLoader);
          const gltf = await gltfLoader.loadAsync("/models/capsule-hero.glb");
          if (disposed) {
            dracoLoader.dispose();
            renderer.dispose();
            return;
          }

          const capsulePivot = new THREE.Group();
          capsulePivot.rotation.z = -Math.PI * 0.5;
          stage.add(capsulePivot);

          const capGroup = new THREE.Group();
          const bodyGroup = new THREE.Group();
          capsulePivot.add(capGroup, bodyGroup);

          const goldCapMat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(0xd99a2b),
            metalness: 0.24,
            roughness: 0.10,
            clearcoat: 1.0,
            clearcoatRoughness: 0.04,
            envMapIntensity: 1.25,
          });
          const greenBodyMat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(0x3ce878),
            metalness: 0.0,
            roughness: 0.07,
            transmission: 0.80,
            thickness: 0.34,
            ior: 1.50,
            attenuationColor: new THREE.Color(0x16a84a),
            attenuationDistance: 1.4,
            clearcoat: 1.0,
            clearcoatRoughness: 0.03,
          });

          const meshes: import("three").Object3D[] = [];
          gltf.scene.traverse((obj) => {
            if ((obj as import("three").Mesh).isMesh) meshes.push(obj);
          });

          for (const obj of meshes) {
            const mesh = obj as import("three").Mesh;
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

          // Paracetamol molecule core whose atoms separate smoothly in Stage 3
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
          const sphereGeo = new THREE.SphereGeometry(1, 20, 16);
          for (const a of atomDefs) {
            const m = new THREE.Mesh(
              sphereGeo,
              new THREE.MeshPhysicalMaterial({
                color: a.c,
                emissive: a.c,
                emissiveIntensity: 0.35,
                roughness: 0.18,
                clearcoat: 0.9,
              })
            );
            m.scale.setScalar(a.r);
            const base = new THREE.Vector3(a.p[0], a.p[1], a.p[2]);
            m.position.copy(base);
            molGroup.add(m);
            atomMeshes.push({ mesh: m, base });
          }

          // Orbital spectrometer ring
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(1.75, 0.012, 12, 96),
            new THREE.MeshBasicMaterial({ color: 0x6bff8e, transparent: true, opacity: 0.32 })
          );
          ring.rotation.x = Math.PI * 0.42;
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

          const clock = new THREE.Clock();
          let smoothP = progressRef.current;

          const tick = () => {
            if (disposed) return;
            rafId = window.requestAnimationFrame(tick);
            const delta = Math.min(0.25, clock.getDelta());
            const t = clock.elapsedTime;
            const diff = progressRef.current - smoothP;
            smoothP = Math.abs(diff) > 0.35 ? progressRef.current : smoothP + diff * (1 - Math.exp(-delta * 10));

            // Stage 1 (0..0.3): rotate capsule 180 deg while sealed
            // Stage 2 (0.25..0.6): split halves apart
            // Stage 3 (0.52..0.85): molecule expands & separates
            const splitFactor = Math.max(0, Math.min(1, (smoothP - 0.22) / 0.36));
            const expandFactor = Math.max(0, Math.min(1, (smoothP - 0.50) / 0.32));

            stage.rotation.y = smoothP * Math.PI * 1.35 + Math.sin(t * 0.5) * 0.08;
            stage.rotation.x = 0.14 + Math.sin(smoothP * Math.PI) * 0.18;

            // Capsule halves glide apart along local Y (which is world X after -90deg Z rotation)
            capGroup.position.y = splitFactor * 0.92;
            bodyGroup.position.y = -splitFactor * 0.92;

            // Molecule reveals and separates cleanly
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
          tick();
          setReady3d(true);

          cleanups.push(() => {
            window.cancelAnimationFrame(rafId);
            window.removeEventListener("resize", onResize);
            window.removeEventListener(THEME_CHANGE_EVENT, onTheme);
            dracoLoader.dispose();
            envRT.dispose();
            pmrem.dispose();
            renderer.dispose();
          });
        })
        .catch(() => {});
    };

    const timer = window.setTimeout(boot, 180);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      cleanups.forEach((fn) => fn());
    };
  }, []);

  const activeIdx = Math.min(3, Math.floor(progress * 4));
  const showPrices = reduced || progress >= 0.52;
  const showVerdict = reduced || progress >= 0.78;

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
                  className="h-full bg-[var(--phosphor)] transition-[width] duration-75"
                  style={{ width: Math.round(progress * 100) + "%" }}
                />
              </div>
              <span className="tabular-nums text-[var(--phosphor)]">{Math.round(progress * 100)}%</span>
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

              {/* Price cards drop in during Stage 3 & 4 */}
              <div
                className={"pointer-events-none absolute inset-x-3 bottom-3 grid grid-cols-2 gap-2.5 transition-all duration-500 sm:inset-x-4 sm:bottom-4 " + (showPrices ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0")}
              >
                <div className="border border-[var(--thermal)]/50 bg-[var(--bg-surface)]/92 px-3 py-2 backdrop-blur-xs">
                  <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[var(--thermal)]">
                    BRANDED · DOLO 650
                  </div>
                  <div className="font-mono-tech mt-0.5 text-lg font-bold tabular-nums text-[var(--ink-primary)] sm:text-xl">
                    ₹2.28<span className="text-[11px] font-normal text-[var(--ink-secondary)]">/tab</span>
                  </div>
                </div>
                <div className="border border-[var(--phosphor)]/55 bg-[var(--bg-surface)]/92 px-3 py-2 text-right backdrop-blur-xs">
                  <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[var(--phosphor)]">
                    JAN AUSHADHI #511
                  </div>
                  <div className="font-mono-tech mt-0.5 text-lg font-bold tabular-nums text-[var(--phosphor)] sm:text-xl">
                    ₹0.94<span className="text-[11px] font-normal text-[var(--ink-secondary)]">/tab</span>
                  </div>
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
              const isActive = reduced || idx === activeIdx;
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
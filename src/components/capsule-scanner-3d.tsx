"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { readCurrentTheme, THEME_CHANGE_EVENT, type ThemeMode } from "@/lib/theme";
import { playSfx } from "@/lib/sound";
import {
  createAdaptiveDpr,
  disposeObject3D,
  getInitialDpr,
  getQualityTier,
  loadCachedGlb,
  registerManagedScene,
} from "@/lib/perf-3d";

/** Real Blender Cycles beauty render fallback for SSR, reduced-motion, or low-end devices. */
function StaticCapsulePoster({ split }: { split: boolean }) {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden stage-radial">
      <svg
        viewBox="0 0 360 360"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
        aria-hidden="true"
      >
        <circle
          cx="180"
          cy="180"
          r="146"
          fill="none"
          stroke="#6bff8e"
          strokeOpacity="0.22"
          strokeDasharray="3 7"
        />
        <circle
          cx="180"
          cy="180"
          r="112"
          fill="none"
          stroke="#6bff8e"
          strokeOpacity="0.14"
        />
      </svg>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/capsule-poster.webp"
        alt="3D split pharmaceutical capsule revealing Paracetamol molecule"
        width={640}
        height={640}
        decoding="async"
        className={`relative z-10 h-[88%] w-[88%] object-contain mix-blend-lighten transition-transform duration-700 ${
          split ? "scale-100" : "scale-95"
        }`}
      />
    </div>
  );
}

export default function CapsuleScanner3D() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(true);
  const splitRef = useRef(true);
  const [ready3d, setReady3d] = useState(false);

  useEffect(() => {
    splitRef.current = split;
  }, [split]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;
    const tier = getQualityTier();
    if (tier === "static") return;

    let disposed = false;
    let rafId = 0;
    let isActive = false;
    const cleanupFns: Array<() => void> = [];

    const startTimer = window.setTimeout(() => {
      import("three")
        .then(async (THREE) => {
          if (disposed || !container) return;

          const width = container.clientWidth || 420;
          const height = container.clientHeight || 380;
          const isMobile = window.innerWidth < 640;

          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
          camera.position.set(0, 0.08, isMobile ? 6.4 : 5.75);

          const initialDpr = getInitialDpr(tier);
          const renderer = new THREE.WebGLRenderer({
            antialias: tier === "high",
            alpha: true,
            powerPreference: "default",
          });
          renderer.setPixelRatio(initialDpr);
          renderer.setSize(width, height);
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 0.86;
          renderer.outputColorSpace = THREE.SRGBColorSpace;
          container.innerHTML = "";
          container.appendChild(renderer.domElement);
          renderer.domElement.style.display = "block";
          renderer.domElement.style.width = "100%";
          renderer.domElement.style.height = "100%";

          // Studio softbox PMREM environment on high tier; fast directional rig on low tier
          let envRT: import("three").WebGLRenderTarget | null = null;
          if (tier === "high") {
            const pmrem = new THREE.PMREMGenerator(renderer);
            const studioEnv = new THREE.Scene();
            studioEnv.background = new THREE.Color(0x0b120e);
            const addPanel = (color: number, intensity: number, w: number, h: number, pos: [number, number, number]) => {
              const m = new THREE.Mesh(
                new THREE.PlaneGeometry(w, h),
                new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
              );
              m.position.set(...pos);
              m.lookAt(0, 0, 0);
              studioEnv.add(m);
            };
            addPanel(0xffedcc, 7.5, 0.8, 9, [3.2, 3, 6.5]);
            addPanel(0xffffff, 2.8, 0.35, 9, [-3, 4, 6]);
            addPanel(0xffb547, 4.8, 1.6, 8, [-6, 2, -3]);
            addPanel(0x6bff8e, 0.9, 2.0, 8, [6, -4, -5]);
            addPanel(0xfff1dc, 3.0, 10, 10, [0, 8, 0]);
            addPanel(0xffdca0, 1.3, 12, 12, [0, 1, 9]);
            envRT = pmrem.fromScene(studioEnv, 0.03);
            scene.environment = envRT.texture;
            disposeObject3D(studioEnv);
            pmrem.dispose();
          }

          // Key + dual rim lighting rig
          const keyLight = new THREE.DirectionalLight(0xfffcf5, tier === "high" ? 1.2 : 2.6);
          keyLight.position.set(3.2, 4.2, 4.5);
          scene.add(keyLight);

          const amberRim = new THREE.DirectionalLight(0xffa024, tier === "high" ? 1.9 : 2.4);
          amberRim.position.set(-4.0, 2.6, -2.2);
          scene.add(amberRim);

          const greenRim = new THREE.DirectionalLight(0x2ef56d, tier === "high" ? 1.9 : 2.2);
          greenRim.position.set(4.0, -2.4, -2.0);
          scene.add(greenRim);

          const coreGlow = new THREE.PointLight(0x6bff8e, 2.2, 5.5, 1.8);
          coreGlow.position.set(0, 0.05, 0.35);
          scene.add(coreGlow);

          const hemiFill = new THREE.HemisphereLight(0xeef8f2, 0x0c1711, 0.35);
          scene.add(hemiFill);

          const applyLightTheme = (mode: ThemeMode) => {
            renderer.toneMappingExposure = mode === "light" ? 1.08 : 0.86;
            hemiFill.intensity = mode === "light" ? 1.25 : tier === "high" ? 0.35 : 0.85;
          };
          applyLightTheme(readCurrentTheme());
          const onTheme = (e: Event) => {
            applyLightTheme((e as CustomEvent<ThemeMode>).detail === "light" ? "light" : "dark");
          };
          window.addEventListener(THEME_CHANGE_EVENT, onTheme);

          const root = new THREE.Group();
          scene.add(root);

          // Calibration rings
          const outerRing = new THREE.Mesh(
            new THREE.RingGeometry(1.42, 1.44, 64),
            new THREE.MeshBasicMaterial({ color: 0x6bff8e, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
          );
          outerRing.position.z = -0.85;
          scene.add(outerRing);

          const innerRing = new THREE.Mesh(
            new THREE.RingGeometry(1.08, 1.095, 48),
            new THREE.MeshBasicMaterial({ color: 0xffb547, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
          );
          innerRing.position.z = -0.85;
          scene.add(innerRing);

          const capGroup = new THREE.Group();
          const bodyGroup = new THREE.Group();
          const propsGroup = new THREE.Group();
          root.add(capGroup, bodyGroup);
          scene.add(propsGroup);

          // Paracetamol molecule (fast MeshStandardMaterial instead of MeshPhysicalMaterial)
          const moleculeGroup = new THREE.Group();
          root.add(moleculeGroup);

          const molScale = 0.21;
          const atomDefs: Array<[number, number, number, "C" | "O" | "N"]> = [
            [0.0, 0.85, 0.0, "C"],
            [0.74, 0.42, 0.0, "C"],
            [0.74, -0.42, 0.0, "C"],
            [0.0, -0.85, 0.0, "C"],
            [-0.74, -0.42, 0.0, "C"],
            [-0.74, 0.42, 0.0, "C"],
            [0.0, 1.66, 0.0, "O"],
            [0.0, -1.66, 0.0, "N"],
            [0.74, -2.14, 0.24, "C"],
            [1.42, -1.76, 0.44, "O"],
            [0.72, -2.96, 0.30, "C"],
          ];
          const bondDefs: Array<[number, number]> = [
            [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0],
            [0, 6], [3, 7], [7, 8], [8, 9], [8, 10],
          ];

          const atomGeo = new THREE.SphereGeometry(1, 14, 12);
          const matCarbon = new THREE.MeshStandardMaterial({
            color: 0xdff7e8,
            roughness: 0.22,
            metalness: 0.15,
            emissive: 0x26b858,
            emissiveIntensity: 0.4,
          });
          const matOxygen = new THREE.MeshStandardMaterial({
            color: 0xffc66d,
            roughness: 0.18,
            metalness: 0.1,
            emissive: 0xff9f24,
            emissiveIntensity: 0.72,
          });
          const matNitrogen = new THREE.MeshStandardMaterial({
            color: 0x6bff8e,
            roughness: 0.18,
            metalness: 0.1,
            emissive: 0x2ef06d,
            emissiveIntensity: 0.78,
          });
          const matBond = new THREE.MeshStandardMaterial({
            color: 0x8ef5ad,
            roughness: 0.28,
            metalness: 0.15,
            emissive: 0x27b056,
            emissiveIntensity: 0.4,
          });

          const atomPts = atomDefs.map(([x, y, z]) => new THREE.Vector3(x * molScale, y * molScale + 0.14, z * molScale));
          atomDefs.forEach(([, , , elem], i) => {
            const m = new THREE.Mesh(atomGeo, elem === "O" ? matOxygen : elem === "N" ? matNitrogen : matCarbon);
            m.scale.setScalar(elem === "C" ? 0.058 : 0.072);
            m.position.copy(atomPts[i]);
            moleculeGroup.add(m);
          });

          const upAxis = new THREE.Vector3(0, 1, 0);
          bondDefs.forEach(([a, b]) => {
            const p0 = atomPts[a];
            const p1 = atomPts[b];
            const diff = new THREE.Vector3().subVectors(p1, p0);
            const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, diff.length(), 8), matBond);
            cyl.position.copy(p0).addScaledVector(diff, 0.5);
            cyl.quaternion.setFromUnitVectors(upAxis, diff.clone().normalize());
            moleculeGroup.add(cyl);
          });

          // Load shared cached GLB (only downloaded & Draco-decoded once across Hero + ScrollStory)
          const [capsuleScene, propsScene] = await Promise.all([
            loadCachedGlb("/models/capsule-hero.glb"),
            tier === "high" ? loadCachedGlb("/models/pharma-props.glb").catch(() => null) : Promise.resolve(null),
          ]);
          if (disposed) {
            envRT?.dispose();
            renderer.dispose();
            return;
          }

          // Single-pass gold lacquer cap & translucent phosphor gelatin body (NO double-pass transmission!)
          const goldCapMat = new THREE.MeshStandardMaterial({
            color: 0xd99a2b,
            emissive: 0x3a2206,
            emissiveIntensity: 0.18,
            roughness: 0.18,
            metalness: 0.56,
            envMapIntensity: 1.25,
          });
          const greenBodyMat = new THREE.MeshStandardMaterial({
            color: 0x3ce878,
            emissive: 0x0a6b28,
            emissiveIntensity: 0.36,
            roughness: 0.12,
            metalness: 0.08,
            envMapIntensity: 1.1,
            transparent: true,
            opacity: 0.58,
            depthWrite: false,
          });

          capsuleScene.traverse((obj) => {
            const mesh = obj as InstanceType<typeof THREE.Mesh>;
            if (!mesh.isMesh) return;
            if (mesh.name.includes("Cap_Amber")) {
              mesh.material = goldCapMat;
            } else if (mesh.name.includes("Body_Green")) {
              mesh.material = greenBodyMat;
            } else if (mesh.name.startsWith("SM_Granules_")) {
              const oldMat = mesh.material as InstanceType<typeof THREE.MeshStandardMaterial>;
              const cloned = oldMat.clone();
              cloned.envMapIntensity = 1.4;
              cloned.color.multiplyScalar(1.12);
              mesh.material = cloned;
            }
          });

          [...capsuleScene.children].forEach((child) => {
            if (child.name.includes("Cap_Amber")) {
              capGroup.add(child);
            } else {
              bodyGroup.add(child);
            }
          });

          let tabRound: InstanceType<typeof THREE.Object3D> | null = null;
          let tabCaplet: InstanceType<typeof THREE.Object3D> | null = null;
          if (propsScene) {
            propsScene.traverse((obj) => {
              if (obj.name === "SM_Tablet_Round") tabRound = obj;
              if (obj.name === "SM_Tablet_Caplet") tabCaplet = obj;
            });
            if (tabRound) {
              const tr = tabRound as InstanceType<typeof THREE.Object3D>;
              tr.position.set(-1.95, 1.08, -1.1);
              tr.scale.setScalar(0.55);
              tr.rotation.set(0.75, 0.35, -0.4);
              propsGroup.add(tr);
            }
            if (tabCaplet) {
              const tc = tabCaplet as InstanceType<typeof THREE.Object3D>;
              tc.position.set(1.85, -0.96, -1.0);
              tc.scale.setScalar(0.52);
              tc.rotation.set(0.65, -0.45, 0.55);
              propsGroup.add(tc);
            }
          }

          root.rotation.z = -Math.PI * 0.5;
          root.rotation.x = 0.14;

          // Pointer drag + scroll parallax
          let isDragging = false;
          let prevX = 0;
          let prevY = 0;
          let targetRotY = -0.35;
          let targetRotX = 0.14;
          let curRotY = -0.35;
          let curRotX = 0.14;
          let scrollBias = 0;

          const onPointerDown = (e: PointerEvent) => {
            isDragging = true;
            prevX = e.clientX;
            prevY = e.clientY;
            renderer.domElement.setPointerCapture(e.pointerId);
          };
          const onPointerMove = (e: PointerEvent) => {
            if (!isDragging) return;
            targetRotY += (e.clientX - prevX) * 0.0085;
            targetRotX = Math.max(-0.55, Math.min(0.65, targetRotX + (e.clientY - prevY) * 0.006));
            prevX = e.clientX;
            prevY = e.clientY;
          };
          const onPointerUp = () => {
            isDragging = false;
          };
          const onScroll = () => {
            scrollBias = Math.min(1, Math.max(0, window.scrollY / 520));
          };
          const onResize = () => {
            if (!container) return;
            const w = container.clientWidth || 420;
            const h = container.clientHeight || 380;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          };

          renderer.domElement.addEventListener("pointerdown", onPointerDown);
          renderer.domElement.addEventListener("pointermove", onPointerMove);
          renderer.domElement.addEventListener("pointerup", onPointerUp);
          renderer.domElement.addEventListener("pointercancel", onPointerUp);
          window.addEventListener("scroll", onScroll, { passive: true });
          window.addEventListener("resize", onResize);

          let splitAmount = 1.0;
          let lastTime = performance.now();
          let elapsed = 0;

          const dprGovernor = createAdaptiveDpr(renderer, initialDpr, () => {
            // Auto-fallback to Blender Cycles static poster if GPU still stalls
            if (!disposed) {
              disposed = true;
              window.cancelAnimationFrame(rafId);
              setReady3d(false);
            }
          });

          const renderFrame = (now: number) => {
            if (disposed || !isActive) {
              rafId = 0;
              return;
            }
            rafId = window.requestAnimationFrame(renderFrame);

            const dtMs = Math.min(100, now - lastTime);
            lastTime = now;
            dprGovernor.sample(dtMs);
            elapsed += dtMs / 1000;
            const t = elapsed;

            const desiredSplit = splitRef.current ? 1.0 : 0.0;
            splitAmount += (desiredSplit - splitAmount) * 0.09;

            if (!isDragging) {
              targetRotY += 0.0028;
            }
            curRotY += (targetRotY - curRotY) * 0.08;
            curRotX += (targetRotX - curRotX) * 0.08;

            root.rotation.y = curRotY;
            root.rotation.x = curRotX + Math.sin(t * 0.85) * 0.035;
            root.position.y = Math.sin(t * 1.15) * 0.055;

            const effectiveSplit = splitAmount * (1 + scrollBias * 0.25);
            const sep = 0.62 * effectiveSplit;
            capGroup.position.y = sep;
            bodyGroup.position.y = -sep;
            capGroup.rotation.x = effectiveSplit * 0.06;
            bodyGroup.rotation.x = -effectiveSplit * 0.06;

            const molVis = Math.max(0.001, splitAmount);
            moleculeGroup.scale.setScalar(0.35 + molVis * 0.65);
            moleculeGroup.rotation.y = 0.25 - t * 0.28 + (1 - splitAmount) * 1.4;
            moleculeGroup.rotation.z = Math.sin(t * 0.8) * 0.12;
            moleculeGroup.visible = splitAmount > 0.06;
            coreGlow.intensity = 0.6 + splitAmount * 2.0;

            if (tabRound) {
              const tr = tabRound as InstanceType<typeof THREE.Object3D>;
              tr.rotation.y = 0.35 + t * 0.28 + curRotY * 0.15;
              tr.position.y = 1.08 + Math.sin(t * 0.9) * 0.07;
            }
            if (tabCaplet) {
              const tc = tabCaplet as InstanceType<typeof THREE.Object3D>;
              tc.rotation.x = 0.65 + t * 0.22;
              tc.rotation.z = 0.55 + Math.cos(t * 0.7) * 0.15;
              tc.position.y = -0.96 + Math.cos(t * 0.85) * 0.07;
            }

            outerRing.rotation.z = t * 0.06;
            innerRing.rotation.z = -t * 0.09;

            renderer.render(scene, camera);
          };

          // Render initial frame immediately, then let scene coordinator control rAF
          renderer.render(scene, camera);
          setReady3d(true);

          const unregister = registerManagedScene(container, (active) => {
            isActive = active;
            if (active && !disposed && !rafId) {
              lastTime = performance.now();
              rafId = window.requestAnimationFrame(renderFrame);
            } else if (!active && rafId) {
              window.cancelAnimationFrame(rafId);
              rafId = 0;
            }
          });

          cleanupFns.push(() => {
            unregister();
            if (rafId) window.cancelAnimationFrame(rafId);
            renderer.domElement.removeEventListener("pointerdown", onPointerDown);
            renderer.domElement.removeEventListener("pointermove", onPointerMove);
            renderer.domElement.removeEventListener("pointerup", onPointerUp);
            renderer.domElement.removeEventListener("pointercancel", onPointerUp);
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onResize);
            window.removeEventListener(THEME_CHANGE_EVENT, onTheme);
            envRT?.dispose();
            disposeObject3D(scene);
            renderer.dispose();
          });
        })
        .catch(() => {
          // Gracefully remain on the Blender Cycles poster fallback
        });
    }, 60);

    return () => {
      disposed = true;
      window.clearTimeout(startTimer);
      cleanupFns.forEach((fn) => fn());
    };
  }, []);

  return (
    <div className="reticle-box relative overflow-hidden border border-[#6bff8e]/25 bg-[#070b09]">
      {/* Top optical telemetry bar */}
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#6bff8e] shadow-[0_0_8px_#6bff8e]" />
          <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-secondary)]">
            3D SPECTROSCOPY · PARACETAMOL 650MG
          </span>
        </div>
        <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--phosphor)]">
          PMBJP #511
        </span>
      </div>

      {/* 3D Canvas Stage */}
      <div className="relative h-[320px] w-full sm:h-[380px]">
        <div
          className={`absolute inset-0 transition-opacity duration-500 ${
            ready3d ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          <StaticCapsulePoster split={split} />
        </div>

        <div
          ref={hostRef}
          className="relative h-full w-full cursor-grab active:cursor-grabbing"
          aria-label="Interactive 3D Blender-modeled split capsule comparing branded Dolo 650 against Jan Aushadhi generic Paracetamol 650mg"
        />

      </div>

      {/* Dedicated price comparison row below the 3D stage — zero overlap with capsule or rings */}
      <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-panel-deep)] px-3 py-2">
        <div className="border border-[#ffb547]/40 bg-[var(--bg-surface)] px-2.5 py-1.5">
          <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[var(--thermal)]">
            BRANDED · DOLO 650
          </div>
          <div className="font-mono-tech text-sm font-bold tabular-nums text-[var(--ink-primary)]">
            ₹2.28<span className="text-[10px] font-normal text-[var(--ink-secondary)]">/tab</span>
          </div>
        </div>

        <div className="border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-right">
          <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[var(--phosphor)]">
            JAN AUSHADHI #511
          </div>
          <div className="font-mono-tech text-sm font-bold tabular-nums text-[var(--phosphor)]">
            ₹0.94<span className="text-[10px] font-normal text-[var(--ink-secondary)]">/tab</span>
          </div>
        </div>
      </div>

      {/* Bottom control & readout bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-panel)] px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="font-mono-tech text-xl font-bold tabular-nums text-[var(--phosphor)]">
            59% LOWER
          </span>
          <span className="font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
            SAME MOLECULE
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { playSfx("toggle"); setSplit((s) => !s); }}
            className="font-mono-tech border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--phosphor)] transition hover:bg-[var(--phosphor)] hover:text-[var(--phosphor-ink)]"
          >
            {split ? "Seal Capsule" : "Split Capsule"}
          </button>
          <Link
            href="/medicine/dolo-650-tablet"
            className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-primary)] underline decoration-[var(--phosphor)] underline-offset-4 hover:text-[var(--phosphor)]"
          >
            Inspect →
          </Link>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { readCurrentTheme, THEME_CHANGE_EVENT, type ThemeMode } from "@/lib/theme";

type Props = {
  brandValue: number;
  genericValue: number;
  brandLabel: string;
  genericLabel: string;
};

function canRun3D(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function PillStacks3D({
  brandValue,
  genericValue,
  brandLabel,
  genericLabel,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  const ratio = brandValue > 0 ? Math.max(0.08, Math.min(1, genericValue / brandValue)) : 1;
  const brandCount = 12;
  const genericCount = Math.max(1, Math.round(brandCount * ratio));

  useEffect(() => {
    const container = hostRef.current;
    if (!container || !canRun3D()) return;

    let disposed = false;
    let rafId = 0;
    const cleanups: Array<() => void> = [];

    const timer = window.setTimeout(() => {
      import("three")
        .then((THREE) => {
          if (disposed || !container) return;
          const width = container.clientWidth || 340;
          const height = container.clientHeight || 220;
          const isMobile = window.innerWidth < 640;

          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 60);
          camera.position.set(0, 1.55, 5.2);
          camera.lookAt(0, 0.45, 0);

          const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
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
          };
          applyLightTheme(readCurrentTheme());
          const onTheme = (e: Event) => {
            applyLightTheme((e as CustomEvent<ThemeMode>).detail === "light" ? "light" : "dark");
          };
          window.addEventListener(THEME_CHANGE_EVENT, onTheme);

          const stage = new THREE.Group();
          scene.add(stage);

          // Base calibration plinth
          const plinth = new THREE.Mesh(
            new THREE.BoxGeometry(3.4, 0.08, 1.3),
            new THREE.MeshStandardMaterial({ color: 0x16241d, metalness: 0.35, roughness: 0.5 })
          );
          plinth.position.y = -0.35;
          stage.add(plinth);

          // Beveled tablet geometry
          const tabGeo = new THREE.CylinderGeometry(0.46, 0.48, 0.13, 32);
          const scoreGeo = new THREE.BoxGeometry(0.76, 0.02, 0.045);

          const brandMat = new THREE.MeshPhysicalMaterial({
            color: 0xd99a2b,
            metalness: 0.25,
            roughness: 0.16,
            clearcoat: 0.9,
            clearcoatRoughness: 0.08,
          });
          const genericMat = new THREE.MeshPhysicalMaterial({
            color: 0x3ce878,
            emissive: 0x16a84a,
            emissiveIntensity: 0.22,
            metalness: 0.1,
            roughness: 0.14,
            clearcoat: 0.95,
            clearcoatRoughness: 0.06,
          });
          const scoreMat = new THREE.MeshStandardMaterial({ color: 0x0b1510, roughness: 0.7 });

          const pills: Array<{ group: import("three").Group; targetY: number; delay: number }> = [];

          for (let i = 0; i < brandCount; i++) {
            const g = new THREE.Group();
            const disc = new THREE.Mesh(tabGeo, brandMat);
            const groove = new THREE.Mesh(scoreGeo, scoreMat);
            groove.position.y = 0.065;
            g.add(disc, groove);
            const targetY = -0.22 + i * 0.145;
            g.position.set(-0.88 + Math.sin(i * 1.7) * 0.025, targetY + 2.2, Math.cos(i * 1.3) * 0.025);
            g.rotation.y = i * 0.35;
            stage.add(g);
            pills.push({ group: g, targetY, delay: i * 0.04 });
          }

          for (let i = 0; i < genericCount; i++) {
            const g = new THREE.Group();
            const disc = new THREE.Mesh(tabGeo, genericMat);
            const groove = new THREE.Mesh(scoreGeo, scoreMat);
            groove.position.y = 0.065;
            g.add(disc, groove);
            const targetY = -0.22 + i * 0.145;
            g.position.set(0.88 + Math.sin(i * 1.4) * 0.02, targetY + 2.2, Math.cos(i * 1.1) * 0.02);
            g.rotation.y = i * 0.42;
            stage.add(g);
            pills.push({ group: g, targetY, delay: 0.18 + i * 0.045 });
          }

          let dragging = false;
          let lastX = 0;
          let rotY = -0.22;
          let curY = -0.22;
          const onDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; };
          const onMove = (e: PointerEvent) => {
            if (!dragging) return;
            rotY += (e.clientX - lastX) * 0.01;
            lastX = e.clientX;
          };
          const onUp = () => { dragging = false; };
          renderer.domElement.addEventListener("pointerdown", onDown);
          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);

          const onResize = () => {
            if (!container) return;
            const w = container.clientWidth || 340;
            const h = container.clientHeight || 220;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          };
          window.addEventListener("resize", onResize);

          const clock = new THREE.Clock();
          const tick = () => {
            if (disposed) return;
            rafId = window.requestAnimationFrame(tick);
            const t = clock.getElapsedTime();
            if (!dragging) rotY += 0.003;
            curY += (rotY - curY) * 0.08;
            stage.rotation.y = curY;

            for (const p of pills) {
              const localT = Math.max(0, Math.min(1, (t - p.delay) / 0.45));
              const ease = 1 - Math.pow(1 - localT, 3);
              p.group.position.y = p.targetY + (1 - ease) * 2.2;
            }
            renderer.render(scene, camera);
          };
          tick();
          setReady(true);

          cleanups.push(() => {
            window.cancelAnimationFrame(rafId);
            renderer.domElement.removeEventListener("pointerdown", onDown);
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("resize", onResize);
            window.removeEventListener(THEME_CHANGE_EVENT, onTheme);
            renderer.dispose();
          });
        })
        .catch(() => {});
    }, 100);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      cleanups.forEach((f) => f());
    };
  }, [brandCount, genericCount]);

  return (
    <div className="stage-radial relative h-[220px] w-full overflow-hidden border border-[var(--border-hairline)]">
      {!ready && (
        <div className="flex h-full w-full items-end justify-center gap-12 px-6 pb-9 pt-6">
          <div className="flex flex-col items-center gap-1">
            <div className="w-12 bg-[var(--thermal)]" style={{ height: "110px" }} />
            <span className="font-mono-tech text-[10px] text-[var(--thermal)]">BRAND</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <div className="w-12 bg-[var(--phosphor)]" style={{ height: Math.max(12, Math.round(110 * ratio)) + "px" }} />
            <span className="font-mono-tech text-[10px] text-[var(--phosphor)]">PMBJP</span>
          </div>
        </div>
      )}
      <div
        ref={hostRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
        aria-label={"3D proportional pill stacks comparing " + brandLabel + " vs " + genericLabel}
      />
      <div className="pointer-events-none absolute inset-x-3 bottom-2 flex items-center justify-between font-mono-tech text-[10px] uppercase tracking-wider">
        <span className="bg-[var(--bg-surface)]/85 px-1.5 py-0.5 font-semibold text-[var(--thermal)]">
          {brandLabel}
        </span>
        <span className="bg-[var(--bg-surface)]/85 px-1.5 py-0.5 font-semibold text-[var(--phosphor)]">
          {genericLabel}
        </span>
      </div>
    </div>
  );
}
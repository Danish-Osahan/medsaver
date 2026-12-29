"use client";

import { useEffect, useRef, useState } from "react";
import { readCurrentTheme, THEME_CHANGE_EVENT, type ThemeMode } from "@/lib/theme";
import {
  createAdaptiveDpr,
  disposeObject3D,
  getInitialDpr,
  getQualityTier,
  loadCachedGlb,
  registerManagedScene,
} from "@/lib/perf-3d";

export type PillboxItem = {
  slug: string;
  name: string;
  unitsPerDay: number;
};

type Props = {
  items: PillboxItem[];
  yearlySaved: number;
  heightClass?: string;
};

const PILL_COLORS = [0x6bff8e, 0xffb547, 0x4cc9ff, 0xf472b6, 0xa78bfa, 0x34d399];
const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export default function Pillbox3D({ items, yearlySaved, heightClass = "h-[240px] sm:h-[270px]" }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const itemsRef = useRef<PillboxItem[]>(items);
  const savedRef = useRef<number>(yearlySaved);
  const syncFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    itemsRef.current = items;
    savedRef.current = yearlySaved;
    syncFnRef.current?.();
  }, [items, yearlySaved]);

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
        .then(async (THREE) => {
          if (disposed || !container) return;

          const width = container.clientWidth || 540;
          const height = container.clientHeight || 250;
          const isMobile = window.innerWidth < 640;

          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 80);
          camera.position.set(0.35, 3.3, isMobile ? 6.8 : 5.6);
          camera.lookAt(0.25, 0.1, 0);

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

          const key = new THREE.DirectionalLight(0xfff5e4, 2.2);
          key.position.set(3.5, 6.0, 4.5);
          scene.add(key);
          const rim = new THREE.DirectionalLight(0x6bff8e, 1.3);
          rim.position.set(-4.0, 2.5, -3.0);
          scene.add(rim);
          const hemi = new THREE.HemisphereLight(0xeef8f2, 0x0b1610, 0.85);
          scene.add(hemi);

          let wakeRender = () => {};

          const applyLightTheme = (mode: ThemeMode) => {
            renderer.toneMappingExposure = mode === "light" ? 1.12 : 0.92;
            hemi.intensity = mode === "light" ? 1.45 : 0.78;
            wakeRender();
          };
          applyLightTheme(readCurrentTheme());
          const onTheme = (e: Event) => {
            applyLightTheme((e as CustomEvent<ThemeMode>).detail === "light" ? "light" : "dark");
          };
          window.addEventListener(THEME_CHANGE_EVENT, onTheme);

          const gltfScene = await loadCachedGlb("/models/pillbox-weekly.glb");
          if (disposed) {
            renderer.dispose();
            return;
          }

          const stage = new THREE.Group();
          scene.add(stage);

          const trayGroup = new THREE.Group();
          trayGroup.position.set(-0.35, -0.1, 0);
          stage.add(trayGroup);

          let tabletTemplate: import("three").Mesh | null = null;
          let coinTemplate: import("three").Mesh | null = null;

          const found: import("three").Mesh[] = [];
          gltfScene.traverse((obj) => {
            if ((obj as import("three").Mesh).isMesh) found.push(obj as import("three").Mesh);
          });

          // Strip expensive double-pass transmission from any Blender GLB lid/glass material!
          for (const m of found) {
            const mat = m.material as import("three").MeshPhysicalMaterial | undefined;
            if (mat && "transmission" in mat && mat.transmission && mat.transmission > 0) {
              m.material = new THREE.MeshStandardMaterial({
                color: mat.color ? mat.color.clone() : new THREE.Color(0xcff5df),
                roughness: 0.16,
                metalness: 0.05,
                transparent: true,
                opacity: 0.28,
                depthWrite: false,
              });
            }
            if (m.name.includes("Tablet_Unit")) {
              tabletTemplate = m;
              m.visible = false;
            } else if (m.name.includes("Token_Coin")) {
              coinTemplate = m;
              m.visible = false;
            } else {
              trayGroup.add(m);
            }
          }

          const dynamicPills = new THREE.Group();
          trayGroup.add(dynamicPills);
          const dynamicCoins = new THREE.Group();
          stage.add(dynamicCoins);

          type AnimObj = { mesh: import("three").Mesh; targetY: number; startY: number; bornAt: number };
          let anims: AnimObj[] = [];
          let animEndTime = 0;

          const fallbackTabGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.06, 14);
          const fallbackCoinGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.055, 18);

          // Reuse cached MeshStandardMaterials across rebuilds (zero material leaks)
          const pillMats = PILL_COLORS.map(
            (color) =>
              new THREE.MeshStandardMaterial({
                color,
                roughness: 0.24,
                metalness: 0.1,
              })
          );
          const coinMat = new THREE.MeshStandardMaterial({
            color: 0x3ce878,
            emissive: 0x16a84a,
            emissiveIntensity: 0.28,
            metalness: 0.62,
            roughness: 0.22,
          });

          let elapsed = 0;

          const rebuildDynamic = () => {
            while (dynamicPills.children.length > 0) dynamicPills.remove(dynamicPills.children[0]);
            while (dynamicCoins.children.length > 0) dynamicCoins.remove(dynamicCoins.children[0]);
            anims = [];
            const now = elapsed;
            let maxEnd = now + 0.5;

            const currentItems = itemsRef.current;
            currentItems.forEach((it, itemIdx) => {
              const mat = pillMats[itemIdx % pillMats.length];
              const perDay = Math.min(3, Math.max(1, Math.round(it.unitsPerDay)));
              for (let day = 0; day < 7; day++) {
                const cx = -2.1 + day * 0.7;
                for (let k = 0; k < perDay; k++) {
                  const geo = tabletTemplate ? tabletTemplate.geometry : fallbackTabGeo;
                  const pill = new THREE.Mesh(geo, mat);
                  const stackIdx = itemIdx * 2 + k;
                  const ox = ((stackIdx % 2) - 0.5) * 0.22;
                  const oz = ((Math.floor(stackIdx / 2) % 3) - 1) * 0.22;
                  const targetY = 0.14 + Math.floor(stackIdx / 6) * 0.08;
                  const startY = targetY + 1.45 + itemIdx * 0.18;
                  pill.position.set(cx + ox, startY, oz);
                  pill.rotation.set(0.12 * (k - 1), day * 0.5 + itemIdx, 0.08 * (itemIdx % 2));
                  dynamicPills.add(pill);
                  const bornAt = now + day * 0.035 + k * 0.025;
                  anims.push({ mesh: pill, targetY, startY, bornAt });
                  maxEnd = Math.max(maxEnd, bornAt + 0.48);
                }
              }
            });

            const saved = savedRef.current;
            const coinCount = saved > 0 ? Math.min(18, Math.max(1, Math.round(saved / 450))) : 0;
            for (let c = 0; c < coinCount; c++) {
              const geo = coinTemplate ? coinTemplate.geometry : fallbackCoinGeo;
              const coin = new THREE.Mesh(geo, coinMat);
              const col = c % 2;
              const row = Math.floor(c / 2);
              const targetY = -0.04 + row * 0.072;
              const startY = targetY + 1.8;
              coin.position.set(2.55 + col * 0.48, startY, col === 0 ? 0.12 : -0.14);
              dynamicCoins.add(coin);
              const bornAt = now + 0.18 + c * 0.04;
              anims.push({ mesh: coin, targetY, startY, bornAt });
              maxEnd = Math.max(maxEnd, bornAt + 0.48);
            }
            animEndTime = maxEnd;
            wakeRender();
          };

          syncFnRef.current = rebuildDynamic;

          let dragging = false;
          let lastX = 0;
          let rotY = -0.18;
          let curY = -0.18;
          let lastTime = performance.now();

          const dprGovernor = createAdaptiveDpr(renderer, initialDpr, () => {
            if (!disposed) {
              disposed = true;
              window.cancelAnimationFrame(rafId);
              setReady(false);
            }
          });

          const tick = (now: number) => {
            if (disposed || !isActive) {
              rafId = 0;
              return;
            }
            const dtMs = Math.min(100, now - lastTime);
            lastTime = now;
            dprGovernor.sample(dtMs);
            elapsed += dtMs / 1000;

            if (!dragging) rotY += 0.0014;
            curY += (rotY - curY) * 0.08;
            stage.rotation.y = Math.sin(curY) * 0.34;

            for (const a of anims) {
              const dt = Math.max(0, Math.min(1, (elapsed - a.bornAt) / 0.42));
              const ease = dt < 0.75 ? Math.pow(dt / 0.75, 2) : 1 - Math.sin(((dt - 0.75) / 0.25) * Math.PI) * 0.08;
              a.mesh.position.y = a.startY + (a.targetY - a.startY) * ease;
            }
            renderer.render(scene, camera);

            // Keep animating while active; on low tier pause once drop settles and not dragging
            if (tier === "low" && !dragging && elapsed > animEndTime && Math.abs(rotY - curY) < 0.005) {
              rafId = 0;
              return;
            }
            rafId = window.requestAnimationFrame(tick);
          };

          wakeRender = () => {
            if (disposed || !isActive) return;
            if (!rafId) {
              lastTime = performance.now();
              rafId = window.requestAnimationFrame(tick);
            }
          };

          const onDown = (e: PointerEvent) => {
            dragging = true;
            lastX = e.clientX;
            wakeRender();
          };
          const onMove = (e: PointerEvent) => {
            if (!dragging) return;
            rotY += (e.clientX - lastX) * 0.008;
            lastX = e.clientX;
            wakeRender();
          };
          const onUp = () => {
            dragging = false;
          };
          const onResize = () => {
            if (!container) return;
            const w = container.clientWidth || 540;
            const h = container.clientHeight || 250;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
            renderer.render(scene, camera);
          };

          renderer.domElement.addEventListener("pointerdown", onDown);
          window.addEventListener("pointermove", onMove, { passive: true });
          window.addEventListener("pointerup", onUp, { passive: true });
          window.addEventListener("resize", onResize);

          rebuildDynamic();
          renderer.render(scene, camera);
          setReady(true);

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
            syncFnRef.current = null;
            if (rafId) window.cancelAnimationFrame(rafId);
            renderer.domElement.removeEventListener("pointerdown", onDown);
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("resize", onResize);
            window.removeEventListener(THEME_CHANGE_EVENT, onTheme);
            fallbackTabGeo.dispose();
            fallbackCoinGeo.dispose();
            pillMats.forEach((m) => m.dispose());
            coinMat.dispose();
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
  }, []);

  return (
    <div className="reticle-box overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface)]">
      <div className={"stage-radial relative w-full " + heightClass}>
        {!ready && (
          <div className="flex h-full w-full flex-col items-center justify-center px-4">
            <div className="grid w-full max-w-md grid-cols-7 gap-1.5">
              {DAYS.map((d) => (
                <div key={d} className="border border-[var(--border-hairline)] bg-[var(--bg-panel)] py-3 text-center">
                  <div className="font-mono-tech text-[9px] text-[var(--ink-muted)]">{d}</div>
                  <div className="mt-1.5 flex justify-center gap-0.5">
                    {items.slice(0, 3).map((it) => (
                      <span key={it.slug} className="h-2 w-2 rounded-full bg-[var(--phosphor)]" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="font-mono-tech mt-3 text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              7-Day Weekly Pillbox Organizer
            </p>
          </div>
        )}
        <div
          ref={hostRef}
          className="absolute inset-0 cursor-grab active:cursor-grabbing"
          aria-label="Interactive 3D weekly pillbox organizer showing your medicines and stacked yearly savings"
        />
        <div className="pointer-events-none absolute top-2.5 left-3 font-mono-tech text-[9px] uppercase tracking-[0.15em] text-[var(--phosphor)]">
          MON–SUN PILLBOX · {items.length} SKU{items.length === 1 ? "" : "S"} LOADED
        </div>
        <div className="pointer-events-none absolute right-3 bottom-2 font-mono-tech text-[9px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          DRAG TO ORBIT · SAVINGS COINS →
        </div>
      </div>
    </div>
  );
}

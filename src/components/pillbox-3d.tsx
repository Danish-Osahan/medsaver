"use client";

import { useEffect, useRef, useState } from "react";
import { readCurrentTheme, THEME_CHANGE_EVENT, type ThemeMode } from "@/lib/theme";

type PillItem = {
  slug: string;
  name: string;
  unitsPerDay: number;
};

type Props = {
  items: PillItem[];
  yearlySaved: number;
};

const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const PILL_COLORS = [0x6bff8e, 0xffb547, 0x56d8ff, 0xf27dff, 0xff8a65, 0xa8ff60, 0xffd54f, 0x80cbc4];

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

export default function Pillbox3D({ items, yearlySaved }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const itemsRef = useRef<PillItem[]>(items);
  const savedRef = useRef<number>(yearlySaved);
  const syncFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    itemsRef.current = items;
    savedRef.current = yearlySaved;
    syncFnRef.current?.();
  }, [items, yearlySaved]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container || !canRun3D()) return;

    let disposed = false;
    let rafId = 0;
    const cleanups: Array<() => void> = [];

    const timer = window.setTimeout(() => {
      Promise.all([
        import("three"),
        import("three/examples/jsm/loaders/GLTFLoader.js"),
        import("three/examples/jsm/loaders/DRACOLoader.js"),
      ])
        .then(async ([THREE, { GLTFLoader }, { DRACOLoader }]) => {
          if (disposed || !container) return;

          const width = container.clientWidth || 540;
          const height = container.clientHeight || 250;
          const isMobile = window.innerWidth < 640;

          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 80);
          camera.position.set(0.35, 3.3, isMobile ? 6.8 : 5.6);
          camera.lookAt(0.25, 0.1, 0);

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

          const key = new THREE.DirectionalLight(0xfff5e4, 2.2);
          key.position.set(3.5, 6.0, 4.5);
          scene.add(key);
          const rim = new THREE.DirectionalLight(0x6bff8e, 1.3);
          rim.position.set(-4.0, 2.5, -3.0);
          scene.add(rim);
          const hemi = new THREE.HemisphereLight(0xeef8f2, 0x0b1610, 0.85);
          scene.add(hemi);

          const applyLightTheme = (mode: ThemeMode) => {
            renderer.toneMappingExposure = mode === "light" ? 1.12 : 0.92;
            hemi.intensity = mode === "light" ? 1.45 : 0.78;
          };
          applyLightTheme(readCurrentTheme());
          const onTheme = (e: Event) => {
            applyLightTheme((e as CustomEvent<ThemeMode>).detail === "light" ? "light" : "dark");
          };
          window.addEventListener(THEME_CHANGE_EVENT, onTheme);

          const dracoLoader = new DRACOLoader();
          dracoLoader.setDecoderPath("/draco/");
          const gltfLoader = new GLTFLoader();
          gltfLoader.setDRACOLoader(dracoLoader);

          const gltf = await gltfLoader.loadAsync("/models/pillbox-weekly.glb");
          if (disposed) {
            dracoLoader.dispose();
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

          const found: import("three").Object3D[] = [];
          gltf.scene.traverse((obj) => {
            if ((obj as import("three").Mesh).isMesh) found.push(obj);
          });

          for (const obj of found) {
            const m = obj as import("three").Mesh;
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
          const clock = new THREE.Clock();

          const fallbackTabGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.06, 18);
          const fallbackCoinGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.055, 24);

          const rebuildDynamic = () => {
            while (dynamicPills.children.length > 0) dynamicPills.remove(dynamicPills.children[0]);
            while (dynamicCoins.children.length > 0) dynamicCoins.remove(dynamicCoins.children[0]);
            anims = [];
            const now = clock.getElapsedTime();

            const currentItems = itemsRef.current;
            // Drop pills into all 7 daily compartments for each medicine
            currentItems.forEach((it, itemIdx) => {
              const color = PILL_COLORS[itemIdx % PILL_COLORS.length];
              const mat = new THREE.MeshPhysicalMaterial({
                color,
                roughness: 0.22,
                metalness: 0.08,
                clearcoat: 0.85,
              });
              const perDay = Math.min(3, Math.max(1, Math.round(it.unitsPerDay)));
              for (let day = 0; day < 7; day++) {
                const cx = -2.1 + day * 0.70;
                for (let k = 0; k < perDay; k++) {
                  const geo = tabletTemplate ? tabletTemplate.geometry : fallbackTabGeo;
                  const pill = new THREE.Mesh(geo, mat);
                  const stackIdx = itemIdx * 2 + k;
                  const ox = ((stackIdx % 2) - 0.5) * 0.22;
                  const oz = (Math.floor(stackIdx / 2) % 3 - 1) * 0.22;
                  const targetY = 0.14 + Math.floor(stackIdx / 6) * 0.08;
                  const startY = targetY + 1.45 + itemIdx * 0.18;
                  pill.position.set(cx + ox, startY, oz);
                  pill.rotation.set(0.12 * (k - 1), day * 0.5 + itemIdx, 0.08 * (itemIdx % 2));
                  dynamicPills.add(pill);
                  anims.push({ mesh: pill, targetY, startY, bornAt: now + day * 0.035 + k * 0.025 });
                }
              }
            });

            // Stack savings coins at the right end of the pillbox proportional to yearlySaved
            const saved = savedRef.current;
            const coinCount = saved > 0 ? Math.min(18, Math.max(1, Math.round(saved / 450))) : 0;
            const coinMat = new THREE.MeshPhysicalMaterial({
              color: 0x3ce878,
              emissive: 0x16a84a,
              emissiveIntensity: 0.28,
              metalness: 0.62,
              roughness: 0.22,
              clearcoat: 0.7,
            });
            for (let c = 0; c < coinCount; c++) {
              const geo = coinTemplate ? coinTemplate.geometry : fallbackCoinGeo;
              const coin = new THREE.Mesh(geo, coinMat);
              const col = c % 2;
              const row = Math.floor(c / 2);
              const targetY = -0.04 + row * 0.072;
              const startY = targetY + 1.8;
              coin.position.set(2.55 + col * 0.48, startY, col === 0 ? 0.12 : -0.14);
              dynamicCoins.add(coin);
              anims.push({ mesh: coin, targetY, startY, bornAt: now + 0.18 + c * 0.04 });
            }
          };

          syncFnRef.current = rebuildDynamic;
          rebuildDynamic();

          let dragging = false;
          let lastX = 0;
          let rotY = -0.18;
          let curY = -0.18;
          const onDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; };
          const onMove = (e: PointerEvent) => {
            if (!dragging) return;
            rotY += (e.clientX - lastX) * 0.008;
            lastX = e.clientX;
          };
          const onUp = () => { dragging = false; };
          renderer.domElement.addEventListener("pointerdown", onDown);
          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);

          const onResize = () => {
            if (!container) return;
            const w = container.clientWidth || 540;
            const h = container.clientHeight || 250;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          };
          window.addEventListener("resize", onResize);

          const tick = () => {
            if (disposed) return;
            rafId = window.requestAnimationFrame(tick);
            const t = clock.getElapsedTime();
            if (!dragging) rotY += 0.0018;
            curY += (rotY - curY) * 0.08;
            stage.rotation.y = Math.sin(curY) * 0.34;

            for (const a of anims) {
              const dt = Math.max(0, Math.min(1, (t - a.bornAt) / 0.42));
              // Gravity drop with subtle bounce
              const ease = dt < 0.75 ? Math.pow(dt / 0.75, 2) : 1 - Math.sin(((dt - 0.75) / 0.25) * Math.PI) * 0.08;
              a.mesh.position.y = a.startY + (a.targetY - a.startY) * ease;
            }
            renderer.render(scene, camera);
          };
          tick();
          setReady(true);

          cleanups.push(() => {
            syncFnRef.current = null;
            window.cancelAnimationFrame(rafId);
            renderer.domElement.removeEventListener("pointerdown", onDown);
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("resize", onResize);
            window.removeEventListener(THEME_CHANGE_EVENT, onTheme);
            dracoLoader.dispose();
            renderer.dispose();
          });
        })
        .catch(() => {});
    }, 90);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      cleanups.forEach((f) => f());
    };
  }, []);

  return (
    <div className="reticle-box overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface)]">
      <div className="stage-radial relative h-[230px] w-full sm:h-[260px]">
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
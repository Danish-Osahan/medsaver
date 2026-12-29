"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { readCurrentTheme, THEME_CHANGE_EVENT, type ThemeMode } from "@/lib/theme";
import { playSfx } from "@/lib/sound";

function canRun3D(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 2) {
    return false;
  }
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    return Boolean(gl);
  } catch {
    return false;
  }
}

/** Real Blender Cycles beauty render fallback for SSR, reduced-motion, or no-WebGL devices. */
function StaticCapsulePoster({ split }: { split: boolean }) {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden stage-radial">
      {/* Subtle optical calibration rings */}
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
    if (!container || !canRun3D()) return;

    let disposed = false;
    let rafId = 0;
    const cleanupFns: Array<() => void> = [];

    // Lazy-load Three.js + GLTF/Draco strictly after first paint so LCP stays fast
    const startTimer = window.setTimeout(() => {
      Promise.all([
        import("three"),
        import("three/examples/jsm/loaders/GLTFLoader.js"),
        import("three/examples/jsm/loaders/DRACOLoader.js"),
      ])
        .then(async ([THREE, { GLTFLoader }, { DRACOLoader }]) => {
          if (disposed || !container) return;

          const width = container.clientWidth || 420;
          const height = container.clientHeight || 380;
          const isMobile = window.innerWidth < 640;

          const scene = new THREE.Scene();

          const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
          camera.position.set(0, 0.08, isMobile ? 6.4 : 5.75);

          const renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
          });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
          renderer.setSize(width, height);
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 0.82;
          renderer.outputColorSpace = THREE.SRGBColorSpace;
          container.innerHTML = "";
          container.appendChild(renderer.domElement);
          renderer.domElement.style.display = "block";
          renderer.domElement.style.width = "100%";
          renderer.domElement.style.height = "100%";

          // Studio PMREM reflections via RoomEnvironment for realistic gelatin speculars
          const pmrem = new THREE.PMREMGenerator(renderer);
          // Dark studio environment with tall strip softboxes: gives the lacquered
          // gold cap long, crisp reflection streaks instead of flat room-light blobs.
          const studioEnv = new THREE.Scene();
          studioEnv.background = new THREE.Color(0x020403);
          const panel = (
            color: number,
            intensity: number,
            w: number,
            h: number,
            pos: [number, number, number]
          ) => {
            const m = new THREE.Mesh(
              new THREE.PlaneGeometry(w, h),
              new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
            );
            m.position.set(...pos);
            m.lookAt(0, 0, 0);
            studioEnv.add(m);
          };
          panel(0xffedcc, 8.0, 0.8, 9, [3.2, 3, 6.5]); // warm key strip, front-right
          panel(0xffffff, 3.0, 0.35, 9, [-3, 4, 6]); // thin crisp strip, front-left
          panel(0xffb547, 5.0, 1.6, 8, [-6, 2, -3]); // warm amber rim, back-left
          panel(0x6bff8e, 0.7, 2.0, 8, [6, -4, -5]); // phosphor rim, back-right
          panel(0xfff1dc, 3.2, 10, 10, [0, 8, 0]); // soft top fill
          panel(0x3a4a30, 1.2, 12, 12, [0, -8, 2]); // faint floor bounce
          panel(0xffdca0, 1.3, 12, 12, [0, 1, 9]); // broad warm front fill
          const envRT = pmrem.fromScene(studioEnv, 0.02);
          scene.environment = envRT.texture;
          studioEnv.traverse((o) => {
            const mesh = o as InstanceType<typeof THREE.Mesh>;
            if (mesh.isMesh) {
              mesh.geometry.dispose();
              (mesh.material as InstanceType<typeof THREE.Material>).dispose();
            }
          });

          // Key + Amber/Phosphor dual rim lighting rig
          const keyLight = new THREE.DirectionalLight(0xfffcf5, 1.15);
          keyLight.position.set(3.2, 4.2, 4.5);
          scene.add(keyLight);

          const amberRim = new THREE.SpotLight(0xffa024, 22, 18, Math.PI * 0.38, 0.65, 1.3);
          amberRim.position.set(-4.0, 2.6, -2.2);
          scene.add(amberRim);

          const greenRim = new THREE.SpotLight(0x2ef56d, 22, 18, Math.PI * 0.38, 0.65, 1.3);
          greenRim.position.set(4.0, -2.4, -2.0);
          scene.add(greenRim);

          const coreGlow = new THREE.PointLight(0x6bff8e, 2.4, 5.5, 1.8);
          const hemiFill = new THREE.HemisphereLight(0xeef8f2, 0x0c1711, 0.35);
          scene.add(hemiFill);
          const applyLightTheme = (mode: ThemeMode) => {
            renderer.toneMappingExposure = mode === "light" ? 1.06 : 0.82;
            hemiFill.intensity = mode === "light" ? 1.15 : 0.25;
          };
          applyLightTheme(readCurrentTheme());
          const onTheme = (e: Event) => { applyLightTheme((e as CustomEvent<ThemeMode>).detail === "light" ? "light" : "dark"); };
          window.addEventListener(THEME_CHANGE_EVENT, onTheme);
          coreGlow.position.set(0, 0.05, 0.35);
          scene.add(coreGlow);

          // Root assembly for drag / orbit / scroll parallax
          const root = new THREE.Group();
          scene.add(root);

          // Subtle optical reticle calibration rings behind the capsule
          const outerRingGeo = new THREE.RingGeometry(1.78, 1.805, 96);
          const outerRingMat = new THREE.MeshBasicMaterial({
            color: 0x6bff8e,
            transparent: true,
            opacity: 0.22,
            side: THREE.DoubleSide,
          });
          const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
          outerRing.position.z = -0.85;
          scene.add(outerRing);

          const innerRingGeo = new THREE.RingGeometry(1.36, 1.375, 72);
          const innerRingMat = new THREE.MeshBasicMaterial({
            color: 0xffb547,
            transparent: true,
            opacity: 0.14,
            side: THREE.DoubleSide,
          });
          const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
          innerRing.position.z = -0.85;
          scene.add(innerRing);

          const capGroup = new THREE.Group();
          const bodyGroup = new THREE.Group();
          const propsGroup = new THREE.Group();
          root.add(capGroup);
          root.add(bodyGroup);
          scene.add(propsGroup);

          // Paracetamol molecule assembling inside the split gap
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

          const atomGeo = new THREE.SphereGeometry(1, 20, 16);
          const matCarbon = new THREE.MeshPhysicalMaterial({
            color: 0xdff7e8,
            roughness: 0.22,
            metalness: 0.1,
            clearcoat: 0.8,
            emissive: 0x26b858,
            emissiveIntensity: 0.38,
          });
          const matOxygen = new THREE.MeshPhysicalMaterial({
            color: 0xffc66d,
            roughness: 0.18,
            clearcoat: 0.9,
            emissive: 0xff9f24,
            emissiveIntensity: 0.72,
          });
          const matNitrogen = new THREE.MeshPhysicalMaterial({
            color: 0x6bff8e,
            roughness: 0.18,
            clearcoat: 0.9,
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

          const atomMeshes: Array<{ mesh: InstanceType<typeof THREE.Mesh>; home: InstanceType<typeof THREE.Vector3> }> = [];
          const atomPts = atomDefs.map(([x, y, z]) => new THREE.Vector3(x * molScale, y * molScale + 0.14, z * molScale));

          atomDefs.forEach(([, , , elem], i) => {
            const m = new THREE.Mesh(
              atomGeo,
              elem === "O" ? matOxygen : elem === "N" ? matNitrogen : matCarbon
            );
            const r = elem === "C" ? 0.058 : 0.072;
            m.scale.setScalar(r);
            m.position.copy(atomPts[i]);
            moleculeGroup.add(m);
            atomMeshes.push({ mesh: m, home: atomPts[i].clone() });
          });

          const upAxis = new THREE.Vector3(0, 1, 0);
          bondDefs.forEach(([a, b]) => {
            const p0 = atomPts[a];
            const p1 = atomPts[b];
            const diff = new THREE.Vector3().subVectors(p1, p0);
            const len = diff.length();
            const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, len, 10), matBond);
            cyl.position.copy(p0).addScaledVector(diff, 0.5);
            cyl.quaternion.setFromUnitVectors(upAxis, diff.clone().normalize());
            moleculeGroup.add(cyl);
          });

          // Load Blender-modeled Draco GLBs (capsule-hero + floating pharma props)
          const dracoLoader = new DRACOLoader();
          dracoLoader.setDecoderPath("/draco/");
          const gltfLoader = new GLTFLoader();
          gltfLoader.setDRACOLoader(dracoLoader);

          let tabRound: InstanceType<typeof THREE.Object3D> | null = null;
          let tabCaplet: InstanceType<typeof THREE.Object3D> | null = null;

          try {
            const [capsuleGltf, propsGltf] = await Promise.all([
              gltfLoader.loadAsync("/models/capsule-hero.glb"),
              gltfLoader.loadAsync("/models/pharma-props.glb"),
            ]);
            if (disposed) {
              dracoLoader.dispose();
              return;
            }

            // Place Blender capsule meshes into capGroup & bodyGroup and tune PBR transmission
            const capNodes: InstanceType<typeof THREE.Object3D>[] = [];
            const bodyNodes: InstanceType<typeof THREE.Object3D>[] = [];

            capsuleGltf.scene.traverse((obj) => {
              if ((obj as InstanceType<typeof THREE.Mesh>).isMesh) {
                const mesh = obj as InstanceType<typeof THREE.Mesh>;
                const mat = mesh.material as InstanceType<typeof THREE.MeshPhysicalMaterial>;
                if (mat && mat.isMeshStandardMaterial) {
                  mat.envMapIntensity = 0.62;
                  if (mesh.name.startsWith("SM_Granules_")) {
                    // Keep the pearl/amber/green pellets bright and glossy in the darker studio env
                    mat.envMapIntensity = 1.5;
                    mat.color.multiplyScalar(1.12);
                  }
                  if (mesh.name.includes("Cap_Amber")) {
                    // Deep gold lacquer: opaque, metallic-leaning base under a full clearcoat
                    mat.color.setHex(0xd99a2b);
                    mat.emissive.setHex(0x3a2206);
                    mat.emissiveIntensity = 0.18;
                    mat.roughness = 0.2;
                    mat.metalness = 0.5;
                    mat.clearcoat = 1.0;
                    mat.clearcoatRoughness = 0.06;
                    mat.ior = 1.5;
                    mat.transmission = 0.0;
                    mat.thickness = 0;
                    mat.transparent = false;
                    mat.opacity = 1;
                    mat.envMapIntensity = 1.15;
                  } else if (mesh.name.includes("Body_Green")) {
                    mat.color.setHex(0x3ce878);
                    mat.emissive.setHex(0x064d1c);
                    mat.emissiveIntensity = 0.3;
                    mat.roughness = 0.14;
                    mat.metalness = 0.0;
                    mat.clearcoat = 1.0;
                    mat.clearcoatRoughness = 0.03;
                    mat.ior = 1.49;
                    mat.transmission = 0.5;
                    mat.thickness = 0.6;
                    mat.envMapIntensity = 0.8;
                    mat.attenuationColor = new THREE.Color(0x1fd45c);
                    mat.attenuationDistance = 0.9;
                    mat.transparent = true;
                    mat.opacity = 1;
                  }
                  mat.needsUpdate = true;
                }
              }
            });

            // Reparent top-level meshes cleanly
            [...capsuleGltf.scene.children].forEach((child) => {
              if (child.name.includes("Cap_Amber")) {
                capNodes.push(child);
              } else {
                bodyNodes.push(child);
              }
            });
            capNodes.forEach((n) => capGroup.add(n));
            bodyNodes.forEach((n) => bodyGroup.add(n));

            // Add subtle floating scored tablet & caplet in background depth corners
            propsGltf.scene.traverse((obj) => {
              if ((obj as InstanceType<typeof THREE.Mesh>).isMesh) {
                const mesh = obj as InstanceType<typeof THREE.Mesh>;
                const mat = mesh.material as InstanceType<typeof THREE.MeshStandardMaterial>;
                if (mat && mat.isMeshStandardMaterial) {
                  mat.envMapIntensity = 1.0;
                  mat.color.multiplyScalar(0.95);
                  mat.roughness = Math.max(mat.roughness, 0.48);
                }
                if (mesh.name === "SM_Tablet_Round_Scored") {
                  tabRound = mesh.clone();
                } else if (mesh.name === "SM_Tablet_Caplet_Scored") {
                  tabCaplet = mesh.clone();
                }
              }
            });

            if (tabRound) {
              const t = tabRound as InstanceType<typeof THREE.Object3D>;
              t.position.set(-1.55, 1.08, -1.2);
              t.scale.setScalar(0.55);
              t.rotation.set(0.85, 0.35, -0.4);
              propsGroup.add(t);
            }
            if (tabCaplet) {
              const c = tabCaplet as InstanceType<typeof THREE.Object3D>;
              c.position.set(1.52, -0.96, -1.15);
              c.scale.setScalar(0.48);
              c.rotation.set(0.65, -0.5, 0.55);
              propsGroup.add(c);
            }
          } catch (err) {
            console.error("[MedSaver 3D] Failed to load Blender GLB:", err);
            dracoLoader.dispose();
            return;
          }

          // Interaction: drag to orbit, double-click/tap to toggle split, scroll parallax
          let dragging = false;
          let lastX = 0;
          let lastY = 0;
          let targetRotY = 0.25;
          let targetRotX = 0.12;
          let curRotY = 0.25;
          let curRotX = 0.12;
          let splitAmount = splitRef.current ? 1 : 0;
          let scrollBoost = 0;

          const onPointerDown = (e: PointerEvent) => {
            dragging = true;
            lastX = e.clientX;
            lastY = e.clientY;
            renderer.domElement.setPointerCapture(e.pointerId);
          };
          const onPointerMove = (e: PointerEvent) => {
            if (!dragging) return;
            const dx = e.clientX - lastX;
            const dy = e.clientY - lastY;
            lastX = e.clientX;
            lastY = e.clientY;
            targetRotY += dx * 0.011;
            targetRotX = Math.max(-0.65, Math.min(0.65, targetRotX + dy * 0.009));
          };
          const onPointerUp = (e: PointerEvent) => {
            dragging = false;
            try {
              renderer.domElement.releasePointerCapture(e.pointerId);
            } catch {
              /* ignore */
            }
          };
          const onScroll = () => {
            scrollBoost = Math.min(0.28, window.scrollY / 900);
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

          const clock = new THREE.Clock();
          const animate = () => {
            if (disposed) return;
            rafId = window.requestAnimationFrame(animate);
            const t = clock.getElapsedTime();

            if (!dragging) {
              targetRotY += 0.0038;
            }
            curRotY += (targetRotY - curRotY) * 0.08;
            curRotX += (targetRotX - curRotX) * 0.08;

            const desiredSplit = splitRef.current ? 1 : 0;
            splitAmount += (desiredSplit - splitAmount) * 0.085;
            const effectiveSplit = Math.min(1.2, splitAmount + scrollBoost * splitAmount);

            root.rotation.y = curRotY;
            root.rotation.x = curRotX + Math.sin(t * 0.7) * 0.04;
            root.position.y = Math.sin(t * 1.15) * 0.055;

            // Smooth split separation & tilt of the Blender cap and body
            capGroup.position.y = effectiveSplit * 0.56;
            capGroup.rotation.z = -effectiveSplit * 0.16;
            capGroup.rotation.x = effectiveSplit * 0.08;

            bodyGroup.position.y = -effectiveSplit * 0.50;
            bodyGroup.rotation.z = effectiveSplit * 0.11;
            bodyGroup.rotation.x = -effectiveSplit * 0.06;

            // Molecule assembles and spins cleanly inside the open gap
            const molVis = Math.max(0.001, splitAmount);
            moleculeGroup.scale.setScalar(0.35 + molVis * 0.65);
            moleculeGroup.rotation.y = 0.25 - t * 0.28 + (1 - splitAmount) * 1.4;
            moleculeGroup.rotation.z = Math.sin(t * 0.8) * 0.12;
            moleculeGroup.visible = splitAmount > 0.06;
            coreGlow.intensity = 0.6 + splitAmount * 2.2;

            // Gentle drift on floating tablet props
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

          animate();
          setReady3d(true);

          cleanupFns.push(() => {
            window.cancelAnimationFrame(rafId);
            renderer.domElement.removeEventListener("pointerdown", onPointerDown);
            renderer.domElement.removeEventListener("pointermove", onPointerMove);
            renderer.domElement.removeEventListener("pointerup", onPointerUp);
            renderer.domElement.removeEventListener("pointercancel", onPointerUp);
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("resize", onResize);
            window.removeEventListener(THEME_CHANGE_EVENT, onTheme);
            dracoLoader.dispose();
            envRT.dispose();
            pmrem.dispose();
            scene.traverse((obj) => {
              if ((obj as InstanceType<typeof THREE.Mesh>).isMesh) {
                const mesh = obj as InstanceType<typeof THREE.Mesh>;
                mesh.geometry?.dispose();
                if (Array.isArray(mesh.material)) {
                  mesh.material.forEach((m) => m.dispose());
                } else {
                  mesh.material?.dispose();
                }
              }
            });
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
        {/* Real Blender Cycles beauty poster stays visible until WebGL hydrates */}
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

        {/* Floating price callouts */}
        <div className="pointer-events-none absolute top-3 left-3 border border-[#ffb547]/40 bg-[var(--bg-surface)]/92 px-2.5 py-1.5 backdrop-blur-xs">
          <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[var(--thermal)]">
            BRANDED · DOLO 650
          </div>
          <div className="font-mono-tech text-sm font-bold tabular-nums text-[var(--ink-primary)]">
            ₹2.28<span className="text-[10px] font-normal text-[var(--ink-secondary)]">/tab</span>
          </div>
        </div>

        <div className="pointer-events-none absolute right-3 bottom-3 border border-[var(--border-strong)] bg-[var(--bg-surface)]/92 px-2.5 py-1.5 text-right backdrop-blur-xs">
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

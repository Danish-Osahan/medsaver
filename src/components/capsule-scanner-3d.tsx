"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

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

/** High-craft static optical poster fallback for SSR, reduced-motion, or no-WebGL devices. */
function StaticCapsulePoster({ split }: { split: boolean }) {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[radial-gradient(65%_65%_at_50%_50%,rgba(22,82,50,0.34),rgba(7,11,9,0.96)_72%)]">
      <svg
        viewBox="0 0 320 320"
        className="h-64 w-64 sm:h-72 sm:w-72"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="amberShell" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffd27d" />
            <stop offset="55%" stopColor="#ffb547" />
            <stop offset="100%" stopColor="#9c6210" />
          </linearGradient>
          <linearGradient id="phosphorShell" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#a7ffbd" />
            <stop offset="55%" stopColor="#6bff8e" />
            <stop offset="100%" stopColor="#1b6e37" />
          </linearGradient>
        </defs>
        {/* Outer calibration ring */}
        <circle cx="160" cy="160" r="130" fill="none" stroke="#6bff8e" strokeOpacity="0.22" strokeDasharray="3 7" />
        <circle cx="160" cy="160" r="102" fill="none" stroke="#6bff8e" strokeOpacity="0.14" />
        {/* Molecule core */}
        <g opacity={split ? 1 : 0.35}>
          <polygon
            points="160,126 188,142 188,174 160,190 132,174 132,142"
            fill="none"
            stroke="#6bff8e"
            strokeWidth="2.5"
          />
          <circle cx="160" cy="126" r="5" fill="#edf5ef" />
          <circle cx="188" cy="142" r="5" fill="#6bff8e" />
          <circle cx="188" cy="174" r="5" fill="#edf5ef" />
          <circle cx="160" cy="190" r="5" fill="#ffb547" />
          <circle cx="132" cy="174" r="5" fill="#edf5ef" />
          <circle cx="132" cy="142" r="5" fill="#6bff8e" />
        </g>
        {/* Upper Branded Thermal Capsule Half */}
        <g transform={split ? "translate(0,-34) rotate(-10 160 120)" : "translate(0,0)"}>
          <path
            d="M122 158 V108 A38 38 0 0 1 198 108 V158 Z"
            fill="url(#amberShell)"
          />
          <line x1="122" y1="158" x2="198" y2="158" stroke="#070b09" strokeWidth="3" />
        </g>
        {/* Lower Jan Aushadhi Phosphor Capsule Half */}
        <g transform={split ? "translate(0,34) rotate(10 160 200)" : "translate(0,0)"}>
          <path
            d="M122 162 H198 V212 A38 38 0 0 1 122 212 Z"
            fill="url(#phosphorShell)"
          />
        </g>
      </svg>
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
    let cleanupFns: Array<() => void> = [];

    // Lazy-load Three.js strictly after first paint so LCP stays fast
    const startTimer = window.setTimeout(() => {
      import("three")
        .then((THREE) => {
          if (disposed || !container) return;

          const width = container.clientWidth || 420;
          const height = container.clientHeight || 360;
          const isMobile = window.innerWidth < 640;

          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
          camera.position.set(0, 0.12, 7.25);

          const renderer = new THREE.WebGLRenderer({
            antialias: !isMobile,
            alpha: true,
            powerPreference: "high-performance",
          });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75));
          renderer.setSize(width, height);
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.18;

          container.innerHTML = "";
          container.appendChild(renderer.domElement);
          renderer.domElement.style.display = "block";
          renderer.domElement.style.width = "100%";
          renderer.domElement.style.height = "100%";
          renderer.domElement.style.touchAction = "pan-y";

          // Lighting rig — optical rim & key lights
          const ambient = new THREE.AmbientLight(0xd8f5e3, 0.55);
          scene.add(ambient);

          const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
          keyLight.position.set(4, 5, 5);
          scene.add(keyLight);

          const phosphorRim = new THREE.PointLight(0x6bff8e, 4.5, 14);
          phosphorRim.position.set(-3.2, -1.8, 3.2);
          scene.add(phosphorRim);

          const thermalRim = new THREE.PointLight(0xffb547, 3.2, 12);
          thermalRim.position.set(3.2, 2.6, -2.0);
          scene.add(thermalRim);

          // Root interactive assembly
          const root = new THREE.Group();
          root.rotation.z = -0.22;
          scene.add(root);

          // Sculpted Upper Half (Branded Thermal Amber) using LatheGeometry for precision hollow rim
          const topPoints = [
            new THREE.Vector2(0.001, 1.55),
            new THREE.Vector2(0.26, 1.52),
            new THREE.Vector2(0.52, 1.38),
            new THREE.Vector2(0.71, 1.12),
            new THREE.Vector2(0.78, 0.82),
            new THREE.Vector2(0.78, 0.04),
            new THREE.Vector2(0.71, 0.04),
            new THREE.Vector2(0.71, 0.78),
          ];
          const topGeo = new THREE.LatheGeometry(topPoints, 48);
          const topMat = new THREE.MeshPhysicalMaterial({
            color: 0xffb547,
            metalness: 0.32,
            roughness: 0.18,
            clearcoat: 1.0,
            clearcoatRoughness: 0.12,
            emissive: 0x3b2104,
            emissiveIntensity: 0.35,
          });
          const topHalf = new THREE.Group();
          const topMesh = new THREE.Mesh(topGeo, topMat);
          topHalf.add(topMesh);

          // Metallic calibration band on upper shell
          const bandGeo = new THREE.TorusGeometry(0.785, 0.024, 16, 48);
          const bandMat = new THREE.MeshStandardMaterial({
            color: 0xffdfa8,
            metalness: 0.85,
            roughness: 0.2,
          });
          const topBand = new THREE.Mesh(bandGeo, bandMat);
          topBand.rotation.x = Math.PI / 2;
          topBand.position.y = 0.06;
          topHalf.add(topBand);
          root.add(topHalf);

          // Sculpted Lower Half (Jan Aushadhi Phosphor Green)
          const botPoints = topPoints.map((p) => new THREE.Vector2(p.x, -p.y));
          const botGeo = new THREE.LatheGeometry(botPoints, 48);
          const botMat = new THREE.MeshPhysicalMaterial({
            color: 0x4de677,
            metalness: 0.18,
            roughness: 0.16,
            clearcoat: 1.0,
            clearcoatRoughness: 0.1,
            emissive: 0x0d4f22,
            emissiveIntensity: 0.5,
          });
          const botHalf = new THREE.Group();
          const botMesh = new THREE.Mesh(botGeo, botMat);
          botHalf.add(botMesh);

          const botBand = new THREE.Mesh(bandGeo, bandMat);
          botBand.rotation.x = Math.PI / 2;
          botBand.position.y = -0.06;
          botHalf.add(botBand);
          root.add(botHalf);

          // Inner 3D Paracetamol-inspired Molecule Lattice (reveals when capsule splits!)
          const molecule = new THREE.Group();
          const atomGeo = new THREE.SphereGeometry(0.11, 20, 20);
          const carbonMat = new THREE.MeshStandardMaterial({
            color: 0xedf5ef,
            emissive: 0x6bff8e,
            emissiveIntensity: 0.28,
            metalness: 0.3,
            roughness: 0.25,
          });
          const oxygenMat = new THREE.MeshStandardMaterial({
            color: 0xffb547,
            emissive: 0xffb547,
            emissiveIntensity: 0.5,
            metalness: 0.2,
            roughness: 0.2,
          });
          const nitrogenMat = new THREE.MeshStandardMaterial({
            color: 0x6bff8e,
            emissive: 0x6bff8e,
            emissiveIntensity: 0.65,
            metalness: 0.2,
            roughness: 0.2,
          });
          const bondMat = new THREE.MeshStandardMaterial({
            color: 0x6bff8e,
            emissive: 0x26994a,
            emissiveIntensity: 0.45,
            roughness: 0.3,
          });

          // Benzene ring + side-chain atoms
          const ringR = 0.44;
          const positions: Array<[number, number, number, typeof carbonMat]> = [];
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            positions.push([Math.cos(a) * ringR, Math.sin(a) * ringR, 0, carbonMat]);
          }
          // OH group & Amide group
          positions.push([0, ringR + 0.38, 0.06, oxygenMat]);
          positions.push([0, -(ringR + 0.36), -0.06, nitrogenMat]);
          positions.push([0.34, -(ringR + 0.54), 0.14, carbonMat]);
          positions.push([0.62, -(ringR + 0.34), 0.2, oxygenMat]);

          positions.forEach(([x, y, z, mat]) => {
            const m = new THREE.Mesh(atomGeo, mat);
            m.position.set(x, y, z);
            molecule.add(m);
          });

          const bondPairs: Array<[number, number]> = [
            [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0],
            [1, 6], [4, 7], [7, 8], [8, 9],
          ];
          const bondGeo = new THREE.CylinderGeometry(0.028, 0.028, 1, 10);
          bondPairs.forEach(([aIdx, bIdx]) => {
            const a = new THREE.Vector3(positions[aIdx][0], positions[aIdx][1], positions[aIdx][2]);
            const b = new THREE.Vector3(positions[bIdx][0], positions[bIdx][1], positions[bIdx][2]);
            const dist = a.distanceTo(b);
            const cyl = new THREE.Mesh(bondGeo, bondMat);
            cyl.position.copy(a).add(b).multiplyScalar(0.5);
            cyl.scale.set(1, dist, 1);
            cyl.quaternion.setFromUnitVectors(
              new THREE.Vector3(0, 1, 0),
              b.clone().sub(a).normalize()
            );
            molecule.add(cyl);
          });
          root.add(molecule);

          // Calibrated 3D Optical Reticle Ring with ticks
          const reticleGroup = new THREE.Group();
          const outerRingGeo = new THREE.TorusGeometry(2.02, 0.012, 8, 96);
          const outerRingMat = new THREE.MeshBasicMaterial({
            color: 0x6bff8e,
            transparent: true,
            opacity: 0.28,
          });
          const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
          reticleGroup.add(outerRing);

          const tickGeo = new THREE.BoxGeometry(0.018, 0.09, 0.018);
          const tickMat = new THREE.MeshBasicMaterial({
            color: 0x6bff8e,
            transparent: true,
            opacity: 0.45,
          });
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2;
            const tick = new THREE.Mesh(tickGeo, tickMat);
            tick.position.set(Math.cos(a) * 2.12, Math.sin(a) * 2.12, 0);
            tick.rotation.z = a - Math.PI / 2;
            reticleGroup.add(tick);
          }
          scene.add(reticleGroup);

          // Pointer drag & hover interaction
          let isDragging = false;
          let lastX = 0;
          let lastY = 0;
          let targetRotY = 0.25;
          let targetRotX = 0.14;
          let curRotY = 0.25;
          let curRotX = 0.14;
          let curSplit = splitRef.current ? 1 : 0;
          let visible = true;

          const onPointerDown = (e: PointerEvent) => {
            isDragging = true;
            lastX = e.clientX;
            lastY = e.clientY;
          };
          const onPointerMove = (e: PointerEvent) => {
            if (isDragging) {
              const dx = e.clientX - lastX;
              const dy = e.clientY - lastY;
              lastX = e.clientX;
              lastY = e.clientY;
              targetRotY += dx * 0.01;
              targetRotX = Math.max(-0.7, Math.min(0.7, targetRotX + dy * 0.008));
            } else {
              const rect = container.getBoundingClientRect();
              const nx = (e.clientX - rect.left) / rect.width - 0.5;
              const ny = (e.clientY - rect.top) / rect.height - 0.5;
              targetRotY = 0.25 + nx * 0.55;
              targetRotX = 0.14 + ny * 0.32;
            }
          };
          const onPointerUp = () => {
            isDragging = false;
          };

          container.addEventListener("pointerdown", onPointerDown);
          window.addEventListener("pointermove", onPointerMove);
          window.addEventListener("pointerup", onPointerUp);

          // Pause animation when scrolled off-screen to keep mobile battery cool
          const io = new IntersectionObserver(
            (entries) => {
              visible = entries[0]?.isIntersecting ?? true;
            },
            { threshold: 0.05 }
          );
          io.observe(container);

          // Responsive resize
          const ro = new ResizeObserver(() => {
            if (!container || disposed) return;
            const w = container.clientWidth || 320;
            const h = container.clientHeight || 320;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          });
          ro.observe(container);

          const clock = new THREE.Clock();
          const animate = () => {
            if (disposed) return;
            rafId = requestAnimationFrame(animate);
            if (!visible) return;

            const t = clock.getElapsedTime();
            const scrollFactor = Math.min(1, window.scrollY / 360);
            const wantSplit = splitRef.current ? 1 : scrollFactor * 0.85;
            curSplit += (wantSplit - curSplit) * 0.075;

            curRotY += (targetRotY - curRotY) * 0.08;
            curRotX += (targetRotX - curRotX) * 0.08;

            root.rotation.y = curRotY + t * 0.28;
            root.rotation.x = curRotX + Math.sin(t * 0.7) * 0.06;
            root.position.y = Math.sin(t * 1.1) * 0.08;

            // Split capsule halves smoothly to reveal molecule
            topHalf.position.y = curSplit * 0.76;
            topHalf.rotation.z = -curSplit * 0.14;
            botHalf.position.y = -curSplit * 0.76;
            botHalf.rotation.z = curSplit * 0.14;

            // Molecule scales and spins inside the split chamber
            const molScale = 0.25 + curSplit * 0.82;
            molecule.scale.setScalar(molScale);
            molecule.rotation.y = -t * 0.85;
            molecule.rotation.x = Math.sin(t * 0.6) * 0.35;

            reticleGroup.rotation.z = -t * 0.1;
            reticleGroup.rotation.y = curRotY * 0.25;

            renderer.render(scene, camera);
          };

          setReady3d(true);
          animate();

          cleanupFns.push(() => {
            container.removeEventListener("pointerdown", onPointerDown);
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("pointerup", onPointerUp);
            io.disconnect();
            ro.disconnect();
            topGeo.dispose();
            botGeo.dispose();
            bandGeo.dispose();
            atomGeo.dispose();
            bondGeo.dispose();
            outerRingGeo.dispose();
            tickGeo.dispose();
            topMat.dispose();
            botMat.dispose();
            bandMat.dispose();
            carbonMat.dispose();
            oxygenMat.dispose();
            nitrogenMat.dispose();
            bondMat.dispose();
            outerRingMat.dispose();
            tickMat.dispose();
            renderer.dispose();
          });
        })
        .catch(() => {
          // Graceful fallback to static poster
        });
    }, 120);

    return () => {
      disposed = true;
      window.clearTimeout(startTimer);
      cancelAnimationFrame(rafId);
      cleanupFns.forEach((fn) => fn());
    };
  }, []);

  return (
    <div className="reticle-box relative flex flex-col border border-[#6bff8e]/30 bg-[#09110d]/92 shadow-[0_24px_70px_rgba(0,0,0,0.7)]">
      {/* Top optical HUD bar */}
      <div className="font-mono-tech flex items-center justify-between border-b border-[#6bff8e]/15 px-4 py-2.5 text-[10px] uppercase tracking-[0.15em] text-[#9bb5a5]">
        <span>3D SPECTROSCOPY · PARACETAMOL 650MG</span>
        <span className="text-[#6bff8e]">PMBJP #511</span>
      </div>

      {/* 3D Interactive Stage */}
      <div className="relative h-[300px] w-full cursor-grab active:cursor-grabbing sm:h-[340px]">
        <div
          ref={hostRef}
          className="h-full w-full"
          aria-label="Interactive 3D split capsule revealing the shared Paracetamol molecule"
        />
        {!ready3d && (
          <div className="pointer-events-none absolute inset-0">
            <StaticCapsulePoster split={split} />
          </div>
        )}

        {/* Floating callout tags tied to upper amber & lower phosphor halves */}
        <div className="pointer-events-none absolute top-3 left-3 border border-[#ffb547]/45 bg-[#070b09]/85 px-2.5 py-1.5 backdrop-blur-xs">
          <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[#ffb547]">
            BRANDED · DOLO 650
          </div>
          <div className="font-mono-tech text-sm font-bold tabular-nums text-[#edf5ef]">
            ₹2.28<span className="text-[10px] font-normal text-[#9bb5a5]">/tab</span>
          </div>
        </div>

        <div className="pointer-events-none absolute right-3 bottom-3 border border-[#6bff8e]/45 bg-[#070b09]/85 px-2.5 py-1.5 text-right backdrop-blur-xs">
          <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[#6bff8e]">
            JAN AUSHADHI #511
          </div>
          <div className="font-mono-tech text-sm font-bold tabular-nums text-[#6bff8e]">
            ₹0.94<span className="text-[10px] font-normal text-[#9bb5a5]">/tab</span>
          </div>
        </div>
      </div>

      {/* Bottom control & readout bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#6bff8e]/15 bg-[#070c09] px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="font-mono-tech text-xl font-bold tabular-nums text-[#6bff8e]">
            59% LOWER
          </span>
          <span className="font-mono-tech text-[11px] uppercase text-[#769282]">
            SAME MOLECULE
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSplit((s) => !s)}
            className="font-mono-tech border border-[#6bff8e]/35 bg-[#0d1812] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#6bff8e] transition hover:bg-[#6bff8e] hover:text-[#041209]"
          >
            {split ? "Seal Capsule" : "Split Capsule"}
          </button>
          <Link
            href="/medicine/dolo-650-tablet"
            className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[#edf5ef] underline decoration-[#6bff8e] underline-offset-4 hover:text-[#6bff8e]"
          >
            Inspect →
          </Link>
        </div>
      </div>
    </div>
  );
}

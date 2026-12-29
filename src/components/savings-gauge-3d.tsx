"use client";

import { useEffect, useRef, useState } from "react";

/** Lightweight Three.js 3D dual-column spectral comparison bar (branded vs Jan Aushadhi). */
export default function SavingsGauge3D({
  brandValue,
  genericValue,
  brandLabel = "BRANDED",
  genericLabel = "JAN AUSHADHI",
  heightClass = "h-[168px]",
}: {
  brandValue: number;
  genericValue: number;
  brandLabel?: string;
  genericLabel?: string;
  heightClass?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  const ratio =
    brandValue > 0 ? Math.max(0.08, Math.min(1, genericValue / brandValue)) : 1;
  const ratioRef = useRef(ratio);
  useEffect(() => {
    ratioRef.current = ratio;
  }, [ratio]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 2) {
      return;
    }

    let disposed = false;
    let rafId = 0;
    let cleanup: (() => void) | undefined;

    const timer = window.setTimeout(() => {
      import("three")
        .then((THREE) => {
          if (disposed || !container) return;
          const w = container.clientWidth || 320;
          const h = container.clientHeight || 168;
          const isMobile = window.innerWidth < 640;

          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 50);
          camera.position.set(0, 1.35, 5.2);
          camera.lookAt(0, 0.25, 0);

          const renderer = new THREE.WebGLRenderer({
            antialias: !isMobile,
            alpha: true,
            powerPreference: "high-performance",
          });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5));
          renderer.setSize(w, h);
          container.innerHTML = "";
          container.appendChild(renderer.domElement);
          renderer.domElement.style.display = "block";
          renderer.domElement.style.width = "100%";
          renderer.domElement.style.height = "100%";

          scene.add(new THREE.AmbientLight(0xdff7e8, 0.7));
          const dir = new THREE.DirectionalLight(0xffffff, 1.9);
          dir.position.set(3, 5, 4);
          scene.add(dir);

          const group = new THREE.Group();
          scene.add(group);

          // Ground grid ring
          const ringGeo = new THREE.RingGeometry(1.55, 1.6, 64);
          const ringMat = new THREE.MeshBasicMaterial({
            color: 0x6bff8e,
            transparent: true,
            opacity: 0.22,
            side: THREE.DoubleSide,
          });
          const ring = new THREE.Mesh(ringGeo, ringMat);
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = -0.65;
          group.add(ring);

          // Branded thermal column (full height = 1.8)
          const colGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.8, 32);
          const brandMat = new THREE.MeshPhysicalMaterial({
            color: 0xffb547,
            metalness: 0.28,
            roughness: 0.22,
            clearcoat: 0.9,
            emissive: 0x452503,
            emissiveIntensity: 0.35,
          });
          const brandMesh = new THREE.Mesh(colGeo, brandMat);
          brandMesh.position.set(-0.85, 0.25, 0);
          group.add(brandMesh);

          // Generic phosphor column (scaled dynamically by ratio)
          const genMat = new THREE.MeshPhysicalMaterial({
            color: 0x6bff8e,
            metalness: 0.18,
            roughness: 0.18,
            clearcoat: 1.0,
            emissive: 0x0f5425,
            emissiveIntensity: 0.55,
          });
          const genMesh = new THREE.Mesh(colGeo, genMat);
          genMesh.position.set(0.85, -0.65 + 0.9 * ratioRef.current, 0);
          genMesh.scale.y = ratioRef.current;
          group.add(genMesh);

          let visible = true;
          const io = new IntersectionObserver(
            (entries) => {
              visible = entries[0]?.isIntersecting ?? true;
            },
            { threshold: 0.05 }
          );
          io.observe(container);

          const ro = new ResizeObserver(() => {
            if (!container || disposed) return;
            const nw = container.clientWidth || 320;
            const nh = container.clientHeight || 168;
            camera.aspect = nw / nh;
            camera.updateProjectionMatrix();
            renderer.setSize(nw, nh);
          });
          ro.observe(container);

          let curScale = ratioRef.current;
          const clock = new THREE.Clock();
          const tick = () => {
            if (disposed) return;
            rafId = requestAnimationFrame(tick);
            if (!visible) return;
            const t = clock.getElapsedTime();
            curScale += (ratioRef.current - curScale) * 0.08;
            genMesh.scale.y = curScale;
            genMesh.position.y = -0.65 + 0.9 * curScale;
            group.rotation.y = Math.sin(t * 0.55) * 0.28;
            renderer.render(scene, camera);
          };

          setReady(true);
          tick();

          cleanup = () => {
            io.disconnect();
            ro.disconnect();
            ringGeo.dispose();
            ringMat.dispose();
            colGeo.dispose();
            brandMat.dispose();
            genMat.dispose();
            renderer.dispose();
          };
        })
        .catch(() => {});
    }, 150);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      cancelAnimationFrame(rafId);
      cleanup?.();
    };
  }, []);

  return (
    <div className={`relative w-full overflow-hidden border border-[#6bff8e]/20 bg-[#070d0a] ${heightClass}`}>
      <div ref={hostRef} className="h-full w-full" aria-hidden="true" />
      {!ready && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-end justify-center gap-12 px-8 pb-6 pt-6"
        >
          <div className="h-full w-12 bg-gradient-to-t from-[#9c6210] to-[#ffb547]" />
          <div
            className="w-12 bg-gradient-to-t from-[#196b34] to-[#6bff8e]"
            style={{ height: `${Math.round(ratio * 100)}%` }}
          />
        </div>
      )}
      <div className="font-mono-tech pointer-events-none absolute inset-x-3 bottom-2 flex items-center justify-between text-[10px] uppercase tracking-wider">
        <span className="text-[#ffb547]">{brandLabel}</span>
        <span className="text-[#6bff8e]">{genericLabel}</span>
      </div>
    </div>
  );
}

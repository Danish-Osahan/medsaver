"use client";

import { useEffect, useRef, useState } from "react";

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

/** Interactive Blender-modeled 3x2 foil blister pack & scored tablets showcase for /calculator. */
export default function BlisterProp3D() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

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
        import("three/examples/jsm/environments/RoomEnvironment.js"),
      ])
        .then(async ([THREE, { GLTFLoader }, { DRACOLoader }, { RoomEnvironment }]) => {
          if (disposed || !container) return;

          const w = container.clientWidth || 340;
          const h = container.clientHeight || 168;
          const isMobile = window.innerWidth < 640;

          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(30, w / h, 0.1, 50);
          camera.position.set(0, 2.3, 4.1);
          camera.lookAt(0, 0.05, 0);

          const renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
          });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
          renderer.setSize(w, h);
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 0.78;
          renderer.outputColorSpace = THREE.SRGBColorSpace;
          container.innerHTML = "";
          container.appendChild(renderer.domElement);
          renderer.domElement.style.display = "block";
          renderer.domElement.style.width = "100%";
          renderer.domElement.style.height = "100%";

          const pmrem = new THREE.PMREMGenerator(renderer);
          const roomEnv = new RoomEnvironment();
          const envRT = pmrem.fromScene(roomEnv, 0.04);
          scene.environment = envRT.texture;
          roomEnv.dispose();

          const key = new THREE.DirectionalLight(0xeefcf3, 1.05);
          key.position.set(3, 5, 3);
          scene.add(key);

          const amberRim = new THREE.PointLight(0xffa428, 7, 12);
          amberRim.position.set(-3, 1.5, -1.5);
          scene.add(amberRim);

          const greenRim = new THREE.PointLight(0x38ff72, 7.5, 12);
          greenRim.position.set(3, 1.2, 2.2);
          scene.add(greenRim);

          const stage = new THREE.Group();
          scene.add(stage);

          const dracoLoader = new DRACOLoader();
          dracoLoader.setDecoderPath("/draco/");
          const gltfLoader = new GLTFLoader();
          gltfLoader.setDRACOLoader(dracoLoader);

          try {
            const gltf = await gltfLoader.loadAsync("/models/pharma-props.glb");
            if (disposed) {
              dracoLoader.dispose();
              return;
            }
            gltf.scene.traverse((obj) => {
              if ((obj as InstanceType<typeof THREE.Mesh>).isMesh) {
                const mesh = obj as InstanceType<typeof THREE.Mesh>;
                const mat = mesh.material as InstanceType<typeof THREE.MeshPhysicalMaterial>;
                if (mat && mat.isMeshStandardMaterial) {
                  if (mesh.name.includes("Blister_Foil")) {
                    mat.envMapIntensity = 0.85;
                    mat.color.setHex(0x8ea698);
                    mat.metalness = 0.92;
                    mat.roughness = 0.28;
                  } else if (mesh.name.includes("Blister_PVC")) {
                    mat.envMapIntensity = 0.85;
                    mat.transparent = true;
                    mat.opacity = 0.32;
                    mat.roughness = 0.05;
                    mat.clearcoat = 1.0;
                    mat.depthWrite = false;
                  } else {
                    mat.envMapIntensity = 0.35;
                    mat.color.multiplyScalar(0.75);
                    mat.roughness = Math.max(mat.roughness, 0.45);
                  }
                  mat.needsUpdate = true;
                }
              }
            });
            gltf.scene.scale.setScalar(0.86);
            stage.add(gltf.scene);
          } catch {
            dracoLoader.dispose();
            return;
          }

          let dragging = false;
          let lastX = 0;
          let rotY = -0.35;
          let curY = -0.35;

          const onDown = (e: PointerEvent) => {
            dragging = true;
            lastX = e.clientX;
            renderer.domElement.setPointerCapture(e.pointerId);
          };
          const onMove = (e: PointerEvent) => {
            if (!dragging) return;
            rotY += (e.clientX - lastX) * 0.012;
            lastX = e.clientX;
          };
          const onUp = (e: PointerEvent) => {
            dragging = false;
            try {
              renderer.domElement.releasePointerCapture(e.pointerId);
            } catch {
              /* ignore */
            }
          };
          const onResize = () => {
            if (!container) return;
            const nw = container.clientWidth || 340;
            const nh = container.clientHeight || 168;
            camera.aspect = nw / nh;
            camera.updateProjectionMatrix();
            renderer.setSize(nw, nh);
          };

          renderer.domElement.addEventListener("pointerdown", onDown);
          renderer.domElement.addEventListener("pointermove", onMove);
          renderer.domElement.addEventListener("pointerup", onUp);
          window.addEventListener("resize", onResize);

          const clock = new THREE.Clock();
          const tick = () => {
            if (disposed) return;
            rafId = window.requestAnimationFrame(tick);
            const t = clock.getElapsedTime();
            if (!dragging) rotY += 0.004;
            curY += (rotY - curY) * 0.08;
            stage.rotation.y = curY;
            stage.rotation.x = 0.22 + Math.sin(t * 0.8) * 0.06;
            stage.position.y = Math.sin(t * 1.1) * 0.05;
            renderer.render(scene, camera);
          };
          tick();
          setReady(true);

          cleanups.push(() => {
            window.cancelAnimationFrame(rafId);
            renderer.domElement.removeEventListener("pointerdown", onDown);
            renderer.domElement.removeEventListener("pointermove", onMove);
            renderer.domElement.removeEventListener("pointerup", onUp);
            window.removeEventListener("resize", onResize);
            dracoLoader.dispose();
            envRT.dispose();
            pmrem.dispose();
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
    <div className="relative h-[156px] w-full overflow-hidden border border-[#6bff8e]/20 bg-[radial-gradient(70%_70%_at_50%_50%,rgba(22,82,50,0.22),rgba(7,11,9,0.96)_75%)]">
      {!ready && (
        <div className="font-mono-tech flex h-full w-full items-center justify-center text-[10px] uppercase tracking-[0.16em] text-[#769282]">
          30-DAY BLISTER PACK SPECIMEN
        </div>
      )}
      <div
        ref={hostRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D aluminum foil blister pack and scored tablets"
      />
      <div className="pointer-events-none absolute right-2.5 bottom-2 font-mono-tech text-[9px] uppercase tracking-[0.14em] text-[#6bff8e]/75">
        DRAG TO INSPECT · 3D BLISTER
      </div>
    </div>
  );
}

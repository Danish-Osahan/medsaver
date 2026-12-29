"use client";

export type QualityTier = "high" | "low" | "static";

let cachedWebGL: boolean | null = null;
let cachedTier: QualityTier | null = null;
let cachedSoftwareGpu = false;

/**
 * Check WebGL availability ONCE per page load and immediately release the probe context
 * so we never leak extra WebGL contexts.
 */
export function hasWebGL(): boolean {
  if (typeof window === "undefined") return false;
  if (cachedWebGL !== null) return cachedWebGL;
  try {
    const c = document.createElement("canvas");
    const gl =
      (c.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) as WebGL2RenderingContext | null) ||
      (c.getContext("webgl", { failIfMajorPerformanceCaveat: false }) as WebGLRenderingContext | null);
    if (!gl) {
      cachedWebGL = false;
      return false;
    }
    try {
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      if (dbg) {
        const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
        cachedSoftwareGpu = /swiftshader|llvmpipe|software|basic render/i.test(renderer);
      }
    } catch {
      // ignore
    }
    try {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      // ignore
    }
    cachedWebGL = true;
    return true;
  } catch {
    cachedWebGL = false;
    return false;
  }
}

export function getQualityTier(): QualityTier {
  if (typeof window === "undefined") return "static";
  if (cachedTier !== null) return cachedTier;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    cachedTier = "static";
    return cachedTier;
  }
  if (!hasWebGL()) {
    cachedTier = "static";
    return cachedTier;
  }
  const cores = typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (cores <= 2 || (typeof mem === "number" && mem <= 2)) {
    cachedTier = "static";
    return cachedTier;
  }
  const isMobile = window.innerWidth < 768;
  if (isMobile || cores <= 4 || cachedSoftwareGpu) {
    cachedTier = "low";
    return cachedTier;
  }
  cachedTier = "high";
  return cachedTier;
}

export function getInitialDpr(tier: QualityTier): number {
  if (typeof window === "undefined") return 1;
  const dpr = window.devicePixelRatio || 1;
  const isMobile = window.innerWidth < 768;
  if (tier === "low") return Math.min(dpr, isMobile ? 1 : 1.15);
  return Math.min(dpr, isMobile ? 1.25 : 1.5);
}

/**
 * Coordinates all mounted 3D scenes so at most ONE scene renders actively at a time,
 * off-screen scenes are completely paused, and background tabs pause all rAF loops.
 */
type SceneEntry = {
  id: number;
  el: Element;
  ratio: number;
  visible: boolean;
  onActiveChange: (active: boolean) => void;
};

let nextSceneId = 1;
const entries = new Map<number, SceneEntry>();
let activeSceneId: number | null = null;
let visListenerBound = false;

function recomputeActive() {
  const hidden = typeof document !== "undefined" && document.hidden;
  let winner: SceneEntry | null = null;
  if (!hidden) {
    for (const entry of entries.values()) {
      if (!entry.visible) continue;
      if (!winner || entry.ratio > winner.ratio) {
        winner = entry;
      }
    }
  }
  const nextId = winner ? winner.id : null;
  if (nextId === activeSceneId) return;
  activeSceneId = nextId;
  for (const entry of entries.values()) {
    entry.onActiveChange(entry.id === activeSceneId);
  }
}

export function registerManagedScene(
  el: Element,
  onActiveChange: (active: boolean) => void,
  rootMargin = "120px"
): () => void {
  const id = nextSceneId++;
  const entry: SceneEntry = {
    id,
    el,
    ratio: 0,
    visible: false,
    onActiveChange,
  };
  entries.set(id, entry);

  if (!visListenerBound && typeof document !== "undefined") {
    visListenerBound = true;
    document.addEventListener("visibilitychange", recomputeActive);
  }

  let io: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== "undefined") {
    io = new IntersectionObserver(
      (obsEntries) => {
        const first = obsEntries[0];
        if (!first) return;
        entry.visible = first.isIntersecting;
        entry.ratio = first.intersectionRatio;
        recomputeActive();
      },
      { rootMargin, threshold: [0, 0.15, 0.4, 0.7, 1] }
    );
    io.observe(el);
  } else {
    entry.visible = true;
    entry.ratio = 1;
    recomputeActive();
  }

  return () => {
    io?.disconnect();
    entries.delete(id);
    if (activeSceneId === id) activeSceneId = null;
    recomputeActive();
  };
}

/**
 * Adaptive DPR governor: monitors frame times while active and steps DPR down
 * if the GPU struggles, or triggers static fallback if FPS collapses.
 */
export function createAdaptiveDpr(
  renderer: { setPixelRatio: (r: number) => void; getPixelRatio: () => number },
  initialDpr: number,
  onFallback?: () => void
) {
  let currentDpr = initialDpr;
  let frameCount = 0;
  let accumMs = 0;
  let slowWindows = 0;

  return {
    sample(deltaMs: number) {
      if (deltaMs <= 0 || deltaMs > 500) return;
      frameCount += 1;
      accumMs += deltaMs;
      if (frameCount < 24) return;
      const avg = accumMs / frameCount;
      frameCount = 0;
      accumMs = 0;

      if (avg > 32 && currentDpr > 0.75) {
        currentDpr = Math.max(0.75, Math.round((currentDpr - 0.25) * 100) / 100);
        renderer.setPixelRatio(currentDpr);
        slowWindows += 1;
      } else if (avg > 60) {
        slowWindows += 1;
      } else if (avg < 22) {
        slowWindows = 0;
      }

      if (slowWindows >= 3 && onFallback) {
        onFallback();
      }
    },
  };
}

/**
 * Shared Draco + GLTF loader with in-memory template caching so multiple views
 * of the same GLB (e.g. capsule-hero.glb in Hero + ScrollStory) only download and decode ONCE.
 */
const glbCache = new Map<string, Promise<import("three").Group>>();

export async function loadCachedGlb(url: string): Promise<import("three").Group> {
  let pending = glbCache.get(url);
  if (!pending) {
    pending = Promise.all([
      import("three/examples/jsm/loaders/GLTFLoader.js"),
      import("three/examples/jsm/loaders/DRACOLoader.js"),
    ]).then(async ([{ GLTFLoader }, { DRACOLoader }]) => {
      const draco = new DRACOLoader();
      draco.setDecoderPath("/draco/");
      const loader = new GLTFLoader();
      loader.setDRACOLoader(draco);
      try {
        const gltf = await loader.loadAsync(url);
        return gltf.scene;
      } finally {
        draco.dispose();
      }
    });
    glbCache.set(url, pending);
    pending.catch(() => glbCache.delete(url));
  }
  const scene = await pending;
  return scene.clone(true);
}

/** Recursively dispose geometries and materials in a Three.js Object3D tree. */
export function disposeObject3D(root: import("three").Object3D) {
  root.traverse((obj) => {
    const mesh = obj as import("three").Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        m.dispose();
      }
    }
  });
}

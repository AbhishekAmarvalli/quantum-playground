import type * as THREE from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import type { ThreeNS } from "./types";

/** Shared Three.js stage used by the focused 3D diagrams on the Circuit Lab and
 *  Treasure Hunt pages. Mirrors the lighting / controls / label renderer of the
 *  3D component lab so every model sits on the same cream stage. */

export type FrameFn = (t: number, dt: number) => void;

export type StageLabel = { el: HTMLDivElement; obj: CSS2DObject };

export type Stage = {
  T: ThreeNS;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  renderer: THREE.WebGLRenderer;
  labels: THREE.Group;
  setFrame: (fn: FrameFn | null) => void;
  label: (text: string, cls: string, pos: [number, number, number]) => StageLabel;
  clearLabels: () => void;
  setCamera: (
    pos: [number, number, number],
    target: [number, number, number],
    min: number,
    max: number,
  ) => void;
  addTap: (fn: (clientX: number, clientY: number) => void) => () => void;
  dispose: () => void;
};

export async function createStage(container: HTMLElement): Promise<Stage> {
  const T = await import("three");
  const [{ OrbitControls }, { CSS2DRenderer, CSS2DObject }] = await Promise.all([
    import("three/examples/jsm/controls/OrbitControls.js"),
    import("three/examples/jsm/renderers/CSS2DRenderer.js"),
  ]);

  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  container.appendChild(canvas);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = "lab3d-labels";
  container.appendChild(labelRenderer.domElement);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(36, 1, 0.1, 160);

  scene.add(new T.HemisphereLight(0xfff3e6, 0xc98a63, 1.25));
  const key = new T.DirectionalLight(0xfff1e0, 2.2);
  key.position.set(6, 11, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -12;
  key.shadow.camera.right = 12;
  key.shadow.camera.top = 12;
  key.shadow.camera.bottom = -8;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 48;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.025;
  scene.add(key);
  const fill = new T.DirectionalLight(0xffd7bd, 0.85);
  fill.position.set(-7, 5, -6);
  scene.add(fill);
  const rim = new T.DirectionalLight(0xffffff, 0.45);
  rim.position.set(0, 4, -9);
  scene.add(rim);

  const labels = new T.Group();
  scene.add(labels);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = false;
  controls.rotateSpeed = 0.75;
  controls.zoomSpeed = 0.85;
  controls.minPolarAngle = 0.18;
  controls.maxPolarAngle = Math.PI * 0.56;

  const resize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    labelRenderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1.1 ? Math.min(56, 36 + (1.1 - camera.aspect) * 24) : 36;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  let inView = true;
  const io = new IntersectionObserver(
    (entries) => {
      inView = entries[0]?.isIntersecting ?? true;
    },
    { rootMargin: "140px" },
  );
  io.observe(container);

  let frame: FrameFn | null = null;
  let raf = 0;
  let last = performance.now();
  const animate = (now: number) => {
    raf = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!inView) return;
    controls.update();
    if (frame) frame(now / 1000, dt);
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  };
  raf = requestAnimationFrame(animate);

  const stage: Stage = {
    T,
    scene,
    camera,
    controls,
    renderer,
    labels,
    setFrame(fn) {
      frame = fn;
    },
    label(text, cls, pos) {
      const el = document.createElement("div");
      el.className = cls;
      el.textContent = text;
      const obj = new CSS2DObject(el);
      obj.position.set(pos[0], pos[1], pos[2]);
      labels.add(obj);
      return { el, obj };
    },
    clearLabels() {
      for (const child of [...labels.children]) {
        const el = (child as CSS2DObject).element as HTMLElement | undefined;
        el?.remove();
        labels.remove(child);
      }
    },
    setCamera(pos, target, min, max) {
      camera.position.set(pos[0], pos[1], pos[2]);
      controls.target.set(target[0], target[1], target[2]);
      controls.minDistance = min;
      controls.maxDistance = max;
      controls.update();
    },
    addTap(fn) {
      let sx = 0;
      let sy = 0;
      let st = 0;
      const down = (e: PointerEvent) => {
        sx = e.clientX;
        sy = e.clientY;
        st = performance.now();
      };
      const up = (e: PointerEvent) => {
        const moved = Math.hypot(e.clientX - sx, e.clientY - sy);
        if (moved < 6 && performance.now() - st < 600) fn(e.clientX, e.clientY);
      };
      canvas.addEventListener("pointerdown", down);
      canvas.addEventListener("pointerup", up);
      return () => {
        canvas.removeEventListener("pointerdown", down);
        canvas.removeEventListener("pointerup", up);
      };
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      frame = null;
      controls.dispose();
      renderer.dispose();
      canvas.remove();
      labelRenderer.domElement.remove();
    },
  };
  return stage;
}

/** Dispose every geometry and material under an object before rebuilding. */
export function disposeObject(obj: THREE.Object3D) {
  const mats = new Set<THREE.Material>();
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[];
    (Array.isArray(mat) ? mat : [mat]).forEach((m) => mats.add(m));
  });
  mats.forEach((m) => m.dispose());
}

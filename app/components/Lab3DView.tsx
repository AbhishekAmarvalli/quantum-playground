"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type * as THREE from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { BUILDERS, CATEGORIES, STATIONS, STATION_BY_ID, type CategoryId, type StationId } from "./lab3d";
import type { BuiltStation, LabEnv, ThreeNS } from "./lab3d/types";

type Handle = {
  T: ThreeNS;
  renderer: THREE.WebGLRenderer;
  labelRenderer: CSS2DRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  makeLabel: (el: HTMLElement) => CSS2DObject;
};

type SceneObjs = {
  station: BuiltStation;
  labels: Map<string, { el: HTMLButtonElement; obj: CSS2DObject }>;
  cleanupDom: () => void;
};

function disposeStation(h: Handle, station: BuiltStation) {
  h.scene.remove(station.group);
  station.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => m.dispose());
    }
  });
}

function applyHighlight(cur: SceneObjs | null, partId: string) {
  if (!cur) return;
  for (const p of cur.station.parts) {
    const on = p.id === partId;
    for (const m of p.mats) {
      const prev = m.userData.__hi as { e: number; i: number } | undefined;
      if (on) {
        if (!prev) m.userData.__hi = { e: m.emissive.getHex(), i: m.emissiveIntensity };
        m.emissive.setHex(0xff8a55);
        m.emissiveIntensity = Math.max(m.emissiveIntensity, 0.09);
      } else if (prev) {
        m.emissive.setHex(prev.e);
        m.emissiveIntensity = prev.i;
        delete m.userData.__hi;
      }
    }
  }
  cur.labels.forEach((l, id) => {
    const on = id === partId;
    l.el.classList.toggle("is-active", on);
    l.el.setAttribute("aria-pressed", on ? "true" : "false");
  });
}

/**
 * Interactive 3D component lab rendered with Three.js on a cream showcase
 * stage. Sixteen orbitable models are grouped into three shelves — eight
 * qubit modalities, the systems / engineering stack (cryostat, wiring, QPU
 * package, readout, interconnects, circuit knitting) and error management
 * (noise characterization, surface-code QEC). Click any floating label or
 * part chip to highlight a component and read its specs. Three.js loads
 * lazily in an effect so it never runs during SSR.
 */
export default function Lab3D() {
  const [cat, setCat] = useState<CategoryId>("machine");
  const [stationId, setStationId] = useState<StationId>("overview");
  const [partId, setPartId] = useState<string>("fridge");
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [exploded, setExploded] = useState(true);
  const [pulseCount, setPulseCount] = useState(0);
  const [builtCount, setBuiltCount] = useState(0);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<Handle | null>(null);
  const objsRef = useRef<SceneObjs | null>(null);
  const envRef = useRef<LabEnv>({ explode: 0, pulse: 0 });
  const autoRef = useRef(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lastByCat = useRef<Record<CategoryId, StationId>>({
    qubits: "transmon",
    machine: "overview",
    errors: "noise",
  });

  const meta = STATION_BY_ID[stationId];
  const catStations = STATIONS.filter((s) => s.cat === cat);
  const catMeta = CATEGORIES.find((c) => c.id === meta.cat) ?? CATEGORIES[0];
  const part = meta.parts.find((p) => p.id === partId) ?? meta.parts[0];
  const action = meta.action;
  const collapsed = action?.kind === "explode" && !exploded;

  /* ---------------- three.js bootstrap (once) ---------------- */
  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let ro: ResizeObserver | null = null;
    let io: IntersectionObserver | null = null;
    let inView = true;
    let cleanupFns: (() => void)[] = [];

    (async () => {
      try {
        const T = await import("three");
        const [{ OrbitControls }, { CSS2DRenderer, CSS2DObject }] = await Promise.all([
          import("three/examples/jsm/controls/OrbitControls.js"),
          import("three/examples/jsm/renderers/CSS2DRenderer.js"),
        ]);
        const container = mountRef.current;
        if (cancelled || !container) return;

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
        const camera = new T.PerspectiveCamera(36, 1, 0.1, 140);

        scene.add(new T.HemisphereLight(0xfff3e6, 0xc98a63, 1.25));
        const key = new T.DirectionalLight(0xfff1e0, 2.2);
        key.position.set(6, 11, 8);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.camera.left = -9;
        key.shadow.camera.right = 9;
        key.shadow.camera.top = 10;
        key.shadow.camera.bottom = -6;
        key.shadow.camera.near = 1;
        key.shadow.camera.far = 44;
        key.shadow.bias = -0.0005;
        key.shadow.normalBias = 0.025;
        scene.add(key);
        const fill = new T.DirectionalLight(0xffd7bd, 0.85);
        fill.position.set(-7, 5, -6);
        scene.add(fill);
        const rim = new T.DirectionalLight(0xffffff, 0.45);
        rim.position.set(0, 4, -9);
        scene.add(rim);

        const controls = new OrbitControls(camera, canvas);
        controls.enableDamping = true;
        controls.dampingFactor = 0.075;
        controls.enablePan = false;
        controls.rotateSpeed = 0.75;
        controls.zoomSpeed = 0.85;
        controls.autoRotateSpeed = 1.15;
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
        ro = new ResizeObserver(resize);
        ro.observe(container);
        io = new IntersectionObserver(
          (entries) => {
            inView = entries[0]?.isIntersecting ?? true;
          },
          { rootMargin: "140px" },
        );
        io.observe(container);

        const handle: Handle = {
          T,
          renderer,
          labelRenderer,
          scene,
          camera,
          controls,
          makeLabel: (el) => new CSS2DObject(el),
        };
        handleRef.current = handle;
        setReady(true);

        let last = performance.now();
        const animate = (now: number) => {
          raf = requestAnimationFrame(animate);
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          if (!inView) return;
          controls.autoRotate = autoRef.current;
          controls.update();
          const cur = objsRef.current;
          if (cur) cur.station.update?.(now / 1000, dt, envRef.current);
          renderer.render(scene, camera);
          labelRenderer.render(scene, camera);
        };
        raf = requestAnimationFrame(animate);

        cleanupFns = [
          () => {
            cancelAnimationFrame(raf);
            ro?.disconnect();
            io?.disconnect();
            const cur = objsRef.current;
            if (cur) {
              disposeStation(handle, cur.station);
              cur.cleanupDom();
              objsRef.current = null;
            }
            controls.dispose();
            renderer.dispose();
            canvas.remove();
            labelRenderer.domElement.remove();
            handleRef.current = null;
          },
        ];
      } catch (err) {
        if (!cancelled) {
          console.warn("3D lab failed to initialise:", err);
          setFailed(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      cleanupFns.forEach((fn) => fn());
      cleanupFns = [];
    };
  }, []);

  /* ---------------- build the active station ---------------- */
  useEffect(() => {
    const h = handleRef.current;
    if (!h || !ready) return;
    const prev = objsRef.current;
    if (prev) {
      disposeStation(h, prev.station);
      prev.cleanupDom();
      objsRef.current = null;
    }

    const m = STATION_BY_ID[stationId];
    const station = BUILDERS[stationId](h.T);
    h.scene.add(station.group);

    const labels = new Map<string, { el: HTMLButtonElement; obj: CSS2DObject }>();
    const domEls: HTMLElement[] = [];
    for (const bp of station.parts) {
      const spec = m.parts.find((p) => p.id === bp.id);
      if (!spec) continue;
      const el = document.createElement("button");
      el.type = "button";
      el.className = "lab3d-label";
      el.textContent = spec.label;
      el.title = spec.title;
      el.setAttribute("aria-label", `Show ${spec.title}`);
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        setPartId(bp.id);
      });
      const obj = h.makeLabel(el);
      obj.position.set(bp.anchor[0], bp.anchor[1], bp.anchor[2]);
      bp.labelParent.add(obj);
      labels.set(bp.id, { el, obj });
      domEls.push(el);
    }
    for (const tag of station.tags ?? []) {
      const el = document.createElement("span");
      el.className = "lab3d-tick";
      el.textContent = tag.text;
      const obj = h.makeLabel(el);
      obj.position.set(tag.pos[0], tag.pos[1], tag.pos[2]);
      (tag.parent ?? station.group).add(obj);
      domEls.push(el);
    }

    objsRef.current = {
      station,
      labels,
      cleanupDom: () => domEls.forEach((el) => el.remove()),
    };

    const cam = station.camera;
    h.camera.position.set(cam.pos[0], cam.pos[1], cam.pos[2]);
    h.controls.target.set(cam.target[0], cam.target[1], cam.target[2]);
    h.controls.minDistance = cam.min;
    h.controls.maxDistance = cam.max;
    h.controls.update();

    envRef.current.explode = stationId === "package" ? 1 : 0;
    envRef.current.pulse = 0;
    setPartId(stationId === "overview" ? "fridge" : m.parts[0].id);
    setBuiltCount((n) => n + 1);
  }, [stationId, ready]);

  /* ---------------- highlight selected part ---------------- */
  useEffect(() => {
    applyHighlight(objsRef.current, partId);
  }, [partId, builtCount]);

  /* ---------------- env mirrors ---------------- */
  useEffect(() => {
    envRef.current.explode = stationId === "package" && exploded ? 1 : 0;
  }, [exploded, stationId]);
  useEffect(() => {
    envRef.current.pulse = pulseCount;
  }, [pulseCount]);
  useEffect(() => {
    autoRef.current = autoRotate;
  }, [autoRotate]);

  const selectStation = useCallback((id: StationId) => {
    const m = STATION_BY_ID[id];
    lastByCat.current[m.cat] = id;
    setCat(m.cat);
    setStationId(id);
    setExploded(id === "package");
    setPulseCount(0);
  }, []);

  const selectCategory = useCallback(
    (id: CategoryId) => {
      const fallback = STATIONS.find((s) => s.cat === id);
      const target = lastByCat.current[id] ?? fallback?.id;
      if (target) selectStation(target);
    },
    [selectStation],
  );

  const resetView = useCallback(() => {
    const h = handleRef.current;
    const cur = objsRef.current;
    if (!h || !cur) return;
    const c = cur.station.camera;
    h.camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
    h.controls.target.set(c.target[0], c.target[1], c.target[2]);
    h.controls.update();
  }, []);

  const runAction = useCallback(() => {
    if (!action) return;
    if (action.kind === "explode") setExploded((v) => !v);
    else setPulseCount((n) => n + 1);
  }, [action]);

  const onTabKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const list = catStations;
    const idx = list.findIndex((s) => s.id === stationId);
    const next = (idx + (e.key === "ArrowRight" ? 1 : -1) + list.length) % list.length;
    selectStation(list[next].id);
    requestAnimationFrame(() => tabRefs.current[next]?.focus());
  };

  return (
    <section className="lab3d-section" id="lab-3d">
      <div className="fviz-head fviz-head--sub">
        <span className="fviz-eyebrow">3D component lab · 16 interactive models</span>
        <h2>&gt; Quantum Hardware in 3D</h2>
        <p>
          Orbit real 3D models across the whole stack: eight qubit modalities, the cryogenic and
          control engineering around them, and the error-management cycle. Drag to rotate, scroll to
          zoom, fire the pulse actions and click any floating label to inspect a component.
        </p>
      </div>

      <div className="lab3d-shell">
        <div className="lab3d-cats" role="group" aria-label="Component categories">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`lab3d-cat${c.id === cat ? " is-active" : ""}`}
              aria-pressed={c.id === cat}
              onClick={() => selectCategory(c.id)}
            >
              <span className="lab3d-cat-name">{c.tab}</span>
              <span className="lab3d-cat-blurb">{c.blurb}</span>
            </button>
          ))}
        </div>

        <div className="lab3d-tabs" role="tablist" aria-label="3D lab components" onKeyDown={onTabKey}>
          {catStations.map((s, i) => (
            <button
              key={s.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`lab3d-tab-${s.id}`}
              aria-selected={s.id === stationId}
              aria-controls="lab3d-panel"
              tabIndex={s.id === stationId ? 0 : -1}
              className={`lab3d-tab${s.id === stationId ? " is-active" : ""}`}
              onClick={() => selectStation(s.id)}
            >
              {s.tab}
            </button>
          ))}
        </div>

        <div className="lab3d-body">
          <div className={`lab3d-stage${collapsed ? " lab3d--collapsed" : ""}`}>
            <div
              className="lab3d-canvas"
              ref={mountRef}
              role="img"
              aria-label={`3D model: ${meta.title}. ${meta.blurb}`}
            />
            {(!ready || failed) && (
              <div className="lab3d-loading" role="status">
                {failed
                  ? "The 3D view needs WebGL, which is unavailable in this browser. Component details are listed in the panel."
                  : "Building 3D model…"}
              </div>
            )}
            <div className="lab3d-hud">
              <span className="lab3d-hint">Drag to orbit · Scroll to zoom</span>
              <div className="lab3d-btns">
                <button
                  type="button"
                  className={`lab3d-btn${autoRotate ? " is-on" : ""}`}
                  aria-pressed={autoRotate}
                  onClick={() => setAutoRotate((v) => !v)}
                >
                  Auto-rotate
                </button>
                {action && (
                  <button
                    type="button"
                    className={`lab3d-btn lab3d-btn--accent${action.kind === "explode" && exploded ? " is-on" : ""}`}
                    aria-pressed={action.kind === "explode" ? exploded : undefined}
                    onClick={runAction}
                  >
                    {action.kind === "explode" ? (exploded ? action.off! : action.on) : action.on}
                  </button>
                )}
                <button type="button" className="lab3d-btn" onClick={resetView}>
                  Reset view
                </button>
              </div>
            </div>
          </div>

          <aside
            className="lab3d-panel"
            id="lab3d-panel"
            role="tabpanel"
            aria-labelledby={`lab3d-tab-${stationId}`}
          >
            <div className="lab3d-panel-head">
              <span className="lab3d-kicker">3D Component Lab · {catMeta.tab}</span>
              <h3>{meta.title}</h3>
              <p>{meta.blurb}</p>
            </div>

            <div className="lab3d-part" aria-live="polite">
              <span className="lab3d-part-tag">{part.tag}</span>
              <h4>{part.title}</h4>
              <p>{part.desc}</p>
              <dl className="lab3d-specs">
                {part.specs.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="lab3d-partlist">
              <span className="lab3d-list-label">Click a component</span>
              <div className="lab3d-chips">
                {meta.parts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`lab3d-chip${p.id === part.id ? " is-active" : ""}`}
                    aria-pressed={p.id === part.id}
                    onClick={() => setPartId(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}

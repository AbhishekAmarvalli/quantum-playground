import type * as THREE from "three";
import type { ThreeNS } from "./types";

/** Shared palette for the 3D lab — warm terracotta, copper, gold and ivory
 *  so the WebGL models sit naturally on the cream OS Visualized page. */
export const C = {
  bg: 0xfef4ec,
  copper: 0xb85c32,
  copperDeep: 0x8f4322,
  gold: 0xd79a52,
  brass: 0xc98643,
  terracotta: 0xa85128,
  terracottaLight: 0xc97b55,
  sand: 0xe9d2bf,
  ivory: 0xfdf6ef,
  ceramic: 0xf3e4d6,
  dark: 0x3c2c24,
  darkSoft: 0x5a463b,
  wine: 0x6b3a28,
  wafer: 0x463b46,
  platinum: 0xd9d2cc,
  glow: 0xff8a4f,
  cool: 0x8fb6c9,
  floor: 0xf6e4d5,
  floorEdge: 0xeed6c4,
};

export type MatOpts = {
  metal?: number;
  rough?: number;
  emissive?: number;
  e?: number;
  opacity?: number;
  side?: "double";
};

export function makeKit(T: ThreeNS) {
  const mat = (color: number, o: MatOpts = {}) => {
    const m = new T.MeshStandardMaterial({
      color,
      roughness: o.rough ?? 0.55,
      metalness: o.metal ?? 0.2,
    });
    if (o.emissive !== undefined) {
      m.emissive = new T.Color(o.emissive);
      m.emissiveIntensity = o.e ?? 0.7;
    }
    if (o.opacity !== undefined) {
      m.transparent = true;
      m.opacity = o.opacity;
      m.depthWrite = false;
    }
    if (o.side === "double") m.side = T.DoubleSide;
    return m;
  };

  const mesh = (geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  const box = (
    w: number,
    h: number,
    d: number,
    material: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
  ) => mesh(new T.BoxGeometry(w, h, d), material, x, y, z);

  const cyl = (
    rTop: number,
    rBot: number,
    h: number,
    material: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    seg = 40,
  ) => mesh(new T.CylinderGeometry(rTop, rBot, h, seg), material, x, y, z);

  const sphere = (
    r: number,
    material: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    seg = 20,
  ) => mesh(new T.SphereGeometry(r, seg, Math.max(10, Math.round(seg * 0.7))), material, x, y, z);

  const torus = (
    r: number,
    tube: number,
    material: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    arc = Math.PI * 2,
  ) => {
    const m = mesh(new T.TorusGeometry(r, tube, 12, 56, arc), material, x, y, z);
    m.rotation.x = Math.PI / 2;
    return m;
  };

  const curve = (pts: [number, number, number][], closed = false) =>
    new T.CatmullRomCurve3(
      pts.map((p) => new T.Vector3(p[0], p[1], p[2])),
      closed,
      "catmullrom",
      0.4,
    );

  const tube = (
    pts: [number, number, number][],
    r: number,
    material: THREE.Material,
    seg = 72,
    closed = false,
  ) => {
    const g = new T.TubeGeometry(curve(pts, closed), seg, r, 8, closed);
    return mesh(g, material);
  };

  return { mat, mesh, box, cyl, sphere, torus, curve, tube };
}

export type Kit = ReturnType<typeof makeKit>;

export function collectMats(obj: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const set = new Set<THREE.MeshStandardMaterial>();
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.Material | THREE.Material[];
    const list = Array.isArray(mat) ? mat : [mat];
    for (const x of list) {
      if ((x as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        set.add(x as THREE.MeshStandardMaterial);
      }
    }
  });
  return [...set];
}

/** A cylinder spanning two points — used for laser beams, bus links and arrows. */
export function beamBetween(
  T: ThreeNS,
  a: [number, number, number],
  b: [number, number, number],
  rTop: number,
  rBot: number,
  material: THREE.Material,
  seg = 12,
) {
  const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  const m = new T.Mesh(new T.CylinderGeometry(rTop, rBot, len, seg), material);
  m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  return m;
}

/** Circular display pedestal with a soft shadow catcher on top. */
export function pedestal(T: ThreeNS, k: Kit, r: number, y: number) {
  const g = new T.Group();
  const body = k.cyl(r, r * 1.03, 0.12, k.mat(C.floorEdge, { rough: 0.85, metal: 0.02 }), 0, y - 0.06, 0, 72);
  body.castShadow = false;
  g.add(body);
  const top = k.cyl(r * 0.94, r * 0.94, 0.02, k.mat(C.ivory, { rough: 0.9, metal: 0.0 }), 0, y + 0.01, 0, 72);
  top.castShadow = false;
  g.add(top);
  const catcher = new T.Mesh(
    new T.CircleGeometry(r * 0.93, 64),
    new T.ShadowMaterial({ opacity: 0.17 }),
  );
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = y + 0.022;
  catcher.receiveShadow = true;
  g.add(catcher);
  return g;
}

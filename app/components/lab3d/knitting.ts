import type * as THREE from "three";
import { C, collectMats, makeKit, pedestal } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

/** Circuit knitting: one large circuit is sliced by a glowing cut plane into
 *  two executable subcircuits (A on the left, B on the right). "Send samples
 *  & stitch" fires A, passes subcircuit samples through the cut, then
 *  recombines them through the classical link into B. */
export function buildKnitting(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];
  group.add(pedestal(T, k, 3.35, 0.08));

  const wy = 1.18;
  const zs = [-0.72, 0, 0.72];

  /* ---------------- circuit board slab on legs ---------------- */
  const legMat = k.mat(C.darkSoft, { metal: 0.45, rough: 0.42 });
  for (const sx of [-2.05, 2.05]) {
    for (const sz of [-1.0, 1.0]) {
      group.add(k.cyl(0.14, 0.16, 0.78, legMat, sx, 0.47, sz, 18));
    }
  }
  group.add(k.box(5.3, 0.15, 2.9, k.mat(0x4f4a55, { metal: 0.35, rough: 0.44 }), 0, 0.905, 0));
  group.add(k.box(5.36, 0.035, 2.96, k.mat(C.copper, { metal: 0.6, rough: 0.38 }), 0, 0.82, 0));

  /* ---------------- subcircuit groups ---------------- */
  const gateMat = k.mat(0xf2e3d3, { metal: 0.25, rough: 0.32, emissive: 0xff9a52, e: 0.06 });
  const gate2Mat = k.mat(C.gold, { metal: 0.72, rough: 0.28, emissive: 0xff8a4f, e: 0.25 });
  const wireMatsA: THREE.MeshStandardMaterial[] = [];
  const wireMatsB: THREE.MeshStandardMaterial[] = [];
  const tileMats: THREE.MeshStandardMaterial[] = [];

  const addWire = (grp: THREE.Group, x0: number, x1: number, m: THREE.Material) => {
    const seg = k.box(x1 - x0, 0.035, 0.06, m, (x0 + x1) / 2, wy, 0);
    seg.position.z = 0; // z assigned per wire below
    return seg;
  };

  const makeSide = (s: -1 | 1) => {
    const grp = new T.Group();
    group.add(grp);
    const wireMat = k.mat(C.gold, { metal: 0.68, rough: 0.3, emissive: 0xff9a52, e: 0.1 });
    (s < 0 ? wireMatsA : wireMatsB).push(wireMat);
    const tileMat = k.mat(s < 0 ? 0x6fa6bc : 0xe0a06a, {
      metal: 0.1,
      rough: 0.4,
      emissive: s < 0 ? 0x4f9cc0 : 0xff9a52,
      e: 0.12,
      opacity: 0.34,
    });
    tileMat.depthWrite = false;
    tileMats.push(tileMat);
    // tinted subcircuit region on the board
    const tile = k.box(2.22, 0.03, 2.5, tileMat, s * 1.39, 0.998, 0);
    tile.castShadow = false;
    grp.add(tile);
    // three qubit wires, severed at the cut (|x| = 0.28)
    for (const z of zs) {
      const w = addWire(grp, s < 0 ? -2.38 : 0.28, s < 0 ? -0.28 : 2.38, wireMat);
      w.position.z = z;
      grp.add(w);
      // cut-face bead
      const beadMat = k.mat(0xffc48a, { metal: 0.2, rough: 0.3, emissive: 0xff9a52, e: 1.2 });
      const bead = k.sphere(0.075, beadMat, s * 0.28, wy, z, 14);
      bead.castShadow = false;
      grp.add(bead);
    }
    // single-qubit gate cubes
    const cube = (x: number, z: number) => {
      grp.add(k.box(0.32, 0.3, 0.32, gateMat, x, wy + 0.03, z));
      grp.add(k.box(0.34, 0.04, 0.34, k.mat(C.brass, { metal: 0.7, rough: 0.3 }), x, wy + 0.19, z));
    };
    // two-qubit gate: two cubes joined by a coupler bar
    const gate2 = (x: number, zA: number, zB: number) => {
      cube(x, zA);
      cube(x, zB);
      grp.add(k.box(0.12, 0.07, Math.abs(zB - zA), gate2Mat, x, wy + 0.02, (zA + zB) / 2));
    };
    if (s < 0) {
      // subcircuit A
      cube(-1.92, zs[0]);
      gate2(-1.28, zs[0], zs[1]);
      gate2(-0.82, zs[1], zs[2]);
    } else {
      // subcircuit B
      gate2(0.82, zs[1], zs[2]);
      cube(1.32, zs[0]);
      gate2(1.78, zs[0], zs[1]);
      cube(1.78, zs[2]);
    }
    return grp;
  };
  const sideA = makeSide(-1);
  const sideB = makeSide(1);
  parts.push({
    id: "subcircuits",
    mats: [...wireMatsA, ...wireMatsB, ...tileMats, ...collectMats(sideA), ...collectMats(sideB)],
    labelParent: group,
    anchor: [-2.0, 1.9, 0.05],
  });

  /* ---------------- the cut plane ---------------- */
  const cut = new T.Group();
  group.add(cut);
  const cutMat = k.mat(0xffa35f, { metal: 0.05, rough: 0.25, emissive: 0xff7a3f, e: 1.3, opacity: 0.26, side: "double" });
  cutMat.depthWrite = false;
  const cutPlane = k.box(0.04, 0.86, 2.66, cutMat, 0, wy + 0.3, 0);
  cutPlane.castShadow = false;
  cut.add(cutPlane);
  const edgeMat = k.mat(0xffc48a, { metal: 0.1, rough: 0.3, emissive: 0xff9a52, e: 1.8 });
  cut.add(k.box(0.06, 0.9, 0.06, edgeMat, 0, wy + 0.3, -1.35));
  cut.add(k.box(0.06, 0.9, 0.06, edgeMat, 0, wy + 0.3, 1.35));
  cut.add(k.box(0.06, 0.06, 2.76, edgeMat, 0, wy + 0.75, 0));
  parts.push({
    id: "cut",
    mats: [cutMat, edgeMat],
    labelParent: group,
    anchor: [0.0, 2.36, 0.3],
  });

  /* ---------------- classical stitch link ---------------- */
  const links = new T.Group();
  group.add(links);
  const linkMat = k.mat(C.copper, { metal: 0.72, rough: 0.3, emissive: 0xff9a52, e: 0.16 });
  const linkPts: [number, number, number][] = [
    [-2.35, 1.02, 1.32],
    [-2.12, 1.36, 1.44],
    [-1.05, 1.52, 1.5],
    [0, 1.46, 1.53],
    [1.05, 1.52, 1.5],
    [2.12, 1.36, 1.44],
    [2.35, 1.02, 1.32],
  ];
  const linkCurve = k.curve(linkPts);
  links.add(k.tube(linkPts, 0.055, linkMat, 90));
  for (const s of [-1, 1]) {
    links.add(k.box(0.34, 0.16, 0.34, k.mat(C.darkSoft, { metal: 0.5, rough: 0.4 }), s * 2.35, 1.0, 1.32));
  }
  parts.push({
    id: "links",
    mats: [linkMat, ...collectMats(links)],
    labelParent: group,
    anchor: [1.78, 1.96, 1.05],
  });

  /* ---------------- sample + stitch packets ---------------- */
  const sampleMat = k.mat(0xffd9a8, { metal: 0, rough: 0.25, emissive: 0xffa35f, e: 2.6 });
  const stitchMat = k.mat(0xc8ecf6, { metal: 0, rough: 0.25, emissive: 0x7fd0ee, e: 2.6 });
  const sampleOrbs: THREE.Mesh[] = [];
  for (const z of zs) {
    const o = k.sphere(0.085, sampleMat, 0, 0, 0, 14);
    o.castShadow = false;
    o.visible = false;
    sampleOrbs.push(o);
    group.add(o);
    const t = k.sphere(0.07, stitchMat, 0, 0, 0, 14);
    t.castShadow = false;
    t.visible = false;
    sampleOrbs.push(t);
    group.add(t);
  }
  const sampleMats = [sampleMat, stitchMat];
  const stitchOrbs = sampleOrbs.filter((_, i) => i % 2 === 1);
  const sentOrbs = sampleOrbs.filter((_, i) => i % 2 === 0);

  let lastPulse = 0;
  let pT = 9;

  return {
    group,
    parts,
    update(t, dt, env) {
      if (env.pulse !== lastPulse) {
        lastPulse = env.pulse;
        pT = 0;
      }
      pT += dt;

      const envPulse = pT < 2.5 ? Math.sin(Math.min(1, pT / 2.5) * Math.PI) : 0;
      const flashA = pT < 0.9 ? Math.sin((pT / 0.9) * Math.PI) : 0;
      const flashB = pT > 1.2 && pT < 2.4 ? Math.sin(((pT - 1.2) / 1.2) * Math.PI) : 0;
      const cutPulse = pT > 0.25 && pT < 1.7 ? Math.sin(((pT - 0.25) / 1.45) * Math.PI) : 0;

      wireMatsA.forEach((m) => {
        m.emissiveIntensity = 0.1 + 0.06 * Math.sin(t * 2.4) + 1.8 * flashA;
      });
      wireMatsB.forEach((m) => {
        m.emissiveIntensity = 0.1 + 0.06 * Math.sin(t * 2.4 + 1.2) + 1.8 * flashB;
      });
      tileMats[0].opacity = 0.32 + 0.05 * Math.sin(t * 1.8) + 0.25 * flashA;
      tileMats[1].opacity = 0.32 + 0.05 * Math.sin(t * 1.8 + 1) + 0.25 * flashB;
      cutMat.opacity = 0.32 + 0.05 * Math.sin(t * 2.2) + 0.36 * cutPulse;
      cutMat.emissiveIntensity = 1.35 + 1.8 * cutPulse + 0.4 * envPulse;
      edgeMat.emissiveIntensity = 1.6 + 1.6 * cutPulse;
      linkMat.emissiveIntensity = 0.16 + 0.1 * Math.sin(t * 2.6) + 1.6 * (pT > 0.85 && pT < 2.2 ? Math.sin(((pT - 0.85) / 1.35) * Math.PI) : 0);

      // 1) subcircuit A emits samples toward the cut
      const uS = (pT - 0.12) / 0.62;
      sentOrbs.forEach((o, i) => {
        const on = uS >= 0 && uS <= 1;
        o.visible = on;
        if (on) {
          o.position.set(-0.42 + uS * 0.36, wy + 0.05 + 0.08 * Math.sin(uS * Math.PI * 2 + i), zs[i]);
          const s = 1 + 0.22 * Math.sin(t * 26 + i);
          o.scale.set(s, s, s);
        }
      });

      // 2) stitched classical samples travel along the front link A → B
      const uT = (pT - 0.9) / 1.25;
      stitchOrbs.forEach((o, i) => {
        const u = uT - i * 0.12;
        const on = u >= 0 && u <= 1;
        o.visible = on;
        if (on) {
          o.position.copy(linkCurve.getPointAt(Math.min(1, u)));
          o.position.y += 0.09;
          const s = 1 + 0.2 * Math.sin(t * 28 + i * 2);
          o.scale.set(s, s, s);
        }
      });

      sampleMats[0].emissiveIntensity = 2.4 + 0.6 * Math.sin(t * 10) + 1.2 * flashA;
      sampleMats[1].emissiveIntensity = 2.4 + 0.6 * Math.sin(t * 10 + 1) + 1.2 * flashB;
    },
    camera: { pos: [4.9, 4.65, 6.45], target: [0, 1.18, 0.15], min: 4.2, max: 16 },
  };
}

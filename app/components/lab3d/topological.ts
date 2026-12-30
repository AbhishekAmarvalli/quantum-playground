import type * as THREE from "three";
import { C, collectMats, makeKit, pedestal } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

/** Majorana nanowire: an InAs wire with an epitaxial aluminium half-shell.
 *  A pair of zero modes sit at the ends of the topological segment; two
 *  coloured worldlines arc above them and braid when "Braid modes" is fired. */
export function buildTopological(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];
  group.add(pedestal(T, k, 3.1, 0.08));

  const y = 1.3;

  /* ---------------- substrate + contacts ---------------- */
  group.add(k.box(5.5, 0.14, 2.0, k.mat(C.wafer, { metal: 0.35, rough: 0.42 }), 0, 0.93, 0));
  group.add(k.box(5.56, 0.035, 2.06, k.mat(C.copper, { metal: 0.55, rough: 0.38 }), 0, 0.86, 0));
  const padMat = k.mat(C.gold, { metal: 0.76, rough: 0.28 });
  for (const s of [-1, 1]) {
    group.add(k.box(0.74, 0.09, 1.3, padMat, s * 2.32, 1.02, 0));
    group.add(k.box(0.52, 0.12, 0.86, padMat, s * 2.32, 1.1, 0));
    group.add(k.cyl(0.07, 0.07, 0.16, k.mat(C.copperDeep, { metal: 0.6, rough: 0.35 }), s * 2.32, 1.22, 0, 14));
  }

  /* ---------------- semiconductor nanowire ---------------- */
  const wireGrp = new T.Group();
  group.add(wireGrp);
  const wireMat = k.mat(0x9fb2c2, { metal: 0.58, rough: 0.3, emissive: 0x5f88a8, e: 0.06 });
  const wire = k.cyl(0.2, 0.2, 4.32, wireMat, 0, y, 0, 6);
  wire.rotation.z = Math.PI / 2;
  wireGrp.add(wire);
  // gold end collars where the wire meets the contacts
  for (const s of [-1, 1]) {
    const collar = k.cyl(0.25, 0.25, 0.14, padMat, s * 2.08, y, 0, 20);
    collar.rotation.z = Math.PI / 2;
    wireGrp.add(collar);
  }
  parts.push({
    id: "wire",
    mats: collectMats(wireGrp),
    labelParent: group,
    anchor: [-0.72, 0.99, 1.12],
  });

  /* ---------------- superconducting half-shell ---------------- */
  const scGrp = new T.Group();
  group.add(scGrp);
  const shellMat = k.mat(0xdfd9d2, { metal: 0.82, rough: 0.2, emissive: 0xffb27a, e: 0.04, side: "double" });
  const shellGeo = new T.CylinderGeometry(0.275, 0.275, 3.0, 28, 1, true, 0, Math.PI);
  const shell = new T.Mesh(shellGeo, shellMat);
  shell.position.set(0, y + 0.012, 0);
  shell.rotation.z = Math.PI / 2;
  shell.castShadow = true;
  scGrp.add(shell);
  // thin rim strips along the open edges of the shell
  for (const s of [-1, 1]) {
    const rim = k.box(3.0, 0.035, 0.05, k.mat(C.platinum, { metal: 0.85, rough: 0.22 }), 0, y + 0.012, s * 0.268);
    scGrp.add(rim);
  }
  parts.push({
    id: "sc",
    mats: [shellMat, ...collectMats(scGrp)],
    labelParent: group,
    anchor: [-1.02, 1.96, 0.32],
  });

  /* ---------------- Majorana zero modes ---------------- */
  const modesGrp = new T.Group();
  group.add(modesGrp);
  const modeMats: THREE.MeshStandardMaterial[] = [];
  const modeOrbs: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const mm = k.mat(0xffd2c2, { metal: 0.05, rough: 0.25, emissive: 0xff6f8a, e: 2.2 });
    modeMats.push(mm);
    const orb = k.sphere(0.2, mm, s * 1.56, y + 0.04, 0.25, 20);
    orb.castShadow = false;
    modeOrbs.push(orb);
    modesGrp.add(orb);
    const hm = k.mat(0xff8fa5, { metal: 0, rough: 0.3, emissive: 0xff5f80, e: 1.4, opacity: 0.22 });
    const halo = k.sphere(0.34, hm, s * 1.56, y + 0.04, 0.25, 20);
    halo.castShadow = false;
    modesGrp.add(halo);
    modesGrp.add(k.torus(0.29, 0.018, k.mat(0xff9fb2, { metal: 0, rough: 0.3, emissive: 0xff5f80, e: 1.2, opacity: 0.7 }), s * 1.56, y + 0.04, 0.25));
  }
  parts.push({
    id: "modes",
    mats: [...collectMats(modesGrp), ...modeMats],
    labelParent: group,
    anchor: [1.72, 1.66, 0.5],
  });

  /* ---------------- braiding worldlines ---------------- */
  const braid = new T.Group();
  group.add(braid);
  const path1Pts: [number, number, number][] = [
    [-1.56, y + 0.12, 0.25],
    [-1.05, 2.0, 0.55],
    [-0.25, 2.2, -0.35],
    [0.55, 2.1, 0.5],
    [1.56, y + 0.12, 0.25],
  ];
  const path2Pts: [number, number, number][] = [
    [-1.56, y + 0.12, 0.25],
    [-1.05, 2.0, -0.25],
    [-0.25, 2.2, 0.6],
    [0.55, 2.1, -0.32],
    [1.56, y + 0.12, 0.25],
  ];
  const tube1Mat = k.mat(0xffa35f, { metal: 0.1, rough: 0.35, emissive: 0xff8a4f, e: 1.0, opacity: 0.55 });
  const tube2Mat = k.mat(0x8fc8de, { metal: 0.1, rough: 0.35, emissive: 0x6fb8d8, e: 1.0, opacity: 0.55 });
  tube1Mat.depthWrite = false;
  tube2Mat.depthWrite = false;
  const path1 = k.curve(path1Pts);
  const path2 = k.curve(path2Pts);
  braid.add(k.tube(path1Pts, 0.036, tube1Mat, 90));
  braid.add(k.tube(path2Pts, 0.036, tube2Mat, 90));

  const orb1Mat = k.mat(0xffc890, { metal: 0, rough: 0.25, emissive: 0xff9a4f, e: 2.8 });
  const orb2Mat = k.mat(0xc8ecf6, { metal: 0, rough: 0.25, emissive: 0x7fd0ee, e: 2.8 });
  const bOrb1 = k.sphere(0.095, orb1Mat, 0, 0, 0, 14);
  const bOrb2 = k.sphere(0.095, orb2Mat, 0, 0, 0, 14);
  bOrb1.castShadow = bOrb2.castShadow = false;
  bOrb1.visible = bOrb2.visible = false;
  braid.add(bOrb1, bOrb2);
  parts.push({
    id: "braid",
    mats: [tube1Mat, tube2Mat, orb1Mat, orb2Mat],
    labelParent: group,
    anchor: [0.12, 2.62, 0.12],
  });

  let lastPulse = 0;
  let pT = 9;

  return {
    group,
    parts,
    camera: { pos: [4.5, 4.0, 5.9], target: [0, 1.52, 0], min: 3.7, max: 14 },
    update(t, dt, env) {
      if (env.pulse !== lastPulse) {
        lastPulse = env.pulse;
        pT = 0;
      }
      pT += dt;

      const pulseEnv = pT < 2.1 ? Math.sin(Math.min(1, pT / 2.1) * Math.PI) : 0;
      const braidOn = pT < 1.9;

      modeMats.forEach((mm, i) => {
        mm.emissiveIntensity = 2.0 + 0.7 * Math.sin(t * 3.0 + i * 1.6) + 2.6 * pulseEnv;
        const s = 1 + 0.18 * pulseEnv + 0.05 * Math.sin(t * 4 + i);
        modeOrbs[i].scale.set(s, s, s);
      });

      shellMat.emissiveIntensity = 0.04 + 0.5 * pulseEnv;
      wireMat.emissiveIntensity = 0.06 + 1.2 * pulseEnv;
      tube1Mat.opacity = 0.5 + 0.12 * Math.sin(t * 1.8) + 0.35 * pulseEnv;
      tube2Mat.opacity = 0.5 + 0.12 * Math.sin(t * 1.8 + 1.4) + 0.35 * pulseEnv;

      const u = (pT - 0.1) / 1.6;
      const on = braidOn && u >= 0 && u <= 1;
      bOrb1.visible = on;
      bOrb2.visible = on;
      if (on) {
        bOrb1.position.copy(path1.getPointAt(u));
        bOrb2.position.copy(path2.getPointAt(u));
      }
    },
  };
}

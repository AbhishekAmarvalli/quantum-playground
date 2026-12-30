import type * as THREE from "three";
import { C, collectMats, makeKit } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

/** Cross-shaped transmon qubit on a sapphire substrate: two capacitor pads
 *  joined by a Josephson junction, with an XY microwave drive line. Firing a
 *  pulse sends a wave packet along the drive line and rings the junction. */
export function buildTransmon(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];

  /* ---------------- plinth + substrate ---------------- */
  const stage = new T.Group();
  group.add(stage);
  const plinthMat = k.mat(C.ceramic, { metal: 0.05, rough: 0.8 });
  const plinth = k.cyl(1.12, 1.5, 0.9, plinthMat, 0, 0.47, 0, 56);
  stage.add(plinth);
  stage.add(k.torus(1.5, 0.04, k.mat(C.copper, { metal: 0.55, rough: 0.4 }), 0, 0.05, 0));
  const subMat = k.mat(0xe9e2dc, { metal: 0.15, rough: 0.35 });
  stage.add(k.box(3.2, 0.12, 1.9, subMat, 0, 0.98, 0));
  stage.add(k.box(3.26, 0.03, 1.96, k.mat(0xd8cfc8, { metal: 0.2, rough: 0.4 }), 0, 0.925, 0));
  // alignment crosses on the substrate corners
  const markMat = k.mat(C.brass, { metal: 0.7, rough: 0.32 });
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    stage.add(k.box(0.2, 0.012, 0.035, markMat, sx * 1.38, 1.045, sz * 0.76));
    stage.add(k.box(0.035, 0.012, 0.2, markMat, sx * 1.38, 1.045, sz * 0.76));
  }
  parts.push({ id: "substrate", mats: collectMats(stage), labelParent: group, anchor: [-1.42, 0.74, 1.02] });

  /* ---------------- capacitor pads ---------------- */
  const pads = new T.Group();
  group.add(pads);
  const padMat = k.mat(0xcf7444, { metal: 0.68, rough: 0.28 });
  const py = 1.075;
  for (const s of [-1, 1]) {
    pads.add(k.box(0.92, 0.06, 0.24, padMat, s * 0.56, py, 0));
    pads.add(k.box(0.24, 0.06, 0.92, padMat, s * 0.56, py, 0));
  }
  parts.push({ id: "pads", mats: collectMats(pads), labelParent: group, anchor: [-0.86, 1.34, 0.6] });

  /* ---------------- Josephson junction ---------------- */
  const junc = new T.Group();
  group.add(junc);
  const leadMat = k.mat(C.copper, { metal: 0.65, rough: 0.32 });
  const alMat = k.mat(C.platinum, { metal: 0.7, rough: 0.26 });
  junc.add(k.box(0.075, 0.035, 0.05, leadMat, -0.075, py, 0));
  junc.add(k.box(0.075, 0.035, 0.05, leadMat, 0.075, py, 0));
  junc.add(k.box(0.1, 0.028, 0.14, alMat, 0, py - 0.02, 0));
  junc.add(k.box(0.115, 0.014, 0.15, k.mat(0xf6d8bf, { metal: 0.1, rough: 0.5, emissive: 0xffb27a, e: 0.3 }), 0, py + 0.004, 0));
  junc.add(k.box(0.1, 0.028, 0.14, alMat, 0, py + 0.028, 0));
  const juncGlowMat = k.mat(0xffc07a, { metal: 0, rough: 0.3, emissive: 0xff9a52, e: 1.4 });
  junc.add(k.sphere(0.05, juncGlowMat, 0, py + 0.045, 0, 16));
  parts.push({ id: "junction", mats: collectMats(junc), labelParent: group, anchor: [0.1, 1.38, -0.56] });

  /* ---------------- XY drive line ---------------- */
  const drive = new T.Group();
  group.add(drive);
  const driveMat = k.mat(C.gold, { metal: 0.76, rough: 0.28, emissive: 0xff9a52, e: 0.12 });
  drive.add(k.box(0.09, 0.03, 1.78, driveMat, 1.44, py, 0));
  drive.add(k.box(0.2, 0.045, 0.24, driveMat, 1.44, py + 0.004, -0.92));
  // coupling stub reaching toward the right pad
  drive.add(k.box(0.36, 0.03, 0.11, driveMat, 1.22, py, 0.25));
  drive.add(k.box(0.11, 0.03, 0.18, driveMat, 1.04, py, 0.155));
  // launch pad port
  drive.add(k.cyl(0.075, 0.085, 0.07, k.mat(C.darkSoft, { metal: 0.45, rough: 0.42 }), 1.44, py + 0.025, 0.98, 20));
  parts.push({ id: "drive", mats: collectMats(drive), labelParent: group, anchor: [1.55, 1.24, 0.66] });

  /* ---------------- pulse animation pieces ---------------- */
  const orbMat = k.mat(0xffd48a, { metal: 0, rough: 0.3, emissive: 0xffb45a, e: 3.0 });
  const orb1 = k.sphere(0.06, orbMat.clone(), 0, 0, 0, 14);
  const orb2 = k.sphere(0.05, orbMat.clone(), 0, 0, 0, 14);
  orb1.visible = false;
  orb2.visible = false;
  orb1.castShadow = orb2.castShadow = false;
  group.add(orb1, orb2);
  const waveCurve = k.curve([
    [1.44, 1.125, -0.82],
    [1.44, 1.125, -0.35],
    [1.44, 1.125, 0.1],
    [1.42, 1.125, 0.25],
    [1.28, 1.125, 0.25],
    [1.12, 1.125, 0.21],
  ]);

  const ringMats: THREE.MeshStandardMaterial[] = [];
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const rm = k.mat(0xffa35f, { metal: 0, rough: 0.3, emissive: 0xff8a4f, e: 1.6, opacity: 0 });
    rm.transparent = true;
    ringMats.push(rm);
    const ring = k.torus(0.12, 0.018, rm, 0, 1.13, 0);
    ring.visible = false;
    ring.castShadow = false;
    rings.push(ring);
    group.add(ring);
  }

  let lastPulse = 0;
  let pT = 9;

  return {
    group,
    parts,
    camera: { pos: [2.75, 4.25, 4.05], target: [0, 1.0, 0.02], min: 2.4, max: 11 },
    update(_t, dt, env) {
      if (env.pulse !== lastPulse) {
        lastPulse = env.pulse;
        pT = 0;
      }
      pT += dt;
      const wave = Math.max(0, 1 - pT / 0.62);
      // wave packet runs along the drive line toward the coupling stub
      const o1 = pT / 0.62;
      const o2 = (pT - 0.07) / 0.62;
      orb1.visible = pT < 0.62 && o1 >= 0;
      orb2.visible = pT < 0.62 && o2 >= 0;
      if (orb1.visible) orb1.position.copy(waveCurve.getPointAt(Math.min(1, o1)));
      if (orb2.visible) orb2.position.copy(waveCurve.getPointAt(Math.min(1, Math.max(0, o2))));
      driveMat.emissiveIntensity = 0.12 + 2.0 * wave * (0.75 + 0.25 * Math.sin(pT * 70));

      // junction rings expand after the pulse arrives (~0.5 s)
      rings.forEach((ring, i) => {
        const q = (pT - 0.42 - i * 0.16) / 0.85;
        const on = q >= 0 && q <= 1;
        ring.visible = on;
        if (on) {
          const s = 0.55 + q * 2.6;
          ring.scale.set(s, s, s);
          ringMats[i].opacity = 1 - q;
          ringMats[i].emissiveIntensity = 1.6 * (1 - q);
        }
      });
      const glow = pT >= 0.4 && pT < 1.5 ? Math.sin(((pT - 0.4) / 1.1) * Math.PI) : 0;
      padMat.emissive = padMat.emissive || new T.Color(0);
      padMat.emissive.setHex(0xff8a4f);
      padMat.emissiveIntensity = 0.42 * glow;
      juncGlowMat.emissiveIntensity = 1.2 + 0.5 * Math.sin(_t * 2.2) + 2.6 * glow;
    },
  };
}

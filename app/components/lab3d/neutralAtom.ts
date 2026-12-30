import type * as THREE from "three";
import { beamBetween, C, collectMats, makeKit, pedestal } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

/** Neutral-atom array: a 4×4 grid of atoms held in optical tweezers under a
 *  high-NA objective. Firing a Rydberg pulse excites two neighbouring atoms
 *  into a blockade pair, ringing them and lighting the interaction link. */
export function buildNeutralAtom(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];
  group.add(pedestal(T, k, 3.25, 0.08));

  /* ---------------- optical table ---------------- */
  group.add(k.box(5.0, 0.2, 4.2, k.mat(C.darkSoft, { metal: 0.35, rough: 0.5 }), 0, 0.22, 0));
  group.add(k.box(5.12, 0.05, 4.32, k.mat(0xd8b79e, { metal: 0.5, rough: 0.35 }), 0, 0.34, 0));

  const planeY = 1.95;
  const xs = [-0.78, -0.26, 0.26, 0.78];

  /* ---------------- tweezers + atoms ---------------- */
  const tweezers = new T.Group();
  group.add(tweezers);
  const tweezerMat = k.mat(0xffb37a, { metal: 0, rough: 0.35, emissive: 0xff8a4f, e: 0.9, opacity: 0.15 });
  tweezerMat.side = T.DoubleSide;

  const atomsGrp = new T.Group();
  group.add(atomsGrp);
  const atomMats: THREE.MeshStandardMaterial[] = [];
  const atomPos: [number, number, number][] = [];
  const atoms: THREE.Mesh[] = [];
  for (let ix = 0; ix < 4; ix++) {
    for (let iz = 0; iz < 4; iz++) {
      const x = xs[ix];
      const z = xs[iz];
      atomPos.push([x, planeY, z]);
      // tapered tweezer beam from the objective down to the atom
      const beam = beamBetween(T, [x, 3.78, z], [x, planeY, z], 0.024, 0.07, tweezerMat, 10);
      beam.castShadow = false;
      tweezers.add(beam);
      const am = k.mat(0xa9e6ee, { metal: 0.05, rough: 0.25, emissive: 0x66c8e0, e: 1.5 });
      atomMats.push(am);
      const a = k.sphere(0.105, am, x, planeY, z, 16);
      a.castShadow = false;
      atoms.push(a);
      atomsGrp.add(a);
    }
  }
  parts.push({
    id: "tweezers",
    mats: [tweezerMat],
    labelParent: group,
    anchor: [-1.18, 3.15, 0.42],
  });
  parts.push({
    id: "atoms",
    mats: atomMats,
    labelParent: group,
    anchor: [1.3, planeY - 0.28, 0.98],
  });

  /* ---------------- objective ----------------
   * The lens sits behind / above the camera-facing side so the tweezers
   * arrive from a visible high-NA barrel at the top of the scene. */
  const objective = new T.Group();
  group.add(objective);
  const barrelMat = k.mat(C.dark, { metal: 0.55, rough: 0.32 });
  const barrel = k.cyl(1.35, 1.15, 0.62, barrelMat, 0, 4.08, 0, 48);
  objective.add(barrel);
  objective.add(k.cyl(1.45, 1.45, 0.12, k.mat(C.gold, { metal: 0.75, rough: 0.28 }), 0, 3.82, 0, 48));
  objective.add(k.cyl(1.1, 0.98, 0.16, k.mat(0x8fb6c9, { metal: 0.1, rough: 0.15, emissive: 0x5fa8c4, e: 0.35, opacity: 0.75 }), 0, 3.7, 0, 48));
  objective.add(k.cyl(0.5, 0.62, 0.34, k.mat(C.brass, { metal: 0.6, rough: 0.35 }), 0, 4.52, 0, 32));
  // three support posts from the table to the objective
  const postMat = k.mat(C.darkSoft, { metal: 0.45, rough: 0.42 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const px = Math.cos(a) * 2.05;
    const pz = Math.sin(a) * 2.05;
    objective.add(k.cyl(0.07, 0.08, 4.0, postMat, px, 2.2, pz, 14));
  }
  parts.push({
    id: "objective",
    mats: collectMats(objective),
    labelParent: group,
    anchor: [-1.95, 4.42, 0.35],
  });

  /* ---------------- Rydberg pair (indices 5 & 6: z = -0.26 and z = 0.26 at x = -0.26) ---------------- */
  const ryd = new T.Group();
  group.add(ryd);
  const pA = atomPos[5];
  const pB = atomPos[6];
  const haloMatA = k.mat(0xffb26a, { metal: 0, rough: 0.3, emissive: 0xff8a3f, e: 1.8, opacity: 0 });
  const haloMatB = haloMatA.clone();
  const haloA = k.sphere(0.32, haloMatA, pA[0], pA[1], pA[2], 20);
  const haloB = k.sphere(0.32, haloMatB, pB[0], pB[1], pB[2], 20);
  haloA.castShadow = haloB.castShadow = false;
  ryd.add(haloA, haloB);

  const linkMat = k.mat(0xffc27a, { metal: 0, rough: 0.3, emissive: 0xff9a4f, e: 1.4, opacity: 0 });
  linkMat.transparent = true;
  const link = beamBetween(
    T,
    [pA[0], pA[1] + 0.02, pA[2] + 0.1],
    [pB[0], pB[1] + 0.02, pB[2] - 0.1],
    0.028,
    0.028,
    linkMat,
    12,
  );
  link.castShadow = false;
  link.visible = false;
  ryd.add(link);

  const ringMat = k.mat(0xffa35f, { metal: 0, rough: 0.3, emissive: 0xff8a4f, e: 1.6 });
  ringMat.transparent = true;
  ringMat.opacity = 0;
  const ring = k.torus(0.2, 0.022, ringMat, pA[0], pA[1], pA[2]);
  ring.visible = false;
  ryd.add(ring);
  parts.push({
    id: "rydberg",
    mats: [haloMatA, haloMatB, linkMat, ringMat],
    labelParent: group,
    anchor: [0.3, planeY + 0.62, 0.1],
  });

  let lastPulse = 0;
  let pT = 9;

  return {
    group,
    parts,
    camera: { pos: [5.15, 4.9, 6.95], target: [0, 2.36, 0], min: 4.6, max: 18 },
    update(t, dt, env) {
      if (env.pulse !== lastPulse) {
        lastPulse = env.pulse;
        pT = 0;
      }
      pT += dt;

      const pulseEnv = Math.max(0, 1 - pT / 1.4);
      const rydOn = pT < 1.6 ? Math.min(1, pT / 0.25) * Math.max(0, 1 - Math.max(0, pT - 0.9) / 0.7) : 0;

      atoms.forEach((a, i) => {
        a.position.y = planeY + Math.sin(t * 2.4 + i * 0.7) * 0.012 + (i === 5 || i === 6 ? rydOn * 0.06 : 0);
        const s = 1 + (i === 5 || i === 6 ? rydOn * 0.35 : 0) + pulseEnv * 0.1 * (0.5 + 0.5 * Math.sin(i + t * 3));
        a.scale.set(s, s, s);
      });
      // atoms 5 and 6 turn Rydberg-orange while excited
      atomMats.forEach((m, i) => {
        if (i === 5 || i === 6) {
          m.emissive.setHex(rydOn > 0.05 ? 0xff9a4f : 0x66c8e0);
          m.emissiveIntensity = 1.4 + 2.2 * rydOn + 0.3 * Math.sin(t * 3 + i);
        } else {
          m.emissiveIntensity = 1.4 + 0.4 * Math.sin(t * 2.6 + i * 0.6) + 0.8 * pulseEnv;
        }
      });

      tweezerMat.opacity = 0.13 + 0.025 * Math.sin(t * 2.0) + 0.22 * pulseEnv;
      tweezerMat.emissiveIntensity = 0.8 + 1.4 * pulseEnv;

      haloMatA.opacity = rydOn * 0.42;
      haloMatB.opacity = rydOn * 0.42;
      const hs = 1 + 0.12 * Math.sin(t * 9);
      haloA.scale.set(hs, hs, hs);
      haloB.scale.set(hs, hs, hs);
      haloMatA.emissiveIntensity = 1.6 + 1.5 * rydOn;

      link.visible = rydOn > 0.02;
      linkMat.opacity = rydOn * 0.85;
      linkMat.emissiveIntensity = 1.2 + 1.6 * rydOn * (0.7 + 0.3 * Math.sin(t * 26));

      const q = (pT - 0.15) / 1.15;
      const on = q >= 0 && q <= 1;
      ring.visible = on;
      if (on) {
        const s = 0.8 + q * 4.6;
        ring.scale.set(s, 1, s);
        ringMat.opacity = 0.9 * (1 - q);
        ringMat.emissiveIntensity = 1.6 * (1 - q);
      }
    },
  };
}

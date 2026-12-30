import type * as THREE from "three";
import { C, collectMats, makeKit, pedestal } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

/** Photonic qubit on an optical table: a Mach–Zehnder interferometer with
 *  a single-photon source, two beam splitters, a phase shifter and two
 *  single-photon detectors. "Fire single photon" runs one photon through. */
export function buildPhotonic(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];
  group.add(pedestal(T, k, 3.7, 0.08));

  const by = 1.22; // beam height
  const topY = 0.59; // table top

  /* ---------------- optical table ---------------- */
  group.add(k.box(5.7, 0.26, 3.9, k.mat(C.darkSoft, { metal: 0.3, rough: 0.55 }), 0, 0.46, 0));
  group.add(k.box(5.76, 0.05, 3.96, k.mat(0xdcc2ac, { metal: 0.45, rough: 0.4 }), 0, 0.315, 0));

  const postMat = k.mat(C.darkSoft, { metal: 0.5, rough: 0.4 });
  const post = (x: number, z: number, top: number) => {
    const h = top - topY;
    return k.cyl(0.05, 0.07, h, postMat, x, topY + h / 2, z, 14);
  };

  /* ---------------- beam paths + source ---------------- */
  const laserGrp = new T.Group();
  group.add(laserGrp);
  const beamMat = k.mat(C.gold, { metal: 0.2, rough: 0.3, emissive: 0xff9a52, e: 0.32 });
  const beamMat2 = beamMat.clone();
  const addBeam = (w: number, d: number, x: number, z: number, m: THREE.Material) => {
    const b = k.box(w, 0.035, d, m, x, by, z);
    b.castShadow = false;
    laserGrp.add(b);
  };
  // source → BS1 and the four interferometer arms
  addBeam(1.0, 0.04, -1.58, 0.72, beamMat);
  addBeam(1.84, 0.04, 0.1, 0.72, beamMat);
  addBeam(0.04, 1.08, -0.95, 0.05, beamMat2);
  addBeam(1.84, 0.04, 0.1, -0.62, beamMat2);
  addBeam(0.04, 1.08, 1.15, 0.05, beamMat);
  // BS2 → detectors
  addBeam(1.02, 0.04, 1.79, -0.62, beamMat);
  addBeam(0.04, 1.05, 1.15, -1.275, beamMat2);

  const srcBody = k.box(0.54, 0.36, 0.38, k.mat(C.copper, { metal: 0.6, rough: 0.35 }), -2.4, by, 0.72);
  laserGrp.add(srcBody);
  laserGrp.add(k.box(0.56, 0.08, 0.4, k.mat(C.brass, { metal: 0.7, rough: 0.3 }), -2.4, by + 0.2, 0.72));
  const aperture = k.cyl(0.075, 0.085, 0.1, k.mat(0xffc48a, { metal: 0.1, rough: 0.3, emissive: 0xff9a52, e: 1.6 }), -2.09, by, 0.72, 20);
  aperture.rotation.z = Math.PI / 2;
  laserGrp.add(aperture);
  laserGrp.add(post(-2.4, 0.72, by - 0.18));
  laserGrp.add(k.cyl(0.2, 0.24, 0.08, postMat, -2.4, topY + 0.04, 0.72, 20));
  parts.push({
    id: "laser",
    mats: [beamMat, beamMat2, ...collectMats(aperture), ...collectMats(srcBody)],
    labelParent: group,
    anchor: [-2.1, 1.94, 0.95],
  });

  /* ---------------- beam splitters ---------------- */
  const splitter = new T.Group();
  group.add(splitter);
  const glassMat = k.mat(0xbfe0ec, { metal: 0.1, rough: 0.12, opacity: 0.5 });
  const diagMat = k.mat(0xeaf6fb, { metal: 0.2, rough: 0.15, emissive: 0x9fd0e0, e: 0.35 });
  for (const [bx, bz] of [
    [-0.95, 0.72],
    [1.15, -0.62],
  ]) {
    splitter.add(k.box(0.27, 0.27, 0.27, glassMat, bx, by, bz));
    const diag = k.box(0.36, 0.28, 0.025, diagMat, bx, by, bz);
    diag.rotation.y = Math.PI / 4;
    splitter.add(diag);
    splitter.add(post(bx, bz, by - 0.14));
  }
  parts.push({
    id: "splitter",
    mats: collectMats(splitter),
    labelParent: group,
    anchor: [-1.12, 1.84, 0.62],
  });

  /* ---------------- phase shifter ---------------- */
  const phase = new T.Group();
  group.add(phase);
  const phaseSlabMat = k.mat(0xa9d6e6, { metal: 0.15, rough: 0.12, emissive: 0x6fb6d0, e: 0.4, opacity: 0.62 });
  phase.add(k.box(0.36, 0.28, 0.28, phaseSlabMat, 0.15, by, -0.62));
  const elecMat = k.mat(C.gold, { metal: 0.78, rough: 0.26, emissive: 0xff9a52, e: 0.1 });
  phase.add(k.box(0.4, 0.035, 0.3, elecMat, 0.15, by + 0.18, -0.62));
  phase.add(k.box(0.4, 0.035, 0.3, elecMat, 0.15, by - 0.18, -0.62));
  phase.add(k.cyl(0.03, 0.03, 0.2, postMat, 0.15, by - 0.29, -0.62, 10));
  phase.add(k.box(0.5, 0.08, 0.42, postMat, 0.15, by - 0.4, -0.62));
  phase.add(post(0.15, -0.62, by - 0.44));
  parts.push({
    id: "phase",
    mats: [phaseSlabMat, elecMat, ...collectMats(phase).filter((m) => m !== phaseSlabMat && m !== elecMat)],
    labelParent: group,
    anchor: [0.3, 1.86, -0.35],
  });

  /* ---------------- steering mirrors ---------------- */
  const mirrors = new T.Group();
  group.add(mirrors);
  const mirrorMat = k.mat(0xe6dfd8, { metal: 0.85, rough: 0.12, emissive: 0xc9a98e, e: 0.12 });
  const mountMat = k.mat(C.terracotta, { metal: 0.5, rough: 0.35 });
  for (const [mx, mz, rot] of [
    [1.15, 0.72, -Math.PI / 4],
    [-0.95, -0.62, Math.PI / 4],
  ]) {
    const plate = k.box(0.38, 0.32, 0.035, mirrorMat, mx, by, mz);
    plate.rotation.y = rot;
    mirrors.add(plate);
    const back = k.box(0.3, 0.24, 0.07, mountMat, mx, by, mz);
    back.rotation.y = rot;
    mirrors.add(back);
    mirrors.add(post(mx, mz, by - 0.16));
  }
  parts.push({
    id: "mirrors",
    mats: [mirrorMat, ...collectMats(mirrors)],
    labelParent: group,
    anchor: [1.62, 1.78, 0.98],
  });

  /* ---------------- single-photon detectors ---------------- */
  const detectors = new T.Group();
  group.add(detectors);
  const detMat = k.mat(C.dark, { metal: 0.5, rough: 0.35 });
  const lensMat = k.mat(0xffc48a, { metal: 0.2, rough: 0.25, emissive: 0xff8a4f, e: 0.4 });
  const detDomeMats: THREE.MeshStandardMaterial[] = [];
  const detDomes: THREE.Mesh[] = [];
  const detPorts: { x: number; z: number; axis: "x" | "z" }[] = [
    { x: 2.45, z: -0.62, axis: "x" },
    { x: 1.15, z: -1.95, axis: "z" },
  ];
  for (const p of detPorts) {
    detectors.add(k.box(0.36, 0.34, 0.36, detMat, p.x, by, p.z));
    detectors.add(k.box(0.4, 0.07, 0.4, k.mat(C.copper, { metal: 0.6, rough: 0.35 }), p.x, by + 0.19, p.z));
    const lens = k.cyl(0.105, 0.105, 0.07, lensMat, p.x, by, p.z, 20);
    if (p.axis === "x") {
      lens.rotation.z = Math.PI / 2;
      lens.position.x -= 0.2;
    } else {
      lens.rotation.x = Math.PI / 2;
      lens.position.z += 0.2;
    }
    detectors.add(lens);
    const dm = k.mat(0xff7a6a, { metal: 0, rough: 0.3, emissive: 0xff5a4a, e: 0.3 });
    const dome = k.sphere(0.075, dm, p.x, by + 0.27, p.z, 16);
    dome.castShadow = false;
    detDomeMats.push(dm);
    detDomes.push(dome);
    detectors.add(dome);
    detectors.add(post(p.x, p.z, by - 0.17));
  }
  parts.push({
    id: "detectors",
    mats: [detMat, lensMat, ...detDomeMats, ...collectMats(detectors)],
    labelParent: group,
    anchor: [2.3, 1.86, -0.98],
  });

  /* ---------------- single-photon animation ---------------- */
  const phMat = k.mat(0xfff1d6, { metal: 0, rough: 0.25, emissive: 0xffd08a, e: 3.2 });
  const mkOrb = (r: number) => {
    const s = k.sphere(r, phMat.clone(), 0, by + 0.07, 0, 14);
    s.castShadow = false;
    s.visible = false;
    group.add(s);
    return s;
  };
  const inOrb = mkOrb(0.07);
  const armA = mkOrb(0.06);
  const armB = mkOrb(0.06);
  const outOrb = mkOrb(0.07);

  const arm1 = k.curve([
    [-0.82, by, 0.72],
    [0.1, by, 0.72],
    [1.0, by, 0.72],
    [1.15, by, 0.5],
    [1.15, by, -0.48],
  ]);
  const arm2 = k.curve([
    [-0.95, by, 0.58],
    [-0.95, by, 0],
    [-0.95, by, -0.5],
    [-0.78, by, -0.62],
    [1.02, by, -0.62],
  ]);
  const out1 = k.curve([
    [1.3, by, -0.62],
    [1.8, by, -0.62],
    [2.26, by, -0.62],
  ]);
  const out2 = k.curve([
    [1.15, by, -0.76],
    [1.15, by, -1.3],
    [1.15, by, -1.74],
  ]);

  let lastPulse = 0;
  let pT = 9;
  let parity = 0;

  return {
    group,
    parts,
    camera: { pos: [4.9, 4.6, 6.6], target: [0, 1.12, -0.25], min: 4.4, max: 16 },
    update(t, dt, env) {
      if (env.pulse !== lastPulse) {
        lastPulse = env.pulse;
        pT = 0;
        parity = (parity + 1) % 2;
      }
      pT += dt;
      const run = pT < 3.0;

      // idle beams shimmer softly; whole beam path brightens during a photon
      const beamBoost = run ? Math.sin(Math.min(1, pT / 2.2) * Math.PI) : 0;
      beamMat.emissiveIntensity = 0.3 + 0.08 * Math.sin(t * 2.2) + 1.1 * beamBoost;
      beamMat2.emissiveIntensity = 0.3 + 0.08 * Math.sin(t * 2.2 + 1.5) + 1.1 * beamBoost;
      phaseSlabMat.emissiveIntensity = 0.35 + 0.1 * Math.sin(t * 1.8) + 1.5 * beamBoost;
      elecMat.emissiveIntensity = 0.08 + 0.9 * beamBoost;

      // 1) photon leaves the source
      const uIn = pT / 0.45;
      inOrb.visible = uIn >= 0 && uIn < 1;
      if (inOrb.visible) {
        inOrb.position.set(-2.05 + uIn * 0.95, by + 0.07, 0.72);
        const s = 1 + 0.2 * Math.sin(t * 30);
        inOrb.scale.set(s, s, s);
      }

      // 2) superposition: both arms carry a wave packet
      const uArm = (pT - 0.45) / 1.05;
      const armOn = uArm >= 0 && uArm <= 1;
      armA.visible = armOn;
      armB.visible = armOn;
      if (armOn) {
        armA.position.copy(arm1.getPointAt(Math.min(1, uArm)));
        armA.position.y += 0.07;
        armB.position.copy(arm2.getPointAt(Math.min(1, uArm)));
        armB.position.y += 0.07;
        const s = 0.9 + 0.2 * Math.sin(t * 26);
        armA.scale.set(s, s, s);
        armB.scale.set(s, s, s);
      }

      // 3) recombination at BS2 → one of the two detectors clicks
      const uOut = (pT - 1.5) / 0.55;
      const outOn = uOut >= 0 && uOut <= 1;
      outOrb.visible = outOn;
      if (outOn) {
        const c = parity === 0 ? out1 : out2;
        outOrb.position.copy(c.getPointAt(Math.min(1, uOut)));
        outOrb.position.y += 0.07;
      }

      detDomeMats.forEach((dm, i) => {
        const hit = parity === i && pT > 2.0 && pT < 2.95;
        const w = hit ? Math.sin(((pT - 2.0) / 0.95) * Math.PI) : 0;
        dm.emissiveIntensity = 0.25 + 0.15 * Math.sin(t * 3 + i) + 3.4 * w;
        const s = 1 + 0.65 * w;
        detDomes[i].scale.set(s, s, s);
      });
      lensMat.emissiveIntensity = 0.35 + 0.1 * Math.sin(t * 2.5) + 1.6 * beamBoost;
    },
  };
}

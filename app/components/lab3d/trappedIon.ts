import type * as THREE from "three";
import { beamBetween, C, collectMats, makeKit, pedestal } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

/** Linear Paul trap: four RF blade electrodes and two endcaps hold a chain
 *  of ions on the axis. Focused laser beams address individual ions; firing
 *  a pulse flashes each ion in sequence and rings the trap. */
export function buildTrappedIon(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];
  group.add(pedestal(T, k, 3.3, 0.08));

  const axY = 1.68;

  /* ---------------- blade electrodes ---------------- */
  const electrodes = new T.Group();
  group.add(electrodes);
  const bladeMat = k.mat(C.gold, { metal: 0.72, rough: 0.3, emissive: 0xff9a52, e: 0.06 });
  const postMat = k.mat(C.darkSoft, { metal: 0.4, rough: 0.45 });
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      electrodes.add(k.box(4.9, 0.13, 0.34, bladeMat, 0, axY + sy * 0.5, sz * 0.5));
      // RF feed tabs at both ends of every blade
      for (const sx of [-2.3, 2.3]) {
        electrodes.add(
          k.box(0.22, 0.19, 0.42, k.mat(C.brass, { metal: 0.65, rough: 0.35 }), sx, axY + sy * 0.5, sz * 0.5),
        );
      }
      for (const sx of [-2.0, 2.0]) {
        const ey = axY + sy * 0.5;
        const h = ey - 0.12;
        electrodes.add(k.cyl(0.06, 0.08, h, postMat, sx, 0.12 + h / 2, sz * 0.5, 14));
      }
    }
  }
  parts.push({
    id: "electrodes",
    mats: collectMats(electrodes),
    labelParent: group,
    anchor: [-2.15, 2.32, 0.78],
  });

  /* ---------------- endcap electrodes ---------------- */
  const endcaps = new T.Group();
  group.add(endcaps);
  const capMat = k.mat(0xcf9a62, { metal: 0.78, rough: 0.26 });
  for (const s of [-1, 1]) {
    const tip = k.cyl(0.05, 0.22, 0.62, capMat, s * 2.93, axY, 0, 24);
    tip.rotation.z = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    endcaps.add(tip);
    endcaps.add(k.cyl(0.13, 0.16, 0.16, k.mat(C.terracotta, { metal: 0.5, rough: 0.35 }), s * 3.27, axY, 0, 20));
    const h = axY - 0.12;
    endcaps.add(k.cyl(0.07, 0.1, h, postMat, s * 3.27, 0.12 + h / 2, 0, 16));
  }
  parts.push({
    id: "endcaps",
    mats: collectMats(endcaps),
    labelParent: group,
    anchor: [2.52, 2.08, 0.12],
  });

  /* ---------------- ion chain ---------------- */
  const ionsGrp = new T.Group();
  group.add(ionsGrp);
  const ionMats: THREE.MeshStandardMaterial[] = [];
  const ions: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const m = k.mat(0xd6f0f7, { metal: 0.05, rough: 0.25, emissive: 0x6fc8ee, e: 1.5 });
    ionMats.push(m);
    const s = k.sphere(0.125, m, -0.8 + i * 0.4, axY, 0, 20);
    s.castShadow = false;
    ions.push(s);
    ionsGrp.add(s);
  }
  parts.push({
    id: "ions",
    mats: ionMats,
    labelParent: group,
    anchor: [0.1, axY + 0.34, 0.14],
  });

  /* ---------------- laser beams ---------------- */
  const laserGrp = new T.Group();
  group.add(laserGrp);
  const beamMats: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 5; i++) {
    const ix = -0.8 + i * 0.4;
    const bm = k.mat(0x9a8cff, { metal: 0, rough: 0.3, emissive: 0x7a6cff, e: 1.2, opacity: 0.26 });
    bm.side = T.DoubleSide;
    beamMats.push(bm);
    const beam = beamBetween(T, [ix + 0.55, 4.7, 0.42], [ix, axY, 0], 0.016, 0.05, bm, 10);
    beam.castShadow = false;
    beam.receiveShadow = false;
    laserGrp.add(beam);
  }
  parts.push({
    id: "laser",
    mats: beamMats,
    labelParent: group,
    anchor: [-1.42, 3.62, 0.52],
  });

  /* ---------------- pulse ring ---------------- */
  const ringMat = k.mat(0xffa35f, { metal: 0, rough: 0.3, emissive: 0xff8a4f, e: 1.6 });
  ringMat.transparent = true;
  ringMat.opacity = 0;
  const ring = k.torus(0.3, 0.02, ringMat, 0, axY, 0);
  ring.visible = false;
  group.add(ring);

  let lastPulse = 0;
  let pT = 9;

  return {
    group,
    parts,
    camera: { pos: [2.9, 3.95, 9.55], target: [0.04, 1.74, 0], min: 5.0, max: 22 },
    update(t, dt, env) {
      if (env.pulse !== lastPulse) {
        lastPulse = env.pulse;
        pT = 0;
      }
      pT += dt;

      const pulseEnv = Math.max(0, 1 - pT / 1.05);
      const rf = 0.06 + 0.05 * Math.sin(t * 7.0) + 0.55 * pulseEnv;
      bladeMat.emissiveIntensity = rf;

      // ions bob slightly and flash one-by-one as the laser pulse sweeps the chain
      ions.forEach((ion, i) => {
        const w = Math.max(0, 1 - Math.abs(pT - (0.18 + i * 0.1)) / 0.17);
        ion.position.y = axY + Math.sin(t * 2.1 + i * 0.9) * 0.014 + w * 0.05;
        const s = 1 + 0.28 * w;
        ion.scale.set(s, s, s);
        ionMats[i].emissiveIntensity = 1.3 + 0.35 * Math.sin(t * 3 + i * 0.7) + 2.6 * w;
      });

      // beams sharpen during the pulse, zero once it finishes
      beamMats.forEach((bm, i) => {
        const idle = 0.24 + 0.05 * Math.sin(t * 2.2 + i);
        bm.opacity = pulseEnv > 0 ? idle + 0.56 * pulseEnv : idle;
        bm.emissiveIntensity = 1.1 + 2.4 * pulseEnv;
      });

      const q = (pT - 0.12) / 1.1;
      const on = q >= 0 && q <= 1;
      ring.visible = on;
      if (on) {
        const s = 0.7 + q * 4.2;
        ring.scale.set(s, 1, s);
        ringMat.opacity = 0.85 * (1 - q);
        ringMat.emissiveIntensity = 1.6 * (1 - q);
      }
    },
  };
}

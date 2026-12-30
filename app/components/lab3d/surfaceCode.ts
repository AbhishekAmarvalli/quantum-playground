import type * as THREE from "three";
import { beamBetween, C, collectMats, makeKit, pedestal } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

/** Distance-3 surface code: nine data qubits on a 3×3 grid surrounded by
 *  four ancilla / measure qubits, two X-type and two Z-type stabilizers.
 *  "Inject / correct X error" runs one full QEC cycle: stabilizers are read
 *  out, an X error flips the central data qubit, the two neighbouring Z
 *  plaquettes flag (−1), a decoder correction restores the qubit. */
export function buildSurfaceCode(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];
  group.add(pedestal(T, k, 3.5, 0.08));

  /* ---------------- carrier + grid ---------------- */
  group.add(k.box(5.2, 0.16, 3.2, k.mat(0x4c4048, { metal: 0.4, rough: 0.42 }), 0, 0.94, 0));
  group.add(k.box(5.26, 0.035, 3.26, k.mat(C.copper, { metal: 0.6, rough: 0.38 }), 0, 0.86, 0));
  group.add(k.box(5.0, 0.025, 3.0, k.mat(0x5d4f57, { metal: 0.35, rough: 0.45 }), 0, 1.02, 0));

  const lineMat = k.mat(C.gold, { metal: 0.6, rough: 0.32, emissive: 0xff9a52, e: 0.1 });
  for (const t of [-0.92, 0, 0.92]) {
    group.add(k.box(0.05, 0.022, 2.3, lineMat, t, 1.04, 0));
    group.add(k.box(2.3, 0.022, 0.05, lineMat, 0, 1.04, t));
  }

  /* ---------------- data qubits ---------------- */
  const dataGrp = new T.Group();
  group.add(dataGrp);
  const dataBaseMat = k.mat(0xb87348, { metal: 0.62, rough: 0.26, emissive: 0xff9a52, e: 0.1 });
  const centerMat = dataBaseMat.clone();
  const padBaseMat = k.mat(C.brass, { metal: 0.65, rough: 0.34 });
  let centerSphere: THREE.Mesh | null = null;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const x = (i - 1) * 0.92;
      const z = (j - 1) * 0.92;
      dataGrp.add(k.cyl(0.27, 0.3, 0.035, padBaseMat, x, 1.05, z, 24));
      const isCenter = i === 1 && j === 1;
      const m = isCenter ? centerMat : dataBaseMat.clone();
      const s = k.sphere(0.2, m, x, 1.19, z, 24);
      dataGrp.add(s);
      if (isCenter) centerSphere = s;
      // small state-phase tick on top of each data qubit
      dataGrp.add(k.box(0.035, 0.2, 0.035, k.mat(0xffd9b8, { metal: 0.2, rough: 0.3, emissive: 0xffb27a, e: 0.6 }), x, 1.44, z));
    }
  }
  parts.push({
    id: "data",
    mats: [centerMat, ...collectMats(dataGrp)],
    labelParent: group,
    anchor: [-1.92, 1.3, 1.1],
  });

  /* ---------------- ancilla qubits ---------------- */
  const ancGrp = new T.Group();
  group.add(ancGrp);
  const plaquettes: { px: number; pz: number; isZ: boolean }[] = [
    { px: -0.46, pz: -0.46, isZ: true },
    { px: 0.46, pz: 0.46, isZ: true },
    { px: -0.46, pz: 0.46, isZ: false },
    { px: 0.46, pz: -0.46, isZ: false },
  ];
  const ancMats: THREE.MeshStandardMaterial[] = [];
  const ancSpheres: THREE.Mesh[] = [];
  plaquettes.forEach((p) => {
    const m = p.isZ
      ? k.mat(0xffb27a, { metal: 0.2, rough: 0.28, emissive: 0xff8a4f, e: 1.3 })
      : k.mat(0xa8dcf0, { metal: 0.2, rough: 0.28, emissive: 0x5fb8dc, e: 1.3 });
    ancMats.push(m);
    const s = k.sphere(0.125, m, p.px, 1.36, p.pz, 20);
    ancSpheres.push(s);
    ancGrp.add(s);
  });
  parts.push({
    id: "ancilla",
    mats: ancMats,
    labelParent: group,
    anchor: [1.05, 1.74, -1.0],
  });

  /* ---------------- stabilizer plaquettes (X and Z) ---------------- */
  type Stab = {
    isZ: boolean;
    px: number;
    pz: number;
    tileMat: THREE.MeshStandardMaterial;
    lineMat: THREE.MeshStandardMaterial;
    beaconMat: THREE.MeshStandardMaterial;
    beacon: THREE.Mesh;
    phase: number;
  };
  const xGrp = new T.Group();
  const zGrp = new T.Group();
  group.add(xGrp, zGrp);
  const stabs: Stab[] = [];
  plaquettes.forEach((p, idx) => {
    const grp = p.isZ ? zGrp : xGrp;
    const tileMat = p.isZ
      ? k.mat(0xe08552, { metal: 0.15, rough: 0.35, emissive: 0xff8a4f, e: 0.4, opacity: 0.27 })
      : k.mat(0x7fb6d0, { metal: 0.15, rough: 0.35, emissive: 0x5fa8cc, e: 0.35, opacity: 0.24 });
    tileMat.depthWrite = false;
    const tile = k.box(0.86, 0.026, 0.86, tileMat, p.px, 1.06, p.pz);
    tile.castShadow = false;
    grp.add(tile);
    // border of the plaquette
    const borderMat = p.isZ
      ? k.mat(0xffb27a, { metal: 0.3, rough: 0.3, emissive: 0xff8a4f, e: 0.7 })
      : k.mat(0xa8dcf0, { metal: 0.3, rough: 0.3, emissive: 0x5fb8dc, e: 0.7 });
    grp.add(k.box(0.9, 0.04, 0.04, borderMat, p.px, 1.065, p.pz - 0.44));
    grp.add(k.box(0.9, 0.04, 0.04, borderMat, p.px, 1.065, p.pz + 0.44));
    grp.add(k.box(0.04, 0.04, 0.9, borderMat, p.px - 0.44, 1.065, p.pz));
    grp.add(k.box(0.04, 0.04, 0.9, borderMat, p.px + 0.44, 1.065, p.pz));

    // thin entangling links from the ancilla to its four data qubits
    const lMat = p.isZ
      ? k.mat(0xffc48a, { metal: 0.1, rough: 0.3, emissive: 0xff9a52, e: 0.25, opacity: 0.5 })
      : k.mat(0xa8dcf0, { metal: 0.1, rough: 0.3, emissive: 0x6fc0e0, e: 0.25, opacity: 0.5 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const beam = beamBetween(
          T,
          [p.px, 1.1, p.pz],
          [p.px + sx * 0.46, 1.1, p.pz + sz * 0.46],
          0.014,
          0.014,
          lMat,
          8,
        );
        beam.castShadow = false;
        grp.add(beam);
      }
    }
    // syndrome beacon hovering above the ancilla
    const beaconMat = k.mat(0x5a4a42, { metal: 0.3, rough: 0.4, emissive: 0x000000, e: 0 });
    const beacon = k.sphere(0.085, beaconMat, p.px, 1.72, p.pz, 16);
    beacon.castShadow = false;
    grp.add(beacon);

    stabs.push({ isZ: p.isZ, px: p.px, pz: p.pz, tileMat, lineMat: lMat, beaconMat, beacon, phase: idx * 1.3 });
  });

  parts.push({
    id: "xstab",
    mats: collectMats(xGrp),
    labelParent: group,
    anchor: [-1.12, 1.98, 0.9],
  });
  parts.push({
    id: "zstab",
    mats: collectMats(zGrp),
    labelParent: group,
    anchor: [0.8, 2.36, 0.82],
  });

  /* ---------------- error marker + decoder ---------------- */
  const errGrp = new T.Group();
  group.add(errGrp);
  const errMat = k.mat(0xff8a6a, { metal: 0.1, rough: 0.3, emissive: 0xff4a3a, e: 2.4 });
  const xCross = new T.Group();
  const bar1 = k.box(0.5, 0.07, 0.09, errMat, 0, 0, 0);
  bar1.rotation.y = Math.PI / 4;
  const bar2 = k.box(0.5, 0.07, 0.09, errMat, 0, 0, 0);
  bar2.rotation.y = -Math.PI / 4;
  xCross.add(bar1, bar2);
  xCross.position.set(0, 1.7, 0);
  xCross.visible = false;
  errGrp.add(xCross);

  const decMat = k.mat(0xffd0a0, { metal: 0, rough: 0.25, emissive: 0xff7a4a, e: 3.0 });
  const decOrbs = [0, 1].map(() => {
    const s = k.sphere(0.085, decMat, 0, 0, 0, 16);
    s.castShadow = false;
    s.visible = false;
    errGrp.add(s);
    return s;
  });
  const flashMat = k.mat(0xffc48a, { metal: 0, rough: 0.3, emissive: 0xff9a52, e: 1.6, opacity: 0 });
  flashMat.transparent = true;
  const flashRing = k.torus(0.2, 0.024, flashMat, 0, 1.12, 0);
  flashRing.visible = false;
  errGrp.add(flashRing);

  const zStabs = stabs.filter((s) => s.isZ);
  const xStabs = stabs.filter((s) => !s.isZ);

  let lastPulse = 0;
  let pT = 9;

  return {
    group,
    parts,
    camera: { pos: [4.65, 4.75, 6.3], target: [0, 1.32, 0], min: 4.0, max: 16 },
    update(t, dt, env) {
      if (env.pulse !== lastPulse) {
        lastPulse = env.pulse;
        pT = 0;
      }
      pT += dt;

      const extract = pT < 1.35 ? Math.sin((pT / 1.35) * Math.PI) : 0;
      const errActive = pT > 0.58 && pT < 2.86;
      const ramp = errActive
        ? Math.min(1, (pT - 0.58) / 0.24) * Math.min(1, (2.86 - pT) / 0.3)
        : 0;
      const corrFlash = pT > 2.48 && pT < 3.1 ? Math.sin(((pT - 2.48) / 0.62) * Math.PI) : 0;

      // data qubits: gentle idle breathing, centre qubit flips to rose during the error
      const centerHex = errActive ? 0xff5a48 : 0xff9a52;
      centerMat.emissive.setHex(centerHex);
      centerMat.emissiveIntensity = 0.12 + 0.06 * Math.sin(t * 2.2) + 2.8 * ramp + 2.2 * corrFlash;
      dataBaseMat.emissiveIntensity = 0.1 + 0.05 * Math.sin(t * 2.2 + 1);

      if (centerSphere) {
        const cs = centerSphere.scale;
        const target = 1 + 0.28 * ramp + 0.14 * corrFlash;
        cs.set(target, target, target);
      }

      // error badge
      xCross.visible = errActive;
      if (errActive) {
        const xs = 0.85 + 0.3 * ramp + 0.06 * Math.sin(t * 11);
        xCross.scale.set(xs, xs, xs);
        xCross.position.y = 1.72 + 0.05 * Math.sin(t * 5);
        errMat.emissiveIntensity = 2.2 + 0.9 * Math.sin(t * 12);
      }

      // ancillas + stabilizer plaquettes
      ancMats.forEach((m, i) => {
        const p = plaquettes[i];
        const isZ = p.isZ;
        const zBoost = isZ ? ramp : 0;
        m.emissiveIntensity = 1.25 + 0.28 * Math.sin(t * 2.7 + i * 1.2) + 0.9 * extract + 2.2 * zBoost;
        const s = 1 + 0.1 * extract + 0.24 * zBoost + 0.04 * Math.sin(t * 4 + i);
        ancSpheres[i].scale.set(s, s, s);
        ancSpheres[i].position.y = 1.36 + 0.04 * zBoost + 0.02 * Math.sin(t * 3 + i * 0.8);
        // matching hovering sync
        stabs[i].beacon.position.y = 1.72 + 0.02 * Math.sin(t * 3 + i * 0.8) - 0.01;
      });

      stabs.forEach((s) => {
        const isZ = s.isZ;
        if (isZ) {
          s.tileMat.emissiveIntensity = 0.4 + 0.14 * Math.sin(t * 2.2 + s.phase) + 2.8 * ramp + 0.3 * extract;
          s.tileMat.opacity = 0.27 + 0.2 * ramp;
          s.lineMat.emissiveIntensity = 0.25 + 0.12 * Math.sin(t * 2.4 + s.phase) + 2.6 * ramp;
          s.lineMat.opacity = 0.48 + 0.4 * ramp;
          // −1 syndrome beacon
          if (ramp > 0.02) {
            s.beaconMat.color.setHex(0xff5a4a);
            s.beaconMat.emissive.setHex(0xff4a3a);
            s.beaconMat.emissiveIntensity = (2.0 + 0.9 * Math.sin(t * 12 + s.phase)) * ramp;
            const bs = 1 + 0.45 * ramp * (0.8 + 0.2 * Math.sin(t * 12 + s.phase));
            s.beacon.scale.set(bs, bs, bs);
            s.beacon.position.y = 1.72 + 0.06 * ramp * Math.sin(t * 6 + s.phase);
          } else {
            s.beaconMat.color.setHex(0x5a4a42);
            s.beaconMat.emissive.setHex(0x000000);
            s.beaconMat.emissiveIntensity = 0;
            s.beacon.scale.set(1, 1, 1);
          }
        } else {
          s.tileMat.emissiveIntensity = 0.35 + 0.14 * Math.sin(t * 2.2 + s.phase) + 0.8 * extract;
          s.tileMat.opacity = 0.24 + 0.06 * extract;
          s.lineMat.emissiveIntensity = 0.25 + 0.12 * Math.sin(t * 2.4 + s.phase) + 1.2 * extract;
          s.lineMat.opacity = 0.48 + 0.24 * extract;
          s.beaconMat.color.setHex(0x5a4a42);
          s.beaconMat.emissive.setHex(0x3a2a24);
          s.beaconMat.emissiveIntensity = 0.15 * extract;
        }
      });

      // decoder: two correction signals from the Z ancillas converge on the centre qubit
      const u = (pT - 1.82) / 0.78;
      const decOn = u >= 0 && u <= 1;
      decOrbs.forEach((orb, i) => {
        orb.visible = decOn;
        if (decOn) {
          const zs = zStabs[i] ?? zStabs[0];
          const e = u * u * (3 - 2 * u);
          orb.position.set(
            zs.px * (1 - e),
            1.46 + 0.34 * Math.sin(u * Math.PI) * (1 - 0.3 * u),
            zs.pz * (1 - e),
          );
          const s = 0.9 + 0.25 * Math.sin(t * 22 + i * 1.5);
          orb.scale.set(s, s, s);
        }
      });
      decMat.emissiveIntensity = 2.8 + 0.8 * Math.sin(t * 18);

      const fq = (pT - 2.5) / 0.62;
      const fOn = fq >= 0 && fq <= 1;
      flashRing.visible = fOn;
      if (fOn) {
        const fs = 0.7 + fq * 3.8;
        flashRing.scale.set(fs, 1, fs);
        flashMat.opacity = 0.9 * (1 - fq);
        flashMat.emissiveIntensity = 1.6 * (1 - fq);
      }
    },
  };
}

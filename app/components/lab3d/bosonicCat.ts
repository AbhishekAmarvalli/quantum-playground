import type * as THREE from "three";
import { C, collectMats, makeKit, pedestal } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

/** Bosonic cat qubit: a machined 3D microwave cavity whose field is
 *  stabilised in a superposition of two opposite-phase coherent states
 *  (orange / teal wave packets), with a transmon ancilla and drive line. */
export function buildBosonicCat(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];
  group.add(pedestal(T, k, 3.35, 0.08));

  const cx = -0.45;
  const cz = 0.0;
  const catY = 1.78;

  /* ---------------- 3D cavity (cut away toward the camera) ---------------- */
  const cavity = new T.Group();
  group.add(cavity);
  const wallMat = k.mat(C.copper, { metal: 0.78, rough: 0.3, emissive: 0xff9a52, e: 0.02, side: "double" });
  const lidMat = k.mat(0xd18a55, { metal: 0.72, rough: 0.32 });
  cavity.add(k.cyl(1.48, 1.54, 0.2, lidMat, cx, 0.56, cz, 56));
  cavity.add(k.cyl(1.48, 1.48, 0.2, lidMat, cx, 2.9, cz, 56));
  const wall = new T.Mesh(
    new T.CylinderGeometry(1.32, 1.32, 2.16, 56, 1, true, Math.PI * 0.45, Math.PI * 1.55),
    wallMat,
  );
  wall.position.set(cx, 1.72, cz);
  wall.castShadow = true;
  cavity.add(wall);
  // machined rims at lid joints
  cavity.add(k.torus(1.36, 0.045, k.mat(C.brass, { metal: 0.75, rough: 0.3 }), cx, 0.67, cz));
  cavity.add(k.torus(1.36, 0.045, k.mat(C.brass, { metal: 0.75, rough: 0.3 }), cx, 2.78, cz));
  // top port where the drive line enters
  cavity.add(k.cyl(0.2, 0.26, 0.22, k.mat(C.gold, { metal: 0.72, rough: 0.3 }), cx, 3.1, cz, 28));
  // interior floor highlight so the cavity reads as hollow
  cavity.add(k.cyl(1.26, 1.26, 0.03, k.mat(0xb46a3e, { metal: 0.65, rough: 0.35, emissive: 0xff9a52, e: 0.05 }), cx, 0.68, cz, 48));
  parts.push({
    id: "cavity",
    mats: [wallMat, ...collectMats(cavity)],
    labelParent: group,
    anchor: [cx - 1.42, 2.55, cz + 0.28],
  });

  /* ---------------- cat state: two opposite-phase wave packets ---------------- */
  const catGrp = new T.Group();
  group.add(catGrp);
  const ringR = 0.8;
  const ringMat = k.mat(0xffd9b0, { metal: 0.1, rough: 0.3, emissive: 0xff9a52, e: 0.5, opacity: 0.6 });
  catGrp.add(k.torus(ringR, 0.02, ringMat, cx, catY, cz));

  const catAMat = k.mat(0xffc48a, { metal: 0, rough: 0.25, emissive: 0xff8a4f, e: 2.3 });
  const catBMat = k.mat(0xb8e8f4, { metal: 0, rough: 0.25, emissive: 0x6fcfe8, e: 2.2 });
  const packetA: THREE.Mesh[] = [];
  const packetB: THREE.Mesh[] = [];
  const N = 7;
  for (let i = 0; i < N; i++) {
    const phi = (i - (N - 1) / 2) * 0.14;
    const a = k.sphere(0.08, catAMat, cx + ringR * Math.cos(phi), catY, cz + ringR * Math.sin(phi), 16);
    const b = k.sphere(0.08, catBMat, cx - ringR * Math.cos(phi), catY, cz - ringR * Math.sin(phi), 16);
    a.castShadow = b.castShadow = false;
    packetA.push(a);
    packetB.push(b);
    catGrp.add(a, b);
  }

  // expanding cat ring on demand
  const pulseRingMat = k.mat(0xffa35f, { metal: 0, rough: 0.3, emissive: 0xff8a4f, e: 1.6, opacity: 0 });
  pulseRingMat.transparent = true;
  const pulseRing = k.torus(0.3, 0.022, pulseRingMat, cx, catY, cz);
  pulseRing.visible = false;
  catGrp.add(pulseRing);

  parts.push({
    id: "cat",
    mats: [catAMat, catBMat, ringMat, pulseRingMat],
    labelParent: group,
    anchor: [cx + 0.05, 2.58, cz + 0.55],
  });

  /* ---------------- ancilla transmon on a side carrier ---------------- */
  const ancilla = new T.Group();
  group.add(ancilla);
  const ax = 1.2;
  const az = 0.95;
  ancilla.add(k.box(1.72, 0.16, 1.36, k.mat(C.dark, { metal: 0.45, rough: 0.4 }), ax, 0.66, az));
  const subMat = k.mat(0xe9e2dc, { metal: 0.15, rough: 0.35 });
  ancilla.add(k.box(1.42, 0.09, 1.08, subMat, ax, 0.79, az));
  const padMat2 = k.mat(0xcf7444, { metal: 0.68, rough: 0.28, emissive: 0xff9a52, e: 0.06 });
  ancilla.add(k.box(0.78, 0.05, 0.2, padMat2, ax - 0.38, 0.87, az));
  ancilla.add(k.box(0.2, 0.05, 0.78, padMat2, ax - 0.38, 0.87, az));
  ancilla.add(k.box(0.78, 0.05, 0.2, padMat2, ax + 0.38, 0.87, az));
  ancilla.add(k.box(0.2, 0.05, 0.78, padMat2, ax + 0.38, 0.87, az));
  const aGlowMat = k.mat(0xffc07a, { metal: 0, rough: 0.3, emissive: 0xff8a4f, e: 1.4 });
  ancilla.add(k.sphere(0.075, aGlowMat, ax, 0.91, az, 16));
  ancilla.add(k.box(0.11, 0.06, 0.11, k.mat(C.platinum, { metal: 0.7, rough: 0.26 }), ax, 0.88, az));
  // coupling tube from the cavity wall to the ancilla chip
  const coupleMat = k.mat(C.copper, { metal: 0.72, rough: 0.32, emissive: 0xff9a52, e: 0.08 });
  ancilla.add(
    k.tube(
      [
        [cx + 1.28, 1.42, 0.12],
        [0.92, 1.3, 0.38],
        [1.02, 1.06, 0.68],
        [ax, 0.94, az - 0.5],
      ],
      0.04,
      coupleMat,
      40,
    ),
  );
  parts.push({
    id: "ancilla",
    mats: [padMat2, aGlowMat, coupleMat, ...collectMats(ancilla)],
    labelParent: group,
    anchor: [1.78, 1.36, 1.2],
  });

  /* ---------------- microwave drive line ---------------- */
  const drive = new T.Group();
  group.add(drive);
  const driveMat = k.mat(C.gold, { metal: 0.76, rough: 0.28, emissive: 0xff9a52, e: 0.14 });
  drive.add(
    k.tube(
      [
        [-2.25, 0.14, 0.95],
        [-2.42, 0.5, 1.02],
        [-2.32, 1.65, 1.02],
        [-1.95, 2.8, 0.82],
        [-1.3, 3.28, 0.45],
        [-0.72, 3.24, 0.12],
        [cx, 3.16, cz],
      ],
      0.052,
      driveMat,
      110,
    ),
  );
  drive.add(k.box(0.34, 0.2, 0.34, k.mat(C.darkSoft, { metal: 0.5, rough: 0.4 }), -2.27, 0.2, 0.96));
  drive.add(k.cyl(0.1, 0.12, 0.14, k.mat(C.brass, { metal: 0.7, rough: 0.3 }), -2.0, 2.8, 0.82, 16));
  parts.push({
    id: "drive",
    mats: [driveMat, ...collectMats(drive)],
    labelParent: group,
    anchor: [-2.18, 1.52, 1.18],
  });

  let lastPulse = 0;
  let pT = 9;

  return {
    group,
    parts,
    camera: { pos: [5.0, 4.55, 6.55], target: [-0.05, 1.68, 0.1], min: 4.4, max: 16 },
    update(t, dt, env) {
      if (env.pulse !== lastPulse) {
        lastPulse = env.pulse;
        pT = 0;
      }
      pT += dt;

      const envPulse = pT < 2.4 ? Math.sin(Math.min(1, pT / 2.4) * Math.PI) : 0;
      const amp = 0.1 + 0.42 * envPulse;
      const phase = t * (2.6 + 4.2 * envPulse);

      // two coherent states oscillating exactly out of phase
      for (let i = 0; i < N; i++) {
        const phi = (i - (N - 1) / 2) * 0.14;
        const wave = Math.sin(phase - phi * 2.4);
        packetA[i].position.y = catY + amp * wave;
        packetB[i].position.y = catY - amp * wave * Math.cos(phi); // mirrored packet, opposite phase
        const sa = 1 + 0.32 * envPulse + 0.08 * Math.abs(wave);
        packetA[i].scale.set(sa, sa, sa);
        packetB[i].scale.set(sa, sa, sa);
      }
      catAMat.emissiveIntensity = 2.2 + 0.5 * Math.sin(t * 3.1) + 1.8 * envPulse;
      catBMat.emissiveIntensity = 2.1 + 0.5 * Math.sin(t * 3.1 + 1.2) + 1.8 * envPulse;
      ringMat.emissiveIntensity = 0.5 + 0.2 * Math.sin(t * 2) + 1.4 * envPulse;

      wallMat.emissiveIntensity = 0.02 + 0.42 * envPulse;
      padMat2.emissiveIntensity = 0.06 + 0.9 * envPulse;
      aGlowMat.emissiveIntensity = 1.2 + 0.4 * Math.sin(t * 2.6) + 3.0 * envPulse;
      coupleMat.emissiveIntensity = 0.08 + 0.9 * envPulse;
      driveMat.emissiveIntensity = 0.14 + 2.4 * envPulse * (0.65 + 0.35 * Math.sin(t * 26));

      const q = (pT - 0.1) / 1.9;
      const on = q >= 0 && q <= 1;
      pulseRing.visible = on;
      if (on) {
        const s = 0.7 + q * 3.2;
        pulseRing.scale.set(s, 1, s);
        pulseRingMat.opacity = 0.8 * (1 - q);
        pulseRingMat.emissiveIntensity = 1.6 * (1 - q);
      }
    },
  };
}

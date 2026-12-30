import type * as THREE from "three";
import { C, collectMats, makeKit, pedestal } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

const STAGE_Y = [4.45, 3.85, 3.25, 2.65, 2.05, 1.45];
const STAGE_R = [1.15, 1.02, 0.9, 0.76, 0.62, 0.48];

/** Full lab overview: control-electronics racks, overhead coax bundles and a
 *  dilution refrigerator with a glowing QPU chip. Pulses loop from the racks
 *  into the fridge and back out. */
export function buildOverview(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];
  group.add(pedestal(T, k, 5.15, 0));

  const fx = -1.55;

  /* ---------------- dilution refrigerator ---------------- */
  const fridge = new T.Group();
  fridge.position.x = fx;
  group.add(fridge);

  const plateTones = [
    { c: C.brass, metal: 0.7, rough: 0.34 },
    { c: C.copper, metal: 0.62, rough: 0.36 },
    { c: C.gold, metal: 0.72, rough: 0.3 },
    { c: C.copper, metal: 0.62, rough: 0.36 },
    { c: C.brass, metal: 0.7, rough: 0.34 },
    { c: C.gold, metal: 0.74, rough: 0.28 },
  ];
  STAGE_Y.forEach((y, i) => {
    const plate = k.cyl(STAGE_R[i], STAGE_R[i], 0.085, k.mat(plateTones[i].c, plateTones[i]), 0, y, 0, 56);
    fridge.add(plate);
  });
  const flange = k.cyl(1.22, 1.28, 0.12, k.mat(C.copperDeep, { metal: 0.5, rough: 0.42 }), 0, 4.6, 0, 56);
  fridge.add(flange);
  fridge.add(k.cyl(0.5, 0.56, 0.2, k.mat(C.darkSoft, { metal: 0.4, rough: 0.5 }), 0, 4.76, 0, 40));
  fridge.add(k.cyl(0.11, 0.11, 3.1, k.mat(C.copperDeep, { metal: 0.55, rough: 0.4 }), 0, 2.96, 0, 24));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    fridge.add(
      k.cyl(0.028, 0.028, 3.1, k.mat(C.gold, { metal: 0.7, rough: 0.3 }), Math.cos(a) * 0.42, 2.96, Math.sin(a) * 0.42, 12),
    );
  }
  // cutaway vacuum can
  const canMat = k.mat(0xc98a63, { metal: 0.1, rough: 0.25, opacity: 0.085, side: "double" });
  const can = k.cyl(1.38, 1.38, 3.55, canMat, 0, 3.02, 0, 64);
  can.castShadow = false;
  can.receiveShadow = false;
  fridge.add(can);
  fridge.add(k.torus(1.38, 0.028, k.mat(C.copper, { metal: 0.55, rough: 0.4 }), 0, 4.79, 0));
  fridge.add(k.torus(1.38, 0.028, k.mat(C.copper, { metal: 0.55, rough: 0.4 }), 0, 1.25, 0));
  // HEMT puck on the 4 K plate
  fridge.add(k.cyl(0.09, 0.09, 0.22, k.mat(C.gold, { metal: 0.75, rough: 0.28 }), 0.8, 3.06, 0.18, 24));
  fridge.add(k.cyl(0.13, 0.13, 0.04, k.mat(C.brass, { metal: 0.7, rough: 0.35 }), 0.8, 3.2, 0.18, 24));
  // input / output lines
  const inA = k.curve([
    [-0.3, 4.92, 0.08],
    [-0.42, 4.5, 0.32],
    [-0.62, 4.0, 0.48],
    [-0.56, 3.4, 0.58],
    [-0.5, 2.8, 0.52],
    [-0.36, 2.2, 0.4],
    [-0.2, 1.68, 0.26],
    [-0.06, 1.42, 0.12],
  ]);
  const inB = k.curve([
    [0.28, 4.92, -0.12],
    [0.46, 4.5, -0.1],
    [0.68, 3.9, 0.14],
    [0.62, 3.3, 0.36],
    [0.52, 2.7, 0.34],
    [0.36, 2.1, 0.24],
    [0.2, 1.66, 0.1],
    [0.08, 1.42, 0.02],
  ]);
  const outC = k.curve([
    [0.1, 1.42, -0.04],
    [0.42, 1.7, -0.3],
    [0.68, 2.25, -0.44],
    [0.74, 2.85, -0.46],
    [0.72, 3.35, -0.4],
    [0.86, 4.0, -0.3],
    [0.92, 4.6, -0.2],
    [0.86, 4.92, -0.16],
  ]);
  fridge.add(k.tube(inA.getPoints(48).map((p) => [p.x, p.y, p.z] as [number, number, number]), 0.036, k.mat(C.copper, { metal: 0.5, rough: 0.4 })));
  fridge.add(k.tube(inB.getPoints(48).map((p) => [p.x, p.y, p.z] as [number, number, number]), 0.032, k.mat(C.terracottaLight, { metal: 0.35, rough: 0.45 })));
  fridge.add(k.tube(outC.getPoints(48).map((p) => [p.x, p.y, p.z] as [number, number, number]), 0.03, k.mat(C.darkSoft, { metal: 0.35, rough: 0.5 })));

  parts.push({ id: "fridge", mats: collectMats(fridge), labelParent: group, anchor: [fx, 5.18, 0.45] });

  /* ---------------- QPU chip ---------------- */
  const chip = new T.Group();
  chip.position.set(fx, 1.34, 0);
  group.add(chip);
  chip.add(k.box(0.38, 0.1, 0.38, k.mat(C.gold, { metal: 0.72, rough: 0.3 })));
  chip.add(k.box(0.22, 0.045, 0.22, k.mat(C.wafer, { metal: 0.5, rough: 0.3 }), 0, 0.07, 0));
  const chipGlowMat = k.mat(C.glow, { metal: 0, rough: 0.35, emissive: C.glow, e: 1.4 });
  chip.add(k.sphere(0.05, chipGlowMat, 0, 0.115, 0, 16));
  for (const [dx, dz] of [
    [-0.06, -0.06],
    [0.06, -0.06],
    [-0.06, 0.06],
    [0.06, 0.06],
  ]) {
    chip.add(k.box(0.035, 0.015, 0.035, k.mat(C.ivory, { metal: 0.6, rough: 0.3 }), dx, 0.098, dz));
  }
  parts.push({ id: "chip", mats: collectMats(chip), labelParent: group, anchor: [fx + 0.42, 1.3, 0.55] });

  /* ---------------- electronics racks ---------------- */
  const racks = new T.Group();
  group.add(racks);
  const makeRack = (x: number, z: number, ry: number, tint: number) => {
    const r = new T.Group();
    r.position.set(x, 0, z);
    r.rotation.y = ry;
    const body = k.mat(C.dark, { metal: 0.3, rough: 0.55 });
    r.add(k.box(1.06, 2.5, 0.82, body, 0, 1.33, 0));
    r.add(k.box(1.1, 0.06, 0.86, k.mat(C.copperDeep, { metal: 0.5, rough: 0.4 }), 0, 2.6, 0));
    for (const [lx, lz] of [
      [-0.45, 0.33],
      [0.45, 0.33],
      [-0.45, -0.33],
      [0.45, -0.33],
    ]) {
      r.add(k.cyl(0.055, 0.055, 0.1, k.mat(C.darkSoft, { metal: 0.4, rough: 0.5 }), lx, 0.05, lz, 12));
    }
    // screen
    r.add(k.box(0.86, 0.3, 0.02, k.mat(C.darkSoft, { metal: 0.2, rough: 0.5 }), 0, 2.26, 0.42));
    const screenMat = k.mat(tint, { metal: 0, rough: 0.35, emissive: tint, e: 0.85 });
    r.add(k.box(0.76, 0.2, 0.015, screenMat, 0, 2.26, 0.432));
    // chart bars on the screen
    const barMat = k.mat(0xfff1e2, { emissive: 0x2a1408, e: 0.2, rough: 0.6, metal: 0 });
    [0.35, 0.62, 0.45, 0.8, 0.58, 0.92].forEach((h, i) => {
      r.add(k.box(0.055, 0.085 * h, 0.01, barMat, -0.29 + i * 0.112, 2.19 + 0.042 * h, 0.442));
    });
    // instrument modules + knobs
    for (let m = 0; m < 5; m++) {
      const y = 1.88 - m * 0.32;
      r.add(k.box(0.86, 0.24, 0.025, k.mat(m % 2 ? C.darkSoft : 0x4a372d, { metal: 0.35, rough: 0.5 }), 0, y, 0.425));
      const knobMat = k.mat(C.brass, { metal: 0.65, rough: 0.32 });
      for (let j = 0; j < 4; j++) {
        const knob = k.cyl(0.03, 0.03, 0.035, knobMat, -0.27 + j * 0.18, y + 0.02, 0.45, 14);
        knob.rotation.x = Math.PI / 2;
        r.add(knob);
      }
      const ledCol = m % 2 ? 0xffb067 : 0xffd6a0;
      r.add(k.cyl(0.014, 0.014, 0.02, k.mat(ledCol, { metal: 0, rough: 0.3, emissive: ledCol, e: 1.6 }), 0.35, y - 0.055, 0.445, 10));
    }
    // vent grille at the bottom
    r.add(k.box(0.8, 0.16, 0.02, k.mat(C.darkSoft, { metal: 0.4, rough: 0.5 }), 0, 0.32, 0.42));
    racks.add(r);
  };
  makeRack(2.35, 0.15, 0, 0xffa163);
  makeRack(3.56, -0.38, -0.3, 0xffc27a);

  const rackAnchor = new T.Vector3(3.3, 3.05, -0.2);
  parts.push({ id: "rack", mats: collectMats(racks), labelParent: group, anchor: [rackAnchor.x, rackAnchor.y, rackAnchor.z] });

  /* ---------------- overhead coax bundles ---------------- */
  const cab = new T.Group();
  group.add(cab);
  const cableDefs: { pts: [number, number, number][]; r: number; color: number }[] = [
    {
      pts: [
        [2.3, 2.64, 0.12],
        [2.25, 4.2, 0.34],
        [1.4, 5.55, 0.32],
        [0.3, 5.85, 0.16],
        [-0.7, 5.55, 0.04],
        [fx, 4.86, 0.02],
      ],
      r: 0.05,
      color: C.copper,
    },
    {
      pts: [
        [2.6, 2.64, -0.06],
        [2.72, 4.0, 0.02],
        [1.8, 5.25, 0.06],
        [0.6, 5.5, 0.0],
        [-0.5, 5.3, -0.04],
        [fx, 4.86, -0.04],
      ],
      r: 0.042,
      color: C.terracotta,
    },
    {
      pts: [
        [3.6, 2.64, -0.45],
        [3.55, 3.9, -0.2],
        [2.6, 5.0, -0.06],
        [1.2, 5.25, 0.0],
        [-0.2, 5.12, 0.0],
        [fx, 4.86, 0.0],
      ],
      r: 0.036,
      color: C.darkSoft,
    },
  ];
  const cableCurves = cableDefs.map((d) => {
    const curve = k.curve(d.pts);
    cab.add(k.tube(d.pts, d.r, k.mat(d.color, { metal: 0.45, rough: 0.45 }), 96));
    return curve;
  });
  parts.push({ id: "cables", mats: collectMats(cab), labelParent: group, anchor: [0.75, 5.98, 0.25] });

  /* ---------------- animated pulses ---------------- */
  const pulseMats = [
    k.mat(0xffd27a, { metal: 0, rough: 0.3, emissive: 0xffb45a, e: 2.4, opacity: 1 }),
    k.mat(0xffc27a, { metal: 0, rough: 0.3, emissive: 0xff9a52, e: 2.4, opacity: 1 }),
    k.mat(0xffe0b0, { metal: 0, rough: 0.3, emissive: 0xffb070, e: 2.4, opacity: 1 }),
  ];
  const pulses = pulseMats.map((m) => {
    const s = k.sphere(0.065, m, 0, 0, 0, 14);
    s.castShadow = false;
    cab.add(s);
    return s;
  });

  const baseEmissive = [1.4];

  return {
    group,
    parts,
    tags: [
      { text: "300 K", pos: [fx - 1.62, 4.45, 0] },
      { text: "15 mK", pos: [fx - 1.62, 1.45, 0] },
    ],
    camera: { pos: [7.4, 5.6, 10.2], target: [0.5, 2.75, 0], min: 7.5, max: 24 },
    update(t) {
      const cyc = (t / 5.2) % 1;
      // input pulses travel down into the fridge
      const pA = cyc / 0.46;
      const pB = (cyc - 0.08) / 0.44;
      pulses[0].visible = pA >= 0 && pA <= 1;
      pulses[1].visible = pB >= 0 && pB <= 1;
      if (pulses[0].visible) pulses[0].position.copy(cableCurves[0].getPointAt(pA));
      if (pulses[1].visible) pulses[1].position.copy(cableCurves[1].getPointAt(pB));
      // return pulse travels from the fridge back up the third cable to the rack
      const pC = (cyc - 0.58) / 0.36;
      pulses[2].visible = pC >= 0 && pC <= 1;
      if (pulses[2].visible) pulses[2].position.copy(cableCurves[2].getPointAt(1 - pC));
      // chip glows brightly while the pulse arrives
      const arrive = Math.max(0, 1 - Math.abs(cyc - 0.46) * 9);
      chipGlowMat.emissiveIntensity = baseEmissive[0] + 0.5 * Math.sin(t * 2.6) + 2.2 * arrive;
    },
  };
}

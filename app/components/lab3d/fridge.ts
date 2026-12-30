import type * as THREE from "three";
import { C, collectMats, makeKit, pedestal } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

type Stage = { temp: string; y: number; r: number; color: number; metal: number; rough: number };

const STAGES: Stage[] = [
  { temp: "300 K", y: 4.7, r: 1.5, color: C.brass, metal: 0.72, rough: 0.32 },
  { temp: "50 K", y: 3.95, r: 1.32, color: C.copper, metal: 0.62, rough: 0.36 },
  { temp: "4 K", y: 3.2, r: 1.14, color: C.gold, metal: 0.74, rough: 0.3 },
  { temp: "1 K", y: 2.45, r: 0.96, color: C.copper, metal: 0.62, rough: 0.36 },
  { temp: "100 mK", y: 1.72, r: 0.8, color: C.brass, metal: 0.72, rough: 0.32 },
  { temp: "15 mK", y: 1.08, r: 0.64, color: C.gold, metal: 0.76, rough: 0.28 },
];

/** Detailed dilution refrigerator "chandelier" with six cold plates, coax
 *  lines carrying pulses, attenuators, a HEMT amplifier at 4 K and the QPU
 *  chip on the 15 mK mixing chamber. */
export function buildFridge(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];
  group.add(pedestal(T, k, 2.6, 0));

  /* ---------------- vacuum can + stand ---------------- */
  const canGroup = new T.Group();
  group.add(canGroup);
  const standMat = k.mat(C.ivory, { metal: 0.05, rough: 0.85 });
  canGroup.add(k.cyl(0.74, 0.98, 0.86, standMat, 0, 0.55, 0, 56));
  canGroup.add(k.torus(0.98, 0.04, k.mat(C.copper, { metal: 0.55, rough: 0.4 }), 0, 0.13, 0));
  const canMat = k.mat(0xc98a63, { metal: 0.1, rough: 0.22, opacity: 0.06, side: "double" });
  const can = k.cyl(1.9, 1.9, 3.82, canMat, 0, 2.94, 0, 72);
  can.castShadow = false;
  can.receiveShadow = false;
  canGroup.add(can);
  canGroup.add(k.torus(1.9, 0.03, k.mat(C.copper, { metal: 0.55, rough: 0.4 }), 0, 4.85, 0));
  canGroup.add(k.torus(1.9, 0.03, k.mat(C.copper, { metal: 0.55, rough: 0.4 }), 0, 1.03, 0));
  parts.push({ id: "can", mats: collectMats(canGroup), labelParent: group, anchor: [1.98, 4.55, 0.2] });

  /* ---------------- cold plates ---------------- */
  const plates = new T.Group();
  group.add(plates);
  STAGES.forEach((s) => {
    plates.add(k.cyl(s.r, s.r, 0.085, k.mat(s.color, { metal: s.metal, rough: s.rough }), 0, s.y, 0, 64));
    plates.add(k.torus(s.r - 0.005, 0.022, k.mat(C.copperDeep, { metal: 0.6, rough: 0.38 }), 0, s.y + 0.045, 0));
  });
  // 300 K flange, cap and still column
  plates.add(k.cyl(1.6, 1.66, 0.14, k.mat(C.copperDeep, { metal: 0.55, rough: 0.4 }), 0, 4.88, 0, 64));
  plates.add(k.cyl(0.55, 0.6, 0.24, k.mat(C.darkSoft, { metal: 0.45, rough: 0.48 }), 0, 5.06, 0, 40));
  plates.add(k.cyl(0.33, 0.33, 0.05, k.mat(C.brass, { metal: 0.7, rough: 0.35 }), 0, 5.2, 0, 32));
  for (let i = 0; i < STAGES.length - 1; i++) {
    const gapTop = STAGES[i].y - 0.05;
    const gapBot = STAGES[i + 1].y + 0.05;
    plates.add(k.cyl(0.13, 0.13, gapTop - gapBot, k.mat(C.brass, { metal: 0.65, rough: 0.4 }), 0, (gapTop + gapBot) / 2, 0, 24));
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.45;
    plates.add(
      k.cyl(0.034, 0.034, 3.62, k.mat(C.gold, { metal: 0.72, rough: 0.3 }), Math.cos(a) * 0.5, 2.9, Math.sin(a) * 0.5, 14),
    );
  }
  // mixing-chamber cold finger
  plates.add(k.cyl(0.08, 0.08, 0.14, k.mat(C.gold, { metal: 0.75, rough: 0.3 }), 0, 0.99, 0.08, 20));
  parts.push({ id: "plates", mats: collectMats(plates), labelParent: group, anchor: [1.22, 2.42, 0.82] });

  /* ---------------- coax lines, attenuators, isolators ---------------- */
  const lines = new T.Group();
  group.add(lines);
  const helixPts = (base: number, turns: number): [number, number, number][] => {
    const pts: [number, number, number][] = [];
    const a0 = base;
    pts.push([Math.cos(a0) * 0.55, 5.04, Math.sin(a0) * 0.55]);
    const N = 16;
    for (let i = 0; i <= N; i++) {
      const f = i / N;
      const y = 4.92 - f * 3.94;
      const r = 0.82 + (y - 1.05) * 0.2356;
      const a = a0 + f * turns * Math.PI * 2;
      pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    const aEnd = a0 + turns * Math.PI * 2;
    pts.push([Math.cos(aEnd) * 0.3, 0.95, Math.sin(aEnd) * 0.3 + 0.06]);
    return pts;
  };
  const inputDefs: { base: number; turns: number; color: number; r: number }[] = [
    { base: 2.35, turns: -0.82, color: C.copper, r: 0.038 },
    { base: 2.85, turns: -0.78, color: C.terracottaLight, r: 0.034 },
    { base: 0.55, turns: 0.9, color: C.darkSoft, r: 0.032 },
  ];
  const inputCurves: THREE.CatmullRomCurve3[] = [];
  const inputMeshes: [number, number, number][][] = [];
  inputDefs.forEach((d) => {
    const pts = helixPts(d.base, d.turns);
    inputMeshes.push(pts);
    inputCurves.push(k.curve(pts));
    lines.add(k.tube(pts, d.r, k.mat(d.color, { metal: 0.5, rough: 0.42 }), 110));
  });
  const outPts = helixPts(-0.45, 1.05);
  const outCurve = k.curve(outPts);
  lines.add(k.tube(outPts, 0.042, k.mat(C.terracotta, { metal: 0.4, rough: 0.42 }), 120));

  const pointAtY = (curve: THREE.CatmullRomCurve3, y: number): THREE.Vector3 => {
    let best = curve.getPointAt(0);
    let bestD = Infinity;
    for (let i = 0; i <= 240; i++) {
      const p = curve.getPointAt(i / 240);
      const d = Math.abs(p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  };
  // attenuators on both input lines under the colder plates
  const attMat = k.mat(C.darkSoft, { metal: 0.45, rough: 0.42 });
  const attCapMat = k.mat(C.brass, { metal: 0.7, rough: 0.32 });
  const ATTEN_Y = [3.84, 3.09, 2.34, 1.62, 1.0];
  for (const curve of [inputCurves[0], inputCurves[1]]) {
    for (const y of ATTEN_Y) {
      const p = pointAtY(curve, y);
      const barrel = k.cyl(0.085, 0.085, 0.15, attMat, p.x, p.y, p.z, 18);
      lines.add(barrel);
      lines.add(k.cyl(0.1, 0.1, 0.025, attCapMat, p.x, p.y + 0.075, p.z, 18));
      lines.add(k.cyl(0.1, 0.1, 0.025, attCapMat, p.x, p.y - 0.075, p.z, 18));
    }
  }
  // isolators on the output line
  const isoMat = k.mat(C.ivory, { metal: 0.35, rough: 0.35 });
  for (const y of [2.34, 1.62]) {
    const p = pointAtY(outCurve, y);
    lines.add(k.cyl(0.095, 0.095, 0.15, isoMat, p.x, p.y, p.z, 20));
    lines.add(k.torus(0.095, 0.022, k.mat(C.terracotta, { metal: 0.4, rough: 0.4 }), p.x, p.y + 0.04, p.z));
  }
  parts.push({ id: "lines", mats: collectMats(lines), labelParent: group, anchor: [-1.15, 5.3, 0.45] });

  /* ---------------- HEMT amplifier on the 4 K plate ---------------- */
  const hemt = new T.Group();
  hemt.position.set(0.82, 3.27, 0.38);
  group.add(hemt);
  const gold = k.mat(C.gold, { metal: 0.78, rough: 0.26 });
  hemt.add(k.box(0.3, 0.11, 0.3, gold, 0, 0.05, 0));
  for (let i = 0; i < 4; i++) {
    hemt.add(k.box(0.34 - i * 0.03, 0.028, 0.34 - i * 0.03, i % 2 ? k.mat(C.brass, { metal: 0.72, rough: 0.3 }) : gold, 0, 0.13 + i * 0.065, 0));
  }
  hemt.add(k.cyl(0.055, 0.07, 0.1, k.mat(C.darkSoft, { metal: 0.45, rough: 0.45 }), 0, 0.44, 0, 18));
  hemt.add(k.sphere(0.028, k.mat(C.glow, { metal: 0, rough: 0.3, emissive: C.glow, e: 1.6 }), 0, 0.5, 0, 12));
  parts.push({ id: "hemt", mats: collectMats(hemt), labelParent: group, anchor: [1.12, 3.82, 0.5] });

  /* ---------------- QPU chip at 15 mK ---------------- */
  const chip = new T.Group();
  chip.position.set(0, 0.88, 0.12);
  group.add(chip);
  chip.add(k.box(0.5, 0.1, 0.5, k.mat(C.gold, { metal: 0.74, rough: 0.3 })));
  chip.add(k.box(0.32, 0.05, 0.32, k.mat(C.wafer, { metal: 0.55, rough: 0.28 }), 0, 0.075, 0));
  const chipGlow = k.mat(C.glow, { metal: 0, rough: 0.35, emissive: C.glow, e: 1.5 });
  chip.add(k.sphere(0.045, chipGlow, 0, 0.12, 0, 16));
  for (const [dx, dz] of [
    [-0.085, -0.085],
    [0.085, -0.085],
    [-0.085, 0.085],
    [0.085, 0.085],
  ]) {
    chip.add(k.box(0.085, 0.018, 0.085, k.mat(C.copper, { metal: 0.65, rough: 0.34 }), dx, 0.105, dz));
    chip.add(k.box(0.03, 0.02, 0.03, k.mat(C.ivory, { metal: 0.5, rough: 0.3 }), dx, 0.118, dz));
  }
  parts.push({ id: "chip", mats: collectMats(chip), labelParent: group, anchor: [0.48, 0.76, 0.62] });

  /* ---------------- travelling pulses ---------------- */
  const mkPulse = (color: number, r: number) => {
    const m = k.mat(color, { metal: 0, rough: 0.3, emissive: color, e: 2.8 });
    const s = k.sphere(r, m, 0, 0, 0, 14);
    s.castShadow = false;
    group.add(s);
    return s;
  };
  const pDown1 = mkPulse(0xffd27a, 0.075);
  const pDown2 = mkPulse(0xffb46a, 0.065);
  const pUp = mkPulse(0xffe2b8, 0.07);

  const tags = STAGES.map((s) => ({
    text: s.temp,
    pos: [-(s.r + 0.42), s.y, 0] as [number, number, number],
  }));

  return {
    group,
    parts,
    tags,
    camera: { pos: [5.5, 3.85, 8.0], target: [0, 2.6, 0], min: 4, max: 15 },
    update(t) {
      const cyc = (t / 5.6) % 1;
      const d1 = cyc / 0.5;
      const d2 = (cyc - 0.1) / 0.46;
      pDown1.visible = d1 >= 0 && d1 <= 1;
      pDown2.visible = d2 >= 0 && d2 <= 1;
      if (pDown1.visible) pDown1.position.copy(inputCurves[0].getPointAt(d1));
      if (pDown2.visible) pDown2.position.copy(inputCurves[1].getPointAt(d2));
      const up = (cyc - 0.56) / 0.38;
      pUp.visible = up >= 0 && up <= 1;
      if (pUp.visible) pUp.position.copy(outCurve.getPointAt(up));
      const arrive = Math.max(0, 1 - Math.abs(cyc - 0.49) * 10);
      chipGlow.emissiveIntensity = 1.4 + 0.4 * Math.sin(t * 2.8) + 2.3 * arrive;
    },
  };
}

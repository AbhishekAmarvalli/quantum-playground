import type * as THREE from "three";
import { C, collectMats, makeKit, pedestal } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

/** Exploded 4-layer QPU package: copper carrier, PCB with launch pads,
 *  interposer and the qubit die with transmons, couplers, meander readout
 *  resonators and feedlines. Starts exploded; the action collapses the stack. */
export function buildPackage(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];
  group.add(pedestal(T, k, 2.8, 0));
  group.add(k.cyl(0.72, 0.94, 1.06, k.mat(C.ceramic, { metal: 0.1, rough: 0.75 }), 0, 0.58, 0, 56));
  group.add(k.torus(0.94, 0.035, k.mat(C.copper, { metal: 0.55, rough: 0.4 }), 0, 0.12, 0));

  const STACK = [1.2, 1.33, 1.405, 1.475];
  const EXPLODE = [1.2, 2.02, 2.74, 3.46];

  /* ---------------- carrier ---------------- */
  const carrier = new T.Group();
  carrier.position.y = STACK[0];
  group.add(carrier);
  carrier.add(k.box(3.44, 0.05, 3.44, k.mat(C.copperDeep, { metal: 0.6, rough: 0.4 }), 0, -0.075, 0));
  carrier.add(k.box(3.3, 0.16, 3.3, k.mat(C.copper, { metal: 0.62, rough: 0.38 }), 0, 0, 0));
  carrier.add(k.cyl(0.46, 0.5, 0.14, k.mat(C.darkSoft, { metal: 0.5, rough: 0.45 }), 0, -0.16, 0, 32));
  const holeMat = k.mat(C.dark, { metal: 0.35, rough: 0.5 });
  const pinMat = k.mat(C.gold, { metal: 0.75, rough: 0.28 });
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    carrier.add(k.cyl(0.1, 0.1, 0.02, holeMat, sx * 1.36, 0.085, sz * 1.36, 20));
    carrier.add(k.cyl(0.055, 0.055, 0.03, k.mat(C.brass, { metal: 0.7, rough: 0.32 }), sx * 1.36, 0.09, sz * 1.36, 16));
    carrier.add(k.cyl(0.045, 0.045, 0.1, pinMat, sx * 1.1, 0.12, sz * 1.1, 14));
  }
  parts.push({ id: "carrier", mats: collectMats(carrier), labelParent: carrier, anchor: [1.74, 0.12, 1.45] });

  /* ---------------- PCB + launch pads ---------------- */
  const pcb = new T.Group();
  pcb.position.y = STACK[1];
  group.add(pcb);
  const boardMat = k.mat(C.wine, { metal: 0.25, rough: 0.5 });
  pcb.add(k.box(2.82, 0.07, 2.82, boardMat, 0, 0, 0));
  pcb.add(k.box(1.92, 0.014, 1.92, k.mat(0x33201a, { metal: 0.3, rough: 0.55 }), 0, 0.04, 0));
  const launchMat = k.mat(C.gold, { metal: 0.78, rough: 0.26 });
  const traceMat = k.mat(0xc77a4a, { metal: 0.55, rough: 0.35 });
  const traceMatGold = k.mat(C.brass, { metal: 0.72, rough: 0.3 });
  for (const p of [-0.9, -0.3, 0.3, 0.9]) {
    for (const s of [-1, 1]) {
      // top / bottom edge launches (z = ±s)
      pcb.add(k.box(0.3, 0.022, 0.18, launchMat, p, 0.045, s * 1.1));
      pcb.add(k.box(0.045, 0.014, 0.3, traceMatGold, p, 0.042, s * 0.88));
      pcb.add(k.box(0.36, 0.016, 0.05, traceMat, p, 0.043, s * 1.24));
      // left / right edge launches (x = ±s)
      pcb.add(k.box(0.18, 0.022, 0.3, launchMat, s * 1.1, 0.045, p));
      pcb.add(k.box(0.3, 0.014, 0.045, traceMatGold, s * 0.88, 0.042, p));
      pcb.add(k.box(0.05, 0.016, 0.36, traceMat, s * 1.24, 0.043, p));
    }
  }
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    pcb.add(k.cyl(0.075, 0.075, 0.02, holeMat, sx * 1.26, 0.04, sz * 1.26, 18));
  }
  parts.push({ id: "pcb", mats: collectMats(pcb), labelParent: pcb, anchor: [1.56, 0.09, 1.34] });

  /* ---------------- interposer ---------------- */
  const interposer = new T.Group();
  interposer.position.y = STACK[2];
  group.add(interposer);
  interposer.add(k.box(2.32, 0.05, 2.32, k.mat(C.ceramic, { metal: 0.08, rough: 0.7 }), 0, 0, 0));
  interposer.add(k.box(2.36, 0.016, 2.36, k.mat(C.sand, { metal: 0.15, rough: 0.65 }), 0, -0.025, 0));
  const viaMat = k.mat(C.copperDeep, { metal: 0.6, rough: 0.4 });
  for (let ix = -2; ix <= 2; ix++) {
    for (let iz = -2; iz <= 2; iz++) {
      interposer.add(k.cyl(0.026, 0.026, 0.075, viaMat, ix * 0.42, 0.005, iz * 0.42, 10));
    }
  }
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    interposer.add(k.cyl(0.065, 0.065, 0.085, launchMat, sx * 1.06, 0.01, sz * 1.06, 16));
  }
  parts.push({ id: "interposer", mats: collectMats(interposer), labelParent: interposer, anchor: [1.32, 0.08, 1.08] });

  /* ---------------- qubit die ---------------- */
  const die = new T.Group();
  die.position.y = STACK[3];
  group.add(die);
  die.add(k.box(2.0, 0.05, 2.0, k.mat(C.wafer, { metal: 0.55, rough: 0.28 }), 0, 0, 0));
  die.add(k.box(1.88, 0.012, 1.88, k.mat(0x51444f, { metal: 0.5, rough: 0.3 }), 0, 0.028, 0));

  const padMat = k.mat(0xd07a48, { metal: 0.68, rough: 0.3 });
  const juncMat = k.mat(0xfff0e0, { metal: 0.35, rough: 0.3, emissive: 0xffb27a, e: 0.55 });
  const coupMat = k.mat(C.gold, { metal: 0.78, rough: 0.26 });
  const resMat = k.mat(0xe3b071, { metal: 0.72, rough: 0.3 });
  const qx = 0.34;
  const qubits: [number, number][] = [
    [-qx, -qx],
    [qx, -qx],
    [-qx, qx],
    [qx, qx],
  ];
  const Y = 0.052;
  for (const [x, z] of qubits) {
    die.add(k.box(0.48, 0.03, 0.15, padMat, x, Y, z));
    die.add(k.box(0.15, 0.03, 0.48, padMat, x, Y, z));
    die.add(k.box(0.055, 0.036, 0.055, juncMat, x, Y + 0.012, z));
  }
  // tunable couplers between neighbouring qubits
  die.add(k.box(0.2, 0.032, 0.085, coupMat, 0, Y + 0.006, -qx));
  die.add(k.box(0.2, 0.032, 0.085, coupMat, 0, Y + 0.006, qx));
  die.add(k.box(0.085, 0.032, 0.2, coupMat, -qx, Y + 0.006, 0));
  die.add(k.box(0.085, 0.032, 0.2, coupMat, qx, Y + 0.006, 0));
  // meander readout resonators from each qubit to the top / bottom feedlines
  for (const [x, z] of qubits) {
    const s = Math.sign(z);
    const pts: [number, number, number][] = [
      [x, Y + 0.008, z + s * 0.25],
      [x + 0.1, Y + 0.008, z + s * 0.25],
      [x + 0.1, Y + 0.008, z + s * 0.33],
      [x - 0.1, Y + 0.008, z + s * 0.33],
      [x - 0.1, Y + 0.008, z + s * 0.41],
      [x + 0.1, Y + 0.008, z + s * 0.41],
      [x + 0.1, Y + 0.008, z + s * 0.49],
      [x, Y + 0.008, z + s * 0.49],
    ];
    die.add(k.tube(pts, 0.017, resMat, 96));
  }
  // readout feedlines along the top and bottom edges
  for (const s of [-1, 1]) {
    die.add(k.box(1.82, 0.026, 0.06, launchMat, 0, Y - 0.004, s * 0.86));
    die.add(k.box(0.14, 0.034, 0.14, coupMat, -0.9, Y, s * 0.86));
    die.add(k.box(0.14, 0.034, 0.14, coupMat, 0.9, Y, s * 0.86));
  }
  // chip ID marks / alignment crosses in corners
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    die.add(k.box(0.16, 0.014, 0.04, launchMat, sx * 0.82, Y - 0.01, sz * 0.9));
    die.add(k.box(0.04, 0.014, 0.16, launchMat, sx * 0.82, Y - 0.01, sz * 0.9));
  }
  parts.push({ id: "chip", mats: collectMats(die), labelParent: die, anchor: [1.08, 0.12, 0.9] });

  const layers = [carrier, pcb, interposer, die];
  let cur = 1;

  return {
    group,
    parts,
    camera: { pos: [5.0, 4.4, 6.4], target: [0, 2.2, 0], min: 3.8, max: 15 },
    update(t, dt, env) {
      cur += (env.explode - cur) * (1 - Math.exp(-dt * 7));
      for (let i = 0; i < layers.length; i++) {
        layers[i].position.y = STACK[i] + (EXPLODE[i] - STACK[i]) * cur;
      }
      juncMat.emissiveIntensity = 0.55 + 0.35 * Math.sin(t * 2.4);
    },
  };
}

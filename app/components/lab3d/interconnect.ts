import type * as THREE from "three";
import { C, collectMats, makeKit, pedestal } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

/** Modular multi-chip interconnect: two QPU chiplets on a shared interposer
 *  are joined by an arched quantum bus with a transducer at its apex, while
 *  classical coax links feed control pulses to both modules. "Send quantum
 *  state" fires one photon-like state from the left module to the right. */
export function buildInterconnect(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];
  group.add(pedestal(T, k, 3.55, 0.08));

  /* ---------------- shared interposer board ---------------- */
  const board = new T.Group();
  group.add(board);
  board.add(k.box(5.4, 0.18, 3.4, k.mat(0x4f4a55, { metal: 0.35, rough: 0.45 }), 0, 0.55, 0));
  board.add(k.box(5.46, 0.03, 3.46, k.mat(C.copper, { metal: 0.6, rough: 0.38 }), 0, 0.455, 0));
  // gold routing traces on the board
  const traceMat = k.mat(C.gold, { metal: 0.76, rough: 0.28, emissive: 0xff9a52, e: 0.08 });
  for (const z of [-1.32, -1.02, 1.02, 1.32]) {
    board.add(k.box(5.0, 0.018, 0.05, traceMat, 0, 0.645, z));
  }
  for (const s of [-1, 1]) {
    for (const z of [-1.28, 1.28]) {
      board.add(k.cyl(0.075, 0.075, 0.03, k.mat(C.brass, { metal: 0.75, rough: 0.28 }), s * 2.45, 0.65, z, 16));
    }
  }
  // edge connectors for the classical links along the front edge
  for (const x of [-2.35, -1.85, 1.85, 2.35]) {
    board.add(k.box(0.24, 0.16, 0.22, k.mat(C.darkSoft, { metal: 0.5, rough: 0.4 }), x, 0.56, 1.66));
  }
  parts.push({
    id: "board",
    mats: collectMats(board),
    labelParent: group,
    anchor: [2.42, 0.86, 1.5],
  });

  /* ---------------- two QPU chiplets ---------------- */
  const modules = new T.Group();
  group.add(modules);
  const dieMats: THREE.MeshStandardMaterial[] = [];
  const dieBoxes: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const mx = s * 1.48;
    // carrier
    modules.add(k.box(1.6, 0.15, 1.95, k.mat(0x3d3438, { metal: 0.5, rough: 0.38 }), mx, 0.72, 0));
    modules.add(k.box(1.68, 0.035, 2.03, k.mat(C.brass, { metal: 0.7, rough: 0.32 }), mx, 0.652, 0));
    // qubit die
    modules.add(k.box(1.0, 0.05, 1.0, k.mat(C.dark, { metal: 0.5, rough: 0.35 }), mx, 0.815, 0));
    const dm = k.mat(C.wafer, { metal: 0.4, rough: 0.28, emissive: 0xff9a52, e: 0.04 });
    dieMats.push(dm);
    const die = k.box(0.92, 0.055, 0.92, dm, mx, 0.84, 0);
    dieBoxes.push(die);
    modules.add(die);
    // transmon cross pads on each die (2 × 2 mini grid)
    const qMat = k.mat(0xcf7444, { metal: 0.68, rough: 0.28, emissive: 0xff9a52, e: 0.08 });
    for (const dx of [-0.22, 0.22]) {
      for (const dz of [-0.22, 0.22]) {
        modules.add(k.box(0.27, 0.028, 0.075, qMat, mx + dx, 0.878, dz));
        modules.add(k.box(0.075, 0.028, 0.27, qMat, mx + dx, 0.878, dz));
      }
    }
    // launch pads along the front and back edges of each carrier
    for (const z of [-0.86, 0.86]) {
      for (const dx of [-0.45, -0.15, 0.15, 0.45]) {
        modules.add(k.box(0.16, 0.05, 0.2, traceMat, mx + dx, 0.8, z));
        modules.add(k.sphere(0.045, k.mat(C.gold, { metal: 0.78, rough: 0.26, emissive: 0xffb070, e: 0.4 }), mx + dx, 0.84, z, 10));
      }
    }
  }
  parts.push({
    id: "modules",
    mats: [...dieMats, ...collectMats(modules)],
    labelParent: group,
    anchor: [-1.72, 1.46, -0.55],
  });

  /* ---------------- quantum interconnect bus ---------------- */
  const bus = new T.Group();
  group.add(bus);
  const busMat = k.mat(C.copper, { metal: 0.72, rough: 0.3, emissive: 0xff9a52, e: 0.1 });
  // straight waveguide on the interposer between the two modules
  bus.add(k.box(1.42, 0.05, 0.22, busMat, 0, 0.68, 0));
  for (const s of [-1, 1]) {
    bus.add(k.box(0.18, 0.1, 0.34, k.mat(C.gold, { metal: 0.76, rough: 0.28 }), s * 0.66, 0.71, 0));
  }
  // arched coax bridge
  const archPts: [number, number, number][] = [
    [-0.8, 0.88, 0],
    [-0.62, 1.48, 0],
    [-0.22, 1.8, 0],
    [0.22, 1.8, 0],
    [0.62, 1.48, 0],
    [0.8, 0.88, 0],
  ];
  const archCurve = k.curve(archPts);
  bus.add(k.tube(archPts, 0.055, busMat, 90));
  // transducer puck at the apex
  bus.add(k.cyl(0.24, 0.3, 0.18, k.mat(C.gold, { metal: 0.76, rough: 0.26 }), 0, 1.9, 0, 32));
  bus.add(k.cyl(0.16, 0.16, 0.08, k.mat(C.dark, { metal: 0.5, rough: 0.35 }), 0, 2.02, 0, 24));
  const puckMat = k.mat(0xffc07a, { metal: 0.1, rough: 0.3, emissive: 0xff8a4f, e: 0.6 });
  const puck = k.sphere(0.1, puckMat, 0, 2.12, 0, 18);
  puck.castShadow = false;
  bus.add(puck);
  const ringMat = k.mat(0xffa35f, { metal: 0, rough: 0.3, emissive: 0xff8a4f, e: 1.6, opacity: 0 });
  ringMat.transparent = true;
  const ring = k.torus(0.24, 0.022, ringMat, 0, 2.06, 0);
  ring.visible = false;
  bus.add(ring);
  parts.push({
    id: "bus",
    mats: [busMat, puckMat, ringMat, ...collectMats(bus)],
    labelParent: group,
    anchor: [0.05, 2.52, 0.15],
  });

  /* ---------------- classical control links ---------------- */
  const links = new T.Group();
  group.add(links);
  const cableMat = k.mat(C.gold, { metal: 0.72, rough: 0.3, emissive: 0xff9a52, e: 0.08 });
  const cableDefs: [number, number, number][][] = [];
  for (const s of [-1, 1]) {
    for (const o of [0, 0.5]) {
      const bx = s * (2.35 - o);
      const ex = s * (1.48 + (o === 0 ? 0.36 : -0.04));
      cableDefs.push([
        [bx, 0.16, 2.12],
        [bx, 0.46, 2.02],
        [bx - s * 0.12, 0.74, 1.72],
        [ex, 0.84, 1.34],
        [ex, 0.86, 1.08],
      ]);
    }
  }
  for (const c of cableDefs) {
    const cable = k.tube(c, 0.046, cableMat, 56);
    links.add(cable);
    const end = c[c.length - 1];
    links.add(k.box(0.17, 0.13, 0.14, k.mat(C.dark, { metal: 0.45, rough: 0.4 }), end[0], end[1], end[2]));
  }
  parts.push({
    id: "links",
    mats: [cableMat, ...collectMats(links)],
    labelParent: group,
    anchor: [-2.28, 0.62, 2.05],
  });

  /* ---------------- travelling quantum state ---------------- */
  const orbMat = k.mat(0xfff0d0, { metal: 0, rough: 0.2, emissive: 0xffc070, e: 3.2 });
  const orb = k.sphere(0.11, orbMat, 0, 0, 0, 18);
  orb.castShadow = false;
  orb.visible = false;
  group.add(orb);

  let lastPulse = 0;
  let pT = 9;

  return {
    group,
    parts,
    camera: { pos: [5.6, 5.0, 7.0], target: [0, 1.18, 0.08], min: 4.8, max: 18 },
    update(t, dt, env) {
      if (env.pulse !== lastPulse) {
        lastPulse = env.pulse;
        pT = 0;
      }
      pT += dt;

      const envPulse = pT < 2.5 ? Math.sin(Math.min(1, pT / 2.5) * Math.PI) : 0;
      cableMat.emissiveIntensity = 0.08 + 0.07 * Math.sin(t * 2.8) + 0.55 * envPulse;
      busMat.emissiveIntensity = 0.1 + 0.08 * Math.sin(t * 2.2 + 1) + 1.5 * envPulse;

      // left die launches the state, right die receives it
      const flashL = pT < 0.75 ? Math.sin((pT / 0.75) * Math.PI) : 0;
      const flashR = pT > 1.45 && pT < 2.35 ? Math.sin(((pT - 1.45) / 0.9) * Math.PI) : 0;
      dieMats[0].emissiveIntensity = 0.04 + 0.2 * Math.sin(t * 2.4) + 2.6 * flashL;
      dieMats[1].emissiveIntensity = 0.04 + 0.2 * Math.sin(t * 2.4 + 1.5) + 2.6 * flashR;

      // transducer glows as the state passes its apex
      const pass = Math.max(0, 1 - Math.abs(pT - 1.02) / 0.38);
      puckMat.emissiveIntensity = 0.6 + 0.3 * Math.sin(t * 3) + 3.2 * pass;
      const ps = 1 + 0.4 * pass;
      puck.scale.set(ps, ps, ps);

      const u = (pT - 0.28) / 1.32;
      const on = u >= 0 && u <= 1;
      orb.visible = on;
      if (on) {
        orb.position.copy(archCurve.getPointAt(u));
        orb.position.y += 0.1;
        const s = 1 + 0.18 * Math.sin(t * 24);
        orb.scale.set(s, s, s);
      }

      const q = (pT - 0.82) / 0.7;
      const rOn = q >= 0 && q <= 1;
      ring.visible = rOn;
      if (rOn) {
        const s = 0.7 + q * 2.6;
        ring.scale.set(s, 1, s);
        ringMat.opacity = 0.85 * (1 - q);
        ringMat.emissiveIntensity = 1.6 * (1 - q);
      }
    },
  };
}

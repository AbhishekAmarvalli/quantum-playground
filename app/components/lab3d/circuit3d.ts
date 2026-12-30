import type * as THREE from "three";
import { simulate, type Circuit, type Op } from "@/lib/quantum";
import { beamBetween, C, makeKit, pedestal } from "./helpers";
import type { Stage } from "./stage";
import type { ThreeNS } from "./types";

/** Data-driven 3D circuit diagram: every qubit is a gold rail on a walnut
 *  board, every gate is a glowing block on its rail (two-qubit gates bridge
 *  two rails with a control node). A scanning playhead carries a Bloch sphere
 *  per qubit, so stepping through the circuit shows exactly how each gate
 *  rotates the state. */

type Family = "h" | "bit" | "phase" | "swap" | "ctrl";

const FAMILY_COLOR: Record<Family, { color: number; emissive: number }> = {
  h: { color: 0xd06a3a, emissive: 0xff8a4f },
  bit: { color: 0x4f93ad, emissive: 0x6fc4e0 },
  phase: { color: 0xc9953f, emissive: 0xffb45a },
  swap: { color: 0x9a6286, emissive: 0xd88ab0 },
  ctrl: { color: 0x5d4a5c, emissive: 0xff8a4f },
};

const GLYPH: Record<string, string> = {
  h: "H",
  x: "X",
  y: "Y",
  z: "Z",
  s: "S",
  sdg: "S†",
  t: "T",
  tdg: "T†",
  rx: "RX",
  ry: "RY",
  rz: "RZ",
  cx: "X",
  cnot: "X",
  cz: "Z",
  cy: "Y",
  swap: "SWAP",
  ccx: "X",
  toffoli: "X",
  mcx: "X",
};

function parseOp(op: Op): { target: number; controls: number[]; family: Family; glyph: string } {
  const g = op.gate;
  const q = op.qubits;
  if (g === "swap") return { target: q[1], controls: [q[0]], family: "swap", glyph: "SWAP" };
  if (g === "cx" || g === "cnot" || g === "cz" || g === "cy" || g === "ccx" || g === "toffoli" || g === "mcx") {
    return { target: q[q.length - 1], controls: q.slice(0, -1), family: "ctrl", glyph: GLYPH[g] ?? "X" };
  }
  const family: Family = g === "h" ? "h" : g === "x" || g === "y" || g === "rx" || g === "ry" ? "bit" : "phase";
  return { target: q[0], controls: [], family, glyph: GLYPH[g] ?? g.toUpperCase() };
}

/** One-line plain-English explanation of a gate for the readout strip. */
export function describeOp(op: Op): string {
  const g = op.gate;
  const [a, b, c] = op.qubits;
  const ctrl = op.qubits.slice(0, -1).join(", ");
  const tgt = op.qubits[op.qubits.length - 1];
  switch (g) {
    case "h":
      return `H on q${a} puts it into an equal superposition of |0⟩ and |1⟩.`;
    case "x":
      return `X on q${a} flips the bit: |0⟩ becomes |1⟩ and |1⟩ becomes |0⟩.`;
    case "y":
      return `Y on q${a} flips the bit and adds a 180° phase twist.`;
    case "z":
      return `Z on q${a} leaves |0⟩ alone and flips the sign of |1⟩.`;
    case "s":
      return `S on q${a} adds a 90° (quarter-turn) phase to |1⟩.`;
    case "sdg":
      return `S† on q${a} adds a −90° phase to |1⟩.`;
    case "t":
      return `T on q${a} adds a 45° phase to |1⟩.`;
    case "tdg":
      return `T† on q${a} adds a −45° phase to |1⟩.`;
    case "rx":
      return `RX on q${a} rotates its Bloch vector 90° around the X axis.`;
    case "ry":
      return `RY on q${a} rotates its Bloch vector 90° around the Y axis.`;
    case "rz":
      return `RZ on q${a} rotates its Bloch vector 90° around the Z axis.`;
    case "cx":
    case "cnot":
      return `CNOT: flips target q${tgt} only when control q${a} is |1⟩ — this entangles the pair.`;
    case "cz":
      return `CZ: flips the sign of q${b} only when control q${a} is |1⟩.`;
    case "cy":
      return `CY: applies Y to q${b} only when control q${a} is |1⟩.`;
    case "swap":
      return `SWAP: exchanges the quantum states of q${a} and q${b}.`;
    case "ccx":
    case "toffoli":
      return `Toffoli: flips q${c} only when both controls q${a} and q${b} are |1⟩.`;
    case "mcx":
      return `Multi-controlled X: flips q${tgt} only when controls q${ctrl} are all |1⟩.`;
    default:
      return `${g.toUpperCase()} gate applied.`;
  }
}

/** Compact gate name for the playhead tag, e.g. "H · q0", "CX 0 → 1". */
export function shortOp(op: Op): string {
  const g = op.gate.toUpperCase();
  const q = op.qubits;
  if (g === "SWAP") return `SWAP ${q[0]} ↔ ${q[1]}`;
  if (q.length > 1) return `${g === "CNOT" ? "CX" : g} ${q.slice(0, -1).join(",")} → ${q[q.length - 1]}`;
  return `${g} · q${q[0]}`;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};

/** Bloch vector of every qubit after each prefix 0..M of the circuit. */
function blochFrames(circuit: Circuit): number[][][] {
  const n = circuit.nQubits;
  const dim = 1 << n;
  const frames: number[][][] = [];
  for (let k = 0; k <= circuit.ops.length; k++) {
    const s = simulate({ nQubits: n, ops: circuit.ops.slice(0, k) });
    const out: number[][] = [];
    for (let q = 0; q < n; q++) {
      let r00 = 0;
      let r11 = 0;
      let r01r = 0;
      let r01i = 0;
      const bit = 1 << q;
      for (let i = 0; i < dim; i++) {
        if (i & bit) {
          r11 += s.re[i] * s.re[i] + s.im[i] * s.im[i];
        } else {
          const j = i | bit;
          r00 += s.re[i] * s.re[i] + s.im[i] * s.im[i];
          r01r += s.re[i] * s.re[j] + s.im[i] * s.im[j];
          r01i += s.im[i] * s.re[j] - s.re[i] * s.im[j];
        }
      }
      out.push([2 * r01r, -2 * r01i, r00 - r11]);
    }
    frames.push(out);
  }
  return frames;
}

export type Circuit3D = {
  group: THREE.Group;
  camera: { pos: [number, number, number]; target: [number, number, number]; min: number; max: number };
  setStep: (step: number, snap?: boolean) => void;
  update: (t: number, dt: number) => void;
};

export function buildCircuit3D(T: ThreeNS, stage: Stage, circuit: Circuit): Circuit3D {
  const k = makeKit(T);
  const n = circuit.nQubits;
  const ops = circuit.ops;
  const M = ops.length;
  const group = new T.Group();

  const dx = M > 9 ? Math.max(0.72, 1.02 - (M - 9) * 0.035) : 1.02;
  const dz = n === 1 ? 0 : 0.92;
  const railLen = Math.max(3.6, M * dx + 2.4);
  const xStart = -railLen / 2;
  const xEnd = railLen / 2;
  const xGate0 = xStart + 1.0 + dx * 0.5;
  const zOf = (q: number) => ((n - 1) / 2 - q) * dz;
  const railY = 0.58;
  const gy = railY + 0.18;

  /* ---------------- board + pedestal ---------------- */
  const boardW = railLen + 0.9;
  const boardD = Math.max(1.5, (n - 1) * dz + 1.5);
  const pedR = Math.hypot(boardW / 2, boardD / 2) + 0.2;
  group.add(pedestal(T, k, pedR, 0.21));
  const boardMat = k.mat(0x4c4048, { metal: 0.38, rough: 0.44 });
  group.add(k.box(boardW, 0.14, boardD, boardMat, 0, 0.3, 0));
  group.add(k.box(boardW + 0.07, 0.045, boardD + 0.07, k.mat(C.copper, { metal: 0.6, rough: 0.36 }), 0, 0.21, 0));
  group.add(k.box(boardW - 0.36, 0.02, boardD - 0.36, k.mat(0x5b4c55, { metal: 0.32, rough: 0.5 }), 0, 0.375, 0));

  /* ---------------- rails ---------------- */
  const railMat = k.mat(C.gold, { metal: 0.76, rough: 0.28, emissive: 0xff9a52, e: 0.12 });
  const startMat = k.mat(C.dark, { metal: 0.45, rough: 0.4 });
  const meterMat = k.mat(C.brass, { metal: 0.7, rough: 0.3, emissive: 0xff9a52, e: 0.1 });
  const meterOrbMat = k.mat(0xffc48a, { metal: 0.1, rough: 0.25, emissive: 0xff8a4f, e: 1.6 });
  for (let q = 0; q < n; q++) {
    const z = zOf(q);
    const rail = k.cyl(0.036, 0.036, railLen, railMat, 0, railY, z, 10);
    rail.rotation.z = Math.PI / 2;
    rail.castShadow = false;
    group.add(rail);
    // support feet at both ends
    group.add(k.box(0.16, 0.2, 0.16, startMat, xStart + 0.14, 0.47, z));
    group.add(k.box(0.16, 0.2, 0.16, startMat, xEnd - 0.14, 0.47, z));
    // |0> start node
    const sn = k.sphere(0.085, meterMat, xStart + 0.1, railY + 0.02, z, 12);
    sn.castShadow = false;
    group.add(sn);
    // measurement meter at the end of the rail
    group.add(k.cyl(0.15, 0.2, 0.24, meterMat, xEnd - 0.32, railY + 0.17, z, 18));
    const orb = k.sphere(0.08, meterOrbMat, xEnd - 0.32, railY + 0.34, z, 14);
    orb.castShadow = false;
    group.add(orb);
    stage.label(`q${q}`, "clab3d-tick", [xStart + 0.05, railY + 0.42, z]);
  }
  stage.label("measure", "clab3d-tick", [xEnd - 0.32, railY + 0.68, zOf(0)]);

  /* ---------------- gates ---------------- */
  type GateVis = {
    grp: THREE.Group;
    mat: THREE.MeshStandardMaterial;
    glyph: HTMLDivElement;
    baseE: number;
    lastCls: string;
  };
  const gates: GateVis[] = [];
  const trimMat = k.mat(C.brass, { metal: 0.72, rough: 0.28 });
  const ctrlMat = k.mat(C.dark, { metal: 0.5, rough: 0.36 });
  const linkMat = k.mat(C.copper, { metal: 0.6, rough: 0.34, emissive: 0xff9a52, e: 0.1 });
  const ctrlGlowMat = k.mat(0xffd0a0, { metal: 0.1, rough: 0.26, emissive: 0xff8a4f, e: 1.4 });

  ops.forEach((op, m) => {
    const info = parseOp(op);
    const fam = FAMILY_COLOR[info.family];
    const gx = xGate0 + m * dx;
    const baseE = info.family === "ctrl" ? 0.14 : 0.2;
    const mat = k.mat(fam.color, { metal: 0.4, rough: 0.3, emissive: fam.emissive, e: baseE });
    const grp = new T.Group();
    grp.position.set(gx, gy, 0);
    group.add(grp);
    const zt = zOf(info.target);
    grp.add(k.box(0.56, 0.44, 0.56, mat, 0, 0, zt));
    grp.add(k.box(0.6, 0.035, 0.6, trimMat, 0, 0.245, zt));
    if (info.controls.length) {
      const zs = [...info.controls.map(zOf), zt];
      const z0 = Math.min(...zs);
      const z1 = Math.max(...zs);
      const beam = beamBetween(T, [0, 0, z0], [0, 0, z1], 0.032, 0.032, linkMat, 10);
      beam.castShadow = false;
      grp.add(beam);
      for (const cq of info.controls) {
        const zc = zOf(cq);
        if (info.family === "swap") {
          /* SWAP is symmetric: draw a matching block on the other rail */
          grp.add(k.box(0.56, 0.44, 0.56, mat, 0, 0, zc));
          grp.add(k.box(0.6, 0.035, 0.6, trimMat, 0, 0.245, zc));
        } else {
          grp.add(k.cyl(0.145, 0.145, 0.34, ctrlMat, 0, 0, zc, 18));
          const dot = k.sphere(0.075, ctrlGlowMat, 0, 0.19, zc, 12);
          dot.castShadow = false;
          grp.add(dot);
        }
      }
    }
    const lab = stage.label(info.glyph, "clab3d-glyph", [gx, gy + 0.46, zt]);
    gates.push({ grp, mat, glyph: lab.el, baseE, lastCls: "clab3d-glyph" });
  });

  /* ---------------- playhead + Bloch spheres ---------------- */
  const frames = blochFrames(circuit);
  const playGrp = new T.Group();
  group.add(playGrp);
  const frameDepth = Math.max(0.9, (n - 1) * dz + 0.98);
  const phMat = k.mat(0xffb07a, { metal: 0, rough: 0.3, emissive: 0xff8a4f, e: 1.2, opacity: 0.2, side: "double" });
  const phBarMat = k.mat(0xffc995, { metal: 0.1, rough: 0.3, emissive: 0xff9a52, e: 1.8 });
  const frame = k.box(0.05, 0.84, frameDepth, phMat, 0, railY + 0.12, 0);
  frame.castShadow = false;
  frame.receiveShadow = false;
  playGrp.add(frame);
  playGrp.add(k.box(0.09, 0.055, frameDepth, phBarMat, 0, railY + 0.56, 0));

  const sphMat = k.mat(0xfff3e6, { metal: 0.05, rough: 0.2, emissive: 0xffd9b8, e: 0.35, opacity: 0.62, side: "double" });
  const arrowMat = k.mat(0xd65a3a, { metal: 0.25, rough: 0.3, emissive: 0xff7a4a, e: 0.9 });
  const arrowTipMat = k.mat(0xffb06a, { metal: 0.2, rough: 0.3, emissive: 0xff9a52, e: 1.0 });
  const stemMat = k.mat(C.gold, { metal: 0.6, rough: 0.32, emissive: 0xff9a52, e: 0.25, opacity: 0.7 });
  const sphY = 1.04;
  const spheres: { grp: THREE.Group; arrow: THREE.Group; el: THREE.Mesh; core: THREE.Mesh }[] = [];
  for (let q = 0; q < n; q++) {
    const z = zOf(q);
    const stem = k.box(0.028, sphY - 0.2, 0.028, stemMat, 0, railY + (sphY - 0.2) / 2, z);
    stem.castShadow = false;
    playGrp.add(stem);
    const grp = new T.Group();
    grp.position.set(0, sphY, z);
    const el = k.sphere(0.21, sphMat, 0, 0, 0, 22);
    el.castShadow = false;
    grp.add(el);
    const core = k.sphere(0.055, phBarMat, 0, 0, 0, 12);
    core.castShadow = false;
    grp.add(core);
    const arrow = new T.Group();
    const shaft = k.cyl(0.03, 0.034, 0.3, arrowMat, 0, 0.15, 0, 10);
    const tip = k.cyl(0.0, 0.078, 0.17, arrowTipMat, 0, 0.385, 0, 12);
    shaft.castShadow = tip.castShadow = false;
    arrow.add(shaft, tip);
    grp.add(arrow);
    playGrp.add(grp);
    spheres.push({ grp, arrow, el, core });
  }
  const now = stage.label(M ? "start" : "empty circuit", "clab3d-now", [xGate0 - dx * 0.5, railY + 1.78, 0]);

  const UP = new T.Vector3(0, 1, 0);
  const tmpV = new T.Vector3();

  /* ---------------- playback ---------------- */
  let target = 0;
  let cur = 0;
  let nowText = "";

  const placePlayhead = (v: number) => {
    const x = xGate0 - dx * 0.5 + v * dx;
    playGrp.position.x = x;
    now.obj.position.x = x;
  };
  placePlayhead(0);

  return {
    group,
    camera: (() => {
      const d = 7.0 + (railLen - 5.0) * 0.74 + (n - 2) * 0.55;
      const dir = new T.Vector3(0.22, 0.66, 0.72).normalize();
      const targetY = 1.2 + (n === 3 ? 0.1 : 0);
      return {
        pos: [0.1 + dir.x * d, targetY + dir.y * d, dir.z * d] as [number, number, number],
        target: [0.1, targetY, 0] as [number, number, number],
        min: 3.2,
        max: Math.max(32, d + 10),
      };
    })(),
    setStep(step, snap = false) {
      target = Math.max(0, Math.min(M, step));
      if (snap) {
        cur = target;
        placePlayhead(cur);
      }
    },
    update(t, dt) {
      cur += (target - cur) * (1 - Math.exp(-dt * 8));
      if (Math.abs(target - cur) < 0.002) cur = target;
      placePlayhead(cur);

      // gates light up as the playhead crosses them
      for (let m = 0; m < gates.length; m++) {
        const g = gates[m];
        const act = 1 - clamp01(Math.abs(cur - (m + 0.5)) / 0.5);
        const ease = smooth(act);
        const done = clamp01((cur - m - 0.3) / 0.5);
        g.grp.scale.setScalar(1 + 0.15 * ease);
        g.mat.emissiveIntensity = g.baseE + 2.2 * ease + 0.5 * done + 0.06 * Math.sin(t * 3 + m * 0.9);
        const cls = ease > 0.5 ? "clab3d-glyph is-active" : done > 0.4 ? "clab3d-glyph is-done" : "clab3d-glyph";
        if (cls !== g.lastCls) {
          g.glyph.className = cls;
          g.lastCls = cls;
        }
      }
      phMat.opacity = 0.18 + 0.08 * Math.sin(t * 2.6);
      phBarMat.emissiveIntensity = 1.6 + 0.5 * Math.sin(t * 3.1);

      // Bloch spheres interpolate between the integer step frames
      const s = Math.min(M, Math.max(0, cur));
      const k0 = Math.min(M, Math.floor(s));
      const k1 = Math.min(M, k0 + 1);
      const f = smooth(s - k0);
      for (let q = 0; q < n; q++) {
        const a = frames[k0][q];
        const b = frames[k1][q];
        const x = a[0] + (b[0] - a[0]) * f;
        const y = a[1] + (b[1] - a[1]) * f;
        const z = a[2] + (b[2] - a[2]) * f;
        const len = Math.hypot(x, y, z);
        const sph = spheres[q];
        sph.grp.position.y = sphY + 0.025 * Math.sin(t * 2.2 + q * 1.1);
        if (len < 0.04) {
          sph.arrow.visible = false;
          sph.core.scale.setScalar(1.4 + 0.3 * Math.sin(t * 5 + q));
        } else {
          sph.arrow.visible = true;
          sph.core.scale.setScalar(1);
          tmpV.set(x / len, z / len, -y / len); // Bloch (x, y, z) -> Three world (x, z, -y)
          sph.arrow.quaternion.setFromUnitVectors(UP, tmpV);
          sph.arrow.scale.set(1, 0.86 + 0.14 * Math.min(1, len), 1);
        }
        (sph.el.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + 0.25 * Math.max(0, Math.sin(t * 2.4 + q));
      }

      const idx = Math.min(M - 1, Math.floor(cur + 0.5));
      const labelText =
        M === 0
          ? "empty circuit"
          : cur < 0.12
            ? "start · all qubits |0⟩"
            : cur > M - 0.12
              ? "done · measure"
              : `${idx + 1}/${M} · ${shortOp(ops[idx])}`;
      if (labelText !== nowText) {
        nowText = labelText;
        now.el.textContent = labelText;
      }
    },
  };
}

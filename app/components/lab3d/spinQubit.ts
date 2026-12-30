import type * as THREE from "three";
import { beamBetween, C, collectMats, makeKit, pedestal } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

/** Silicon double quantum dot: fine metal gate electrodes sit on a layered
 *  heterostructure, confining one electron spin in each dot. A micromagnet
 *  provides a field gradient for individual control; a pulse tilts the
 *  precessing spins and pulses the exchange barrier between them. */
export function buildSpinQubit(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];
  group.add(pedestal(T, k, 3.15, 0.08));

  /* ---------------- heterostructure stack ---------------- */
  const stack = new T.Group();
  group.add(stack);
  // bottom semiconductor substrate
  stack.add(k.box(5.0, 0.28, 3.0, k.mat(0x6f6158, { metal: 0.18, rough: 0.62 }), 0, 0.33, 0));
  stack.add(k.box(5.06, 0.07, 3.06, k.mat(0x9fc0d0, { metal: 0.2, rough: 0.35, emissive: 0x5f9cb8, e: 0.28 }), 0, 0.505, 0));
  // transparent top barrier so the buried electrons stay visible
  const barrierMat = k.mat(0xeadccf, { metal: 0.05, rough: 0.45, opacity: 0.3 });
  barrierMat.depthWrite = false;
  stack.add(k.box(5.0, 0.26, 3.0, barrierMat, 0, 0.67, 0));
  // corner registration marks
  const markMat = k.mat(C.brass, { metal: 0.7, rough: 0.32 });
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    stack.add(k.box(0.26, 0.03, 0.05, markMat, sx * 2.32, 0.82, sz * 1.36));
    stack.add(k.box(0.05, 0.03, 0.26, markMat, sx * 2.32, 0.82, sz * 1.36));
  }
  parts.push({
    id: "stack",
    mats: collectMats(stack),
    labelParent: group,
    anchor: [-1.95, 0.7, 1.42],
  });

  /* ---------------- gate electrodes ---------------- */
  const gates = new T.Group();
  group.add(gates);
  const gateMat = k.mat(C.gold, { metal: 0.78, rough: 0.26 });
  const barrierMatGlow = k.mat(0xe29a58, { metal: 0.7, rough: 0.28, emissive: 0xff8a4f, e: 0.12 });
  for (let i = 0; i < 11; i++) {
    const x = -1.5 + i * 0.3;
    const m = i === 5 ? barrierMatGlow : gateMat;
    gates.add(k.box(0.15, 0.12, 1.92, m, x, 0.87, 0));
    // fan-out leads at both ends of the gate row
    gates.add(k.box(0.2, 0.035, 0.26, k.mat(C.brass, { metal: 0.7, rough: 0.3 }), x, 0.815, -1.06));
    gates.add(k.cyl(0.035, 0.035, 0.05, k.mat(C.copperDeep, { metal: 0.6, rough: 0.35 }), x, 0.845, -1.22, 10));
  }
  parts.push({
    id: "gates",
    mats: [gateMat, barrierMatGlow, ...collectMats(gates)],
    labelParent: group,
    anchor: [-1.58, 1.36, 1.04],
  });

  /* ---------------- electron spins ---------------- */
  const dots = new T.Group();
  group.add(dots);
  const dotY = 0.69;
  const dotMats: THREE.MeshStandardMaterial[] = [];
  const dotSpheres: THREE.Mesh[] = [];
  const spinPivots: THREE.Group[] = [];
  const arrowMat = k.mat(0xd65a3a, { metal: 0.3, rough: 0.3, emissive: 0xff7a4a, e: 0.5 });
  const arrowTipMat = k.mat(0xffb06a, { metal: 0.2, rough: 0.3, emissive: 0xff9a52, e: 0.7 });
  for (const s of [-1, 1]) {
    const dx = s * 0.3;
    const dm = k.mat(0xbfeaf3, { metal: 0.05, rough: 0.22, emissive: 0x6fd0e8, e: 1.7 });
    dotMats.push(dm);
    const d = k.sphere(0.13, dm, dx, dotY, 0, 20);
    d.castShadow = false;
    dotSpheres.push(d);
    dots.add(d);
    // halo ring around each dot
    dots.add(k.torus(0.22, 0.012, k.mat(0x8fd6e8, { metal: 0, rough: 0.3, emissive: 0x5fbcd8, e: 0.9, opacity: 0.45 }), dx, dotY, 0));
    // precessing spin arrow: pivot rotates about Y, inner arrow tilts about Z
    const pivot = new T.Group();
    pivot.position.set(dx, dotY, 0);
    const arrow = new T.Group();
    arrow.add(k.cyl(0.024, 0.03, 0.42, arrowMat, 0, 0.36, 0, 10));
    arrow.add(k.cyl(0.0, 0.075, 0.16, arrowTipMat, 0, 0.64, 0, 12));
    arrow.rotation.z = 0.32;
    pivot.add(arrow);
    dots.add(pivot);
    spinPivots.push(pivot);
  }

  // exchange glow + expanding ring
  const exchangeMat = k.mat(0xffc27a, { metal: 0, rough: 0.3, emissive: 0xff9a4f, e: 1.4, opacity: 0 });
  exchangeMat.transparent = true;
  const exchange = beamBetween(T, [-0.2, dotY, 0], [0.2, dotY, 0], 0.035, 0.035, exchangeMat, 12);
  exchange.castShadow = false;
  exchange.visible = false;
  dots.add(exchange);

  const ringMat = k.mat(0xffa35f, { metal: 0, rough: 0.3, emissive: 0xff8a4f, e: 1.6 });
  ringMat.transparent = true;
  ringMat.opacity = 0;
  const ring = k.torus(0.12, 0.02, ringMat, 0, dotY, 0);
  ring.visible = false;
  dots.add(ring);

  parts.push({
    id: "dots",
    mats: [...dotMats, arrowMat, arrowTipMat, exchangeMat, ringMat],
    labelParent: group,
    anchor: [0.86, 1.92, 0.05],
  });

  /* ---------------- micromagnet ---------------- */
  const magnet = new T.Group();
  group.add(magnet);
  const magMat = k.mat(0x4a444c, { metal: 0.72, rough: 0.3, emissive: 0x6a5a66, e: 0.08 });
  magnet.add(k.box(2.5, 0.15, 0.24, magMat, 0, 0.95, -1.28));
  for (const s of [-1, 1]) {
    const tip = k.box(0.5, 0.15, 0.24, magMat, s * 1.42, 0.95, -1.32);
    tip.rotation.y = s * 0.42;
    magnet.add(tip);
    magnet.add(k.cyl(0.055, 0.065, 0.16, k.mat(C.darkSoft, { metal: 0.5, rough: 0.4 }), s * 1.05, 0.84, -1.28, 12));
  }
  // parallel microwave stripline for ESR drive
  magnet.add(k.box(2.4, 0.03, 0.1, k.mat(C.gold, { metal: 0.75, rough: 0.28, emissive: 0xff9a52, e: 0.1 }), 0, 0.83, 1.24));
  parts.push({
    id: "magnet",
    mats: collectMats(magnet),
    labelParent: group,
    anchor: [1.6, 1.34, -1.26],
  });

  let lastPulse = 0;
  let pT = 9;
  let spinPhase = 0;

  return {
    group,
    parts,
    camera: { pos: [4.7, 4.45, 5.95], target: [0, 0.98, 0.02], min: 3.6, max: 14 },
    update(t, dt, env) {
      if (env.pulse !== lastPulse) {
        lastPulse = env.pulse;
        pT = 0;
      }
      pT += dt;

      const envPulse = pT < 1.7 ? Math.sin(Math.min(1, pT / 1.7) * Math.PI) : 0;
      const spinBoost = pT < 1.5 ? Math.sin(Math.min(1, pT / 1.5) * Math.PI) : 0;
      spinPhase += dt * (1.1 + 5.5 * spinBoost);

      // precessing spins: opposite phases, tilt grows during the ESR/exchange pulse
      spinPivots.forEach((pivot, i) => {
        pivot.rotation.y = spinPhase + i * Math.PI * 0.6;
        const arrow = pivot.children[0] as THREE.Group;
        arrow.rotation.z = 0.32 + 0.62 * spinBoost + 0.05 * Math.sin(t * 2 + i);
      });

      dotMats.forEach((dm, i) => {
        dm.emissiveIntensity = 1.5 + 0.35 * Math.sin(t * 2.6 + i * 1.4) + 2.2 * spinBoost;
        const s = 1 + 0.22 * spinBoost;
        dotSpheres[i].scale.set(s, s, s);
      });
      barrierMatGlow.emissiveIntensity = 0.12 + 0.12 * Math.sin(t * 3.2) + 2.4 * envPulse;

      exchange.visible = envPulse > 0.03;
      if (exchange.visible) {
        exchangeMat.opacity = 0.85 * envPulse;
        exchangeMat.emissiveIntensity = 1.4 + 1.8 * envPulse * (0.7 + 0.3 * Math.sin(t * 28));
      }

      const q = (pT - 0.18) / 1.25;
      const on = q >= 0 && q <= 1;
      ring.visible = on;
      if (on) {
        const s = 0.7 + q * 4.6;
        ring.scale.set(s, 1, s);
        ringMat.opacity = 0.85 * (1 - q);
        ringMat.emissiveIntensity = 1.6 * (1 - q);
      }
    },
  };
}

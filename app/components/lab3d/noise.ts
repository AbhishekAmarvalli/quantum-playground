import type * as THREE from "three";
import { C, collectMats, makeKit, pedestal } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

/** Noise characterization as an interactive 3D randomized-benchmarking
 *  plot: survival probability decays exponentially with sequence length
 *  across three settings. Firing an echo pulse re-phases the bars while the
 *  scattered noise sources shrink. */
export function buildNoise(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];
  group.add(pedestal(T, k, 3.35, 0.08));

  const baseY = 0.28;
  const xs = [-1.68, -1.12, -0.56, 0, 0.56, 1.12, 1.68];
  const rows: { z: number; scale: number; mat: THREE.MeshStandardMaterial }[] = [
    { z: -0.58, scale: 0.86, mat: k.mat(C.gold, { metal: 0.42, rough: 0.36, emissive: 0xff9a52, e: 0.04 }) },
    { z: 0, scale: 1, mat: k.mat(0xc0613a, { metal: 0.42, rough: 0.34, emissive: 0xff9a52, e: 0.05 }) },
    { z: 0.58, scale: 0.72, mat: k.mat(C.copper, { metal: 0.42, rough: 0.36, emissive: 0xff9a52, e: 0.04 }) },
  ];
  const pDecay = 0.72;
  const heights = xs.map((_, m) => 0.32 + 2.75 * Math.pow(pDecay, m));

  /* ---------------- base plate + bars ---------------- */
  const bars = new T.Group();
  group.add(bars);
  bars.add(k.box(5.3, 0.14, 2.75, k.mat(0xe9d3c0, { metal: 0.12, rough: 0.65 }), 0, 0.19, 0));
  bars.add(k.box(5.36, 0.04, 2.81, k.mat(C.copper, { metal: 0.55, rough: 0.4 }), 0, 0.11, 0));

  const barMeshes: { mesh: THREE.Mesh; h: number; m: number }[] = [];
  rows.forEach((row) => {
    xs.forEach((x, m) => {
      const h = heights[m] * row.scale;
      const mesh = k.box(0.34, h, 0.34, row.mat, x, baseY + h / 2, row.z);
      bars.add(mesh);
      barMeshes.push({ mesh, h, m });
      // thin cap on each bar
      bars.add(k.box(0.36, 0.035, 0.36, k.mat(0xffd2ac, { metal: 0.3, rough: 0.3, emissive: 0xff9a52, e: 0.25 }), x, baseY + h + 0.012, row.z));
    });
  });
  // a few floating error bars above the middle row
  const errMat = k.mat(0xffe6d0, { metal: 0.1, rough: 0.35, emissive: 0xffb27a, e: 0.5 });
  xs.forEach((x, m) => {
    const top = baseY + heights[m] + 0.2;
    bars.add(k.box(0.03, 0.26, 0.03, errMat, x, top + 0.12, 0));
    bars.add(k.box(0.14, 0.03, 0.03, errMat, x, top + 0.25, 0));
  });
  parts.push({
    id: "bars",
    mats: [...rows.map((r) => r.mat), ...collectMats(bars)],
    labelParent: group,
    anchor: [1.72, 2.24, 0.62],
  });

  /* ---------------- exponential decay fit ---------------- */
  const curveGrp = new T.Group();
  group.add(curveGrp);
  const fitMat = k.mat(0xfff2dc, { metal: 0.1, rough: 0.25, emissive: 0xffcf8a, e: 1.3 });
  const fitPts: [number, number, number][] = xs.map((x, m) => [x, baseY + heights[m] + 0.16, 0]);
  curveGrp.add(k.tube(fitPts, 0.045, fitMat, 96));
  xs.forEach((x, m) => {
    const s = k.sphere(0.085, fitMat, x, baseY + heights[m] + 0.16, 0, 16);
    s.castShadow = false;
    curveGrp.add(s);
  });
  parts.push({
    id: "curve",
    mats: [fitMat],
    labelParent: group,
    anchor: [0.36, 2.66, 0.14],
  });

  /* ---------------- axes + ticks ---------------- */
  const axes = new T.Group();
  group.add(axes);
  const axisMat = k.mat(C.gold, { metal: 0.74, rough: 0.28, emissive: 0xff9a52, e: 0.1 });
  axes.add(k.box(4.72, 0.07, 0.07, axisMat, 0.1, baseY + 0.03, 0.98)); // sequence length
  axes.add(k.box(0.07, 3.72, 0.07, axisMat, -2.22, baseY + 1.86, 0.98)); // probability
  axes.add(k.box(0.07, 0.07, 2.3, axisMat, -2.22, baseY + 0.03, -0.17)); // settings depth
  xs.forEach((x) => {
    axes.add(k.box(0.05, 0.05, 0.16, axisMat, x, baseY + 0.03, 1.06));
    axes.add(k.box(0.2, 0.045, 0.045, axisMat, x, baseY + 0.03, 0.94));
  });
  for (let i = 0; i < 4; i++) {
    axes.add(k.box(0.14, 0.045, 0.045, axisMat, -2.29, baseY + 0.7 + i * 0.92, 0.98));
  }
  parts.push({
    id: "axes",
    mats: [axisMat],
    labelParent: group,
    anchor: [-2.18, 0.62, 1.22],
  });

  /* ---------------- noise source sparks ---------------- */
  const noise = new T.Group();
  group.add(noise);
  const noiseMats = [
    k.mat(0x8fb6c9, { metal: 0.1, rough: 0.3, emissive: 0x6fb6d8, e: 1.2 }),
    k.mat(0xb07a8a, { metal: 0.1, rough: 0.3, emissive: 0xd87a9a, e: 1.2 }),
    k.mat(0xd98a4f, { metal: 0.1, rough: 0.3, emissive: 0xff8a4f, e: 1.2 }),
  ];
  const sparks: { mesh: THREE.Mesh; base: [number, number, number]; ph: number; mat: THREE.MeshStandardMaterial }[] = [];
  const sparkPos: [number, number, number][] = [
    [-1.5, 3.4, -0.35],
    [-0.9, 3.0, 0.55],
    [-0.25, 3.55, -0.15],
    [0.4, 3.05, 0.5],
    [0.95, 3.45, -0.45],
    [1.55, 2.95, 0.25],
    [1.2, 3.85, 0.35],
    [-0.55, 3.85, 0.3],
  ];
  sparkPos.forEach((p, i) => {
    const mat = noiseMats[i % noiseMats.length].clone();
    const mesh = k.sphere(0.07 + (i % 3) * 0.018, mat, p[0], p[1], p[2], 12);
    mesh.castShadow = false;
    noise.add(mesh);
    sparks.push({ mesh, base: p, ph: i * 1.37, mat });
  });
  parts.push({
    id: "noise",
    mats: [...noiseMats, ...sparks.map((s) => s.mat)],
    labelParent: group,
    anchor: [1.42, 3.58, -0.25],
  });

  let lastPulse = 0;
  let pT = 9;

  return {
    group,
    parts,
    tags: [
      { text: "sequence length m →", pos: [0.75, 0.28, 1.36] },
      { text: "survival probability →", pos: [-1.15, 4.05, 0.98] },
    ],
    camera: { pos: [5.15, 4.65, 6.85], target: [0, 1.95, 0], min: 4.5, max: 18 },
    update(t, dt, env) {
      if (env.pulse !== lastPulse) {
        lastPulse = env.pulse;
        pT = 0;
      }
      pT += dt;

      const envPulse = pT < 2.4 ? Math.sin(Math.min(1, pT / 2.4) * Math.PI) : 0;

      // echo pulse: a refocusing wave runs along the sequence axis through every bar
      barMeshes.forEach(({ mesh, h, m }) => {
        const echoWave = envPulse * Math.sin(m * 0.95 - pT * 8.5);
        const scale = Math.max(0.4, 1 + 0.045 * Math.sin(t * 2.2 + m * 0.7) + 0.3 * echoWave);
        const nh = h * scale;
        mesh.scale.y = scale;
        mesh.position.y = baseY + nh / 2;
      });

      rows.forEach((r, i) => {
        r.mat.emissiveIntensity = 0.04 + 0.04 * Math.sin(t * 2.4 + i) + 0.75 * envPulse * (0.7 + 0.3 * Math.sin(t * 12 + i * 1.3));
      });
      fitMat.emissiveIntensity = 1.25 + 0.3 * Math.sin(t * 2.8) + 2.2 * envPulse;

      // noise sparks scatter chaotically, then are suppressed by the echo
      sparks.forEach((s, i) => {
        const calm = 1 - 0.72 * envPulse;
        s.mesh.position.set(
          s.base[0] + 0.26 * calm * Math.sin(t * 2.3 + s.ph),
          s.base[1] + 0.16 * calm * Math.sin(t * 3.1 + s.ph * 2),
          s.base[2] + 0.22 * calm * Math.cos(t * 1.9 + s.ph),
        );
        const sc = (1 - 0.45 * envPulse) * (1 + 0.18 * Math.sin(t * 5 + i));
        s.mesh.scale.set(sc, sc, sc);
        s.mat.emissiveIntensity = 1.2 + 0.5 * Math.sin(t * 6 + i) - 0.7 * envPulse;
      });
    },
  };
}

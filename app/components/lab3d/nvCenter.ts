import type * as THREE from "three";
import { beamBetween, C, collectMats, makeKit, pedestal } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

/** Nitrogen-vacancy centre in diamond: a green laser both initialises and
 *  reads out the spin of the N–vacancy defect, while a gold microwave loop
 *  rotates it. "Shine green laser" fires the pump / readout pulse. */
export function buildNvCenter(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];
  group.add(pedestal(T, k, 2.9, 0.08));

  const nvY = 2.05;

  /* ---------------- diamond + lattice ---------------- */
  const diamondGrp = new T.Group();
  group.add(diamondGrp);
  // small mount under the crystal
  diamondGrp.add(k.cyl(0.8, 1.0, 0.5, k.mat(C.ceramic, { metal: 0.05, rough: 0.8 }), 0, 0.34, 0, 40));
  diamondGrp.add(k.torus(1.0, 0.035, k.mat(C.copper, { metal: 0.55, rough: 0.4 }), 0, 0.1, 0));

  const diaGeo = new T.OctahedronGeometry(1.42, 0);
  const diaMat = k.mat(0xdcf0f8, { metal: 0.15, rough: 0.08, emissive: 0x8fc6e0, e: 0.2, opacity: 0.24, side: "double" });
  diaMat.depthWrite = false;
  diaMat.flatShading = true;
  const diamond = new T.Mesh(diaGeo, diaMat);
  diamond.position.set(0, nvY, 0);
  diamond.rotation.y = Math.PI / 5;
  diamond.scale.set(1, 1.08, 1);
  diamond.castShadow = false;
  diamondGrp.add(diamond);

  const edgeMat = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
  const edges = new T.LineSegments(new T.EdgesGeometry(diaGeo), edgeMat);
  edges.position.copy(diamond.position);
  edges.rotation.copy(diamond.rotation);
  edges.scale.copy(diamond.scale);
  diamondGrp.add(edges);

  // subtle second, smaller crystal facet highlight
  const innerMat = k.mat(0xf4fbff, { metal: 0.1, rough: 0.1, emissive: 0xbfe4f2, e: 0.25, opacity: 0.12 });
  innerMat.depthWrite = false;
  const inner = new T.Mesh(new T.OctahedronGeometry(0.82, 0), innerMat);
  inner.position.set(0, nvY, 0);
  inner.rotation.y = Math.PI / 5;
  inner.scale.set(1, 1.08, 1);
  inner.castShadow = false;
  diamondGrp.add(inner);

  // a few carbon atoms around the defect in local NV coordinates
  const defect = new T.Group();
  defect.position.set(0, nvY, 0);
  diamondGrp.add(defect);
  const cMat = k.mat(0x8e99a4, { metal: 0.45, rough: 0.35 });
  const bondMat = k.mat(0xb9c2cb, { metal: 0.3, rough: 0.45 });
  const carbons: [number, number, number][] = [
    [-0.28, 0.28, 0.28],
    [0.28, -0.28, 0.28],
    [0.28, 0.28, -0.28],
    [0.56, 0, 0],
    [0, 0.56, 0],
    [0, 0, 0.56],
    [-0.56, 0, 0],
    [0, -0.56, 0],
    [0, 0, -0.56],
  ];
  for (const p of carbons) {
    const c = k.sphere(0.058, cMat, p[0], p[1], p[2], 12);
    c.castShadow = false;
    defect.add(c);
  }
  // bonds: vacancy → three carbons, nitrogen → three outer carbons
  for (const p of carbons.slice(0, 3)) {
    defect.add(beamBetween(T, [0, 0, 0], p, 0.013, 0.013, bondMat, 8));
  }
  for (const p of carbons.slice(3, 6)) {
    defect.add(beamBetween(T, [0.28, 0.28, 0.28], p, 0.013, 0.013, bondMat, 8));
  }
  // nitrogen atom (terracotta) beside the empty vacancy site
  const nMat = k.mat(0xe0603a, { metal: 0.2, rough: 0.3, emissive: 0xff6a3a, e: 1.0 });
  defect.add(k.sphere(0.16, nMat, 0.28, 0.28, 0.28, 18));
  // vacancy marker
  const vacMat = new T.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.45 });
  const vac = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), vacMat);
  defect.add(vac);

  parts.push({
    id: "diamond",
    mats: [...collectMats(diamondGrp), diaMat, innerMat],
    labelParent: group,
    anchor: [-0.98, nvY + 1.18, 0.55],
  });

  /* ---------------- NV centre ---------------- */
  const glowMat = k.mat(0xffd6b8, { metal: 0, rough: 0.25, emissive: 0xff7a4a, e: 2.2 });
  const glow = k.sphere(0.095, glowMat, 0.13, 0.13, 0.13, 16);
  glow.castShadow = false;
  defect.add(glow);

  const haloMat = k.mat(0xffb08a, { metal: 0, rough: 0.3, emissive: 0xff7a4a, e: 1.5, opacity: 0 });
  const halo = k.sphere(0.62, haloMat, 0.13, 0.13, 0.13, 20);
  halo.castShadow = false;
  defect.add(halo);

  const ringMats: THREE.MeshStandardMaterial[] = [];
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const rm = k.mat(0xffa37a, { metal: 0, rough: 0.3, emissive: 0xff7a5a, e: 1.6, opacity: 0 });
    rm.transparent = true;
    ringMats.push(rm);
    const ring = k.torus(0.2, 0.02, rm, 0.13, 0.13, 0.13);
    ring.visible = false;
    ring.castShadow = false;
    rings.push(ring);
    defect.add(ring);
  }
  parts.push({
    id: "nv",
    mats: [nMat, glowMat, haloMat, ...ringMats, ...collectMats(defect).filter((m) => m !== bondMat && m !== cMat)],
    labelParent: group,
    anchor: [0.52, nvY + 0.92, 0.42],
  });

  /* ---------------- green laser ---------------- */
  const laserGrp = new T.Group();
  group.add(laserGrp);
  const headMat = k.mat(C.dark, { metal: 0.55, rough: 0.35 });
  const head = k.box(0.5, 0.36, 0.36, headMat, -2.0, 3.22, 0.68);
  laserGrp.add(head);
  laserGrp.add(k.box(0.54, 0.07, 0.4, k.mat(C.copper, { metal: 0.65, rough: 0.32 }), -2.0, 3.43, 0.68));
  const beamMat = k.mat(0x7fe6a8, { metal: 0, rough: 0.3, emissive: 0x46d98a, e: 1.1, opacity: 0.2 });
  beamMat.side = T.DoubleSide;
  beamMat.depthWrite = false;
  const beam = beamBetween(T, [-1.74, 3.2, 0.58], [0.02, nvY + 0.05, 0.02], 0.055, 0.035, beamMat, 12);
  beam.castShadow = false;
  beam.receiveShadow = false;
  laserGrp.add(beam);
  // visible green beam core
  const coreMat = k.mat(0xbcffd6, { metal: 0, rough: 0.3, emissive: 0x7dffb0, e: 1.8, opacity: 0.5 });
  coreMat.depthWrite = false;
  const core = beamBetween(T, [-1.74, 3.2, 0.58], [0.02, nvY + 0.05, 0.02], 0.02, 0.014, coreMat, 10);
  core.castShadow = false;
  laserGrp.add(core);
  // laser mount post down to the pedestal
  const postH = 3.05 - 0.1;
  laserGrp.add(k.cyl(0.07, 0.1, postH, k.mat(C.darkSoft, { metal: 0.45, rough: 0.42 }), -2.0, 0.1 + postH / 2, 0.68, 16));
  laserGrp.add(k.cyl(0.24, 0.28, 0.08, k.mat(C.darkSoft, { metal: 0.45, rough: 0.42 }), -2.0, 0.14, 0.68, 20));
  parts.push({
    id: "laser",
    mats: [headMat, beamMat, coreMat, ...collectMats(laserGrp)],
    labelParent: group,
    anchor: [-2.12, 3.92, 0.92],
  });

  /* ---------------- microwave loop ---------------- */
  const mw = new T.Group();
  group.add(mw);
  const mwMat = k.mat(C.gold, { metal: 0.78, rough: 0.26, emissive: 0xff9a52, e: 0.16 });
  const loop = new T.Mesh(new T.TorusGeometry(0.46, 0.036, 12, 56), mwMat);
  loop.position.set(0.88, 1.62, 1.28);
  loop.rotation.y = -0.45;
  loop.rotation.x = 0.12;
  loop.castShadow = true;
  mw.add(loop);
  const leadMat = k.mat(C.brass, { metal: 0.72, rough: 0.3 });
  mw.add(k.cyl(0.035, 0.035, 1.02, leadMat, 0.72, 0.62, 1.28, 12));
  mw.add(k.cyl(0.035, 0.035, 1.02, leadMat, 1.02, 0.62, 1.28, 12));
  mw.add(k.box(0.62, 0.12, 0.34, k.mat(C.darkSoft, { metal: 0.5, rough: 0.4 }), 0.87, 0.13, 1.28));
  mw.add(k.box(0.2, 0.1, 0.2, k.mat(C.dark, { metal: 0.5, rough: 0.4 }), 0.87, 1.1, 1.28));
  parts.push({
    id: "mw",
    mats: [mwMat, leadMat, ...collectMats(mw)],
    labelParent: group,
    anchor: [1.42, 1.16, 1.42],
  });

  let lastPulse = 0;
  let pT = 9;

  return {
    group,
    parts,
    camera: { pos: [4.7, 4.05, 6.3], target: [-0.22, 1.85, 0.05], min: 4.0, max: 15 },
    update(t, dt, env) {
      if (env.pulse !== lastPulse) {
        lastPulse = env.pulse;
        pT = 0;
      }
      pT += dt;

      const envPulse = pT < 2.0 ? Math.sin(Math.min(1, pT / 2.0) * Math.PI) : 0;

      // green pump laser
      beamMat.opacity = 0.14 + 0.03 * Math.sin(t * 2.4) + 0.5 * envPulse;
      beamMat.emissiveIntensity = 0.9 + 2.4 * envPulse;
      coreMat.opacity = 0.34 + 0.06 * Math.sin(t * 2.4) + 0.5 * envPulse;
      coreMat.emissiveIntensity = 1.4 + 3.0 * envPulse;

      // NV fluorescence (spin-dependent readout)
      glowMat.emissiveIntensity = 2.0 + 0.6 * Math.sin(t * 3.1) + 4.0 * envPulse;
      const gs = 1 + 0.3 * envPulse;
      glow.scale.set(gs, gs, gs);
      haloMat.opacity = 0.3 * envPulse * (0.75 + 0.25 * Math.sin(t * 17));
      const hs = 0.9 + 0.5 * envPulse + 0.06 * Math.sin(t * 5);
      halo.scale.set(hs, hs, hs);
      haloMat.emissiveIntensity = 1.4 + 1.6 * envPulse;

      // microwave loop drives the spin (oscillating current glow)
      mwMat.emissiveIntensity = 0.16 + 0.1 * Math.sin(t * 3.2) + 1.4 * envPulse * (0.65 + 0.35 * Math.sin(t * 22));

      rings.forEach((ring, i) => {
        const q = (pT - 0.2 - i * 0.28) / 1.25;
        const on = envPulse > 0 && q >= 0 && q <= 1;
        ring.visible = on;
        if (on) {
          const s = 0.7 + q * 4.4;
          ring.scale.set(s, 1, s);
          ringMats[i].opacity = 0.8 * (1 - q);
          ringMats[i].emissiveIntensity = 1.6 * (1 - q);
        }
      });
    },
  };
}

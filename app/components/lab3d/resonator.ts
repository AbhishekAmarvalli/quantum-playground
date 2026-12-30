import type * as THREE from "three";
import { C, collectMats, makeKit } from "./helpers";
import type { BuiltPart, BuiltStation, ThreeNS } from "./types";

/** Readout chain on a sapphire chip: shared feedline, coupling gap, a
 *  quarter-wave meander resonator and the transmon qubit at its end. A tone
 *  packet is sent down the feedline and rings through the meander. */
export function buildResonator(T: ThreeNS): BuiltStation {
  const k = makeKit(T);
  const group = new T.Group();
  const parts: BuiltPart[] = [];

  /* ---------------- plinth + substrate ---------------- */
  const stage = new T.Group();
  group.add(stage);
  stage.add(k.cyl(1.22, 1.6, 0.9, k.mat(C.ceramic, { metal: 0.05, rough: 0.8 }), 0, 0.47, 0, 56));
  stage.add(k.torus(1.6, 0.04, k.mat(C.copper, { metal: 0.55, rough: 0.4 }), 0, 0.05, 0));
  stage.add(k.box(3.4, 0.12, 2.5, k.mat(0xe9e2dc, { metal: 0.15, rough: 0.35 }), 0, 0.98, -0.1));
  stage.add(k.box(3.46, 0.03, 2.56, k.mat(0xd8cfc8, { metal: 0.2, rough: 0.4 }), 0, 0.925, -0.1));
  parts.push({ id: "feedline", mats: [], labelParent: group, anchor: [0, 0, 0] }); // placeholder replaced below

  const py = 1.075;
  const y = py;

  /* ---------------- feedline ---------------- */
  const feed = new T.Group();
  group.add(feed);
  const feedMat = k.mat(C.gold, { metal: 0.76, rough: 0.28, emissive: 0xff9a52, e: 0.12 });
  feed.add(k.box(3.0, 0.035, 0.1, feedMat, 0, y, -0.9));
  for (const s of [-1, 1]) {
    feed.add(k.box(0.28, 0.05, 0.24, feedMat, s * 1.38, y + 0.004, -0.9));
    feed.add(k.cyl(0.12, 0.14, 0.07, k.mat(C.darkSoft, { metal: 0.45, rough: 0.42 }), s * 1.6, y + 0.01, -0.9, 24));
  }
  parts[0] = { id: "feedline", mats: collectMats(feed), labelParent: group, anchor: [-1.42, 1.06, -1.16] };

  /* ---------------- coupling gap ---------------- */
  const coupling = new T.Group();
  group.add(coupling);
  const stubMat = k.mat(0xe08852, { metal: 0.6, rough: 0.3 });
  coupling.add(k.box(0.12, 0.034, 0.18, stubMat, -0.5, y + 0.004, -0.9));
  coupling.add(k.box(0.12, 0.034, 0.12, stubMat, -0.5, y + 0.004, -0.775));
  parts.push({ id: "coupling", mats: collectMats(coupling), labelParent: group, anchor: [-0.62, 1.04, -1.02] });

  /* ---------------- meander resonator ---------------- */
  const res = new T.Group();
  group.add(res);
  const resPts: [number, number, number][] = [
    [-0.5, y, -0.725],
    [0.5, y, -0.725],
    [0.5, y, -0.585],
    [-0.5, y, -0.585],
    [-0.5, y, -0.445],
    [0.5, y, -0.445],
    [0.5, y, -0.305],
    [-0.5, y, -0.305],
    [-0.5, y, -0.165],
    [0.5, y, -0.165],
    [0.5, y, -0.025],
    [-0.2, y, -0.025],
    [-0.2, y, 0.11],
    [0, y, 0.16],
  ];
  const resCurve = k.curve(resPts);
  const resMat = k.mat(0xe3a55f, { metal: 0.74, rough: 0.28, emissive: 0xff9a52, e: 0.12 });
  const resTube = new T.Mesh(new T.TubeGeometry(resCurve, 220, 0.027, 8, false), resMat);
  resTube.castShadow = true;
  res.add(resTube);
  parts.push({ id: "resonator", mats: [resMat], labelParent: group, anchor: [0.78, 1.32, -0.52] });

  /* ---------------- transmon at the far end ---------------- */
  const q = new T.Group();
  group.add(q);
  const qMat = k.mat(0xcf7444, { metal: 0.68, rough: 0.28 });
  const qz = 0.58;
  q.add(k.box(0.58, 0.06, 0.2, qMat, 0, y, qz));
  q.add(k.box(0.2, 0.06, 0.58, qMat, 0, y, qz));
  const qGlowMat = k.mat(0xffc07a, { metal: 0, rough: 0.3, emissive: 0xff8a4f, e: 1.4 });
  q.add(k.box(0.075, 0.075, 0.075, k.mat(C.platinum, { metal: 0.7, rough: 0.26 }), 0, y + 0.01, qz));
  q.add(k.sphere(0.05, qGlowMat, 0, y + 0.07, qz, 16));
  parts.push({ id: "qubit", mats: collectMats(q), labelParent: group, anchor: [0.45, 1.22, 0.84] });

  /* ---------------- animated tones ---------------- */
  const feedOrbMat = k.mat(0xffd48a, { metal: 0, rough: 0.3, emissive: 0xffb45a, e: 2.0 });
  const feedOrbs = [0, 1].map(() => {
    const s = k.sphere(0.05, feedOrbMat.clone(), 0, y + 0.06, -0.9, 12);
    s.castShadow = false;
    group.add(s);
    return s;
  });
  const resOrbMat = k.mat(0xffe0b0, { metal: 0, rough: 0.3, emissive: 0xffb070, e: 2.8 });
  const resOrbs = [0, 1, 2].map(() => {
    const s = k.sphere(0.06, resOrbMat.clone(), 0, 0, 0, 14);
    s.castShadow = false;
    s.visible = false;
    group.add(s);
    return s;
  });
  const ringMat = k.mat(0xffa35f, { metal: 0, rough: 0.3, emissive: 0xff8a4f, e: 1.6 });
  ringMat.transparent = true;
  ringMat.opacity = 0;
  const ring = k.torus(0.1, 0.018, ringMat, 0, y + 0.08, qz);
  ring.visible = false;
  group.add(ring);

  let lastPulse = 0;
  let pT = 9;

  return {
    group,
    parts,
    camera: { pos: [3.0, 4.45, 4.3], target: [0, 0.98, -0.16], min: 2.5, max: 12 },
    update(t, dt, env) {
      if (env.pulse !== lastPulse) {
        lastPulse = env.pulse;
        pT = 0;
      }
      pT += dt;

      // idle readout tone cruising down the feedline
      for (let i = 0; i < feedOrbs.length; i++) {
        const u = ((t * 0.24 + i * 0.5) % 1) * 2 - 1;
        feedOrbs[i].position.set(u * 1.42, y + 0.065, -0.9);
      }
      const feedOn = Math.max(0, 1 - pT / 2.3);
      feedMat.emissiveIntensity = 0.12 + 1.5 * feedOn;

      // transmitted tone rings through the meander resonator
      let resOn = 0;
      resOrbs.forEach((orb, i) => {
        const u = (pT - 0.22) * 0.52 - i * 0.2;
        const on = u >= 0 && u <= 0.93 && pT < 3.2;
        orb.visible = on;
        if (on) {
          resOn = Math.max(resOn, 1);
          orb.position.copy(resCurve.getPointAt(u));
          const s = 0.8 + 0.45 * Math.sin(t * 9 + i * 1.6);
          orb.scale.set(s, s, s);
        }
      });
      resMat.emissiveIntensity = 0.12 + 1.1 * resOn;

      // qubit ring once the tone reaches the far end of the resonator
      const rq = (pT - 0.95) / 0.95;
      const rOn = rq >= 0 && rq <= 1;
      ring.visible = rOn;
      if (rOn) {
        const s = 0.6 + rq * 2.8;
        ring.scale.set(s, s, s);
        ringMat.opacity = 1 - rq;
      }
      const qg = pT > 0.9 && pT < 2.5 ? Math.sin(((pT - 0.9) / 1.6) * Math.PI) : 0;
      qMat.emissive = qMat.emissive || new T.Color(0);
      qMat.emissive.setHex(0xff8a4f);
      qMat.emissiveIntensity = 0.4 * qg;
      qGlowMat.emissiveIntensity = 1.2 + 0.4 * Math.sin(t * 2.4) + 2.6 * qg;
    },
  };
}

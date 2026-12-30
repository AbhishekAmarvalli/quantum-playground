import type * as THREE from "three";
import { groverIterations } from "@/lib/quantum";
import { C, makeKit, pedestal } from "./helpers";
import type { Stage, StageLabel } from "./stage";
import type { ThreeNS } from "./types";

/** 3D Grover's Treasure Hunt: every possible box is a chest on a round walnut
 *  table. A glass "zero" plane floats above the chests; the amplitude of each
 *  basis state is drawn as a bar that rises (positive) or hangs (negative)
 *  from that plane. The gold ring is the average amplitude the diffusion step
 *  reflects about, so the whole algorithm becomes a physical picture:
 *  oracle flips the marked bar below the plane, diffusion mirrors every bar
 *  through the ring, and the winning chest finally pops open. */

export type GroverKind = "init" | "oracle" | "diffuse" | "measure";

export type GroverFrame = {
  kind: GroverKind;
  iter: number;
  amps: number[];
  /** Mean amplitude *before* the reflection (only set on diffuse frames). */
  mean?: number;
  /** How many non-target amplitudes end up negative after the reflection. */
  negCount?: number;
};

export type GroverPlan = {
  boxes: string[];
  target: number;
  k: number;
  frames: GroverFrame[];
};

export const signed = (v: number) => `${v >= 0 ? "+" : "-"}${Math.abs(v).toFixed(2)}`;

/** Idealised Grover schedule (same math as the gate-level circuit in
 *  lib/quantum.ts): Hadamard, then oracle + diffusion k times, then measure. */
export function planGrover(n: number, secret: string): GroverPlan {
  const N = 1 << n;
  const boxes = Array.from({ length: N }, (_, i) => i.toString(2).padStart(n, "0"));
  const target = Math.max(0, boxes.indexOf(secret));
  const init = new Array<number>(N).fill(1 / Math.sqrt(N));
  const k = groverIterations(n);
  const frames: GroverFrame[] = [{ kind: "init", iter: 0, amps: init }];
  let a = init;
  for (let it = 1; it <= k; it++) {
    const o = [...a];
    o[target] = -o[target];
    frames.push({ kind: "oracle", iter: it, amps: o });
    const mean = o.reduce((sum, v) => sum + v, 0) / N;
    const d = o.map((v) => 2 * mean - v);
    const negCount = d.filter((v) => v < -1e-6).length;
    frames.push({ kind: "diffuse", iter: it, amps: d, mean, negCount });
    a = d;
  }
  frames.push({ kind: "measure", iter: k, amps: a });
  return { boxes, target, k, frames };
}

export type GroverMode = "idle" | "done";

export type Grover3D = {
  group: THREE.Group;
  camera: {
    pos: [number, number, number];
    target: [number, number, number];
    min: number;
    max: number;
  };
  /** Jump / glide to a step of the Grover schedule (done mode). */
  setStep: (step: number, snap?: boolean) => void;
  /** Which boxes the player already opened as empty guesses. */
  setOpened: (opened: string[]) => void;
  /** Box currently selected for the readout (-1 for none). */
  setSelected: (idx: number) => void;
  /** Which chest is under a screen point (-1 when none). */
  hit: (clientX: number, clientY: number) => number;
  update: (t: number, dt: number) => void;
};

export function buildGrover3D(
  T: ThreeNS,
  stage: Stage,
  opts: { n: number; secret: string; mode: GroverMode },
): Grover3D {
  const plan = planGrover(opts.n, opts.secret);
  const N = plan.boxes.length;
  const LAST = plan.frames.length - 1;
  const target = plan.target;
  const frame0 = plan.frames[0];
  const mode = opts.mode;
  const k = makeKit(T);
  const group = new T.Group();

  /* ---------------- arena geometry ---------------- */
  const R = N <= 4 ? 2.05 : 2.75;
  const arenaR = R + 0.95;
  const arenaTop = 0.3;
  const zeroY = 2.15;
  const S = 1.25;
  const planeR = R + 0.78;
  const avgR = R + 0.42;
  const chestTop = arenaTop + 0.955;

  group.add(pedestal(T, k, arenaR + 0.22, 0.2));
  const boardMat = k.mat(0x4c4048, { metal: 0.38, rough: 0.44 });
  group.add(k.cyl(arenaR, arenaR, 0.14, boardMat, 0, arenaTop - 0.07, 0, 72));
  const rimMat = k.mat(C.copper, { metal: 0.6, rough: 0.36, emissive: 0xff9a52, e: 0.08 });
  group.add(k.torus(arenaR + 0.02, 0.035, rimMat, 0, arenaTop - 0.06, 0));
  const brassMat = k.mat(C.brass, { metal: 0.72, rough: 0.28, emissive: 0xff9a52, e: 0.1 });
  group.add(k.torus(R - 0.55, 0.016, brassMat, 0, arenaTop + 0.012, 0));

  /* central pillar carrying the zero plane */
  group.add(
    k.cyl(0.26, 0.36, 0.12, k.mat(C.copperDeep, { metal: 0.5, rough: 0.4 }), 0, arenaTop + 0.06, 0, 28),
  );
  group.add(k.cyl(0.05, 0.07, zeroY - arenaTop, brassMat, 0, (zeroY + arenaTop) / 2, 0, 18));
  group.add(k.sphere(0.09, brassMat, 0, zeroY, 0, 16));

  /* ---------------- zero plane = amplitude 0 ---------------- */
  const planeMat = k.mat(0xfff3e6, {
    metal: 0.05,
    rough: 0.22,
    emissive: 0xffd9b8,
    e: 0.22,
    opacity: 0.19,
    side: "double",
  });
  const plane = k.cyl(planeR, planeR, 0.014, planeMat, 0, zeroY, 0, 72);
  plane.castShadow = false;
  plane.receiveShadow = false;
  plane.renderOrder = 3;
  group.add(plane);
  group.add(
    k.torus(planeR, 0.018, k.mat(C.brass, { metal: 0.72, rough: 0.3, emissive: 0xffb45a, e: 0.12 }), 0, zeroY, 0),
  );

  /* ---------------- average ring (diffusion mirror line) ---------------- */
  const avgMat = k.mat(0xffc46a, { metal: 0.3, rough: 0.25, emissive: 0xffb14a, e: 1.5, opacity: 0 });
  const avgRing = k.torus(avgR, 0.028, avgMat, 0, zeroY, 0);
  avgRing.castShadow = false;
  avgRing.visible = false;
  group.add(avgRing);
  const avgLabel = stage.label("average", "clab3d-tick gv3d-avg", [-avgR, zeroY + 0.1, 0]);
  avgLabel.el.style.opacity = "0";
  let avgOp = 0;
  let avgYCur = zeroY;
  let avgTxt = "";

  /* ---------------- materials shared by every chest ---------------- */
  const trimMat = k.mat(C.brass, { metal: 0.72, rough: 0.3 });
  const goldMat = k.mat(0xffc46a, { metal: 0.35, rough: 0.25, emissive: 0xffa640, e: 1.4 });
  const baseMat = k.mat(C.copperDeep, { metal: 0.5, rough: 0.4 });
  const cavityMat = k.mat(0x241812, { rough: 0.8, metal: 0.2 });
  const plateMat = k.mat(C.brass, { metal: 0.65, rough: 0.34, emissive: 0xff9a52, e: 0.08 });
  const stemMat = k.mat(C.brass, { metal: 0.6, rough: 0.34, emissive: 0xff9a52, e: 0.08 });
  const bodyBase = new T.Color(0xb85c32);
  const bodyDim = new T.Color(0x6f625b);
  const posCol = new T.Color(0xc35a2c);
  const negCol = new T.Color(0xb5485c);
  const posEm = new T.Color(0xff7a3f);
  const negEm = new T.Color(0xe05672);

  const BAR_W = 0.26;
  const barGeo = new T.BoxGeometry(BAR_W, 1, BAR_W);
  barGeo.translate(0, 0.5, 0);

  /* ---------------- chests + amplitude bars ---------------- */
  type Chest = {
    idx: number;
    box: string;
    cx: number;
    cz: number;
    ux: number;
    uz: number;
    grp: THREE.Group;
    bodyMat: THREE.MeshStandardMaterial;
    lid: THREE.Group;
    treasure: THREE.Mesh;
    treasureMat: THREE.MeshStandardMaterial;
    bar: THREE.Mesh;
    cap: THREE.Mesh;
    barMat: THREE.MeshStandardMaterial;
    valTag: StageLabel;
    valCls: string;
    valTxt: string;
    open: number;
    callout: number;
  };
  const chests: Chest[] = [];
  const hitRoots: THREE.Object3D[] = [];
  const offset = N <= 4 ? Math.PI * 0.25 : Math.PI * 0.125;

  /* invisible click column per box: makes the chest, its bar AND its floating
   * label all count as one generous hit target */
  const hitColH = zeroY + S + 0.45 - arenaTop;
  const hitGeo = new T.CylinderGeometry(0.6, 0.6, hitColH, 12);
  const hitMat = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });

  plan.boxes.forEach((box, i) => {
    const th = (i / N) * Math.PI * 2 + offset;
    const cx = Math.sin(th) * R;
    const cz = Math.cos(th) * R;

    const grp = new T.Group();
    grp.position.set(cx, arenaTop, cz);
    grp.rotation.y = th;
    grp.userData.chest = i;
    group.add(grp);
    hitRoots.push(grp);

    const hitCol = new T.Mesh(hitGeo, hitMat);
    hitCol.position.set(cx, arenaTop + hitColH / 2, cz);
    hitCol.castShadow = false;
    hitCol.receiveShadow = false;
    hitCol.userData.chest = i;
    group.add(hitCol);
    hitRoots.push(hitCol);

    const bodyMat = k.mat(0xb85c32, { metal: 0.22, rough: 0.5, emissive: 0xff8a4f, e: 0.07 });

    /* nameplate on the table, facing outward */
    grp.add(k.box(0.52, 0.028, 0.17, plateMat, 0, 0.02, 0.62));

    /* pedestal + chest body with brass bands, lock and dark cavity */
    grp.add(k.cyl(0.42, 0.47, 0.07, baseMat, 0, 0.035, 0, 26));
    grp.add(k.box(0.62, 0.36, 0.46, bodyMat, 0, 0.25, 0));
    grp.add(k.box(0.055, 0.365, 0.475, trimMat, 0.18, 0.25, 0));
    grp.add(k.box(0.055, 0.365, 0.475, trimMat, -0.18, 0.25, 0));
    grp.add(k.box(0.13, 0.15, 0.035, goldMat, 0, 0.29, 0.245));
    grp.add(k.box(0.54, 0.02, 0.36, cavityMat, 0, 0.435, 0));

    /* rounded lid: a cylinder along X whose lower half sits inside the body */
    const lid = new T.Group();
    lid.position.set(0, 0.43, -0.23);
    grp.add(lid);
    const lidBody = k.cyl(0.225, 0.225, 0.6, bodyMat, 0, 0, 0.23, 22);
    lidBody.rotation.z = Math.PI / 2;
    lid.add(lidBody);
    for (const bx of [-0.18, 0.18]) {
      const band = k.cyl(0.235, 0.235, 0.055, trimMat, bx, 0, 0.23, 22);
      band.rotation.z = Math.PI / 2;
      lid.add(band);
    }

    /* treasure that rises out when the chest opens */
    const treasureMat = k.mat(0xffc46a, { metal: 0.4, rough: 0.22, emissive: 0xffa640, e: 1.5 });
    const treasure = k.mesh(new T.OctahedronGeometry(0.17, 0), treasureMat, 0, 0.3, 0.02);
    treasure.visible = false;
    treasure.scale.setScalar(0.01);
    grp.add(treasure);

    /* support stem from the chest top up to the zero plane */
    const stem = k.cyl(0.018, 0.018, zeroY - chestTop, stemMat, cx, (zeroY + chestTop) / 2, cz, 8);
    stem.castShadow = false;
    stem.receiveShadow = false;
    group.add(stem);

    /* amplitude bar: unit box growing from the zero plane, positive up or negative down */
    const barGrp = new T.Group();
    barGrp.position.set(cx, zeroY, cz);
    barGrp.userData.chest = i;
    group.add(barGrp);
    hitRoots.push(barGrp);
    const barMat = k.mat(0xd79a52, { metal: 0.3, rough: 0.34, emissive: 0xffb45a, e: 0.35 });
    const bar = new T.Mesh(barGeo, barMat);
    bar.castShadow = true;
    bar.receiveShadow = false;
    bar.userData.chest = i;
    barGrp.add(bar);
    const cap = k.cyl(0.165, 0.165, 0.05, barMat, 0, 0, 0, 20);
    cap.castShadow = false;
    cap.receiveShadow = false;
    cap.userData.chest = i;
    barGrp.add(cap);

    const valTag = stage.label(
      `|${box}⟩ ${signed(frame0.amps[i])}`,
      "gv3d-tag gv3d-val",
      [cx, zeroY + 0.16, cz],
    );

    chests.push({
      idx: i,
      box,
      cx,
      cz,
      ux: Math.sin(th),
      uz: Math.cos(th),
      grp,
      bodyMat,
      lid,
      treasure,
      treasureMat,
      bar,
      cap,
      barMat,
      valTag,
      valCls: "gv3d-tag gv3d-val",
      valTxt: `|${box}⟩ ${signed(frame0.amps[i])}`,
      open: 0,
      callout: 0,
    });
  });

  /* thin leader that slides the winning box's tag outward when its bar towers
   * over the ring, so the callout never sits on a neighbour's label */
  const leader = k.mesh(
    new T.CylinderGeometry(0.03, 0.03, 1, 8),
    k.mat(0xffc46a, { metal: 0.5, rough: 0.3, emissive: 0xffb14a, e: 0.9 }),
    0,
    0,
    0,
  );
  leader.visible = false;
  leader.castShadow = false;
  leader.receiveShadow = false;
  group.add(leader);
  const leaderUp = new T.Vector3(0, 1, 0);
  const leaderDir = new T.Vector3();

  /* ---------------- selection ring ---------------- */
  const selMat = k.mat(C.terracottaLight, {
    metal: 0.2,
    rough: 0.3,
    emissive: 0xff8a55,
    e: 1.2,
    opacity: 0.92,
  });
  const selRing = k.torus(0.54, 0.034, selMat, 0, arenaTop + 0.035, 0);
  selRing.castShadow = false;
  selRing.visible = false;
  group.add(selRing);
  let selected = -1;

  /* ---------------- interaction helpers ---------------- */
  const raycaster = new T.Raycaster();
  const ptr = new T.Vector2();
  const hit = (clientX: number, clientY: number) => {
    const rect = stage.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return -1;
    ptr.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ptr, stage.camera);
    const hits = raycaster.intersectObjects(hitRoots, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o) {
        if (typeof o.userData.chest === "number") return o.userData.chest as number;
        o = o.parent;
      }
    }
    return -1;
  };

  let openedSet = new Set<string>();
  let targetStep = 0;
  let cur = 0;
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  const smooth = (v: number) => {
    const x = clamp01(v);
    return x * x * (3 - 2 * x);
  };

  const camDist = N <= 4 ? 11.2 : 13.6;
  const dir = new T.Vector3(0.1, 0.78, 1).normalize();
  const camTargetY = 1.8;

  return {
    group,
    camera: {
      pos: [dir.x * camDist, camTargetY + dir.y * camDist, dir.z * camDist],
      target: [0, camTargetY, 0],
      min: 5.5,
      max: 32,
    },
    setStep(step, snap = false) {
      targetStep = Math.max(0, Math.min(LAST, step));
      if (snap) cur = targetStep;
    },
    setOpened(opened) {
      openedSet = new Set(opened);
    },
    setSelected(idx) {
      selected = mode === "done" ? idx : -1;
      selRing.visible = selected >= 0;
      if (selected >= 0) {
        const c = chests[selected];
        selRing.position.set(c.cx, arenaTop + 0.035, c.cz);
      }
    },
    hit,
    update(t, dt) {
      const eff = mode === "idle" ? 0 : targetStep;
      cur += (eff - cur) * (1 - Math.exp(-dt * 5.5));
      if (Math.abs(eff - cur) < 0.003) cur = eff;

      const s = clamp01(cur / LAST) * LAST;
      const k0 = Math.floor(s);
      const k1 = Math.min(LAST, k0 + 1);
      const f = smooth(s - k0);
      const targetFrame = plan.frames[Math.max(0, Math.min(LAST, eff))];
      const kind = mode === "idle" ? "init" : targetFrame.kind;
      const measureReached = mode === "done" && eff >= LAST;
      const lerp = 1 - Math.exp(-dt * 7);

      /* average mirror ring */
      const avgOn = mode === "done" && kind === "diffuse";
      avgOp += ((avgOn ? 1 : 0) - avgOp) * (1 - Math.exp(-dt * 7));
      const avgYTarget = zeroY + (avgOn ? (targetFrame.mean ?? 0) * S : 0);
      avgYCur += (avgYTarget - avgYCur) * (1 - Math.exp(-dt * 7));
      avgRing.visible = avgOp > 0.01;
      if (avgRing.visible) {
        avgRing.position.y = avgYCur;
        avgMat.opacity = 0.92 * avgOp;
        avgMat.emissiveIntensity = 1.4 + 0.45 * Math.sin(t * 4.2);
        avgLabel.obj.position.set(-avgR, avgYCur + 0.1, 0);
        const txt = `average ${signed(targetFrame.mean ?? 0)}`;
        if (txt !== avgTxt) {
          avgTxt = txt;
          avgLabel.el.textContent = txt;
        }
      }
      avgLabel.el.style.opacity = avgOp.toFixed(2);

      selMat.emissiveIntensity = 1.15 + 0.4 * Math.sin(t * 4.4);

      /* per-chest animation */
      let leaderVisible = false;
      for (const ch of chests) {
        const i = ch.idx;
        const v = plan.frames[k0].amps[i] + (plan.frames[k1].amps[i] - plan.frames[k0].amps[i]) * f;
        const isTarget = i === target;
        const guessEmpty = openedSet.has(ch.box) && !(mode === "done" && isTarget);
        const isSel = i === selected;

        /* amplitude bar */
        const mag = Math.abs(v) * S;
        ch.bar.scale.set(1, Math.max(0.0001, mag), 1);
        ch.bar.rotation.x = v < -0.002 ? Math.PI : 0;
        ch.cap.position.set(0, v * S, 0);
        const neg = mode === "done" && v < -0.002;
        const tCol = neg ? negCol : posCol;
        const tEm = neg ? negEm : posEm;
        ch.barMat.color.lerp(tCol, lerp);
        ch.barMat.emissive.lerp(tEm, lerp);
        let bEm = neg ? 0.5 : 0.4;
        if (mode === "done" && isTarget) {
          bEm += (kind === "oracle" ? 0.65 : 0.18) * (0.6 + 0.4 * Math.sin(t * 5));
        }
        if (isSel) bEm += 0.35;
        ch.barMat.emissiveIntensity = bEm;

        /* chest lid + treasure */
        const openT =
          mode === "done" && isTarget ? (measureReached ? 1 : 0) : guessEmpty ? 1 : 0;
        ch.open += (openT - ch.open) * (1 - Math.exp(-dt * 6));
        ch.lid.rotation.x = -1.85 * ch.open;
        const show = mode === "done" && isTarget ? ch.open : 0;
        ch.treasure.visible = show > 0.02;
        if (ch.treasure.visible) {
          ch.treasure.scale.setScalar(0.3 + 0.7 * Math.min(1, show));
          ch.treasure.position.y = 0.3 + 0.6 * show + 0.035 * Math.sin(t * 2.6 + i);
          ch.treasure.rotation.y = t * 1.9;
          ch.treasureMat.emissiveIntensity = 1.2 + 0.5 * Math.sin(t * 4.2);
        }

        /* chest body colour + glow */
        ch.bodyMat.color.lerp(guessEmpty ? bodyDim : bodyBase, 1 - Math.exp(-dt * 6));
        let cEm = guessEmpty ? 0.02 : 0.07;
        if (mode === "done" && isTarget) {
          cEm = 0.09 + (measureReached ? 0.38 + 0.2 * Math.sin(t * 4) : kind === "oracle" ? 0.28 : 0.12);
        }
        if (isSel) cEm += 0.25;
        ch.bodyMat.emissiveIntensity = cEm;

        /* state + amplitude tag riding the bar tip / cap. When the marked box
         * is clearly the tallest positive bar, its tag slides outward on a short
         * leader instead of rising through the labels of the chests behind it. */
        const tipY = zeroY + v * S;
        const calloutT =
          mode === "done" && isTarget && !neg && v > 0.38
            ? Math.min(1, (v - 0.38) / 0.22)
            : 0;
        ch.callout += (calloutT - ch.callout) * (1 - Math.exp(-dt * 7));
        const off = ch.callout * 1.25;
        ch.valTag.obj.position.set(
          ch.cx + ch.ux * off,
          tipY + (v < -0.02 ? -0.16 : 0.16),
          ch.cz + ch.uz * off,
        );
        if (off > 0.04) {
          leaderVisible = true;
          leaderDir.set(ch.ux, 0, ch.uz);
          leader.quaternion.setFromUnitVectors(leaderUp, leaderDir);
          leader.scale.set(1, off - 0.12, 1);
          leader.position.set(ch.cx + ch.ux * (off - 0.12) * 0.5, tipY + 0.02, ch.cz + ch.uz * (off - 0.12) * 0.5);
        }
        const txt = `|${ch.box}⟩ ${signed(v)}`;
        if (txt !== ch.valTxt) {
          ch.valTxt = txt;
          ch.valTag.el.textContent = txt;
        }
        let vCls = "gv3d-tag gv3d-val";
        if (measureReached && isTarget) vCls += " is-target";
        else if (neg) vCls += " is-neg";
        if (isSel) vCls += " is-sel";
        if (guessEmpty) vCls += " is-open";
        if (vCls !== ch.valCls) {
          ch.valCls = vCls;
          ch.valTag.el.className = vCls;
        }
      }
      leader.visible = leaderVisible;
    },
  };
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildGrover3D,
  planGrover,
  signed,
  type Grover3D as GroverScene,
} from "./lab3d/grover3d";
import { createStage, disposeObject, type Stage } from "./lab3d/stage";

type Props = {
  n: number;
  secret: string;
  opened: string[];
  done: boolean;
  found: boolean;
  confidence?: number;
  onGuess: (box: string) => void;
};

/** Interactive 3D arena for Grover's Treasure Hunt. While playing, clicking a
 *  chest is a guess. Once the round ends it steps through the algorithm:
 *  Hadamard → oracle → diffusion … → measure, with one amplitude bar per box. */
export default function Grover3D({
  n,
  secret,
  opened,
  done,
  found,
  confidence,
  onGuess,
}: Props) {
  const plan = useMemo(() => planGrover(n, secret), [n, secret]);
  const LAST = plan.frames.length - 1;
  const N = plan.boxes.length;

  const mountRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Stage | null>(null);
  const sceneRef = useRef<GroverScene | null>(null);

  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState(-1);

  /* refs so pointer handlers always see fresh props without re-binding */
  const doneRef = useRef(done);
  doneRef.current = done;
  const openedRef = useRef(opened);
  openedRef.current = opened;
  const planRef = useRef(plan);
  planRef.current = plan;
  const guessRef = useRef(onGuess);
  guessRef.current = onGuess;

  /* ---------------- stage bootstrap (once) ---------------- */
  useEffect(() => {
    let cancelled = false;
    const container = mountRef.current;
    if (!container) return;
    createStage(container)
      .then((stage) => {
        if (cancelled) {
          stage.dispose();
          return;
        }
        stageRef.current = stage;
        setReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          console.warn("3D treasure hunt preview failed to initialise:", err);
          setFailed(true);
        }
      });
    return () => {
      cancelled = true;
      const scene = sceneRef.current;
      if (scene) disposeObject(scene.group);
      sceneRef.current = null;
      stageRef.current?.dispose();
      stageRef.current = null;
    };
  }, []);

  /* ---------------- rebuild the arena when qubits / round phase change ---------------- */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !ready) return;
    const prev = sceneRef.current;
    if (prev) {
      stage.setFrame(null);
      stage.scene.remove(prev.group);
      disposeObject(prev.group);
      sceneRef.current = null;
    }
    stage.clearLabels();

    const scene = buildGrover3D(stage.T, stage, {
      n,
      secret,
      mode: done ? "done" : "idle",
    });
    stage.scene.add(scene.group);
    stage.setCamera(scene.camera.pos, scene.camera.target, scene.camera.min, scene.camera.max);
    stage.setFrame((t, dt) => scene.update(t, dt));
    sceneRef.current = scene;
    scene.setOpened(openedRef.current);
    scene.setSelected(-1);
    scene.setStep(0, true);
    setSelected(-1);
    setStep(0);
    setPlaying(done);
  }, [ready, n, done, secret]);

  useEffect(() => {
    sceneRef.current?.setOpened(opened);
  }, [opened, ready, done]);

  useEffect(() => {
    sceneRef.current?.setStep(step);
  }, [step, ready, done]);

  useEffect(() => {
    sceneRef.current?.setSelected(done ? selected : -1);
  }, [selected, done, ready]);

  /* ---------------- autoplay the Grover steps ---------------- */
  useEffect(() => {
    if (!done || !playing) return;
    if (step >= LAST) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => setStep((s) => Math.min(LAST, s + 1)), 1400);
    return () => window.clearTimeout(id);
  }, [done, playing, step, LAST]);

  /* ---------------- pointer: guess a chest or select it ---------------- */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !ready) return;
    return stage.addTap((x, y) => {
      const scene = sceneRef.current;
      if (!scene) return;
      const idx = scene.hit(x, y);
      if (idx < 0) return;
      if (!doneRef.current) {
        const box = planRef.current.boxes[idx];
        if (box && !openedRef.current.includes(box)) guessRef.current(box);
      } else {
        setSelected((prev) => (prev === idx ? -1 : idx));
      }
    });
  }, [ready]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !ready) return;
    const el = stage.renderer.domElement;
    const move = (e: PointerEvent) => {
      const scene = sceneRef.current;
      if (!scene) return;
      el.style.cursor = scene.hit(e.clientX, e.clientY) >= 0 ? "pointer" : "";
    };
    const leave = () => {
      el.style.cursor = "";
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      el.style.cursor = "";
    };
  }, [ready]);

  const togglePlay = useCallback(() => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (step >= LAST) {
      sceneRef.current?.setStep(0, true);
      setSelected(-1);
      setStep(0);
      setPlaying(true);
      return;
    }
    setPlaying(true);
  }, [playing, step, LAST]);

  /* ---------------- readout copy ---------------- */
  const frameIdx = done ? Math.max(0, Math.min(LAST, step)) : 0;
  const frame = plan.frames[frameIdx];
  const secretBox = plan.boxes[plan.target];
  const initAmp = plan.frames[0].amps[0];

  let caption: string;
  if (!done) caption = `all ${N} boxes level · ${signed(initAmp)}`;
  else if (frame.kind === "init") caption = `Hadamard · all ${N} boxes equal`;
  else if (frame.kind === "oracle") caption = `Oracle · flips the sign of |${secretBox}⟩`;
  else if (frame.kind === "diffuse") caption = `Diffusion · reflects about ${signed(frame.mean ?? 0)}`;
  else caption = `Measure · |${secretBox}⟩ wins`;

  let kicker: string;
  let desc: string;
  if (!done) {
    kicker = "Your turn · classical search";
    desc = opened.length
      ? `You've guessed ${opened.length} of ${N} boxes. Every remaining box still starts with the same amplitude (${signed(initAmp)}): the quantum register has no favourite yet. Click another chest or ask the quantum computer.`
      : `Every box starts with the same amplitude (${signed(initAmp)}), so the quantum register has no favourite yet. Click a chest in 3D or above to guess — or ask the quantum computer to run Grover.`;
  } else if (frame.kind === "init") {
    kicker = `Step 1 of ${LAST + 1} · Hadamard`;
    desc = `Hadamard gates put all ${N} boxes into an equal superposition: every amplitude is ${signed(initAmp)}, so no box is favoured yet.`;
  } else if (frame.kind === "oracle") {
    kicker = `Step ${frameIdx + 1} of ${LAST + 1} · Oracle${
      plan.k > 1 ? ` · iteration ${frame.iter} of ${plan.k}` : ""
    }`;
    desc = `The oracle recognises |${secretBox}⟩ and flips its sign: its amplitude becomes ${signed(
      frame.amps[plan.target],
    )}, so the bar turns red and hangs below the zero plane. Nothing has been measured yet.`;
  } else if (frame.kind === "diffuse") {
    kicker = `Step ${frameIdx + 1} of ${LAST + 1} · Diffusion${
      plan.k > 1 ? ` · iteration ${frame.iter} of ${plan.k}` : ""
    }`;
    const rest = frame.negCount
      ? "the remaining bars shrink, some dipping slightly below zero"
      : "the remaining bars shrink toward zero";
    desc = `Every bar reflects through the average amplitude ${signed(
      frame.mean ?? 0,
    )} (the gold ring). The marked box jumps to ${signed(
      frame.amps[plan.target],
    )}, while ${rest}.`;
  } else {
    kicker = `Step ${LAST + 1} of ${LAST + 1} · Measure`;
    const p = confidence ?? frame.amps[plan.target] ** 2;
    desc = `Measuring now returns |${secretBox}⟩ with about ${Math.round(
      p * 100,
    )}% probability, using ${plan.k} oracle call${
      plan.k > 1 ? "s" : ""
    }. The treasure chest pops open${found ? " — just like your search" : ""}.`;
  }

  const selAmp = selected >= 0 ? frame.amps[selected] : null;
  const selInfo =
    done && selected >= 0 && selAmp != null
      ? `selected |${plan.boxes[selected]}⟩ · amplitude ${signed(selAmp)} · probability ${Math.round(
          selAmp * selAmp * 100,
        )}%`
      : "";

  return (
    <div className="gv3d-shell">
      <div className="lab3d-stage gv3d-stage">
        <div
          ref={mountRef}
          className="lab3d-canvas"
          role="img"
          aria-label="3D Grover's treasure hunt diagram with one chest and amplitude bar per box"
        />
        {!ready && !failed && <div className="lab3d-loading">Building the 3D treasure hunt…</div>}
        {failed && <div className="lab3d-loading">3D preview unavailable in this browser.</div>}
        {ready && (
          <span className="lab3d-hint gv3d-hint">
            Drag to orbit · scroll to zoom ·{" "}
            {done ? "click a chest for its amplitude" : "click a chest to guess"}
          </span>
        )}
        <div className="gv3d-caption">{caption}</div>
      </div>
      <div className="gv3d-bar">
        <div className="gv3d-readout" aria-live="polite">
          <span className="gv3d-step">{kicker}</span>
          <span className="gv3d-desc">{desc}</span>
        </div>
        {done && (
          <div className="gv3d-ctrls">
            <button
              type="button"
              className="gv3d-btn gv3d-btn--icon"
              aria-label="Previous Grover step"
              disabled={step <= 0}
              onClick={() => {
                setPlaying(false);
                setStep((s) => Math.max(0, s - 1));
              }}
            >
              ‹
            </button>
            <button
              type="button"
              className="gv3d-btn is-primary"
              onClick={togglePlay}
            >
              {playing ? "Pause" : step >= LAST ? "Replay" : "Play"}
            </button>
            <button
              type="button"
              className="gv3d-btn gv3d-btn--icon"
              aria-label="Next Grover step"
              disabled={step >= LAST}
              onClick={() => {
                setPlaying(false);
                setStep((s) => Math.min(LAST, s + 1));
              }}
            >
              ›
            </button>
            <input
              className="gv3d-range"
              type="range"
              min={0}
              max={LAST}
              step={1}
              value={step}
              aria-label="Step through Grover's algorithm"
              onChange={(e) => {
                setPlaying(false);
                setStep(Number(e.target.value));
              }}
            />
          </div>
        )}
        <div className="gv3d-legend">
          <span>
            <i className="gv3d-swatch gv3d-swatch--zero" /> zero plane = amplitude 0
          </span>
          <span>
            <i className="gv3d-swatch" /> positive amplitude
          </span>
          <span>
            <i className="gv3d-swatch gv3d-swatch--neg" /> negative phase
          </span>
          {done && (
            <span>
              <i className="gv3d-swatch gv3d-swatch--idle" /> average mirror
            </span>
          )}
          {selInfo && <span className="gv3d-sel">{selInfo}</span>}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Circuit } from "@/lib/quantum";
import { buildCircuit3D, describeOp, shortOp, type Circuit3D } from "./lab3d/circuit3d";
import { createStage, disposeObject, type Stage } from "./lab3d/stage";

/** Interactive 3D circuit diagram for the Circuit Lab. Rebuilds whenever the
 *  circuit text changes and plays a scanning playhead through the gates while a
 *  Bloch sphere per qubit shows how the state rotates. */
export default function CircuitLab3D({ circuit }: { circuit: Circuit }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Stage | null>(null);
  const sceneRef = useRef<Circuit3D | null>(null);

  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [built, setBuilt] = useState(0);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);

  const M = circuit.ops.length;
  const circuitKey = useMemo(
    () => `${circuit.nQubits}:${circuit.ops.map((o) => `${o.gate}${o.qubits.join(",")}`).join(";")}`,
    [circuit],
  );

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
          console.warn("3D circuit preview failed to initialise:", err);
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

  /* ---------------- rebuild the scene when the circuit changes ---------------- */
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

    const scene = buildCircuit3D(stage.T, stage, circuit);
    stage.scene.add(scene.group);
    const cam = scene.camera;
    stage.setCamera(cam.pos, cam.target, cam.min, cam.max);
    stage.setFrame((t, dt) => scene.update(t, dt));
    sceneRef.current = scene;
    scene.setStep(0, true);
    setBuilt((b) => b + 1);
    setStep(0);
    setPlaying(M > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, circuitKey]);

  /* ---------------- playback ---------------- */
  useEffect(() => {
    sceneRef.current?.setStep(step);
  }, [step, built]);

  useEffect(() => {
    if (!playing || M === 0 || step >= M) {
      if (playing && (M === 0 || step >= M)) setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => setStep((s) => Math.min(M, s + 1)), 900);
    return () => window.clearTimeout(id);
  }, [playing, step, M]);

  const togglePlay = useCallback(() => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (step >= M) {
      setStep(0);
      setPlaying(true);
      return;
    }
    setPlaying(true);
  }, [playing, step, M]);

  const last = step > 0 ? circuit.ops[step - 1] : null;
  const desc =
    M === 0
      ? "Add a gate to see it appear as a block on its qubit's rail."
      : !last
        ? "Every qubit starts in |0⟩ — each Bloch arrow points straight up."
        : describeOp(last);

  return (
    <div className="clab3d-shell">
      <div className="lab3d-stage clab3d-stage">
        <div ref={mountRef} className="lab3d-canvas" />
        {!ready && !failed && <div className="lab3d-loading">Building the 3D circuit…</div>}
        {failed && <div className="lab3d-loading">3D preview unavailable in this browser.</div>}
        {ready && <span className="lab3d-hint clab3d-hint">Drag to orbit · scroll to zoom</span>}
      </div>
      <div className="clab3d-bar">
        <div className="clab3d-readout" aria-live="polite">
          <span className="clab3d-step">
            {M === 0
              ? "No gates"
              : step === 0
                ? `Start · ${circuit.nQubits} qubit${circuit.nQubits > 1 ? "s" : ""} in |0⟩`
                : step === M
                  ? `Done · ${M} gate${M > 1 ? "s" : ""} applied`
                  : `Gate ${step} of ${M} · ${last ? shortOp(last) : ""}`}
          </span>
          <span className="clab3d-desc">{desc}</span>
        </div>
        <div className="clab3d-ctrls">
          <button
            type="button"
            className="clab3d-btn clab3d-btn--icon"
            aria-label="Previous step"
            disabled={step <= 0}
            onClick={() => {
              setPlaying(false);
              setStep((s) => Math.max(0, s - 1));
            }}
          >
            ‹
          </button>
          <button type="button" className="clab3d-btn is-primary" onClick={togglePlay} disabled={M === 0}>
            {playing ? "Pause" : step >= M && M > 0 ? "Replay" : "Play"}
          </button>
          <button
            type="button"
            className="clab3d-btn clab3d-btn--icon"
            aria-label="Next step"
            disabled={step >= M}
            onClick={() => {
              setPlaying(false);
              setStep((s) => Math.min(M, s + 1));
            }}
          >
            ›
          </button>
        </div>
        <input
          className="clab3d-range"
          type="range"
          min={0}
          max={Math.max(1, M)}
          step={1}
          value={step}
          disabled={M === 0}
          aria-label="Step through the circuit gates"
          onChange={(e) => {
            setPlaying(false);
            setStep(Math.min(M, Number(e.target.value)));
          }}
        />
      </div>
    </div>
  );
}

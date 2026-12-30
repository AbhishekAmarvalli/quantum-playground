"use client";

import { useMemo, useState } from "react";
import { groverCircuit, groverIterations, simulate, stateKey, type Circuit } from "@/lib/quantum";

type Phase = "start" | "init" | "oracle" | "diffusion";

/** Steps through Grover's algorithm: initial superposition, then for each
 *  iteration the oracle (phase flip of the target) and diffusion
 *  (inversion about the mean, which amplifies the target amplitude).
 */
export default function GroverStepViz({ secret = "11", n = 2 }: { secret?: string; n?: number }) {
  const full = useMemo(() => groverCircuit(n, secret), [n, secret]);
  const iters = useMemo(() => groverIterations(n), [n]);

  // Checkpoints: |0...0>, after the initial H layer, then [after oracle,
  // after diffusion] for every iteration.
  const steps = useMemo(() => {
    const list: { phase: Phase; endIndex: number; iteration: number }[] = [
      { phase: "start", endIndex: 0, iteration: 0 },
    ];
    const zeros = secret.split("").filter((b) => b === "0").length;
    const oracleLen = zeros * 2 + (n === 1 ? 1 : 3);
    const diffusionLen = 4 * n + (n === 1 ? 1 : 3);
    let idx = Math.min(full.ops.length, n);
    list.push({ phase: "init", endIndex: idx, iteration: 0 });
    for (let it = 1; it <= iters; it++) {
      idx = Math.min(full.ops.length, idx + oracleLen);
      list.push({ phase: "oracle", endIndex: idx, iteration: it });
      idx = Math.min(full.ops.length, idx + diffusionLen);
      list.push({ phase: "diffusion", endIndex: idx, iteration: it });
    }
    return list;
  }, [full, n, secret, iters]);

  const [step, setStep] = useState(0);
  const active = steps[Math.min(step, steps.length - 1)];
  const isStart = active.phase === "start";

  const circuit: Circuit = useMemo(
    () => ({ nQubits: n, ops: full.ops.slice(0, active.endIndex) }),
    [full, n, active],
  );
  const s = useMemo(() => simulate(circuit), [circuit]);
  const size = 1 << n;

  const entries = useMemo(() => {
    const list = [];
    for (let i = 0; i < size; i++) {
      const re = s.re[i];
      const im = s.im[i];
      const p = re * re + im * im;
      list.push({ key: stateKey(i, n), p });
    }
    list.sort((a, b) => a.key.localeCompare(b.key));
    return list;
  }, [s, size, n]);

  const targetP = entries.find((e) => e.key === secret)?.p ?? 0;

  const phaseClass: Phase = active.phase;
  const phaseText =
    isStart
      ? "Start: |0…0⟩"
      : active.phase === "init"
        ? "Initial superposition — H on every qubit"
        : active.phase === "oracle"
          ? `Oracle — phase-flip |${secret}⟩`
          : `Diffusion — amplify |${secret}⟩`;

  const phaseNote = isStart
    ? `All ${n} qubits begin in |0⟩.`
    : active.phase === "init"
      ? `Each qubit now has equal probability: every one of the ${size} outcomes is equally likely.`
      : active.phase === "oracle"
        ? `The oracle flips the sign of |${secret}⟩'s amplitude, while the probabilities stay unchanged.`
        : "Reflection about the average amplitude turns that phase difference into a big probability boost for the target.";

  return (
    <div className="gv-wrap">
      <div className="gv-header">
        <div className="gv-label">Grover&apos;s algorithm — step by step</div>
        <div className="gv-control">
          <button
            type="button"
            className="gv-btn"
            onClick={() => setStep((p) => Math.max(0, p - 1))}
            disabled={step === 0}
          >
            ← Prev
          </button>
          <span className="gv-step">
            {step} / {steps.length - 1}
          </span>
          <button
            type="button"
            className="gv-btn"
            onClick={() => setStep((p) => Math.min(steps.length - 1, p + 1))}
            disabled={step >= steps.length - 1}
          >
            Next →
          </button>
        </div>
      </div>

      <div className="gv-phase">
        <span className={`gv-phase-tag ${phaseClass}`}>{phaseClass}</span>
        <span className="gv-phase-text">{phaseText}</span>
        <span className="gv-secret">
          target |{secret}⟩ &middot; iteration {active.iteration}/{iters}
        </span>
      </div>

      <div className="gv-bars" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
        {entries.map((e) => {
          const isTarget = e.key === secret;
          return (
            <div key={e.key} className={`gv-bar${isTarget ? " is-target" : ""}`}>
              <span className="gv-bar-pct">{Math.round(e.p * 100)}%</span>
              <div className="gv-bar-track">
                <div
                  className="gv-bar-fill"
                  style={{
                    height: `${Math.max(3, e.p * 100)}%`,
                    background: isTarget ? "#d9493a" : "var(--accent)",
                  }}
                />
              </div>
              <span className="gv-bar-key">{e.key}</span>
              <span className="gv-bar-star">{isTarget ? "★ target" : "\u00a0"}</span>
            </div>
          );
        })}
      </div>

      <div className="gv-prob">
        Probability of measuring the target |{secret}⟩: <b>{(targetP * 100).toFixed(0)}%</b>
        {!isStart && active.phase === "diffusion" && targetP > 0.5 && (
          <span className="gv-prob-up">▲ amplified</span>
        )}
      </div>
      <p className="gv-explain">{phaseNote}</p>

      <div className="gv-circuit-preview">
        <div className="gv-circuit-title">Circuit applied so far</div>
        <div className="gv-circuit-ops">
          {circuit.ops.map((op, i) => (
            <span key={i} className="gv-op">
              {op.gate.toUpperCase()}
              {op.qubits.map((q) => ` q${q}`).join("")}
            </span>
          ))}
          {circuit.ops.length === 0 && <span className="gv-op gv-op-empty">(no gates yet)</span>}
        </div>
      </div>
    </div>
  );
}

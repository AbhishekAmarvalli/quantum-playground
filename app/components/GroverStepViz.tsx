"use client";

import { useMemo, useState } from "react";
import { type Circuit, groverIterations, groverCircuit, simulate, stateKey } from "@/lib/quantum";

/** Steps through Grover's algorithm: oracle (phase flip) then diffusion (inversion about mean),
 *  showing the amplitude of each basis state at each step.
 */
export default function GroverStepViz({ secret = "11", n = 2 }: { secret?: string; n?: number }) {
  const [step, setStep] = useState(0);
  const maxSteps = useMemo(() => groverIterations(n) * 2 + 1, [n]);

  // Build the circuit up to the current step.
  const circuit = useMemo(() => {
    const full = groverCircuit(n, secret);
    // Each iteration = oracle (X controls + MCX + X controls) then diffusion.
    // We split into micro-steps: 0 = init, then for each iteration: oracle, diffusion.
    const ops = [...full.ops];
    const totalOps = ops.length;
    // Show a prefix of ops based on step.
    const k = Math.min(totalOps, Math.floor((step / maxSteps) * totalOps));
    return { nQubits: n, ops: ops.slice(0, k) };
  }, [n, secret, step, maxSteps]);

  const s = useMemo(() => simulate(circuit), [circuit]);
  const size = 1 << n;

  const entries = [];
  for (let i = 0; i < size; i++) {
    const p = s.re[i] * s.re[i] + s.im[i] * s.im[i];
    const re = s.re[i];
    const im = s.im[i];
    entries.push({ key: stateKey(i, n), re, im, p, amp: Math.hypot(re, im) });
  }
  entries.sort((a, b) => a.key.localeCompare(b.key));

  const targetIdx = entries.findIndex((e) => e.key === secret);
  const targetP = targetIdx >= 0 ? entries[targetIdx].p : 0;

  const phase = step === 0 ? "init" : step % 2 === 1 ? "oracle" : "diffusion";
  const iteration = Math.ceil(step / 2);

  return (
    <div className="gv-wrap">
      <div className="gv-header">
        <div className="gv-label">Grover&apos;s algorithm — step-by-step</div>
        <div className="gv-control">
          <button
            className="gv-btn"
            onClick={() => setStep((p) => Math.max(0, p - 1))}
            disabled={step === 0}
          >
            ← Prev
          </button>
          <span className="gv-step">{step} / {maxSteps}</span>
          <button
            className="gv-btn"
            onClick={() => setStep((p) => Math.min(maxSteps, p + 1))}
            disabled={step >= maxSteps}
          >
            Next →
          </button>
        </div>
      </div>

      <div className="gv-phase">
        <span className={`gv-phase-tag ${phase}`}>
          {phase === "init"
            ? "Initial superposition"
            : phase === "oracle"
              ? "Oracle: phase-flip target"
              : "Diffusion: amplify target"}
        </span>
        <span className="gv-secret">Target: |{secret}⟩ &middot; Iteration {iteration}</span>
      </div>

      <div className="gv-bars">
        {entries.map((e) => {
          const isTarget = e.key === secret;
          const h = Math.max(4, e.p * 140);
          return (
            <div key={e.key} className="gv-bar">
              <span className="gv-bar-key">{e.key}</span>
              <div className="gv-bar-track">
                <div
                  className="gv-bar-fill"
                  style={{
                    height: `${h}%`,
                    background: isTarget ? "#d9493a" : "var(--accent)",
                    opacity: isTarget ? 1 : 0.85,
                  }}
                />
              </div>
              <span className="gv-bar-pct">{Math.round(e.p * 100)}%</span>
              {isTarget && <span className="gv-bar-star">★ target</span>}
            </div>
          );
        })}
      </div>

      <div className="gv-circuit-preview">
        <div className="gv-circuit-title">Circuit so far</div>
        <div className="gv-circuit-ops">
          {circuit.ops.map((op, i) => (
            <span key={i} className="gv-op">
              {op.gate.toUpperCase()}{op.qubits.map((q) => ` q${q}`).join("")}
            </span>
          ))}
          {circuit.ops.length === 0 && <span className="gv-op gv-op-empty">(none yet)</span>}
        </div>
      </div>

      <div className="gv-note">
        Target probability: <b>{(targetP * 100).toFixed(1)}%</b>{" "}
        {step > 0 && <span className="gv-note-arrow">▲</span>}
      </div>
    </div>
  );
}

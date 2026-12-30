"use client";

import { useMemo } from "react";
import { type Circuit, simulate, stateKey } from "@/lib/quantum";

/** Draws two qubits as Bloch spheres side by side and shows their correlation.
 *  For an entangled pair (Bell state) the measurement results are perfectly correlated.
 */
export default function EntanglementViz({ circuit }: { circuit: Circuit }) {
  const s = useMemo(() => simulate(circuit), [circuit]);
  const n = circuit.nQubits;

  // Probability of each outcome
  const probs: { key: string; p: number }[] = [];
  for (let i = 0; i < s.re.length; i++) {
    const p = s.re[i] * s.re[i] + s.im[i] * s.im[i];
    if (p > 1e-9) probs.push({ key: stateKey(i, n), p });
  }
  probs.sort((a, b) => a.key.localeCompare(b.key));

  const p00 = probs.find((e) => e.key === "00")?.p ?? 0;
  const p11 = probs.find((e) => e.key === "11")?.p ?? 0;
  const p01 = probs.find((e) => e.key === "01")?.p ?? 0;
  const p10 = probs.find((e) => e.key === "10")?.p ?? 0;

  const correlated = p00 + p11;
  const anticorrelated = p01 + p10;

  // Bloch vectors for each qubit (reduced state).
  let q0z = 0;
  let q1z = 0;
  let pQ0One = 0;
  let pQ1One = 0;
  if (n === 2) {
    // qubit 0 is the rightmost bit in Qiskit convention
    pQ0One = p10 + p11; // qubit 0 = 1
    pQ1One = p01 + p11; // qubit 1 = 1
    q0z = 1 - 2 * pQ0One;
    q1z = 1 - 2 * pQ1One;
  }

  return (
    <div className="ent-wrap">
      <div className="ent-label">Two-qubit state &amp; correlation</div>
      <div className="ent-grid">
        {/* Qubit 0 sphere */}
        <div className="ent-sphere-card">
          <div className="ent-sphere-title">q0</div>
          <div className="ent-bloch">
            <div className="ent-globe" />
            <div className="ent-vector" style={{ transform: `translateZ(${q0z * 36}px)` }}>
              <div className="ent-vector-head" />
            </div>
          </div>
          <div className="ent-readout">
            <span className="ent-val">P(|1⟩) {(pQ0One * 100).toFixed(0)}%</span>
          </div>
        </div>

        {/* Correlation bridge */}
        <div className="ent-bridge">
          <div className="ent-bridge-line" />
          <div className="ent-bridge-badge">
            {correlated > 0.8
              ? "ENTANGLED"
              : correlated > 0.5
                ? "CORRELATED"
                : "INDEPENDENT"}
          </div>
          <div className="ent-bridge-line" />
        </div>

        {/* Qubit 1 sphere */}
        <div className="ent-sphere-card">
          <div className="ent-sphere-title">q1</div>
          <div className="ent-bloch">
            <div className="ent-globe" />
            <div className="ent-vector" style={{ transform: `translateZ(${q1z * 36}px)` }}>
              <div className="ent-vector-head" />
            </div>
          </div>
          <div className="ent-readout">
            <span className="ent-val">P(|1⟩) {(pQ1One * 100).toFixed(0)}%</span>
          </div>
        </div>
      </div>

      {/* Outcome distribution */}
      <div className="ent-outcomes">
        <div className="ent-outcomes-title">Measurement outcomes</div>
        <div className="ent-outcome-list">
          {["00", "01", "10", "11"].map((key) => {
            const p = probs.find((e) => e.key === key)?.p ?? 0;
            const h = Math.max(4, p * 100);
            return (
              <div key={key} className="ent-outcome">
                <span className="ent-outcome-key">{key}</span>
                <div className="ent-outcome-bar">
                  <div
                    className="ent-outcome-fill"
                    style={{
                      height: `${h}%`,
                      background:
                        key === "00" || key === "11" ? "var(--accent)" : "#c06a40",
                    }}
                  />
                </div>
                <span className="ent-outcome-pct">{Math.round(p * 100)}%</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

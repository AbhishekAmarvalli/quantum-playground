"use client";

import { useMemo } from "react";
import { type Circuit, simulate, stateKey } from "@/lib/quantum";

/** Draws two qubits as Bloch spheres side by side and shows their correlation.
 *  For an entangled pair (Bell state) the individual bloch vectors shrink to
 *  zero (each qubit is maximally mixed) while the outcomes are perfectly linked.
 */
export default function EntanglementViz({ circuit }: { circuit: Circuit }) {
  const s = useMemo(() => simulate(circuit), [circuit]);
  const n = circuit.nQubits;

  const probs = useMemo(() => {
    const list: { key: string; p: number }[] = [];
    for (let i = 0; i < s.re.length; i++) {
      const p = s.re[i] * s.re[i] + s.im[i] * s.im[i];
      if (p > 1e-9) list.push({ key: stateKey(i, n), p });
    }
    list.sort((a, b) => a.key.localeCompare(b.key));
    return list;
  }, [s, n]);

  const pOf = (key: string) => probs.find((e) => e.key === key)?.p ?? 0;
  const p00 = pOf("00");
  const p01 = pOf("01");
  const p10 = pOf("10");
  const p11 = pOf("11");

  const correlated = p00 + p11;
  const anticorrelated = p01 + p10;

  // Single-qubit marginals (Qiskit convention: rightmost key bit = qubit 0).
  const pQ0One = p10 + p11;
  const pQ1One = p01 + p11;
  const q0z = 1 - 2 * pQ0One;
  const q1z = 1 - 2 * pQ1One;
  const isCorrelated = correlated > 0.95 && Math.abs(p00 - p11) < 0.05;
  const isAntiCorrelated = anticorrelated > 0.95 && Math.abs(p01 - p10) < 0.05;
  const badge = isCorrelated || isAntiCorrelated ? "ENTANGLED" : "PRODUCT STATE";

  const Sphere = ({ label, z, pOne }: { label: string; z: number; pOne: number }) => (
    <div className="ent-sphere-card">
      <div className="ent-sphere-title">{label}</div>
      <div className="ent-bloch">
        <div className="ent-equator" />
        <div className="ent-axis-line" />
        <span className="ent-pole ent-pole--0">|0⟩</span>
        <span className="ent-pole ent-pole--1">|1⟩</span>
        <div
          className="ent-vector"
          style={{
            transform: `translateY(${-z * 34}px)`,
            opacity: Math.abs(z) < 0.05 ? 0.35 : 1,
          }}
        >
          <div className="ent-vector-head" />
        </div>
      </div>
      <div className="ent-readout">
        <span className="ent-val">P(|1⟩) = {(pOne * 100).toFixed(0)}%</span>
        <span className="ent-sub">{Math.abs(z) < 0.05 ? "no single-qubit bias" : `⟨Z⟩ = ${z.toFixed(2)}`}</span>
      </div>
    </div>
  );

  return (
    <div className="ent-wrap">
      <div className="ent-label">Two-qubit state &amp; correlation</div>

      <div className="ent-grid">
        <Sphere label="q0" z={q0z} pOne={pQ0One} />

        <div className="ent-bridge">
          <div className="ent-bridge-line" />
          <div className={`ent-bridge-badge${isCorrelated || isAntiCorrelated ? " is-entangled" : ""}`}>
            {badge}
          </div>
          <div className="ent-bridge-note">
            {isCorrelated
              ? "00 ↔ 11 always match"
              : isAntiCorrelated
                ? "01 ↔ 10 always opposite"
                : "outcomes independent"}
          </div>
          <div className="ent-bridge-line" />
        </div>

        <Sphere label="q1" z={q1z} pOne={pQ1One} />
      </div>

      <div className="ent-outcomes">
        <div className="ent-outcomes-title">Joint measurement outcomes</div>
        <div className="ent-outcome-list">
          {["00", "01", "10", "11"].map((key) => {
            const p = pOf(key);
            const h = Math.max(3, p * 100);
            const linked = (key === "00" || key === "11") ? isCorrelated : isAntiCorrelated;
            return (
              <div key={key} className="ent-outcome">
                <span className="ent-outcome-pct">{Math.round(p * 100)}%</span>
                <div className="ent-outcome-bar">
                  <div
                    className="ent-outcome-fill"
                    style={{
                      height: `${h}%`,
                      background: linked ? "#a85128" : "#d9a98b",
                    }}
                  />
                </div>
                <span className="ent-outcome-key">{key}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

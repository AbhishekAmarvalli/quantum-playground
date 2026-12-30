"use client";

import { useMemo } from "react";
import { type Circuit, simulate, stateKey } from "@/lib/quantum";

/** Draws the quantum statevector as probability bars plus complex-plane dots,
 *  giving a visual picture of superposition and phase.
 */
export default function StateVectorViz({ circuit }: { circuit: Circuit }) {
  const s = useMemo(() => simulate(circuit), [circuit]);
  const n = circuit.nQubits;
  const size = 1 << n;

  const entries = [];
  for (let i = 0; i < size; i++) {
    const p = s.re[i] * s.re[i] + s.im[i] * s.im[i];
    if (p > 1e-9) {
      entries.push({ key: stateKey(i, n), re: s.re[i], im: s.im[i], p });
    }
  }
  entries.sort((a, b) => a.key.localeCompare(b.key));

  const maxP = Math.max(...entries.map((e) => e.p), 0.001);

  return (
    <div className="sv-wrap">
      <div className="sv-label">State vector &middot; {n} qubit{(n !== 1 ? "s" : "")}</div>
      <div className="sv-grid">
        {/* Probability bars */}
        <div className="sv-panel">
          <div className="sv-panel-title">Probability</div>
          <div className="sv-bars">
            {entries.map((e) => {
              const h = Math.max(6, (e.p / maxP) * 120);
              return (
                <div key={e.key} className="sv-bar">
                  <div
                    className="sv-bar-fill"
                    style={{ height: `${h}%`, background: e.p > 0.5 ? "#d9493a" : "var(--accent)" }}
                  />
                  <span className="sv-bar-key">{e.key}</span>
                  <span className="sv-bar-pct">{Math.round(e.p * 100)}%</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Complex plane (amplitudes as dots) */}
        <div className="sv-panel">
          <div className="sv-panel-title">Amplitudes (complex plane)</div>
          <div className="sv-complex">
            <svg
              className="sv-complex-svg"
              viewBox="-60 -60 120 120"
              width="220"
              height="220"
            >
              <line x1="-55" y1={0} x2={55} y2={0} stroke="var(--line)" strokeWidth="1" />
              <line x1={0} y1="-55" x2={0} y2={55} stroke="var(--line)" strokeWidth="1" />
              <circle cx={0} cy={0} r={50} fill="none" stroke="var(--line-soft)" strokeWidth="1" />
              {entries.map((e) => {
                const r = Math.sqrt(e.re * e.re + e.im * e.im);
                const theta = Math.atan2(e.im, e.re);
                const x = r * 45 * Math.cos(theta);
                const y = r * 45 * Math.sin(theta);
                return (
                  <g key={e.key}>
                    <line
                      x1={0}
                      y1={0}
                      x2={x}
                      y2={y}
                      stroke="var(--accent)"
                      strokeWidth="2"
                      strokeOpacity={Math.min(1, r * 1.5)}
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={4}
                      fill="var(--accent-strong)"
                      stroke="#fff"
                      strokeWidth="1.5"
                    />
                  </g>
                );
              })}
            </svg>
            <div className="sv-complex-axes">
              <span>Re</span>
              <span>Im</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

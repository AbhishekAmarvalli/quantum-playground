"use client";

import { useMemo } from "react";
import { type Circuit, simulate, stateKey } from "@/lib/quantum";

const COLORS = ["#a85128", "#c06a40", "#873d1b", "#d98e5f", "#6d2615", "#b98366", "#8a5a3c", "#c98a63"];

/** Draws the quantum statevector as probability bars plus complex-plane arrows,
 *  giving a visual picture of superposition and phase.
 */
export default function StateVectorViz({ circuit }: { circuit: Circuit }) {
  const s = useMemo(() => simulate(circuit), [circuit]);
  const n = circuit.nQubits;
  const size = 1 << n;

  const entries = useMemo(() => {
    const list: { key: string; re: number; im: number; p: number; r: number; deg: number }[] = [];
    for (let i = 0; i < size; i++) {
      const re = s.re[i];
      const im = s.im[i];
      const p = re * re + im * im;
      if (p > 1e-9) {
        const r = Math.sqrt(p);
        const deg = (Math.atan2(im, re) * 180) / Math.PI;
        list.push({ key: stateKey(i, n), re, im, p, r, deg });
      }
    }
    list.sort((a, b) => a.key.localeCompare(b.key));
    return list;
  }, [s, n, size]);

  const maxP = Math.max(...entries.map((e) => e.p), 0.001);
  const scale = 52;

  return (
    <div className="sv-wrap">
      <div className="sv-label">
        State vector &middot; {n} qubit{n !== 1 ? "s" : ""}
      </div>

      <div className="sv-grid">
        {/* Probability bars */}
        <div className="sv-panel">
          <div className="sv-panel-title">Measurement probability</div>
          <div className="sv-bars">
            {entries.map((e, i) => {
              const h = Math.max(4, (e.p / maxP) * 100);
              return (
                <div key={e.key} className="sv-col">
                  <span className="sv-bar-pct">{Math.round(e.p * 100)}%</span>
                  <div className="sv-bar-track">
                    <div
                      className="sv-bar-fill"
                      style={{
                        height: `${h}%`,
                        background: COLORS[i % COLORS.length],
                      }}
                    />
                  </div>
                  <span className="sv-bar-key">|{e.key}⟩</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Complex plane */}
        <div className="sv-panel">
          <div className="sv-panel-title">Amplitudes on the complex plane</div>
          <div className="sv-complex">
            <svg
              className="sv-complex-svg"
              viewBox="-64 -64 128 128"
              role="img"
              aria-label="Amplitudes plotted on the complex plane"
            >
              <line x1="-58" y1="0" x2="58" y2="0" stroke="var(--line)" strokeWidth="1" />
              <line x1="0" y1="-58" x2="0" y2="58" stroke="var(--line)" strokeWidth="1" />
              <circle cx="0" cy="0" r="52" fill="none" stroke="var(--line-soft)" strokeWidth="1" />
              <circle cx="0" cy="0" r="26" fill="none" stroke="var(--line-soft)" strokeWidth="1" strokeDasharray="2 4" />
              <text x="55" y="-4" fontSize="9" fill="var(--ink-muted)" textAnchor="end">Re</text>
              <text x="4" y="-53" fontSize="9" fill="var(--ink-muted)">Im</text>
              {entries.map((e, i) => {
                const x = e.re * scale;
                const y = -e.im * scale;
                const color = COLORS[i % COLORS.length];
                return (
                  <g key={e.key}>
                    <line x1="0" y1="0" x2={x} y2={y} stroke={color} strokeWidth="2" strokeLinecap="round" />
                    <circle cx={x} cy={y} r="4.2" fill={color} stroke="#fff" strokeWidth="1.5" />
                  </g>
                );
              })}
              <circle cx="0" cy="0" r="2" fill="var(--ink-muted)" />
            </svg>
          </div>
          <div className="sv-legend">
            {entries.map((e, i) => (
              <span key={e.key} className="sv-legend-item">
                <span className="sv-legend-dot" style={{ background: COLORS[i % COLORS.length] }} />
                |{e.key}⟩ {e.r.toFixed(2)} ∠ {Math.round(e.deg)}&deg;
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="sv-formula">
        |&psi;⟩ ={" "}
        {entries.map((e, i) => (
          <span key={e.key}>
            {i > 0 ? " + " : ""}
            {e.r.toFixed(2)}
            {Math.abs(e.deg) > 0.5 ? `·e^(i${Math.round(e.deg)}°)` : ""}|{e.key}⟩
          </span>
        ))}
      </div>
    </div>
  );
}

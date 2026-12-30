"use client";

import { useMemo, useState } from "react";

type Pulse = "idle" | "x" | "cx" | "measure";

type QubitDef = { id: number; name: string; x: number; y: number; freq: string };

const QUBITS: QubitDef[] = [
  { id: 0, name: "Q0", x: 104, y: 122, freq: "5.12 GHz" },
  { id: 1, name: "Q1", x: 216, y: 122, freq: "5.28 GHz" },
  { id: 2, name: "Q2", x: 104, y: 238, freq: "5.05 GHz" },
  { id: 3, name: "Q3", x: 216, y: 238, freq: "5.31 GHz" },
];

const COUPLERS: { edge: [number, number]; x: number; y: number; w: number; h: number }[] = [
  { edge: [0, 1], x: 140, y: 116, w: 40, h: 12 },
  { edge: [2, 3], x: 140, y: 232, w: 40, h: 12 },
  { edge: [0, 2], x: 98, y: 152, w: 12, h: 56 },
  { edge: [1, 3], x: 210, y: 152, w: 12, h: 56 },
];

const RESONATORS = [
  "M 104 99 V 90 H 112 V 82 H 104 V 74 H 112 V 68 H 104 V 60",
  "M 216 99 V 90 H 224 V 82 H 216 V 74 H 224 V 68 H 216 V 60",
  "M 81 238 H 56 V 212 H 64 V 204 H 56 V 196 H 64 V 188 H 56 V 76 H 64 V 68 H 56 V 60",
  "M 239 238 H 264 V 212 H 256 V 204 H 264 V 196 H 256 V 188 H 264 V 76 H 256 V 68 H 264 V 60",
];

const TOP_PADS_X = [40, 68, 96, 124, 152, 180, 208, 236, 264];
const SIDE_PADS_Y = [44, 74, 104, 134, 164, 194, 224, 254, 284];

const PULSE_LABEL: Record<Pulse, string> = {
  idle: "no pulse",
  x: "XY microwave drive",
  cx: "Z flux pulse on coupler",
  measure: "readout tone → resonators",
};

/** Waveform drawn in the little oscilloscope panel. */
function wavePath(kind: Pulse): string {
  const W = 240;
  const mid = 28;
  if (kind === "idle") return `M 0 ${mid} H ${W}`;
  if (kind === "cx") {
    return `M 0 ${mid} H 62 C 82 ${mid}, 90 8, 120 8 C 150 8, 158 ${mid}, 178 ${mid} H ${W}`;
  }
  const amp = kind === "x" ? 17 : 9;
  const center = 120;
  const sigma = kind === "x" ? 22 : 52;
  const period = kind === "x" ? 7 : 9;
  const pts: string[] = [];
  for (let x = 0; x <= W; x += 1.5) {
    const env = Math.exp(-((x - center) ** 2) / (2 * sigma * sigma));
    const y = mid - amp * env * Math.sin(((x - center) / period) * Math.PI * 2);
    pts.push(`${x === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(" ");
}

const isEdge = (a: number, b: number) =>
  COUPLERS.some((c) => (c.edge[0] === a && c.edge[1] === b) || (c.edge[0] === b && c.edge[1] === a));

/** Interactive stylized quantum processor die: click qubits to select them,
 *  fire single-qubit X gates, two-qubit CX gates on neighbouring pairs, and a
 *  readout pulse through the resonators and feedline.
 */
export default function QuantumChipViz() {
  const [sel, setSel] = useState<number[]>([]);
  const [bits, setBits] = useState<number[]>([0, 0, 0, 0]);
  const [pulse, setPulse] = useState<Pulse>("idle");
  const [pulseKey, setPulseKey] = useState(0);
  const [msg, setMsg] = useState("Ready — all four transmons start in |0⟩. Select a qubit to begin.");

  const validCX = sel.length === 2 && isEdge(sel[0], sel[1]);
  const activeEdgeKey = validCX ? `${Math.min(sel[0], sel[1])}-${Math.max(sel[0], sel[1])}` : null;

  const hint = useMemo(() => {
    if (sel.length === 0) return "Click a qubit on the die (or a pill below) to select it.";
    if (sel.length === 1) {
      const q = QUBITS[sel[0]];
      return `${q.name} selected · state |${bits[q.id]}⟩ · ${q.freq}. Fire an X gate, or pick a neighbour for CX.`;
    }
    if (validCX) {
      return `${QUBITS[sel[0]].name} = control, ${QUBITS[sel[1]].name} = target. Fire CX to run the two-qubit gate.`;
    }
    return "Those two qubits are not directly coupled — pick a neighbouring pair.";
  }, [sel, bits, validCX]);

  const toggle = (id: number) => {
    setPulse("idle");
    setSel((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [id];
      return [...prev, id];
    });
  };

  const fire = (kind: Pulse) => {
    setPulse(kind);
    setPulseKey((k) => k + 1);
  };

  const applyX = () => {
    if (sel.length !== 1) return;
    const id = sel[0];
    const next = bits[id] ? 0 : 1;
    setBits((prev) => prev.map((b, i) => (i === id ? next : b)));
    fire("x");
    setMsg(`X gate on ${QUBITS[id].name}: an XY microwave pulse flips |${bits[id]}⟩ → |${next}⟩.`);
  };

  const applyCX = () => {
    if (!validCX) return;
    const [c, t] = sel;
    const flip = bits[c] === 1;
    const next = flip ? (bits[t] ? 0 : 1) : bits[t];
    if (flip) setBits((prev) => prev.map((b, i) => (i === t ? next : b)));
    fire("cx");
    setMsg(
      flip
        ? `CX gate: control ${QUBITS[c].name} is |1⟩, so target ${QUBITS[t].name} flips to |${next}⟩.`
        : `CX gate: control ${QUBITS[c].name} is |0⟩, so target ${QUBITS[t].name} stays |${bits[t]}⟩.`,
    );
  };

  const measure = () => {
    fire("measure");
    setMsg(
      `Readout tone reflects off the resonators → single shot reads Q0–Q3 = |${bits.join("")}⟩ (top to bottom).`,
    );
  };

  const reset = () => {
    setSel([]);
    setBits([0, 0, 0, 0]);
    setPulse("idle");
    setPulseKey((k) => k + 1);
    setMsg("Chip reset — all qubits back in |0⟩.");
  };

  const waveform = wavePath(pulse);

  return (
    <div className="qchip-wrap">
      <div className="qchip-figure">
        <svg
          className="qchip-svg"
          viewBox="0 0 320 320"
          role="img"
          aria-label="Stylized quantum processor die with four transmon qubits, couplers, readout resonators and wire-bond pads"
        >
          {/* die + inner keep-out */}
          <rect x="16" y="16" width="288" height="288" rx="20" className="qchip-die" />
          <rect x="32" y="32" width="256" height="256" rx="14" className="qchip-inner" />

          {/* wire-bond pads around all four edges */}
          {TOP_PADS_X.map((x) => (
            <g key={`tp-${x}`}>
              <rect x={x} y="22" width="12" height="5" rx="2" className="qchip-pad" />
              <rect x={x} y="293" width="12" height="5" rx="2" className="qchip-pad" />
            </g>
          ))}
          {SIDE_PADS_Y.map((y) => (
            <g key={`sp-${y}`}>
              <rect x="22" y={y} width="5" height="12" rx="2" className="qchip-pad" />
              <rect x="293" y={y} width="5" height="12" rx="2" className="qchip-pad" />
            </g>
          ))}

          {/* readout feedline across the top */}
          <path
            d="M 44 60 H 276"
            className={`qchip-feedline${pulse === "measure" ? " is-readout" : ""}`}
          />
          <circle cx="44" cy="60" r="3.5" className="qchip-feedline-port" />
          <circle cx="276" cy="60" r="3.5" className="qchip-feedline-port" />
          <text x="160" y="50" textAnchor="middle" className="qchip-feedlabel">
            readout feedline
          </text>

          {/* meandering readout resonators */}
          {RESONATORS.map((d, i) => (
            <path
              key={i}
              d={d}
              className={`qchip-res${pulse === "measure" ? " is-readout" : ""}`}
            />
          ))}

          {/* tunable couplers between neighbouring qubits */}
          {COUPLERS.map((c) => {
            const key = `${c.edge[0]}-${c.edge[1]}`;
            const active = activeEdgeKey === key;
            return (
              <rect
                key={key}
                x={c.x}
                y={c.y}
                width={c.w}
                height={c.h}
                rx={Math.min(c.w, c.h) / 2}
                className={`qchip-coupler${active ? " is-active" : ""}${
                  active && pulse === "cx" ? " is-firing" : ""
                }`}
              />
            );
          })}

          {/* transmons drawn as cross-shaped capacitor pads */}
          {QUBITS.map((q) => {
            const selected = sel.includes(q.id);
            const firing =
              (pulse === "x" && sel.length === 1 && sel[0] === q.id) ||
              (pulse === "cx" && selected);
            return (
              <g
                key={q.id}
                transform={`translate(${q.x} ${q.y})`}
                className={`qchip-qubit${selected ? " is-selected" : ""}${
                  firing ? " is-firing" : ""
                }`}
                role="button"
                tabIndex={0}
                aria-pressed={selected}
                aria-label={`${q.name}, state |${bits[q.id]}⟩, frequency ${q.freq}`}
                onClick={() => toggle(q.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggle(q.id);
                  }
                }}
              >
                <circle r="31" fill="transparent" />
                <circle r="33" className="qchip-ring" />
                <text x="-32" y={q.id < 2 ? -32 : 38} textAnchor="middle" className="qchip-name">
                  {q.name}
                </text>
                <rect x="-23" y="-7" width="46" height="14" rx="7" className="qchip-pad" />
                <rect x="-7" y="-23" width="14" height="46" rx="7" className="qchip-pad" />
                <circle r="9.5" className="qchip-junction" />
                <text x="0" y="3.5" textAnchor="middle" className="qchip-state">
                  {bits[q.id]}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="qchip-panel">
        <div className="qchip-head">
          <span className="qchip-eyebrow">Processor die &middot; 4 transmons</span>
          <span className="qchip-die-tag">QPU die</span>
        </div>

        <div className="qchip-qpills" role="group" aria-label="Qubits">
          {QUBITS.map((q) => (
            <button
              key={q.id}
              type="button"
              className={`qchip-qpill${sel.includes(q.id) ? " is-selected" : ""}`}
              aria-pressed={sel.includes(q.id)}
              onClick={() => toggle(q.id)}
            >
              <span className="qchip-qpill-name">{q.name}</span>
              <span className="qchip-qpill-bit">|{bits[q.id]}⟩</span>
            </button>
          ))}
        </div>

        <p className="qchip-hint">{hint}</p>

        <div className="qchip-scope">
          <div className="qchip-scope-head">
            <span>Control pulse</span>
            <span className="qchip-scope-kind">{PULSE_LABEL[pulse]}</span>
          </div>
          <svg className="qchip-wave" viewBox="0 0 240 56" aria-hidden="true">
            <line x1="0" y1="28" x2="240" y2="28" className="qchip-wave-grid" />
            {pulse === "idle" ? (
              <path d={waveform} className="qchip-wave-idle" />
            ) : (
              <path
                key={pulseKey}
                d={waveform}
                pathLength={240}
                className={`qchip-wave-path is-drawing${pulse === "measure" ? " is-long" : ""}`}
              />
            )}
          </svg>
        </div>

        <div className="qchip-actions">
          <button type="button" className="gv-btn gv-btn--primary" onClick={applyX} disabled={sel.length !== 1}>
            X gate
          </button>
          <button type="button" className="gv-btn" onClick={applyCX} disabled={!validCX}>
            CX gate
          </button>
          <button type="button" className="gv-btn" onClick={measure}>
            Measure
          </button>
          <button type="button" className="gv-btn" onClick={reset}>
            Reset
          </button>
        </div>

        <div className="qchip-log" role="status" aria-live="polite">
          {msg}
        </div>

        <div className="qchip-legend">
          <span className="qchip-legend-item">
            <i className="qchip-swatch qubit" /> transmon (cross pads)
          </span>
          <span className="qchip-legend-item">
            <i className="qchip-swatch coupler" /> tunable coupler
          </span>
          <span className="qchip-legend-item">
            <i className="qchip-swatch res" /> readout resonator
          </span>
          <span className="qchip-legend-item">
            <i className="qchip-swatch pad" /> wire-bond pad
          </span>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";

type StepKey = "cool" | "load" | "control" | "evolve" | "readout" | "result";

type Step = {
  key: StepKey;
  tag: string;
  title: string;
  desc: string;
  fact: string;
};

const STEPS: Step[] = [
  {
    key: "cool",
    tag: "Cool down",
    title: "Cool the chip to ~15 mK",
    desc: "A dilution refrigerator steps down from room temperature (300 K) through 50 K, 4 K, 1 K and 100 mK to the mixing chamber at ~15 mK — colder than deep space. At that temperature, thermal energy can't randomly flip a qubit.",
    fact: "Base temperature ≈ 15 mK (−459 °F)",
  },
  {
    key: "load",
    tag: "Load circuit",
    title: "Turn gates into microwave pulses",
    desc: "Room-temperature control electronics compile each quantum gate into a shaped microwave or flux pulse, with precise timing, frequency and phase, and send it down coaxial lines into the fridge.",
    fact: "Gates → nanosecond pulse schedules",
  },
  {
    key: "control",
    tag: "Control lines",
    title: "Pulses travel down the fridge",
    desc: "Each input line passes through attenuators at every cold stage. They cut the signal down to only a few photons, so room-temperature noise cannot leak down and disturb the chip.",
    fact: "Attenuators on every cold plate",
  },
  {
    key: "evolve",
    tag: "On the chip",
    title: "Microwave pulses rotate the qubits",
    desc: "On the chip, pulses drive each transmon qubit between |0⟩ and |1⟩, and flux pulses switch couplers on to make two-qubit gates. The quantum state evolves as a superposition until readout.",
    fact: "XY drive pulses + tunable couplers",
  },
  {
    key: "readout",
    tag: "Readout",
    title: "The answer comes back up",
    desc: "A readout tone reflects off each qubit's resonator. The tiny signal is boosted by a low-noise HEMT amplifier near the 4 K stage, then by room-temperature amplifiers, and finally digitized.",
    fact: "Weak signal → HEMT at 4 K → digitizer",
  },
  {
    key: "result",
    tag: "Result",
    title: "Shots become a bitstring",
    desc: "The digitizer records whether each qubit was |0⟩ or |1⟩. The whole sequence is repeated thousands of times (shots), and the counts are returned as probabilities — the histogram in Circuit Lab.",
    fact: "Repeat ~1,024 shots → counts",
  },
];

const PLATES = [
  { temp: "300 K", y: 76, x: 72, w: 196 },
  { temp: "50 K", y: 120, x: 82, w: 176 },
  { temp: "4 K", y: 164, x: 92, w: 156 },
  { temp: "1 K", y: 208, x: 102, w: 136 },
  { temp: "100 mK", y: 250, x: 112, w: 116 },
  { temp: "15 mK", y: 294, x: 124, w: 92 },
];

const ATTENUATORS = [120, 164, 208, 250, 294];
const ISOLATORS = [208, 250];

const INPUT_PATH = "M 74 46 C 74 68, 128 62, 128 86 L 128 300 L 150 314";
const OUTPUT_PATH = "M 190 314 L 212 300 L 212 92 C 212 68, 266 68, 266 46";

/** Animated cutaway of a superconducting quantum computer: a dilution
 *  refrigerator with control electronics, attenuators, a HEMT amplifier and
 *  the QPU chip at the coldest stage. Steps follow one computation end to end.
 */
export default function QuantumComputerViz() {
  const [step, setStep] = useState(0);
  const s = STEPS[step];

  const cooling = s.key === "cool";
  const controlActive = s.key === "load" || s.key === "control";
  const inFlow = s.key === "control";
  const chipActive = s.key === "cool" || s.key === "evolve";
  const outFlow = s.key === "readout";
  const digitizerActive = s.key === "readout" || s.key === "result";

  return (
    <div className="qcv-wrap">
      <div className="qcv-figure">
        <svg
          className="qcv-svg"
          viewBox="0 0 340 392"
          role="img"
          aria-label={`Dilution refrigerator diagram, step ${step + 1} of ${STEPS.length}: ${s.title}`}
        >
          {/* vacuum can */}
          <rect x="56" y="60" width="228" height="322" rx="38" className="qcv-can" />
          <line x1="144" x2="144" y1="82" y2="292" className="qcv-rod" />
          <line x1="196" x2="196" y1="82" y2="292" className="qcv-rod" />

          {/* cold plates + temperature ladder */}
          {PLATES.map((p, i) => (
            <g key={p.temp}>
              <rect
                x={p.x}
                y={p.y - 4}
                width={p.w}
                height="8"
                rx="4"
                className={`qcv-plate${cooling ? " is-cooling" : ""}${
                  s.key === "control" && i > 0 ? " is-on" : ""
                }`}
                style={cooling ? { animationDelay: `${i * 0.14}s` } : undefined}
              />
              <text x="12" y={p.y + 3.5} className={`qcv-temp${cooling ? " is-active" : ""}`}>
                {p.temp}
              </text>
            </g>
          ))}

          {/* control electronics rack */}
          <g className={`qcv-box${controlActive ? " is-active" : ""}`}>
            <rect x="10" y="6" width="128" height="40" rx="9" />
            <text x="74" y="22" textAnchor="middle" className="qcv-box-title">
              Control electronics
            </text>
            <text x="74" y="35" textAnchor="middle" className="qcv-box-sub">
              gates → pulse schedule
            </text>
          </g>

          {/* readout digitizer */}
          <g className={`qcv-box${digitizerActive ? " is-active" : ""}`}>
            <rect x="202" y="6" width="128" height="40" rx="9" />
            <text x="266" y="22" textAnchor="middle" className="qcv-box-title">
              Readout digitizer
            </text>
            <text x="266" y="35" textAnchor="middle" className="qcv-box-sub">
              {s.key === "result" ? "bits: 0 1 1 0 1 0 1 1" : "weak signal → bits"}
            </text>
          </g>

          {/* coaxial input (down) and readout output (up) */}
          <path
            d={INPUT_PATH}
            className={`qcv-line${step >= 2 ? " is-on" : ""}${inFlow ? " is-flowing" : ""}`}
          />
          <path
            d={OUTPUT_PATH}
            className={`qcv-line${step >= 4 ? " is-on" : ""}${outFlow ? " is-flowing" : ""}`}
          />

          {/* attenuators on the input line */}
          {ATTENUATORS.map((y) => (
            <rect
              key={y}
              x="120"
              y={y - 4}
              width="16"
              height="8"
              rx="2"
              className={`qcv-atten${s.key === "control" ? " is-active" : ""}`}
            />
          ))}

          {/* isolators on the output line */}
          {ISOLATORS.map((y) => (
            <circle
              key={y}
              cx="212"
              cy={y}
              r="4.5"
              className={`qcv-isolator${outFlow ? " is-active" : ""}`}
            />
          ))}

          {/* HEMT amplifier at the 4 K stage */}
          <g className={`qcv-amp${outFlow ? " is-active" : ""}`}>
            <path d="M 205 178 L 219 178 L 212 164 Z" />
            <text x="224" y="175" className="qcv-amp-label">
              HEMT
            </text>
          </g>

          {/* QPU chip at the 15 mK stage */}
          <g className={`qcv-chipgroup${chipActive ? " is-active" : ""}`}>
            <rect x="144" y="312" width="52" height="40" rx="7" className="qcv-chip" />
            {[158, 170, 182].map((cx) => (
              <g key={cx}>
                <circle cx={cx} cy="327" r="2.6" className="qcv-qdot" />
                <circle cx={cx} cy="338" r="2.6" className="qcv-qdot" />
              </g>
            ))}
            <text x="170" y="368" textAnchor="middle" className="qcv-chip-label">
              QPU chip
            </text>
          </g>

          {/* travelling pulses */}
          {inFlow && <circle cx="0" cy="0" r="4.2" className="qcv-pulse qcv-pulse--down" />}
          {outFlow && <circle cx="0" cy="0" r="4.2" className="qcv-pulse qcv-pulse--up" />}
        </svg>
      </div>

      <div className="qcv-panel">
        <div className="qcv-panel-top">
          <span className="qcv-step-tag">{s.tag}</span>
          <span className="qcv-step-count">
            Step {step + 1} / {STEPS.length}
          </span>
        </div>
        <h4 className="qcv-title">{s.title}</h4>
        <p className="qcv-desc">{s.desc}</p>
        <div className="qcv-fact">
          <span className="qcv-fact-label">Key idea</span>
          {s.fact}
        </div>
        <div className="qcv-controls">
          <button
            type="button"
            className="gv-btn"
            onClick={() => setStep((p) => Math.max(0, p - 1))}
            disabled={step === 0}
          >
            ← Prev
          </button>
          <div className="qcv-dots" role="tablist" aria-label="Quantum computer steps">
            {STEPS.map((st, i) => (
              <button
                key={st.key}
                type="button"
                role="tab"
                aria-selected={i === step}
                aria-label={`Step ${i + 1}: ${st.tag}`}
                className={`qcv-dot${i === step ? " is-active" : ""}`}
                onClick={() => setStep(i)}
              />
            ))}
          </div>
          <button
            type="button"
            className="gv-btn gv-btn--primary"
            onClick={() => setStep((p) => Math.min(STEPS.length - 1, p + 1))}
            disabled={step >= STEPS.length - 1}
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import CircuitDiagram from "./CircuitDiagram";
import CircuitLab3D from "./CircuitLab3D";
import Histogram from "./Histogram";
import { runCardDataUrl } from "./runCard";
import { buildFromText, explain, runSim, statevectorLines } from "@/lib/quantum";
import { PRESETS } from "@/lib/site";

const ONE_QUBIT = ["h", "x", "y", "z", "s", "t"] as const;
const TWO_QUBIT = ["cx", "cz", "swap"] as const;
const SHOTS = [256, 1024, 4096];

type LabParams = { c?: string | null; n?: string | null; s?: string | null; p?: string | null };

function readLabParams(): LabParams {
  if (typeof window === "undefined") return {};
  const raw = window.location.hash.replace("#", "");
  const q = raw.indexOf("?");
  if (q < 0) return {};
  const sp = new URLSearchParams(raw.slice(q + 1));
  return { c: sp.get("c"), n: sp.get("n"), s: sp.get("s"), p: sp.get("p") };
}

export default function Lab() {
  const initial = readLabParams();
  const initialPreset = initial.p && PRESETS[initial.p] ? initial.p : "Bell state (entanglement)";
  const initialN = initial.n ? Math.min(3, Math.max(1, Number(initial.n))) : (initial.p && PRESETS[initial.p] ? PRESETS[initial.p].n : 2);
  const initialText =
    initial.c != null
      ? decodeURIComponent(initial.c)
      : initial.p && PRESETS[initial.p]
        ? PRESETS[initial.p].text
        : "h 0\ncx 0 1";
  const initialShots = initial.s ? Number(initial.s) : 1024;

  const [preset, setPreset] = useState(initialPreset);
  const [nQubits, setNQubits] = useState(initialN);
  const [text, setText] = useState(initialText);
  const [shots, setShots] = useState(initialShots);
  const [target1, setTarget1] = useState(0);
  const [control, setControl] = useState(0);
  const [target2, setTarget2] = useState(1);
  const [copied, setCopied] = useState(false);

  const qopts = Array.from({ length: nQubits }, (_, i) => i);
  const t1 = Math.min(target1, nQubits - 1);
  const c2 = Math.min(control, nQubits - 1);
  const t2 = Math.min(target2, nQubits - 1);

  const loadPreset = (name: string) => {
    setPreset(name);
    const chosen = PRESETS[name];
    if (!chosen) return;
    setNQubits(chosen.n);
    setText(chosen.text);
  };

  const appendLine = (line: string) => {
    setText((cur) => `${cur.replace(/\s+$/, "")}\n${line}`.replace(/^\n/, ""));
  };

  const undo = () => {
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    setText(lines.slice(0, -1).join("\n"));
  };

  const result = useMemo(() => {
    if (!text.trim()) return { kind: "empty" as const };
    try {
      const circuit = buildFromText(text, nQubits);
      const counts = runSim(circuit, shots);
      return { kind: "ok" as const, circuit, counts };
    } catch (err) {
      return { kind: "error" as const, message: (err as Error).message };
    }
  }, [text, nQubits, shots]);

  const card = useMemo(() => {
    if (result.kind !== "ok") return "";
    if (typeof document === "undefined") return "";
    return runCardDataUrl(result.circuit, result.counts, shots);
  }, [result, shots]);

  // Keep the URL in sync so a circuit can be shared or reloaded.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    params.set("c", encodeURIComponent(text));
    params.set("n", String(nQubits));
    params.set("s", String(shots));
    window.history.replaceState(null, "", `#lab?${params.toString()}`);
  }, [text, nQubits, shots]);

  return (
    <>
      <h2>&gt; Circuit Lab</h2>
      <p className="small" style={{ marginBottom: "1.2rem" }}>
        Assemble gates one per line, run the simulator, and inspect the output.
      </p>
      <div className="lab-grid">
        <div className="stack">
          <div className="card padded">
            <div className="field">Preset</div>
            <select
              className="btn--ghost"
              style={{
                width: "100%",
                height: "auto",
                padding: "0.55rem 0.6rem",
                background: "#fff",
              }}
              value={preset}
              onChange={(e) => loadPreset(e.target.value)}
            >
              {Object.keys(PRESETS).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="card padded" style={{ marginTop: "1rem" }}>
            <div className="field">Qubits: {nQubits}</div>
            <input
              type="range"
              min={1}
              max={3}
              step={1}
              value={nQubits}
              onChange={(e) => setNQubits(Number(e.target.value))}
            />
          </div>

          <div className="card padded" style={{ marginTop: "1rem" }}>
            <p className="small">Add a gate</p>
            <div className="field">Target qubit</div>
            <select
              className="btn--ghost"
              style={{
                width: "100%",
                height: "auto",
                padding: "0.55rem 0.6rem",
                background: "#fff",
              }}
              value={t1}
              onChange={(e) => setTarget1(Number(e.target.value))}
            >
              {qopts.map((q) => (
                <option key={q} value={q}>
                  q{q}
                </option>
              ))}
            </select>
            <div className="gate-row" style={{ marginTop: "0.5rem" }}>
              {ONE_QUBIT.map((g) => (
                <button className="btn btn--ghost" key={g} onClick={() => appendLine(`${g} ${t1}`)}>
                  {g.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="card padded" style={{ marginTop: "1rem" }}>
            <div className="grid-2">
              <div>
                <div className="field">Control qubit</div>
                <select
                  className="btn--ghost"
                  style={{
                    width: "100%",
                    height: "auto",
                    padding: "0.55rem 0.6rem",
                    background: "#fff",
                  }}
                  value={c2}
                  onChange={(e) => setControl(Number(e.target.value))}
                >
                  {qopts.map((q) => (
                    <option key={q} value={q}>
                      q{q}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="field">2-qubit target</div>
                <select
                  className="btn--ghost"
                  style={{
                    width: "100%",
                    height: "auto",
                    padding: "0.55rem 0.6rem",
                    background: "#fff",
                  }}
                  value={t2}
                  onChange={(e) => setTarget2(Number(e.target.value))}
                >
                  {qopts.map((q) => (
                    <option key={q} value={q}>
                      q{q}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="gate-row three" style={{ marginTop: "0.5rem" }}>
              {TWO_QUBIT.map((g) => (
                <button
                  className="btn btn--ghost"
                  key={g}
                  disabled={nQubits < 2}
                  onClick={() => appendLine(`${g} ${c2} ${t2}`)}
                >
                  {g.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="card padded" style={{ marginTop: "1rem" }}>
            <div className="grid-2">
              <button className="btn btn--ghost" onClick={undo} disabled={!text.trim()}>
                Undo Last
              </button>
              <button className="btn btn--ghost" onClick={() => setText("")} disabled={!text.trim()}>
                Clear
              </button>
            </div>
            <div className="grid-2" style={{ marginTop: "0.8rem" }}>
              <button
                className="btn btn--ghost"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(text);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1400);
                  } catch {
                    setCopied(false);
                  }
                }}
                disabled={!text.trim()}
              >
                {copied ? "Copied ✓" : "Copy Circuit"}
              </button>
              <button
                className="btn btn--ghost"
                onClick={() => {
                  const chosen = PRESETS[preset];
                  if (chosen) {
                    setNQubits(chosen.n);
                    setText(chosen.text);
                  }
                }}
              >
                Reset to Preset
              </button>
            </div>
          </div>

          <div className="card padded" style={{ marginTop: "1rem" }}>
            <div className="field">
              Circuit text (editable, one gate per line)
              <span className="small" style={{ marginLeft: "0.6rem", textTransform: "none" }}>
                {text.split(/\r?\n/).filter((l) => l.trim()).length} gate(s)
              </span>
            </div>
            <textarea
              spellCheck={false}
              aria-describedby="circuit-help"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <p id="circuit-help" className="small" style={{ marginTop: "0.35rem" }}>
              One gate per line, e.g. <code>h 0</code>, <code>cx 0 1</code>. Qubit 0 is the
              rightmost bit in results (Qiskit convention). Lines starting with # are ignored.
            </p>
          </div>

          <div className="card padded" style={{ marginTop: "1rem" }}>
            <div className="field">Shots</div>
            <select
              className="btn--ghost"
              style={{
                width: "100%",
                height: "auto",
                padding: "0.55rem 0.6rem",
                background: "#fff",
              }}
              value={shots}
              onChange={(e) => setShots(Number(e.target.value))}
            >
              {SHOTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="stack" aria-live="polite" aria-atomic="false">
          <p className="small">Live result</p>

          {result.kind === "empty" && (
            <div className="note">Pick a preset or click a gate to start.</div>
          )}

          {result.kind === "error" && (
            <div className="note error">⚠ {result.message}</div>
          )}

          {result.kind === "ok" && (
            <>
              <CircuitLab3D circuit={result.circuit} />
              <div className="card padded">
                <CircuitDiagram circuit={result.circuit} />
              </div>
              <Histogram
                counts={result.counts}
                label={`Measurement results for ${shots} shots`}
              />
              <div className="card padded">
                <h4>What Just Happened</h4>
                <p>{explain(result.circuit, result.counts, shots)}</p>
              </div>

              <a className="btn btn--primary wide" href={card} download="quantum_run_card.png">
                ⬇ Download Run Card (PNG)
              </a>
              {card && (
                <img className="run-image" src={card} alt="Run card for this simulation" />
              )}
              <p className="caption">Run card (simulator) — screenshot of this run</p>

              <details className="expander">
                <summary>Learn More: The Math</summary>
                <p>
                  The state is a sum of amplitude × basis state. Probability is the amplitude
                  squared. Qubit 0 is the RIGHTMOST bit, as in Qiskit.
                </p>
                <pre className="code">{statevectorLines(result.circuit)}</pre>
              </details>
            </>
          )}
        </div>
      </div>
    </>
  );
}

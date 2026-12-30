"use client";

import { useMemo, useState } from "react";
import { type Circuit, type Op, simulate } from "@/lib/quantum";

const GATES = ["H", "X", "Y", "Z", "S", "T"] as const;

/** Renders a Bloch sphere showing a single-qubit state vector, with gate
 *  buttons so the state can be changed live on the page.
 */
export default function BlochSphere({
  circuit: initialCircuit,
  angle = 24,
}: {
  circuit: Circuit;
  /** kept for backwards compatibility — the projection pitch in degrees */
  angle?: number;
}) {
  const [ops, setOps] = useState<Op[]>(initialCircuit.ops);

  const circuit: Circuit = useMemo(
    () => ({ nQubits: initialCircuit.nQubits, ops }),
    [initialCircuit.nQubits, ops],
  );

  const vec = useMemo(() => {
    if (circuit.nQubits !== 1) return { x: 0, y: 0, z: 1 };
    const s = simulate(circuit);
    const aRe = s.re[0] ?? 1;
    const aIm = s.im[0] ?? 0;
    const bRe = s.re[1] ?? 0;
    const bIm = s.im[1] ?? 0;
    // |psi> = a|0> + b|1>
    // x = 2 Re(a* b), y = 2 Im(a* b), z = |a|^2 - |b|^2
    // where a* b = (aRe - i aIm)(bRe + i bIm).
    const prodRe = aRe * bRe + aIm * bIm;
    const prodIm = aRe * bIm - aIm * bRe;
    return {
      x: 2 * prodRe,
      y: 2 * prodIm,
      z: aRe * aRe + aIm * aIm - (bRe * bRe + bIm * bIm),
    };
  }, [circuit]);

  // Project the 3D Bloch vector onto the 2D sphere face (X right, Z up, Y depth).
  const pitch = (angle * Math.PI) / 180;
  const yaw = 0.5; // slight yaw so the Y axis reads as depth
  const x1 = vec.x * Math.cos(yaw) - vec.y * Math.sin(yaw);
  const y1 = vec.x * Math.sin(yaw) + vec.y * Math.cos(yaw);
  const sx = x1;
  const sy = vec.z * Math.cos(pitch) - y1 * Math.sin(pitch);
  const r2d = Math.min(1, Math.sqrt(sx * sx + sy * sy));
  const R = 82;
  const arrowLen = Math.max(10, r2d * R);
  const arrowDeg = (Math.atan2(sx, sy) * 180) / Math.PI;

  const addGate = (gate: string) =>
    setOps((prev) => [...prev, { gate: gate.toLowerCase(), qubits: [0] }].slice(-10));
  const reset = () => setOps([]);

  const seq = ops.length
    ? ops.map((o) => o.gate.toUpperCase()).join(" · ")
    : "|0⟩";

  return (
    <div className="bloch-wrap">
      <div className="bloch-readout">
        <span className="bloch-axis-val x">x {vec.x >= 0 ? "+" : ""}{vec.x.toFixed(2)}</span>
        <span className="bloch-axis-val y">y {vec.y >= 0 ? "+" : ""}{vec.y.toFixed(2)}</span>
        <span className="bloch-axis-val z">z {vec.z >= 0 ? "+" : ""}{vec.z.toFixed(2)}</span>
      </div>

      <div className="bloch-sphere" role="img" aria-label={`Bloch vector x=${vec.x.toFixed(2)}, y=${vec.y.toFixed(2)}, z=${vec.z.toFixed(2)}`}>
        <div className="bloch-equator" />
        <div className="bloch-meridian" />
        <div className="bloch-meridian bloch-meridian--tilt" />

        <span className="bloch-pole bloch-pole--0">|0⟩</span>
        <span className="bloch-pole bloch-pole--1">|1⟩</span>
        <span className="bloch-axis-pill x">+X</span>
        <span className="bloch-axis-pill y">+Y</span>

        <div
          className="bloch-vector"
          style={{
            height: `${arrowLen}px`,
            transform: `translateX(-50%) rotate(${arrowDeg}deg)`,
          }}
        >
          <span className="bloch-vector-head" />
        </div>
        <span className="bloch-center-dot" />
      </div>

      <div className="bloch-controls" aria-label="Apply single-qubit gates">
        {GATES.map((g) => (
          <button key={g} type="button" className="viz-chip" onClick={() => addGate(g)}>
            {g}
          </button>
        ))}
        <button type="button" className="viz-chip viz-chip--ghost" onClick={reset}>
          Reset
        </button>
      </div>
      <div className="bloch-seq">
        Circuit <span>{seq}</span>
      </div>
    </div>
  );
}

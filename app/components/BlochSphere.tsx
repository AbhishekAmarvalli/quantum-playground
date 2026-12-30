"use client";

import { useEffect, useRef, useState } from "react";
import { type Circuit, simulate } from "@/lib/quantum";

/** Renders a CSS 3D Bloch sphere showing a single-qubit state vector.
 *  The arrow points to (x, y, z) on the sphere surface.
 */
export default function BlochSphere({
  circuit,
  angle = 0,
}: {
  circuit: Circuit;
  angle?: number;
}) {
  const [vec, setVec] = useState({ x: 0, y: 0, z: 1 });
  const sphereRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Compute Bloch vector from the statevector.
    // |psi> = a|0> + b|1>  =>  x = 2*Re(a*conj(b)), y = 2*Im(a*conj(b)), z = |a|^2 - |b|^2
    let px = 0;
    let py = 0;
    let pz = 1;
    if (circuit.nQubits === 1 && circuit.ops.length > 0) {
      const s = simulate(circuit);
      const size = s.re.length;
      if (size >= 2) {
        const aRe = s.re[0];
        const aIm = s.im[0];
        const bRe = s.re[1];
        const bIm = s.im[1];
        // a*conj(b) = (aRe + aIm i)(bRe - bIm i)
        const prodRe = aRe * bRe + aIm * bIm;
        const prodIm = aIm * bRe - aRe * bIm;
        px = 2 * prodRe;
        py = 2 * prodIm;
        pz = aRe * aRe + aIm * aIm - (bRe * bRe + bIm * bIm);
      }
    }
    setVec({ x: px, y: py, z: pz });
  }, [circuit]);

  const len = Math.sqrt(vec.x * vec.x + vec.y * vec.y + vec.z * vec.z) || 1;
  const nx = vec.x / len;
  const ny = vec.y / len;
  const nz = vec.z / len;

  // Rotation for the 3D effect: tilt the sphere so we see depth.
  const rx = 20;
  const ry = angle ?? 25;

  return (
    <div className="bloch-wrap" ref={sphereRef} style={{ height: "260px" }}>
      <div className="bloch-label">Bloch sphere</div>
      <div className="bloch-sphere" style={{ transform: `rotateX(${rx}deg) rotateY(${ry}deg)` }}>
        {/* Sphere shading */}
        <div className="bloch-globe" />
        {/* Equator circle */}
        <div className="bloch-equator" />
        {/* Meridian circles */}
        <div className="bloch-meridian" style={{ transform: "rotateX(90deg)" }} />
        <div className="bloch-meridian" style={{ transform: "rotateY(90deg)" }} />
        {/* Axes */}
        <div className="bloch-axis x">X</div>
        <div className="bloch-axis y">Y</div>
        <div className="bloch-axis z">Z</div>
        {/* State vector arrow (from center to surface point) */}
        <div
          className="bloch-vector"
          style={{
            transform: `translateZ(${nz * 48}px) rotateX(${
              Math.atan2(Math.sqrt(nx * nx + ny * ny), nz) * (180 / Math.PI)
            }deg) rotateY(${Math.atan2(ny, nx) * (180 / Math.PI)}deg)`,
          }}
        >
          <div className="bloch-vector-head" />
        </div>
      </div>
      <div className="bloch-readout">
        <div className="bloch-axes">
          <span className="bloch-axis-val x">x {vec.x.toFixed(2)}</span>
          <span className="bloch-axis-val y">y {vec.y.toFixed(2)}</span>
          <span className="bloch-axis-val z">z {vec.z.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
}

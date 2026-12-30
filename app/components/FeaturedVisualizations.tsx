"use client";

import { useState } from "react";
import BlochSphere from "./BlochSphere";
import StateVectorViz from "./StateVectorViz";
import EntanglementViz from "./EntanglementViz";
import GroverStepViz from "./GroverStepViz";
import { buildFromText } from "@/lib/quantum";

type VizCard = {
  id: string;
  tag: string;
  title: string;
  desc: string;
  component: React.ReactNode;
};

const VIZS: VizCard[] = [
  {
    id: "bloch",
    tag: "Single Qubit",
    title: "Bloch Sphere",
    desc: "See the qubit state vector on the Bloch sphere as you add gates.",
    component: <BlochSphere circuit={buildFromText("h 0", 1)} angle={25} />,
  },
  {
    id: "statevector",
    tag: "Superposition",
    title: "State Vector",
    desc: "Probability amplitudes and complex-plane view of the quantum state.",
    component: <StateVectorViz circuit={buildFromText("h 0\ncx 0 1", 2)} />,
  },
  {
    id: "entanglement",
    tag: "Entanglement",
    title: "Bell State",
    desc: "Two qubits become perfectly correlated — measuring one tells you the other.",
    component: <EntanglementViz circuit={buildFromText("h 0\ncx 0 1", 2)} />,
  },
  {
    id: "grover",
    tag: "Grover Search",
    title: "Grover&apos;s Algorithm",
    desc: "Step through the oracle and diffusion to find a hidden item faster than classical search.",
    component: <GroverStepViz secret="11" n={2} />,
  },
];

export default function FeaturedVisualizations() {
  const [activeId, setActiveId] = useState<string | null>(null);

  return (
    <section className="fviz-section">
      <div className="fviz-head">
        <h2>&gt; Interactive Visualizations</h2>
        <p>
          Step through the quantum mechanics behind each algorithm. Pick one to explore.
        </p>
      </div>

      <div className="fviz-grid">
        {VIZS.map((v) => (
          <a
            key={v.id}
            className={`fviz-card${activeId === v.id ? " fviz-active" : ""}`}
            onClick={(e) => {
              e.preventDefault();
              setActiveId(activeId === v.id ? null : v.id);
            }}
          >
            <span className="fviz-tag">{v.tag}</span>
            <span className="fviz-title">{v.title}</span>
            <p className="fviz-desc">{v.desc}</p>
          </a>
        ))}
      </div>

      {activeId && (
        <div className="fviz-detail">
          <button
            className="fviz-close"
            onClick={() => setActiveId(null)}
            aria-label="Close visualization"
          >
            ✕
          </button>
          <div className="fviz-detail-body">
            {VIZS.find((v) => v.id === activeId)?.component}
          </div>
        </div>
      )}
    </section>
  );
}

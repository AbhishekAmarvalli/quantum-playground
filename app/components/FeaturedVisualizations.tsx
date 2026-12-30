"use client";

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
  node: React.ReactNode;
  wide?: boolean;
};

const VIZS: VizCard[] = [
  {
    id: "bloch",
    tag: "Single Qubit",
    title: "Bloch Sphere",
    desc: "Click gates to rotate the qubit and watch its state vector move on the sphere.",
    node: <BlochSphere circuit={buildFromText("h 0", 1)} />,
  },
  {
    id: "statevector",
    tag: "Superposition & Phase",
    title: "State Vector",
    desc: "Measurement probabilities as bars, and each amplitude drawn as an arrow on the complex plane.",
    node: <StateVectorViz circuit={buildFromText("h 0\nt 0\ncx 0 1", 2)} />,
  },
  {
    id: "entanglement",
    tag: "Entanglement",
    title: "Bell State",
    desc: "Two qubits become perfectly correlated — measuring one instantly tells you the other.",
    node: <EntanglementViz circuit={buildFromText("h 0\ncx 0 1", 2)} />,
  },
  {
    id: "grover",
    tag: "Grover Search",
    title: "Grover’s Algorithm",
    desc: "Step through the initial superposition, the oracle phase flip, and the diffusion that amplifies the answer.",
    node: <GroverStepViz secret="11" n={2} />,
    wide: true,
  },
];

export default function FeaturedVisualizations() {
  return (
    <section className="fviz-section" id="visualizations">
      <div className="fviz-head">
        <span className="fviz-eyebrow">Live quantum models</span>
        <h2>&gt; Interactive Visualizations</h2>
        <p>
          Working diagrams that run in your browser — change gates on the Bloch sphere, read amplitudes
          on the complex plane, and step through Grover&apos;s search.
        </p>
      </div>

      <div className="fviz-grid">
        {VIZS.map((v) => (
          <article key={v.id} className={`fviz-card${v.wide ? " fviz-card--wide" : ""}`}>
            <header className="fviz-card-head">
              <span className="fviz-tag">{v.tag}</span>
              <h3 className="fviz-title">{v.title}</h3>
              <p className="fviz-desc">{v.desc}</p>
            </header>
            <div className="fviz-stage">{v.node}</div>
          </article>
        ))}
      </div>
    </section>
  );
}

"use client";

import BlochSphere from "./BlochSphere";
import StateVectorViz from "./StateVectorViz";
import EntanglementViz from "./EntanglementViz";
import GroverStepViz from "./GroverStepViz";
import QuantumComputerViz from "./QuantumComputerViz";
import QuantumChipViz from "./QuantumChipViz";
import Lab3D from "./Lab3DView";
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

const MACHINE_VIZS: VizCard[] = [
  {
    id: "fridge",
    tag: "How it works",
    title: "Inside a Quantum Computer",
    desc: "Follow one calculation from room-temperature control electronics down into a dilution refrigerator at ~15 mK — and back out as a bitstring.",
    node: <QuantumComputerViz />,
    wide: true,
  },
  {
    id: "chip",
    tag: "Quantum Chip",
    title: "The QPU Die",
    desc: "A stylized quantum processor: cross-shaped transmon qubits, tunable couplers, readout resonators and a shared feedline. Select qubits and fire gates.",
    node: <QuantumChipViz />,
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

      <div className="fviz-head fviz-head--sub" id="quantum-computer">
        <span className="fviz-eyebrow">Inside the machine</span>
        <h2>&gt; The Quantum Computer &amp; Its Chip</h2>
        <p>
          Walk through the cryostat that keeps qubits cold, then zoom onto the processor die and run
          gates with pulses of your own.
        </p>
      </div>

      <div className="fviz-grid">
        {MACHINE_VIZS.map((v) => (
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

      <Lab3D />
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import Histogram from "./Histogram";
import FeaturedVisualizations from "./FeaturedVisualizations";
import { buildFromText, runSim, type Counts } from "@/lib/quantum";
import { GITHUB_URL, LINKEDIN_URL, NAME, PRESETS, REPO_URL, type Page } from "@/lib/site";

const STEPS = [
  ["01", "BUILD", "Pick a preset or click gates to assemble a quantum circuit."],
  ["02", "RUN", "A free local simulator runs your circuit 1,024 times."],
  ["03", "LEARN", "See the results as a chart, with a plain-English explanation."],
];

const BELL = buildFromText("h 0\ncx 0 1", 2);

export default function Home({ go }: { go: (page: Page) => void }) {
  // Deterministic initial counts keep server and client markup identical;
  // the live random sample is drawn after hydration.
  const [bellCounts, setBellCounts] = useState<Counts>({ "00": 512, "11": 512 });

  useEffect(() => {
    setBellCounts(runSim(BELL, 1024));
  }, []);

  return (
    <>
      <section className="hero">
        <div className="hero__inner">
          <div className="hero__copy">
            <h1 className="hero__title">Quantum Playground</h1>
            <p className="hero__sub">
              Build quantum circuits. Hunt treasure with Grover&apos;s algorithm. Free, in your
              browser.
            </p>
          </div>
          <div className="hero__meta">
            <span className="pill">1&ndash;3 Qubits</span>
            <span className="pill">256&ndash;4096 Shots</span>
            <span className="pill">Free &middot; No Login</span>
          </div>
        </div>
      </section>

      <div className="wrap">
        <div className="cta-row" style={{ marginBottom: "2rem" }}>
          <button className="btn btn--primary" onClick={() => go("lab")}>
            ▶ Enter the Lab
          </button>
          <button className="btn btn--ghost" onClick={() => go("game")}>
            ▶ Play Treasure Hunt
          </button>
          <button className="btn btn--ghost" onClick={() => go("runs")}>
            ▶ Hardware Runs
          </button>
        </div>

        <FeaturedVisualizations />

        <h3>&gt; Try a Circuit in One Click</h3>
        <div className="featured-grid">
          {Object.keys(PRESETS).map((name) => (
            <a
              key={name}
              className="featured-card"
              onClick={(e) => {
                e.preventDefault();
                const params = new URLSearchParams({ p: name });
                window.location.hash = `lab?${params.toString()}`;
                go("lab");
              }}
            >
              <span className="featured-card__tag">{name}</span>
              <span className="featured-card__title">{name}</span>
              <p className="featured-card__desc">Load this preset into the Circuit Lab.</p>
            </a>
          ))}
        </div>

        <div className="section-head" style={{ marginTop: "3rem" }}>
          <h2>&gt; How It Works</h2>
          <p>Assemble a circuit, run it in the simulator, and learn from the results.</p>
        </div>
        <div className="grid-3">
          {STEPS.map(([n, title, desc]) => (
            <div className="card padded" key={n}>
              <div className="step-n">{n}</div>
              <h4>{title}</h4>
              <p>{desc}</p>
            </div>
          ))}
        </div>

        <div className="section-head" style={{ marginTop: "2.5rem" }}>
          <h2>&gt; Live Demo: An Entangled Pair</h2>
          <p>Two gates (H, then CNOT) link two qubits. Only 00 and 11 ever appear.</p>
        </div>
        <div className="grid-2">
          <Histogram counts={bellCounts} label="Bell state measurement results" />
          <div className="card padded">
            <h4>Bell state</h4>
            <p>
              Two gates (H, then CNOT) link two qubits. Only 00 and 11 ever appear, about half
              each: measuring one qubit instantly tells you the other.
            </p>
            <p className="small">Open the Circuit Lab to change the circuit yourself.</p>
          </div>
        </div>

        <div className="section-head" style={{ marginTop: "2.5rem" }}>
          <h2>&gt; About</h2>
          <p>Built by a B.Tech computer science student exploring quantum software with Qiskit.</p>
        </div>
        <div className="card padded">
          <h4>{NAME}</h4>
          <p>
            B.Tech computer science student exploring quantum software. This app runs a quantum
            simulator in your browser; real IBM quantum hardware results are documented in the
            project repository.
          </p>
          <p>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">
              GitHub
            </a>{" "}
            &nbsp;|&nbsp;{" "}
            <a href={LINKEDIN_URL} target="_blank" rel="noreferrer">
              LinkedIn
            </a>{" "}
            &nbsp;|&nbsp;{" "}
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              Source code
            </a>
          </p>
        </div>
      </div>
    </>
  );
}

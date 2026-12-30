"use client";

import { useEffect, useState } from "react";
import Home from "./Home";
import Lab from "./Lab";
import Game from "./Game";
import Runs from "./Runs";
import { type Page } from "@/lib/site";

const NAV: [Page, string][] = [
  ["home", "HOME"],
  ["lab", "CIRCUIT LAB"],
  ["game", "TREASURE HUNT"],
  ["runs", "HARDWARE RUNS"],
];

const PAGES: Page[] = ["home", "lab", "game", "runs"];

export default function Playground() {
  const [page, setPage] = useState<Page>("home");

  // Deep links (#lab, #game, #runs, and #lab?c=...&n=2&s=1024 for a shared circuit)
  useEffect(() => {
    const read = () => {
      const raw = window.location.hash.replace("#", "");
      const name = raw.split(/[?&]/)[0];
      if (PAGES.includes(name as Page)) setPage(name as Page);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const go = (next: Page) => {
    setPage(next);
    window.history.replaceState(null, "", `#${next}`);
  };

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="site-header__inner">
          <a
            className="site-brand"
            href="/"
            aria-label="Quantum Playground home"
          >
            <span className="site-brand__text">
              <span className="site-brand__name">Quantum Playground</span>
              <span className="site-brand__tag">Build &middot; Simulate &middot; Learn</span>
            </span>
          </a>
          <nav className="site-nav" aria-label="Main navigation">
            {NAV.map(([key, label]) => (
              <a
                key={key}
                className={`site-nav__link${page === key ? " is-active" : ""}`}
                aria-current={page === key ? "page" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  go(key);
                }}
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main id="main" className="wrap" tabIndex={-1}>
        {page === "home" && <Home go={go} />}
        {page === "lab" && <Lab />}
        {page === "game" && <Game />}
        {page === "runs" && <Runs />}

        <p className="footer-note">
          Simulator only. Real IBM hardware runs are documented in the repository.
        </p>
      </main>
    </>
  );
}

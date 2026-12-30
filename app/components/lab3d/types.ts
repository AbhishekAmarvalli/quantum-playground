import type * as THREE from "three";

export type ThreeNS = typeof import("three");
export type CategoryId = "qubits" | "machine" | "errors";
export type StationId =
  | "overview"
  | "fridge"
  | "package"
  | "transmon"
  | "resonator"
  | "trappedIon"
  | "neutralAtom"
  | "photonic"
  | "spinQubit"
  | "nvCenter"
  | "topological"
  | "bosonicCat"
  | "interconnect"
  | "knitting"
  | "noise"
  | "surfaceCode";
export type ActionKind = "explode" | "pulse";

export type Category = { id: CategoryId; tab: string; blurb: string };

export const CATEGORIES: Category[] = [
  { id: "qubits", tab: "Qubit modalities", blurb: "Eight hardware families" },
  { id: "machine", tab: "Systems & engineering", blurb: "The stack around the chip" },
  { id: "errors", tab: "Errors & QEC", blurb: "Measure, detect, correct" },
];

export type PartSpec = {
  id: string;
  label: string;
  tag: string;
  title: string;
  desc: string;
  specs: [string, string][];
};

export type StationMeta = {
  id: StationId;
  cat: CategoryId;
  tab: string;
  title: string;
  blurb: string;
  parts: PartSpec[];
  action?: { kind: ActionKind; on: string; off?: string };
};

export type LabEnv = { explode: number; pulse: number };

export type BuiltPart = {
  id: string;
  mats: THREE.MeshStandardMaterial[];
  labelParent: THREE.Object3D;
  anchor: [number, number, number];
};

export type LabTag = {
  text: string;
  pos: [number, number, number];
  parent?: THREE.Object3D;
};

export type BuiltStation = {
  group: THREE.Group;
  parts: BuiltPart[];
  tags?: LabTag[];
  camera: {
    pos: [number, number, number];
    target: [number, number, number];
    min: number;
    max: number;
  };
  update?: (t: number, dt: number, env: LabEnv) => void;
  dispose?: () => void;
};

export type Builder = (T: ThreeNS) => BuiltStation;

export const STATIONS: StationMeta[] = [
  {
    id: "overview",
    cat: "machine",
    tab: "Lab overview",
    title: "Inside a Quantum Computing Lab",
    blurb:
      "Three layers, one machine: room-temperature electronics generate the pulses, coax lines carry them down through the cryostat, and a quantum processor answers at ~15 mK. Drag to orbit the lab.",
    parts: [
      {
        id: "rack",
        label: "Control rack",
        tag: "300 K",
        title: "Control electronics & digitizer",
        desc: "Rack-mounted instruments synthesize the microwave and flux pulses for every gate, then digitize the weak readout signal that comes back out of the fridge.",
        specs: [
          ["Location", "Room temperature (300 K)"],
          ["Outputs", "XY drive, Z flux, readout tones"],
          ["Inputs", "Amplified readout → digitizer"],
          ["Role", "Gate compiler + pulse generator"],
        ],
      },
      {
        id: "cables",
        label: "Coax lines",
        tag: "Signal path",
        title: "Coaxial control & readout lines",
        desc: "Shielded coax cables carry pulses down into the cryostat and bring the tiny readout signal back up — one set per qubit plus shared readout lines.",
        specs: [
          ["Length", "~ 1 m per line, top to chip"],
          ["Shielding", "Cu–Ni / Nb–Ti coax"],
          ["Noise", "Attenuated at every cold stage"],
        ],
      },
      {
        id: "fridge",
        label: "Dilution refrigerator",
        tag: "15 mK",
        title: "Dilution refrigerator",
        desc: "A stack of gold-plated plates cooled stage by stage to ~15 mK — colder than outer space — so the qubits stay in their quantum ground state.",
        specs: [
          ["Base temp", "≈ 15 mK"],
          ["Stages", "6 cold plates"],
          ["Cooling power", "~ 10–20 µW at 15 mK"],
        ],
      },
      {
        id: "chip",
        label: "QPU chip",
        tag: "QPU",
        title: "QPU chip at the mixing chamber",
        desc: "The quantum processor sits on the coldest plate, shielded from room-temperature noise, with every control line thermalized on the way down.",
        specs: [
          ["Qubits", "Transmons on a sapphire die"],
          ["Operating temp", "≈ 15 mK"],
          ["Wiring", "Coax → PCB → wire bonds"],
        ],
      },
    ],
  },
  {
    id: "fridge",
    cat: "machine",
    tab: "Dilution refrigerator",
    title: "Dilution Refrigerator",
    blurb:
      "A “chandelier” of cold plates inside a vacuum can. Follow a pulse from the 300 K flange down to the 15 mK mixing chamber and back out through the HEMT amplifier.",
    parts: [
      {
        id: "plates",
        label: "Cold plates",
        tag: "Thermal stages",
        title: "Cold plates: 300 K → 15 mK",
        desc: "Each gold-plated copper plate is a thermal stage. Attenuators and filters anchored to each plate cool the signals and block room-temperature noise from reaching the chip.",
        specs: [
          ["Stage ladder", "300 K → 50 K → 4 K → 1 K → 100 mK → 15 mK"],
          ["Plates", "Gold-plated oxygen-free copper"],
          ["Base temp", "≈ 15 mK at the mixing chamber"],
        ],
      },
      {
        id: "lines",
        label: "Coax + attenuators",
        tag: "Input lines",
        title: "Coax lines & attenuators",
        desc: "Input pulses travel down coax lines that pass through attenuators at every stage. Each attenuator cuts signal power while sitting at the plate's temperature, so noise is dumped at every step.",
        specs: [
          ["Total attenuation", "~ 60 dB from 300 K to 15 mK"],
          ["Attenuators", "At 50 K, 4 K, 1 K, 100 mK"],
          ["Near the chip", "Superconducting Nb–Ti coax"],
        ],
      },
      {
        id: "hemt",
        label: "HEMT amplifier",
        tag: "4 K stage",
        title: "HEMT readout amplifier",
        desc: "The signal leaving a qubit carries only a handful of photons. A high-electron-mobility transistor (HEMT) amplifier anchored to the 4 K plate boosts it before it reaches room temperature.",
        specs: [
          ["Stage", "4 K plate"],
          ["Noise temperature", "≈ 2–4 K (near quantum limit)"],
          ["Gain", "~ 35–40 dB"],
        ],
      },
      {
        id: "chip",
        label: "QPU chip",
        tag: "15 mK",
        title: "QPU chip on the mixing chamber",
        desc: "At the very bottom of the fridge, the processor die sits inside a shielded copper enclosure on the mixing chamber — the coldest place in the system.",
        specs: [
          ["Stage", "15 mK mixing chamber"],
          ["Shielding", "Copper + mu-metal cans"],
          ["Connection", "Wire-bonded die inside the package"],
        ],
      },
      {
        id: "can",
        label: "Vacuum can",
        tag: "Cutaway",
        title: "Vacuum can & radiation shields",
        desc: "The chandelier hangs inside a vacuum can with thermal radiation shields, so heat only travels down the solid support rods and coax lines.",
        specs: [
          ["Vacuum", "< 10⁻⁶ mbar"],
          ["Shields", "Aluminium / copper radiation shields"],
          ["Shown here", "Transparent cutaway"],
        ],
      },
    ],
  },
  {
    id: "package",
    cat: "machine",
    tab: "QPU package",
    title: "The QPU Package, Exploded",
    blurb:
      "Zoom into the hardware stack that turns a bare qubit die into a pluggable quantum processor. Toggle “Explode view” to separate the layers, then drag to orbit.",
    parts: [
      {
        id: "carrier",
        label: "Copper carrier",
        tag: "Layer 1",
        title: "OFHC copper carrier",
        desc: "A high-purity copper base spreads heat and anchors the package to the cold finger of the mixing chamber. Mounting holes bolt it down for good thermal contact.",
        specs: [
          ["Material", "Oxygen-free high-conductivity copper"],
          ["Role", "Thermal anchor + mechanical base"],
          ["Mounting", "Bolt-down cold finger"],
        ],
      },
      {
        id: "pcb",
        label: "PCB + launches",
        tag: "Layer 2",
        title: "Sample PCB with launch pads",
        desc: "A low-loss printed circuit board routes microwave signals from the package's coax connectors into launch pads around the central opening, and fans out DC bias lines.",
        specs: [
          ["Board", "Low-loss PTFE laminate"],
          ["Launches", "Impedance-matched microwave pads"],
          ["Connects to", "Coax connectors → wire bonds"],
        ],
      },
      {
        id: "interposer",
        label: "Interposer",
        tag: "Layer 3",
        title: "Interposer / bump routing",
        desc: "A thin silicon or ceramic interposer with dense vertical vias routes signals from the PCB's launch pads down to the tiny pads on the qubit die, bridging the length-scale gap.",
        specs: [
          ["Vias", "Through-silicon / ceramic vias"],
          ["Bumps", "Fine-pitch flip-chip indium bumps"],
          ["Role", "Signal fan-in + mechanical spacer"],
        ],
      },
      {
        id: "chip",
        label: "Qubit chip",
        tag: "Layer 4",
        title: "Qubit die: transmons + readout",
        desc: "The sapphire die holds four cross-shaped transmon qubits. Tunable couplers link neighbours for two-qubit gates, and each qubit couples to a meandering readout resonator hanging off the shared feedline.",
        specs: [
          ["Qubits", "4 transmons, cross-shaped pads"],
          ["Couplers", "4 tunable couplers"],
          ["Readout", "Meander resonators + 1 feedline"],
          ["Material", "Sapphire substrate, Al / Ta films"],
        ],
      },
    ],
    action: { kind: "explode", on: "Explode view", off: "Stack layers" },
  },
  {
    id: "transmon",
    cat: "qubits",
    tab: "Superconducting",
    title: "Anatomy of a Transmon Qubit",
    blurb:
      "The transmon is two superconducting capacitor pads bridged by a Josephson junction, driven by a nearby microwave line. Drag to orbit, then fire a π pulse.",
    parts: [
      {
        id: "pads",
        label: "Capacitor pads",
        tag: "Shunt capacitance",
        title: "Cross-shaped capacitor pads",
        desc: "Two large superconducting pads form a shunt capacitor. Their size sets the charging energy E_C, which fixes the transmon's anharmonicity — the reason we can address |0⟩ ↔ |1⟩ without leaking into higher levels.",
        specs: [
          ["Material", "Aluminium / tantalum on sapphire"],
          ["E_C/h", "≈ 200–300 MHz"],
          ["Anharmonicity α", "≈ −250 to −330 MHz"],
        ],
      },
      {
        id: "junction",
        label: "Josephson junction",
        tag: "Nonlinear inductor",
        title: "Josephson junction (Al/AlOₓ/Al)",
        desc: "A nanoscale superconductor–insulator–superconductor sandwich bridges the pads. It acts as a nonlinear inductor — the only nonlinear element in the circuit — turning a linear LC oscillator into an addressable qubit.",
        specs: [
          ["Size", "≈ 100–200 nm junction"],
          ["E_J/h", "≈ 15–25 GHz"],
          ["Ratio E_J/E_C", "≈ 50–80"],
        ],
      },
      {
        id: "drive",
        label: "XY drive line",
        tag: "Control",
        title: "XY microwave drive line",
        desc: "A transmission line runs close to one pad so microwave pulses couple in capacitively. A pulse at the qubit frequency, with the right duration and phase, rotates the state between |0⟩ and |1⟩.",
        specs: [
          ["Frequency", "≈ 4–7 GHz"],
          ["Gate time", "≈ 20–100 ns"],
          ["Pulse shaping", "Gaussian / DRAG envelopes"],
        ],
      },
      {
        id: "substrate",
        label: "Sapphire substrate",
        tag: "Die",
        title: "Sapphire substrate",
        desc: "The qubit lives on a low-loss single-crystal sapphire (Al₂O₃) chip. Low dielectric loss keeps the qubit coherent for tens to hundreds of microseconds.",
        specs: [
          ["Material", "c-plane sapphire (Al₂O₃)"],
          ["Loss tangent", "< 10⁻⁶"],
          ["Coherence T₁, T₂", "≈ 50–500 µs"],
        ],
      },
    ],
    action: { kind: "pulse", on: "Fire π pulse" },
  },
  {
    id: "resonator",
    cat: "machine",
    tab: "Readout resonator",
    title: "Readout Resonator",
    blurb:
      "How a qubit's state becomes a microwave signal: a meandering quarter-wave resonator sits between the shared feedline and the transmon. Drag to orbit, then send a readout tone.",
    parts: [
      {
        id: "feedline",
        label: "Feedline",
        tag: "Shared bus",
        title: "Readout feedline",
        desc: "A single transmission line runs past every readout resonator on the chip. A microwave tone sent down the feedline interrogates any qubit whose resonator frequency matches the tone.",
        specs: [
          ["Role", "Shared input/output for all qubits"],
          ["Coupling", "Capacitive gap to each resonator"],
          ["Runs", "Across the full chip edge"],
        ],
      },
      {
        id: "resonator",
        label: "Meander resonator",
        tag: "Readout",
        title: "Meandering readout resonator",
        desc: "A quarter-wave coplanar waveguide folded into a meander so it fits beside its qubit. Its resonant frequency is pulled by the qubit's state — that shift is what the readout tone measures.",
        specs: [
          ["Frequency", "≈ 5–8 GHz"],
          ["Quality factor", "Q ≈ 10⁴–10⁶"],
          ["Length", "λ/4 folded into a meander"],
        ],
      },
      {
        id: "coupling",
        label: "Coupling gap",
        tag: "Interface",
        title: "Coupling capacitor",
        desc: "The open gap between the end of the resonator and the feedline sets how strongly the resonator couples to the readout line — strong enough to probe, weak enough to keep the resonator high-Q.",
        specs: [
          ["Type", "Capacitive (gap) coupling"],
          ["Gap size", "A few µm"],
          ["Sets", "Loaded quality factor Q_L"],
        ],
      },
      {
        id: "qubit",
        label: "Transmon qubit",
        tag: "DUT",
        title: "Transmon qubit (dispersively coupled)",
        desc: "The qubit sits at the far end of the resonator. It never touches the feedline directly: its state shifts the resonator's frequency by a dispersive shift χ, so a tone transmitted past the resonator reveals |0⟩ or |1⟩.",
        specs: [
          ["Coupling", "Capacitive to resonator end"],
          ["Dispersive shift χ/2π", "≈ 0.5–5 MHz"],
          ["State readout", "Shifted resonator phase / amplitude"],
        ],
      },
    ],
    action: { kind: "pulse", on: "Send readout tone" },
  },
  {
    id: "trappedIon",
    cat: "qubits",
    tab: "Trapped ion",
    title: "Trapped-Ion Qubit",
    blurb:
      "Charged atoms are held in a line by oscillating electric fields in a Paul trap. Lasers cool them, and focused beams write quantum gates onto their internal states.",
    parts: [
      {
        id: "electrodes",
        label: "Blade electrodes",
        tag: "Paul trap",
        title: "RF blade electrodes",
        desc: "Four blade electrodes surround the trap axis. An oscillating radio-frequency voltage creates a saddle-shaped effective potential that confines charged atoms radially; static endcaps confine them along the axis.",
        specs: [
          ["Potential", "RF quadrupole + DC endcaps"],
          ["Trap scale", "~ 100–200 µm ion spacing"],
          ["Typical ions", "¹⁷¹Yb⁺, ⁴⁰Ca⁺, ⁸⁸Sr⁺"],
        ],
      },
      {
        id: "ions",
        label: "Ion chain",
        tag: "Qubits",
        title: "Ion chain of qubits",
        desc: "Each ion is one qubit, stored in two long-lived internal (hyperfine or optical) levels. Coulomb repulsion makes the ions form a crystal-like chain in which every ion can be individually addressed by a laser.",
        specs: [
          ["Encoding", "Hyperfine or optical levels"],
          ["Coherence", "Seconds to minutes"],
          ["1-qubit gate", "Laser pulse, ~ µs"],
          ["2-qubit gate", "Shared motional mode + lasers"],
        ],
      },
      {
        id: "laser",
        label: "Laser beams",
        tag: "Optical control",
        title: "Cooling & gate laser beams",
        desc: "Doppler cooling lasers slow the ions down, while focused Raman or optical pulses drive rotations of each qubit and entangle pairs through the collective motional modes of the chain.",
        specs: [
          ["Cooling", "Doppler + resolved sideband"],
          ["Gate lasers", "Raman pair or quadrupole beam"],
          ["Wavelengths", "355–411 nm (Yb), 729 nm (Ca)"],
        ],
      },
      {
        id: "endcaps",
        label: "Endcap electrodes",
        tag: "Axial trap",
        title: "DC endcap electrodes",
        desc: "Two needle-like endcap electrodes apply a static voltage along the trap axis, stopping the ions from escaping out the ends and setting the axial trapping frequency.",
        specs: [
          ["Field", "Static DC axial potential"],
          ["Role", "Confinement along the chain"],
          ["Tunable", "Yes — axial frequency ω_z"],
        ],
      },
    ],
    action: { kind: "pulse", on: "Shine laser pulse" },
  },
  {
    id: "neutralAtom",
    cat: "qubits",
    tab: "Neutral atom",
    title: "Neutral-Atom Qubit Array",
    blurb:
      "Tightly focused laser tweezers hold single neutral atoms in a grid. Exciting them to Rydberg states switches on strong interactions for fast two-qubit gates.",
    parts: [
      {
        id: "tweezers",
        label: "Optical tweezers",
        tag: "Trapping",
        title: "Optical tweezer array",
        desc: "Each atom is held at the focus of a tightly focused laser beam (an optical tweezer) — a dipole trap deep enough to trap one atom, generated by an objective lens and often a spatial light modulator or acousto-optic deflectors.",
        specs: [
          ["Trap", "Far-off-resonant dipole trap"],
          ["Waist", "~ 1 µm per tweezer"],
          ["Array", "Tens to thousands of sites"],
          ["Wavelength", "~ 800–850 nm or 1064 nm"],
        ],
      },
      {
        id: "atoms",
        label: "Atom array",
        tag: "Qubits",
        title: "Neutral atoms as qubits",
        desc: "Each trapped atom encodes a qubit in two electronic states (or nuclear spin states). Atoms are identical, giving every qubit the same frequency — good uniformity, but global addressing needs local control.",
        specs: [
          ["Species", "⁸⁷Rb, ⁸⁷Sr, ¹³³Cs, ¹⁷¹Yb"],
          ["Encoding", "Hyperfine or nuclear spin"],
          ["Loading", "Stochastic, then rearranged by tweezers"],
          ["Coherence", "Seconds"],
        ],
      },
      {
        id: "objective",
        label: "Objective + lattice beam",
        tag: "Optics",
        title: "High-NA objective & input beams",
        desc: "A high-numerical-aperture objective focuses both the tweezer traps and control beams onto the atom plane. An additional beam can add a Rydberg excitation laser or a 2D optical lattice.",
        specs: [
          ["NA", "≈ 0.5–0.8"],
          ["Beams", "Tweezers + Rydberg / Raman light"],
          ["Lattice", "Optional square / triangular grid"],
        ],
      },
      {
        id: "rydberg",
        label: "Rydberg interaction",
        tag: "Two-qubit gate",
        title: "Rydberg blockade gate",
        desc: "A pulse to a high-lying Rydberg state makes two nearby atoms interact strongly: once one atom is excited, the shift blocks the second from being excited. This blockade implements fast entangling gates and can encode error-corrected logical qubits.",
        specs: [
          ["Gate time", "~ 100–500 ns"],
          ["Interaction", "Rydberg blockade (∝ 1/R⁶)"],
          ["Gate fidelity", "> 99% (reported)"],
        ],
      },
    ],
    action: { kind: "pulse", on: "Fire Rydberg pulse" },
  },
  {
    id: "photonic",
    cat: "qubits",
    tab: "Photonic qubit",
    title: "Photonic Qubit on an Optical Table",
    blurb:
      "A single photon travels through beam splitters, mirrors and a phase shifter — its path and phase encode the qubit — and is finally detected by single-photon detectors.",
    parts: [
      {
        id: "laser",
        label: "Photon source",
        tag: "Source",
        title: "Laser & single-photon source",
        desc: "A pump laser feeds a nonlinear crystal or quantum dot that produces single photons or correlated photon pairs (heralded by a partner photon). Each photon carries the qubit.",
        specs: [
          ["Source types", "SPDC crystal, quantum dot, atom"],
          ["Wavelength", "Typically 600–1550 nm"],
          ["Encoding", "Path, polarization, or time-bin"],
        ],
      },
      {
        id: "splitter",
        label: "Beam splitters",
        tag: "Logic",
        title: "Beam splitters (BS1, BS2)",
        desc: "A beam splitter sends each photon into a superposition of two paths; two splitters in a row form a Mach-Zehnder interferometer. Recombining the paths converts phase into which-detector information.",
        specs: [
          ["Element", "50:50 beam splitter cube / fibre coupler"],
          ["Role", "Create & analyse superposition"],
          ["Stage", "BS1 splits, BS2 recombines"],
        ],
      },
      {
        id: "phase",
        label: "Phase shifter",
        tag: "1-qubit gate",
        title: "Electro-optic phase shifter",
        desc: "A voltage across the waveguide changes its refractive index and delays the photon, adding a precise phase φ to that arm — the photonic equivalent of a Z rotation.",
        specs: [
          ["Element", "Electro-optic or thermo-optic modulator"],
          ["Gate", "R_Z(φ) on path-encoded qubit"],
          ["Speed", "MHz–GHz (fast modulators)"],
        ],
      },
      {
        id: "mirrors",
        label: "Mirrors & posts",
        tag: "Routing",
        title: "Steering mirrors",
        desc: "Dielectric-coated mirrors fold the other interferometer arm back onto the second beam splitter, matching the path lengths so the two amplitudes interfere coherently.",
        specs: [
          ["Align", "45° steering mirrors"],
          ["Requirement", "Path-length matched to λ fraction"],
          ["Loss", "< 0.1 dB per mirror"],
        ],
      },
      {
        id: "detectors",
        label: "SPD detectors",
        tag: "Measurement",
        title: "Single-photon detectors",
        desc: "Each output port ends at a single-photon detector — an SNSPD or avalanche photodiode — which clicks on individual photons. Measurement is projective and destructive: the photon is absorbed.",
        specs: [
          ["Types", "SNSPD, SPAD"],
          ["Efficiency", "> 95% (SNSPDs)"],
          ["Output", "Which detector clicked = outcome"],
        ],
      },
    ],
    action: { kind: "pulse", on: "Fire single photon" },
  },
  {
    id: "spinQubit",
    cat: "qubits",
    tab: "Spin qubit",
    title: "Quantum-Dot Spin Qubits",
    blurb:
      "Electrons trapped in a semiconductor double quantum dot carry spin qubits. Metal gate electrodes define the wells and tune the exchange coupling between neighbouring spins.",
    parts: [
      {
        id: "gates",
        label: "Gate electrodes",
        tag: "Electrostatic control",
        title: "Plunger & barrier gates",
        desc: "A stack of nanoscale metal gates on the chip surface shapes the electrostatic potential in the semiconductor below. Plunger gates load and tune each dot's energy; barrier gates control exchange coupling between neighbouring spins.",
        specs: [
          ["Materials", "Ti/Au or Al on Al₂O₃"],
          ["Pitch", "~ 30–100 nm"],
          ["Role", "Confine electrons, tune exchange J"],
        ],
      },
      {
        id: "dots",
        label: "Electron spins",
        tag: "Qubits",
        title: "Electron spin qubits in a double dot",
        desc: "Each quantum dot holds a single electron; its spin (up/down) is the qubit. Two-qubit gates use exchange interaction by pulsing barrier gates, and single-spin rotations come from magnetic or electric-dipole spin resonance.",
        specs: [
          ["Host", "Si/SiGe, Si MOS, GaAs"],
          ["Encoding", "Single-spin or singlet-triplet"],
          ["Gate time", "~ 10–100 ns exchange"],
          ["Operating temp", "~ 0.1–1 K (or hotter in Si)"],
        ],
      },
      {
        id: "magnet",
        label: "Micromagnet",
        tag: "Gradient field",
        title: "On-chip micromagnet",
        desc: "A cobalt or nickel strip sits beside the dot. It turns a global microwave magnetic field into a local oscillating field with a gradient, letting each electron spin be addressed individually by frequency.",
        specs: [
          ["Material", "Co / NiFe microstrip"],
          ["Gradient", "~ 0.1–1 mT/nm"],
          ["Role", "Individual spin control"],
        ],
      },
      {
        id: "stack",
        label: "Heterostructure",
        tag: "Material stack",
        title: "GaAs / Si heterostructure stack",
        desc: "Atomically sharp semiconductor layers confine electrons to a two-dimensional electron gas. Isotopically purified ²⁸Si has no nuclear spins and gives the longest spin coherence times.",
        specs: [
          ["2DEG depth", "~ 50–100 nm below surface"],
          ["Silicon spin", "²⁸Si nuclear-spin-free host"],
          ["Coherence", "µs–ms (isotopic Si)"],
        ],
      },
    ],
    action: { kind: "pulse", on: "Flip spin / pulse gates" },
  },
  {
    id: "nvCenter",
    cat: "qubits",
    tab: "NV center",
    title: "Nitrogen-Vacancy Center in Diamond",
    blurb:
      "A nitrogen atom next to a missing carbon atom in diamond forms an atomic-scale spin qubit. Green laser light initializes and reads out the spin — even at room temperature.",
    parts: [
      {
        id: "diamond",
        label: "Diamond crystal",
        tag: "Host",
        title: "Single-crystal diamond",
        desc: "Diamond's stiff lattice and mostly spin-free carbon-12 nuclei make it an ideal host. The negatively charged NV centre sits deep inside the crystal lattice, shielded from surface noise.",
        specs: [
          ["Host", "Type IIa diamond (C-12 enriched)"],
          ["Lattice", "Tetrahedral sp³ carbon"],
          ["Shielding", "Spin bath suppressed in ¹²C"],
        ],
      },
      {
        id: "nv",
        label: "NV center",
        tag: "Qubit",
        title: "Nitrogen-vacancy defect",
        desc: "A substitutional nitrogen atom next to a lattice vacancy creates an electronic spin-1 ground state. Microwaves drive its |0⟩ ↔ |±1⟩ transitions, and the crystal field splits |±1⟩ so the |0⟩ ↔ |−1⟩ transition is addressable.",
        specs: [
          ["Composition", "N + adjacent vacancy"],
          ["Ground state", "Spin-1, zero-field splitting 2.87 GHz"],
          ["Coherence T₂", "Up to milliseconds (dynamical decoupling)"],
          ["Optical", "637 nm ZPL, 532 nm pump"],
        ],
      },
      {
        id: "laser",
        label: "Green laser",
        tag: "Init & readout",
        title: "532 nm green laser + objective",
        desc: "Off-resonant green light polarizes the NV spin into |0⟩ by optical pumping. The spin-dependent fluorescence under the same beam then reads the state out — brighter for |0⟩ than |±1⟩ — at room temperature.",
        specs: [
          ["Pump", "532 nm green laser"],
          ["Objective", "High-NA confocal / diamond anvil"],
          ["Readout", "Spin-dependent photoluminescence"],
        ],
      },
      {
        id: "mw",
        label: "Microwave loop",
        tag: "Control",
        title: "Microwave drive loop",
        desc: "A thin gold loop placed close to the diamond delivers microwave pulses for spin rotations, and can be used for dynamical decoupling sequences or coupling the NV to nearby nuclear spins.",
        specs: [
          ["Drive", "~ 2.8–2.9 GHz microwaves"],
          ["Element", "Gold omega loop / coplanar waveguide"],
          ["Gates", "20–100 ns pulses"],
        ],
      },
    ],
    action: { kind: "pulse", on: "Shine green laser" },
  },
  {
    id: "topological",
    cat: "qubits",
    tab: "Topological",
    title: "Topological Qubit (Majorana Nanowire)",
    blurb:
      "A semiconductor nanowire on a superconductor is predicted to host Majorana zero modes at its ends. Information would be encoded non-locally, protected by topology — so far an experimental research frontier.",
    parts: [
      {
        id: "wire",
        label: "Nanowire",
        tag: "Semiconductor",
        title: "Indium arsenide nanowire",
        desc: "A thin semiconducting nanowire with strong spin-orbit coupling is the platform for Majorana modes: combined with a superconductor and a magnetic field it can become a topological superconductor.",
        specs: [
          ["Material", "InAs or InSb nanowire"],
          ["Diameter", "~ 80–120 nm"],
          ["Why", "Strong spin-orbit coupling, high g-factor"],
        ],
      },
      {
        id: "sc",
        label: "Superconductor",
        tag: "Proximity",
        title: "Aluminium superconductor shell",
        desc: "An atomically clean aluminium shell grown on the wire induces superconductivity by the proximity effect. Together with a Zeeman field this opens a topological gap.",
        specs: [
          ["Material", "Epitaxial Al (or Nb)"],
          ["Induced gap", "~ 0.1–0.2 meV"],
          ["Field", "~ 1–2 T Zeeman splitting"],
        ],
      },
      {
        id: "modes",
        label: "Majorana modes",
        tag: "Qubit",
        title: "Majorana zero modes at the ends",
        desc: "At each end of the topological segment sits a zero-energy mode that is its own antiparticle. A qubit is stored non-locally across the two ends, making it insensitive to local noise — braiding moves the modes around each other.",
        specs: [
          ["Encoding", "Non-local, two or more modes"],
          ["Ising anyons", "Non-Abelian braiding"],
          ["Status", "Experimental signatures, not yet braided qubits"],
        ],
      },
      {
        id: "braid",
        label: "Braiding paths",
        tag: "Operation",
        title: "Braiding worldlines",
        desc: "Logical gates would come from exchanging the positions of Majorana modes in space-time. The braid only depends on the topology of the path, so small control errors should not change the gate.",
        specs: [
          ["Gate type", "Braiding (topologically protected)"],
          ["Ideal", "Fault tolerance by topology"],
          ["Reality", "Control still needs error correction"],
        ],
      },
    ],
    action: { kind: "pulse", on: "Braid modes" },
  },
  {
    id: "bosonicCat",
    cat: "qubits",
    tab: "Bosonic / cat",
    title: "Bosonic Cat Qubit in a 3D Cavity",
    blurb:
      "Instead of a two-level system, the qubit lives in an infinite-dimensional microwave cavity. A cat state — a superposition of two opposite-phase oscillations — can be stabilized so bit flips are strongly suppressed.",
    parts: [
      {
        id: "cavity",
        label: "3D cavity",
        tag: "Bosonic mode",
        title: "3D superconducting microwave cavity",
        desc: "A machined copper or aluminium cavity acts as a high-Q harmonic oscillator. Its microwave photon-number states form an infinite ladder in which a bosonic logical qubit can be stored redundantly.",
        specs: [
          ["Element", "3D re-entrant or rectangular cavity"],
          ["Quality factor", "Q ≈ 10⁷–10⁸"],
          ["Encoding", "Oscillator photon states"],
          ["Material", "High-purity Al / Nb"],
        ],
      },
      {
        id: "cat",
        label: "Cat state",
        tag: "Logical qubit",
        title: "Cat state |α⟩ ± |−α⟩",
        desc: "Two coherent states with opposite phase are superposed. With two-photon drive and dissipation the cavity is stabilized in this manifold: phase flips between |α⟩ and |−α⟩ are exponentially suppressed, while bit flips become the dominant error.",
        specs: [
          ["States", "Coherent states |±α⟩"],
          ["Stabilization", "Two-photon drive + dissipation"],
          ["Bias", "Noise bias η = Γ_bit/Γ_phase ≫ 1"],
          ["Mean photon number", "|α|² ≈ 2–8"],
        ],
      },
      {
        id: "ancilla",
        label: "Ancilla transmon",
        tag: "Control",
        title: "Ancilla transmon & coupling",
        desc: "A nonlinear transmon coupled to the cavity provides the nonlinearity needed to stabilize the cat manifold and to perform logical gates and readout, while the cavity itself stays harmonic.",
        specs: [
          ["Coupling", "Dispersive transmon–cavity"],
          ["Role", "Two-photon stabilization + gates"],
          ["Readout", "Cavity transmission / transmon"],
        ],
      },
      {
        id: "drive",
        label: "Drive line",
        tag: "Input",
        title: "Microwave drive line",
        desc: "A coax line injects the pump tones that stabilize the cat state and the pulses that perform logical operations. Engineered dissipation turns the drive into a continuous correction mechanism.",
        specs: [
          ["Signal", "Microwaves ~ 5–8 GHz"],
          ["Tones", "Two-photon pump + readout"],
          ["Element", "Coax pin coupled to cavity"],
        ],
      },
    ],
    action: { kind: "pulse", on: "Squeeze / stabilize cat" },
  },
  {
    id: "interconnect",
    cat: "machine",
    tab: "Chip interconnects",
    title: "Modular Multi-Chip Interconnect",
    blurb:
      "Scaling past one chip means wiring quantum processors together. Two QPU chiplets sit on a shared interposer, linked by a quantum bus that carries states — or entanglement — from one chip to the other.",
    parts: [
      {
        id: "modules",
        label: "QPU chiplets",
        tag: "Modules",
        title: "Two QPU chiplets",
        desc: "Each chiplet is a complete quantum processor — its own qubit die on a carrier with control and readout wiring. Modular designs keep individual dies small and replaceable while scaling qubit count across modules.",
        specs: [
          ["Module size", "One qubit die + carrier each"],
          ["Yield", "Small dies are easier to fabricate"],
          ["Thermal load", "Wiring and heat per module is the limit"],
        ],
      },
      {
        id: "bus",
        label: "Quantum interconnect",
        tag: "Quantum bus",
        title: "Quantum interconnect & transducer",
        desc: "A microwave waveguide, superconducting coax, or optical fibre links the two modules. A transducer converts the quantum state between different carriers (e.g. microwave ↔ optical) with high fidelity and low added noise.",
        specs: [
          ["Carriers", "Microwave, optical, or acoustic"],
          ["Transducer", "Microwave ↔ optical (research)"],
          ["Goal", "Entanglement fidelity > 99%"],
          ["Reach", "Chip-to-chip → rack-to-rack → quantum LAN"],
        ],
      },
      {
        id: "board",
        label: "Interposer board",
        tag: "Carrier",
        title: "Shared interposer / carrier",
        desc: "A common carrier mechanically holds both modules and routes the classical control lines and bias wiring. It also provides the thermal anchor to the mixing chamber.",
        specs: [
          ["Material", "Copper / low-loss laminate"],
          ["Routes", "DC bias, flux, readout, microwave"],
          ["Thermal", "Bolt-down to cold plate"],
        ],
      },
      {
        id: "links",
        label: "Classical links",
        tag: "Control",
        title: "Classical control & feed-forward",
        desc: "Coax lines bring pulses to each module and carry measurement results to room temperature. In modular systems, classical feed-forward lets one module react to another module's measurement outcome.",
        specs: [
          ["Lines", "Drive, flux, readout per module"],
          ["Feed-forward", "Real-time classical signalling"],
          ["Latency", "Nanoseconds–microseconds"],
        ],
      },
    ],
    action: { kind: "pulse", on: "Send quantum state" },
  },
  {
    id: "knitting",
    cat: "machine",
    tab: "Circuit knitting",
    title: "Circuit Knitting (Circuit Cutting)",
    blurb:
      "A circuit too big for one device is cut into smaller subcircuits. Each piece runs separately and classical communication stitches the results back together — trading sampling overhead for the ability to scale.",
    parts: [
      {
        id: "subcircuits",
        label: "Subcircuits A & B",
        tag: "Pieces",
        title: "Subcircuits A and B",
        desc: "The original circuit is partitioned into subcircuits that each fit on one QPU or simulator. Every subcircuit is executed independently, many times, with different settings for the cut edges.",
        specs: [
          ["Partition", "Graph-based / greedy / simulated annealing"],
          ["Runnable on", "Smaller QPUs or multiple QPUs in parallel"],
          ["Goal", "Minimise number of cuts & sampling cost"],
        ],
      },
      {
        id: "cut",
        label: "The cut",
        tag: "Partition",
        title: "Cutting wires (and gates)",
        desc: "A cut severs a wire or two-qubit gate between qubits in different subcircuits. Each cut wire is replaced by a sum over measurement-and-prepare settings; each cut two-qubit gate needs a basis of local operations on both sides.",
        specs: [
          ["Wire cut", "Measure on one side, prepare on the other"],
          ["Gate cut", "Decompose gate into local operator basis"],
          ["Cost", "Sampling overhead grows exponentially with cuts"],
          ["Cuts", "At most 4 cuts feasible (2·4ᵏ terms)"],
        ],
      },
      {
        id: "links",
        label: "Classical stitching",
        tag: "Reconstruction",
        title: "Classical communication & stitching",
        desc: "Each subcircuit returns probability estimates for its setting; a classical post-processing step combines them with weights to reconstruct the output of the full circuit. This is the classical counterpart of the quantum links.",
        specs: [
          ["Per cut", "~ 8× sampling overhead (quasi-probability)"],
          ["Post-processing", "Weighted sum of subcircuit results"],
          ["Communication", "Classical — no quantum link required"],
        ],
      },
    ],
    action: { kind: "pulse", on: "Send samples & stitch" },
  },
  {
    id: "noise",
    cat: "errors",
    tab: "Noise characterization",
    title: "Noise Characterization & Benchmarking",
    blurb:
      "Before errors can be corrected they must be measured. Randomized benchmarking, coherence of the qubit, and gate-set tomography turn noisy behaviour into numbers a control stack can use.",
    parts: [
      {
        id: "bars",
        label: "Benchmark dataset",
        tag: "Data",
        title: "Randomized benchmarking decay",
        desc: "Sequences of random Clifford gates of increasing length are run; the probability of survival decays exponentially with a rate set by the average error per gate. The error bars show the noisy sample estimates.",
        specs: [
          ["Sequence length", "1 → hundreds of Cliffords"],
          ["Extracted", "Average error per Clifford r"],
          ["Median 2-qubit fidelity", "Common headline metric"],
          ["Limits", "RB gives average, not worst-case, error"],
        ],
      },
      {
        id: "curve",
        label: "Decay fit",
        tag: "Model",
        title: "Exponential decay fit",
        desc: "The measured points are fit to p(m) = A·p^m + B. The decay constant p yields the error per Clifford; comparing to the asymptotic noise floor separates coherent errors from stochastic noise.",
        specs: [
          ["Model", "A·p^m + B"],
          ["Output", "Error per Clifford = (1 − p)(d − 1)/d"],
          ["Assumption", "Gate-independent, time-independent noise"],
        ],
      },
      {
        id: "axes",
        label: "Sequence axis",
        tag: "Experiment",
        title: "Sequence length & settings",
        desc: "The depth axis is the number of gates in the random sequence; the second axis holds repeat configurations or interface settings for benchmarking different operations. Ticks mark a logarithmic-style spread of depths.",
        specs: [
          ["X axis", "Number of random Clifford gates"],
          ["Z axis", "Settings / configurations"],
          ["Noise type", "Pure dephasing T₂* drifts"],
        ],
      },
      {
        id: "noise",
        label: "Noise sources",
        tag: "Diagnosis",
        title: "Noise sources: what to fix",
        desc: "Correlated errors, crosstalk, leakage to higher levels, TLS defects and drift all appear in the data. Tools like gate-set tomography and cycle benchmarking reconstruct the full error process so control can be recalibrated.",
        specs: [
          ["Coherence", "T₁ energy relaxation, T₂ dephasing"],
          ["Crosstalk", "Control of one qubit perturbs another"],
          ["Leakage", "State escapes the computational subspace"],
          ["Drift", "Recalibrate between runs"],
        ],
      },
    ],
    action: { kind: "pulse", on: "Fire echo / refocus pulse" },
  },
  {
    id: "surfaceCode",
    cat: "errors",
    tab: "Surface code & QEC",
    title: "Surface Code: Syndrome Extraction & Correction",
    blurb:
      "Nine data qubits and four ancilla qubits form a distance-3 surface code. Inject a bit-flip error and watch the neighbouring Z stabilizers light up, reveal the syndrome, and trigger a correction.",
    parts: [
      {
        id: "data",
        label: "Data qubits",
        tag: "Logical state",
        title: "Data qubits (d = 3)",
        desc: "Nine data qubits arranged on a 3×3 grid store the logical qubit together. A single X or Z error on any one of them can be detected and corrected without ever measuring the encoded quantum state itself.",
        specs: [
          ["Count", "9 data qubits (d = 3)"],
          ["Encodes", "1 logical qubit"],
          ["Correctable errors", "1 arbitrary error (distance 3)"],
          ["Error types", "Bit flip X, phase flip Z"],
        ],
      },
      {
        id: "ancilla",
        label: "Ancilla qubits",
        tag: "Syndrome",
        title: "Ancilla / measure qubits",
        desc: "Four ancilla qubits sit in the plaquettes between data qubits. Each is entangled with its four data neighbours and measured to extract one stabilizer parity — the syndrome — without collapsing the logical state.",
        specs: [
          ["Count", "4 measure qubits"],
          ["Role", "Syndrome extraction (parity)"],
          ["Cycle", "Entangle → measure → reset"],
        ],
      },
      {
        id: "xstab",
        label: "X stabilizers",
        tag: "Phase-flip checks",
        title: "X-type stabilizers",
        desc: "Plaquettes measuring the product of X operators on their four data qubits detect Z (phase-flip) errors on the boundaries between them.",
        specs: [
          ["Operator", "X⊗X⊗X⊗X on a plaquette"],
          ["Detects", "Z phase-flip errors"],
          ["Outcome", "Commuting parities = syndrome"],
        ],
      },
      {
        id: "zstab",
        label: "Z stabilizers",
        tag: "Bit-flip checks",
        title: "Z-type stabilizers",
        desc: "Plaquettes measuring the product of Z operators detect X (bit-flip) errors. When an X error hits a data qubit, the two adjacent Z plaquettes both flip to −1 — the syndrome that reveals the error.",
        specs: [
          ["Operator", "Z⊗Z⊗Z⊗Z on a plaquette"],
          ["Detects", "X bit-flip errors"],
          ["Correction", "Decoder matches syndromes → apply X"],
        ],
      },
    ],
    action: { kind: "pulse", on: "Inject / correct X error" },
  },
];

export const STATION_BY_ID: Record<StationId, StationMeta> = Object.fromEntries(
  STATIONS.map((s) => [s.id, s]),
) as Record<StationId, StationMeta>;

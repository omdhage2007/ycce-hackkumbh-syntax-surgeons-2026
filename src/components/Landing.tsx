import {
  Activity, ArrowRight, BarChart3, BrainCircuit, Compass, Dna,
  FlaskConical, HeartPulse, Layers, ShieldCheck, Sparkles, Zap,
} from "lucide-react";
import CellScene from "./CellScene";
import type { TimePoint } from "../lib/simulation";

const HERO_POINT: TimePoint = { hour: 12, activation: 55, cytokines: 38, ros: 23, atp: 84, health: 96 };

const STATS = [
  { value: "10", label: "active-learning rounds" },
  { value: "20", label: "genes selected per round" },
  { value: "2", label: "swappable oracles (K562 / RPE1)" },
  { value: "3D", label: "Explore macrophage sandbox" },
];

const STEPS = [
  {
    icon: Dna,
    title: "Select a cell oracle",
    text: "Swap live between K562 and RPE1 CRISPRi perturbation oracles to inspect how active learning behaves across cell states.",
  },
  {
    icon: Layers,
    title: "Triage 20 genes per round",
    text: "Review every selected perturbation and why it was chosen, surface uncertainty hotspots, and track the 10-round learning curve.",
  },
  {
    icon: Compass,
    title: "Inspect shifts & explore",
    text: "Examine top predicted downstream gene shifts per perturbation, or open the secondary Explore Lab for 3D macrophage dynamics.",
  },
];

const MODULES = [
  {
    icon: Activity,
    name: "10-round learning curve",
    text: "Compares active-learning perturbation triage against Random and Linear baselines across 200 cumulative genes.",
    tag: "Active learning",
  },
  {
    icon: Sparkles,
    name: "Uncertainty hotspots",
    text: "Flags perturbations with high epistemic uncertainty and ensemble spread so biologists can inspect ambiguous biology first.",
    tag: "Triage priority",
  },
  {
    icon: BarChart3,
    name: "Top gene shifts",
    text: "Displays the largest predicted up- and down-regulated downstream target shifts for any selected CRISPRi perturbation.",
    tag: "Perturbation readout",
  },
  {
    icon: FlaskConical,
    name: "3D Explore sandbox",
    text: "Our interactive 3D macrophage stimulus simulator remains available as a secondary Explore page for mechanistic dynamics.",
    tag: "Secondary Explore",
  },
];

const FEATURES = [
  {
    icon: Dna,
    title: "Biologist Triage UI",
    text: "Built for CRISPRi active-learning workflows: batch tables (20 genes/round), acquisition rationale, hotspots, and gene shifts.",
  },
  {
    icon: Layers,
    title: "Live K562 / RPE1 oracle swap",
    text: "Switch cell-line oracles in one click to test cross-context behaviour live on stage.",
  },
  {
    icon: BrainCircuit,
    title: "Results JSON + sample fixture",
    text: "Reads structured results JSON directly and clearly labels sample fixture values whenever model outputs are pending.",
  },
  {
    icon: Zap,
    title: "Offline-safe demo",
    text: "Runs cleanly in the browser without backend or network dependencies so live demos never stall.",
  },
  {
    icon: Compass,
    title: "Explore Lab preserved",
    text: "The 3D human macrophage stimulus lab and analytics views remain accessible as a secondary Explore sandbox.",
  },
  {
    icon: ShieldCheck,
    title: "Honest by design",
    text: "Every sample fixture is explicitly badged Sample; educational & research prototype only, never clinical predictions.",
  },
];

export default function Landing({ onLogin, onScience }: { onLogin: () => void; onScience: () => void }) {
  return (
    <div className="bg-[#f7f8f5] text-zinc-900">
      {/* Hero — minimal, light, MED-01 flight-simulator framing */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_30%,rgba(20,184,166,0.16),transparent_50%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-5 pt-16 pb-12 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-700/25 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">
              <HeartPulse className="size-3.5" /> MED-01 · A Flight Simulator for Living Cells
            </span>
            <h1 className="mt-6 font-serif text-4xl leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl lg:leading-[1.02]">
              Triage virtual perturbations<br className="hidden sm:inline" />
              <span className="text-teal-700 italic">before the bench does.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-600">
              CellScope is an interactive flight simulator for living cells. Guide 10-round CRISPRi
              active learning across swappable K562 and RPE1 cell oracles, inspect uncertainty
              hotspots and top gene shifts, or step into the secondary 3D Explore Lab.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={onLogin} aria-label="Open Triage UI and sign in" className="inline-flex items-center gap-2 rounded-full bg-zinc-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800">
                Open Triage UI <ArrowRight className="size-4" />
              </button>
              <button onClick={onScience} aria-label="Read about the science behind CellScope" className="inline-flex items-center gap-2 rounded-full border border-zinc-300 bg-white px-6 py-3 text-sm font-semibold text-zinc-900 transition hover:border-zinc-400">
                The science
              </button>
            </div>
            <dl className="mt-12 grid grid-cols-2 gap-6 border-t border-zinc-200 pt-7 sm:grid-cols-4">
              {STATS.map((s) => (
                <div key={s.label}>
                  <dd className="font-serif text-3xl">{s.value}</dd>
                  <dd className="mt-1 text-xs leading-snug text-zinc-500">{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="relative h-[400px] overflow-hidden rounded-[2rem] bg-[#07110f] shadow-[0_40px_90px_-40px_rgba(7,30,25,0.55)] sm:h-[500px]">
            <CellScene point={HERO_POINT} running />
            <div className="absolute right-4 bottom-4 rounded-2xl border border-white/10 bg-black/45 px-4 py-3 text-zinc-100 backdrop-blur">
              <p className="text-[11px] tracking-wide text-zinc-400 uppercase">Virtual cell · MED-01</p>
              <p className="mt-1 text-sm"><span className="font-semibold text-teal-300">Triage UI</span> <span className="text-zinc-400">· K562 / RPE1 · 3D Explore</span></p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-5 py-16">
        <p className="text-xs font-semibold tracking-[0.18em] text-teal-700 uppercase">How it works</p>
        <h2 className="mt-2 max-w-2xl font-serif text-4xl tracking-tight">From oracle selection to perturbation triage</h2>
        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <article key={s.title} className="rounded-3xl border border-zinc-200 bg-white p-7">
              <div className="flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-2xl bg-teal-50 text-teal-700"><s.icon className="size-5" /></span>
                <span className="font-serif text-lg text-zinc-300">0{i + 1}</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">{s.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Workspace modules */}
      <section className="border-y border-zinc-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-16">
          <p className="text-xs font-semibold tracking-[0.18em] text-teal-700 uppercase">Flight simulator workspace</p>
          <h2 className="mt-2 max-w-2xl font-serif text-4xl tracking-tight">Built for CRISPRi active-learning triage</h2>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {MODULES.map((s) => (
              <article key={s.name} className="rounded-3xl border border-zinc-200 bg-[#fbfcfa] p-7 transition hover:border-teal-600/50">
                <s.icon className="size-6 text-teal-700" />
                <h3 className="mt-4 font-semibold">{s.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">{s.text}</p>
                <span className="mt-4 inline-block rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-medium text-teal-800">{s.tag}</span>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-7xl px-5 py-16">
        <p className="text-xs font-semibold tracking-[0.18em] text-teal-700 uppercase">Platform</p>
        <h2 className="mt-2 max-w-2xl font-serif text-4xl tracking-tight">Triage dashboard, oracle switcher and Explore sandbox</h2>
        <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <article key={f.title} className="rounded-3xl border border-zinc-200 bg-white p-7">
              <f.icon className="size-5 text-teal-700" />
              <h3 className="mt-3 font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">{f.text}</p>
            </article>
          ))}
        </div>

        <div className="mt-14 rounded-[2rem] bg-[#07110f] p-10 text-center text-zinc-100">
          <h2 className="font-serif text-3xl tracking-tight">Ready to run the cell flight simulator?</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-zinc-400">
            Sign in with the demo account to open the CRISPRi Biologist Triage UI, swap between
            K562 and RPE1 oracles, or visit the secondary 3D Explore Lab.
          </p>
          <button onClick={onLogin} aria-label="Sign in to Triage UI" className="mt-7 inline-flex items-center gap-2 rounded-full bg-teal-400 px-6 py-3 text-sm font-semibold text-teal-950 transition hover:bg-teal-300">
            Sign in to Triage UI <ArrowRight className="size-4" />
          </button>
        </div>
      </section>

      <footer className="border-t border-zinc-200 px-5 py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
          <span className="font-semibold text-zinc-800">CellScope</span>
          <span>Syntax Surgeons · HackKumbh 2026 · MED-01 The Virtual Cell</span>
          <span>Educational &amp; research-prototyping simulator — not clinical advice.</span>
        </div>
      </footer>
    </div>
  );
}

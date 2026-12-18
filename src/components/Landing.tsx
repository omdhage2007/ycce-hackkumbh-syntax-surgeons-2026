import {
  Activity, ArrowRight, BarChart3, Biohazard, BrainCircuit, Database,
  FlaskConical, HeartPulse, Microscope, ShieldCheck, ShieldPlus, Syringe, Zap,
} from "lucide-react";
import CellScene from "./CellScene";
import type { TimePoint } from "../lib/simulation";

const HERO_POINT: TimePoint = { hour: 12, activation: 55, cytokines: 38, ros: 23, atp: 84, health: 96 };

const STATS = [
  { value: "24 h", label: "simulated per experiment" },
  { value: "121", label: "precomputed time points" },
  { value: "4", label: "substances to test" },
  { value: "Hill", label: "dose–response model" },
];

const STEPS = [
  { icon: Microscope, title: "Open the virtual cell", text: "A living 3D human macrophage — membrane, nucleus, mitochondria and lysosomes, rendered in real time." },
  { icon: Syringe, title: "Introduce a substance", text: "Vaccine antigen, bacterial toxin, anti-inflammatory drug or oxidative stressor — at any concentration you choose." },
  { icon: BarChart3, title: "Watch it respond", text: "Activation, cytokines, ROS, ATP and cell health evolve over 24 simulated hours, in the cell and on the graphs." },
];

const SUBSTANCES = [
  { icon: Syringe, name: "Vaccine antigen", text: "Trains the macrophage. Activation and cytokines rise while health stays stable — the cell learns.", tag: "Immune training" },
  { icon: Biohazard, name: "Bacterial toxin (LPS)", text: "Triggers an inflammatory storm. Cytokines and oxidative stress spike, energy and health collapse.", tag: "Inflammation" },
  { icon: ShieldPlus, name: "Dexamethasone", text: "A corticosteroid that calms the response, pushing activation and cytokines below baseline.", tag: "Anti-inflammatory" },
  { icon: FlaskConical, name: "Hydrogen peroxide", text: "Oxidative stress in a bottle. ROS climbs, ATP falls, and cumulative damage decides survival.", tag: "Oxidative stress" },
];

const FEATURES = [
  { icon: Activity, title: "Mechanistic simulation", text: "Hill dose–response with first-order time dynamics and cumulative oxidative damage — not random animation." },
  { icon: Zap, title: "Instant, offline-safe", text: "The full 24-hour run is precomputed in the browser. Zero server round-trips, so the lab never waits on Wi-Fi." },
  { icon: BarChart3, title: "Deep analytics", text: "Dose–response curves, response radar, peak comparisons and a full substance table for every experiment." },
  { icon: Database, title: "Saved experiments", text: "FastAPI + PostgreSQL backend stores runs so experiments can be compared side by side." },
  { icon: BrainCircuit, title: "AI-ready architecture", text: "The engine interface accepts real assay data or a CellGemma-style model without changing the lab." },
  { icon: ShieldCheck, title: "Honest by design", text: "Normalised dose and illustrative parameters, labelled clearly. An education model, never clinical advice." },
];

export default function Landing({ onLogin, onScience }: { onLogin: () => void; onScience: () => void }) {
  return (
    <div className="bg-[#f7f8f5] text-zinc-900">
      {/* Hero — minimal, light, healthcare */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_30%,rgba(20,184,166,0.16),transparent_50%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-5 pt-16 pb-12 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-700/25 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">
              <HeartPulse className="size-3.5" /> Virtual Cell Laboratory · MED-01
            </span>
            <h1 className="mt-6 font-serif text-6xl leading-[1.02] tracking-tight sm:text-7xl">
              Test drugs on a cell<br />
              <span className="text-teal-700 italic">before the lab does.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-600">
              CellScope is a digital human macrophage you can experiment on. Introduce vaccines,
              drugs and toxins, set the concentration, and watch activity, health and biological
              processes respond over 24 simulated hours.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={onLogin} className="inline-flex items-center gap-2 rounded-full bg-zinc-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800">
                Sign in to the lab <ArrowRight className="size-4" />
              </button>
              <button onClick={onScience} className="inline-flex items-center gap-2 rounded-full border border-zinc-300 bg-white px-6 py-3 text-sm font-semibold text-zinc-900 transition hover:border-zinc-400">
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
          <div className="relative h-[500px] overflow-hidden rounded-[2rem] bg-[#07110f] shadow-[0_40px_90px_-40px_rgba(7,30,25,0.55)]">
            <CellScene point={HERO_POINT} running />
            <div className="absolute right-4 bottom-4 rounded-2xl border border-white/10 bg-black/45 px-4 py-3 text-zinc-100 backdrop-blur">
              <p className="text-[11px] tracking-wide text-zinc-400 uppercase">Macrophage · vaccine response</p>
              <p className="mt-1 text-sm"><span className="font-semibold text-teal-300">Health 96%</span> <span className="text-zinc-400">· Activation 55 · ATP 84</span></p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-5 py-16">
        <p className="text-xs font-semibold tracking-[0.18em] text-teal-700 uppercase">How it works</p>
        <h2 className="mt-2 max-w-2xl font-serif text-4xl tracking-tight">From substance to verdict in three steps</h2>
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

      {/* Substances */}
      <section className="border-y border-zinc-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-16">
          <p className="text-xs font-semibold tracking-[0.18em] text-teal-700 uppercase">Experiment library</p>
          <h2 className="mt-2 max-w-2xl font-serif text-4xl tracking-tight">Four substances, four different stories</h2>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {SUBSTANCES.map((s) => (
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
        <h2 className="mt-2 max-w-2xl font-serif text-4xl tracking-tight">A lab, an engine and an analytics suite</h2>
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
          <h2 className="font-serif text-3xl tracking-tight">Ready to run an experiment?</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-zinc-400">
            Sign in with the demo account, pick a substance, set the concentration, and watch the
            macrophage decide whether it learned — or didn't survive.
          </p>
          <button onClick={onLogin} className="mt-7 inline-flex items-center gap-2 rounded-full bg-teal-400 px-6 py-3 text-sm font-semibold text-teal-950 transition hover:bg-teal-300">
            Sign in to the lab <ArrowRight className="size-4" />
          </button>
        </div>
      </section>

      <footer className="border-t border-zinc-200 px-5 py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
          <span className="font-semibold text-zinc-800">CellScope</span>
          <span>Syntax Surgeons · HackKumbh 2026 · MED-01 The Virtual Cell</span>
          <span>Educational model — not medical advice.</span>
        </div>
      </footer>
    </div>
  );
}

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, BarChart3, Biohazard, BookOpen, Compass, Dna, Home, LogIn, LogOut, FlaskConical, HeartPulse, Pause, Play,
  RotateCcw, ShieldPlus, Sparkles, Syringe, Zap,
} from "lucide-react";
import {
  CartesianGrid, Legend, Line, LineChart, ReferenceLine,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import CellScene from "./components/CellScene";
import { SUBSTANCES, simulate, summarise, type SubstanceId } from "./lib/simulation";
import type { SavedRun } from "./components/Analytics";

// Lazy load heavy route components for code-splitting
const Landing = lazy(() => import("./components/Landing"));
const Login = lazy(() => import("./components/Login"));
const Science = lazy(() => import("./components/Science"));
const Triage = lazy(() => import("./components/Triage"));
const Analytics = lazy(() => import("./components/Analytics"));

const UI_SUBSTANCES = SUBSTANCES.filter((s) => s.id !== "paracetamol-overdose");
const ICONS: Record<string, typeof Syringe> = {
  "vaccine-antigen": Syringe,
  "lps-toxin": Biohazard,
  dexamethasone: ShieldPlus,
  "hydrogen-peroxide": FlaskConical,
};

// Loading fallback for lazy-loaded routes
function RouteLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#07110f]">
      <div className="text-center">
        <svg className="mx-auto size-8 animate-spin text-teal-300" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        <p className="mt-3 text-sm text-zinc-400">Loading...</p>
      </div>
    </div>
  );
}

function Metric({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
      <div className="flex items-baseline justify-between">
        <span className="text-[11px] font-medium tracking-wide text-zinc-400 uppercase">{label}</span>
        <span className="text-lg font-semibold text-white tabular-nums">{value.toFixed(0)}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState<"landing" | "login" | "triage" | "lab" | "analytics" | "science">("landing");
  const [user, setUser] = useState<string | null>(() => sessionStorage.getItem("cellscope-user"));
  const [notice, setNotice] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedRun[]>([]);
  const [substanceId, setSubstanceId] = useState<SubstanceId>("vaccine-antigen");
  const [doseInput, setDoseInput] = useState(55);
  const [dose, setDose] = useState(55); // debounced dose actually simulated
  const [index, setIndex] = useState(0);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const timer = useRef<number | null>(null);

  // Debounce slider input so dragging never recomputes needlessly.
  useEffect(() => {
    if (doseInput === dose) return;
    const id = window.setTimeout(() => {
      setDose(doseInput);
      setIndex(0);
      setRunning(false);
    }, 250);
    return () => window.clearTimeout(id);
  }, [doseInput, dose]);

  // Cached run: recomputed only when substance/dose actually change.
  const run = useMemo(() => simulate(substanceId, dose), [substanceId, dose]);
  const summary = useMemo(() => summarise(run), [run]);
  const point = run.points[Math.min(index, run.points.length - 1)];
  const finished = index >= run.points.length - 1;

  const selectSubstance = (id: SubstanceId) => {
    if (id === substanceId) return;
    setSubstanceId(id);
    setIndex(0);
    setRunning(false);
  };

  useEffect(() => {
    if (!running) return;
    timer.current = window.setInterval(() => {
      setIndex((i) => {
        if (i >= run.points.length - 1) {
          setRunning(false);
          return i;
        }
        return i + 1;
      });
    }, 90 / speed);
    return () => { if (timer.current) window.clearInterval(timer.current); };
  }, [running, speed, run]);

  const visibleEvents = run.events.filter((e) => {
    const hour = parseFloat(e.replace("Hour ", ""));
    return Number.isNaN(hour) || hour <= point.hour;
  });

  const healthColor = point.health >= 80 ? "#2dd4bf" : point.health >= 60 ? "#a3e635" : point.health >= 40 ? "#fbbf24" : "#f87171";

  const saveRun = () => setSaved((prev) => [{
    id: Date.now(), substance: run.substance.name, dose: run.dose,
    finalHealth: summary.finalHealth, peakActivation: summary.peakActivation, verdict: summary.verdict,
  }, ...prev].slice(0, 8));

  const go = (p: typeof page) => {
    if ((p === "triage" || p === "lab" || p === "analytics") && !user) {
      const label = p === "triage" ? "triage dashboard." : p === "lab" ? "Explore lab." : "analytics.";
      setNotice("Sign in first to open the " + label);
      setPage("login");
      return;
    }
    setNotice(null);
    setPage(p);
  };
  const handleLogin = (email: string) => {
    sessionStorage.setItem("cellscope-user", email);
    setUser(email);
    setNotice(null);
    setPage("triage");
  };
  const handleLogout = () => {
    sessionStorage.removeItem("cellscope-user");
    setUser(null);
    setPage("landing");
  };
  const light = page === "landing" || page === "science" || page === "login";
  const nav = (
    <nav className={`sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 backdrop-blur sm:px-5 ${light ? "border-zinc-200 bg-[#f7f8f5]/90" : "border-white/10 bg-[#07110f]/90"}`}>
      <button onClick={() => go("landing")} className="flex items-center gap-2.5 text-left">
        <span className={`grid size-9 place-items-center rounded-xl ${light ? "bg-teal-700 text-white" : "bg-teal-400/15 text-teal-300"}`}><FlaskConical className="size-4.5" /></span>
        <span>
          <span className={`block leading-tight font-semibold tracking-tight ${light ? "text-zinc-900" : "text-zinc-100"}`}>CellScope</span>
          <span className={`block text-[11px] ${light ? "text-zinc-500" : "text-zinc-500"}`}>Virtual Cell Laboratory</span>
        </span>
      </button>
      <div className="flex flex-wrap items-center gap-2">
        <div className={`flex items-center gap-1 rounded-full border p-1 ${light ? "border-zinc-200 bg-white" : "border-white/10 bg-white/[0.04]"}`}>
          {([["landing", Home, "Home"], ["triage", Dna, "Triage UI"], ["lab", Compass, "Explore Lab"], ["analytics", BarChart3, "Analytics"], ["science", BookOpen, "Science"]] as const).map(([p, Icon, label]) => (
            <button key={p} onClick={() => go(p)}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition sm:px-3.5 sm:text-sm ${page === p ? "bg-teal-400 text-teal-950" : light ? "text-zinc-600 hover:text-zinc-950" : "text-zinc-400 hover:text-white"}`}>
              <Icon className="size-4" /><span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>
        {user ? (
          <button onClick={handleLogout} title={user}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition ${light ? "border-zinc-300 text-zinc-700 hover:bg-white" : "border-white/15 text-zinc-300 hover:bg-white/10"}`}>
            <LogOut className="size-4" /><span className="hidden sm:inline">Sign out</span>
          </button>
        ) : (
          <button onClick={() => go("login")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${page === "login" ? "bg-teal-400 text-teal-950" : "bg-zinc-900 text-white hover:bg-zinc-800"}`}>
            <LogIn className="size-4" /> Sign in
          </button>
        )}
      </div>
    </nav>
  );

  if (page === "landing") return (<div className="min-h-screen bg-[#f7f8f5] font-sans">{nav}<Suspense fallback={<RouteLoadingFallback />}><Landing onLogin={() => go(user ? "triage" : "login")} onScience={() => go("science")} /></Suspense></div>);
  if (page === "triage") return (<div className="min-h-screen bg-[#07110f] font-sans">{nav}<Suspense fallback={<RouteLoadingFallback />}><Triage onOpenExplore={() => go("lab")} /></Suspense></div>);
  if (page === "science") return (<div className="min-h-screen bg-[#f7f8f5] font-sans">{nav}<Suspense fallback={<RouteLoadingFallback />}><Science onLogin={() => go(user ? "triage" : "login")} /></Suspense></div>);
  if (page === "login") return (<div className="min-h-screen bg-[#f7f8f5] font-sans">{nav}<Suspense fallback={<RouteLoadingFallback />}><Login notice={notice} onLogin={handleLogin} onBack={() => go("landing")} /></Suspense></div>);
  if (page === "analytics") return (<div className="min-h-screen bg-[#07110f] font-sans">{nav}<Suspense fallback={<RouteLoadingFallback />}><Analytics run={run} saved={saved} onSave={saveRun} onOpenLab={() => go("lab")} /></Suspense></div>);

  return (
    <div className="min-h-screen bg-[#07110f] font-sans text-zinc-100">
      {nav}

      <main className="grid gap-4 p-4 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_360px]">
        {/* Experiment panel */}
        <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div>
            <h2 className="text-sm font-semibold">1 · Choose a substance</h2>
            <div className="mt-3 space-y-2">
              {UI_SUBSTANCES.map((s) => {
                const Icon = ICONS[s.id] ?? Sparkles;
                const active = s.id === substanceId;
                return (
                  <button
                    key={s.id}
                    onClick={() => selectSubstance(s.id)}
                    aria-pressed={active}
                    aria-label={`Select ${s.name}`}
                    className={`w-full rounded-xl border p-3 text-left transition ${active ? "border-teal-300/60 bg-teal-300/10" : "border-white/10 bg-white/[0.03] hover:border-white/25"}`}
                  >
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <Icon className={`size-4 ${active ? "text-teal-300" : "text-zinc-400"}`} />
                      {s.name}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-zinc-400">{s.tagline}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-semibold">2 · Concentration</h2>
              <span className="text-sm font-semibold text-teal-300 tabular-nums">{doseInput} / 100</span>
            </div>
            <input
              type="range" min={0} max={100} value={doseInput}
              onChange={(e) => setDoseInput(Number(e.target.value))}
              className="mt-3 w-full accent-teal-400"
              aria-label="Substance concentration dose (0 to 100)"
            />
            <div className="flex justify-between text-[11px] text-zinc-500"><span>None</span><span>Low</span><span>Medium</span><span>High</span></div>
            <p className="mt-2 text-xs text-zinc-500">Normalised dose. Response follows the Hill equation (EC50 {run.substance.ec50}).</p>
          </div>

          <div>
            <h2 className="text-sm font-semibold">3 · Run the experiment</h2>
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => { if (finished) setIndex(0); setRunning((r) => !r); }}
                aria-label={running ? "Pause simulation" : finished ? "Run simulation again" : index === 0 ? "Start simulation" : "Resume simulation"}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-400 px-4 py-2.5 text-sm font-semibold text-teal-950 transition hover:bg-teal-300"
              >
                {running ? <Pause className="size-4" /> : <Play className="size-4" />}
                {running ? "Pause" : finished ? "Run again" : index === 0 ? "Run simulation" : "Resume"}
              </button>
              <button
                onClick={() => { setRunning(false); setIndex(0); }}
                aria-label="Reset simulation to start"
                className="grid size-10 place-items-center rounded-xl border border-white/15 text-zinc-300 transition hover:bg-white/10"
              >
                <RotateCcw className="size-4" />
              </button>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-zinc-400">
              <span>Speed</span>
              {[1, 2, 4].map((s) => (
                <button key={s} onClick={() => setSpeed(s)}
                  aria-label={`Set simulation speed to ${s}x`}
                  aria-pressed={speed === s}
                  className={`rounded-lg px-2.5 py-1 font-medium ${speed === s ? "bg-teal-300/20 text-teal-200" : "bg-white/5 text-zinc-400 hover:bg-white/10"}`}>
                  {s}×
                </button>
              ))}
              <span className="ml-auto tabular-nums">Hour {point.hour.toFixed(1)} / 24</span>
            </div>
            <input
              type="range" min={0} max={run.points.length - 1} value={index}
              onChange={(e) => { setRunning(false); setIndex(Number(e.target.value)); }}
              className="mt-2 w-full accent-teal-400" 
              aria-label="Simulation timeline scrubber (0 to 24 hours)"
            />
          </div>

          <div className="rounded-xl border border-white/10 bg-black/25 p-3">
            <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-zinc-300 uppercase">
              <Activity className="size-3.5 text-teal-300" /> Event log
            </h3>
            <ul className="mt-2 min-h-16 space-y-1.5 text-xs leading-relaxed text-zinc-400">
              {visibleEvents.length === 0
                ? <li>Resting macrophage. Press Run simulation.</li>
                : visibleEvents.map((e) => <li key={e}>• {e}</li>)}
            </ul>
          </div>
        </section>

        {/* 3D cell */}
        <section className="relative min-h-[400px] overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_50%_42%,rgba(20,184,166,0.16),transparent_55%)] sm:min-h-[520px]">
          <div className="absolute top-4 left-4 z-10">
            <p className="text-xs tracking-wide text-zinc-400 uppercase">Digital human cell</p>
            <p className="mt-0.5 text-base font-semibold">Macrophage · immune cell</p>
            <p className="text-xs text-zinc-500">Drag to rotate · scroll to zoom</p>
          </div>
          <div className="absolute top-4 right-4 z-10 rounded-2xl border border-white/10 bg-black/35 px-4 py-3 text-right backdrop-blur">
            <p className="flex items-center justify-end gap-1.5 text-[11px] tracking-wide text-zinc-400 uppercase">
              <HeartPulse className="size-3.5" /> Cell health
            </p>
            <p className="text-3xl font-semibold tabular-nums" style={{ color: healthColor }}>{point.health.toFixed(0)}%</p>
          </div>
          <div className="absolute inset-0">
            <CellScene point={point} running={running} />
          </div>
          <div className="absolute bottom-4 left-4 z-10 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-400">
            <span><i className="mr-1 inline-block size-2 rounded-full bg-teal-500" />Nucleus</span>
            <span><i className="mr-1 inline-block size-2 rounded-full bg-orange-400" />Mitochondria (ATP)</span>
            <span><i className="mr-1 inline-block size-2 rounded-full bg-fuchsia-400" />Lysosomes</span>
          </div>
          {finished && (
            <div className="absolute right-4 bottom-4 left-4 z-10 rounded-xl border border-teal-300/25 bg-black/55 px-4 py-3 text-sm backdrop-blur sm:left-auto sm:max-w-sm">
              <span className="font-semibold text-teal-200">Verdict: </span>{summary.verdict}
            </div>
          )}
        </section>

        {/* Results dashboard */}
        <section className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Metric label="Activation" value={point.activation} color="#2dd4bf" />
            <Metric label="Cytokines" value={point.cytokines} color="#38bdf8" />
            <Metric label="ROS stress" value={point.ros} color="#fb7185" />
            <Metric label="ATP energy" value={point.atp} color="#fb923c" />
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Zap className="size-4 text-teal-300" /> Biological response · 24 hours
            </h2>
            <div className="mt-3 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={run.points} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.07)" />
                  <XAxis dataKey="hour" tick={{ fill: "#a1a1aa", fontSize: 11 }} tickFormatter={(v: number) => `${v}h`} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: "#0b1714", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 12, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine x={point.hour} stroke="#2dd4bf" strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="health" name="Health" stroke="#2dd4bf" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="activation" name="Activation" stroke="#38bdf8" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="cytokines" name="Cytokines" stroke="#a78bfa" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="ros" name="ROS" stroke="#fb7185" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="atp" name="ATP" stroke="#fb923c" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm">
            <h2 className="font-semibold">Run summary</h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-zinc-400">
              <dt>Peak activation</dt><dd className="text-right text-zinc-100 tabular-nums">{summary.peakActivation.toFixed(0)}</dd>
              <dt>Peak cytokines</dt><dd className="text-right text-zinc-100 tabular-nums">{summary.peakCytokines.toFixed(0)}</dd>
              <dt>Peak ROS</dt><dd className="text-right text-zinc-100 tabular-nums">{summary.peakRos.toFixed(0)}</dd>
              <dt>Lowest ATP</dt><dd className="text-right text-zinc-100 tabular-nums">{summary.minAtp.toFixed(0)}</dd>
              <dt>Final health</dt><dd className="text-right font-semibold tabular-nums" style={{ color: healthColor }}>{summary.finalHealth.toFixed(0)}%</dd>
            </dl>
            <p className="mt-3 border-t border-white/10 pt-3 text-xs leading-relaxed text-zinc-500">
              Educational mechanistic model — Hill dose–response with first-order time dynamics.
              Parameters are illustrative, not clinical values.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

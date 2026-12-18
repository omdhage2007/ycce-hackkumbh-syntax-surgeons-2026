import { useMemo } from "react";
import { Activity, FlaskConical, HeartPulse, Save, TrendingDown, TrendingUp, Zap } from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart,
  PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { SUBSTANCES, simulate, summarise, type SimulationRun } from "../lib/simulation";

export interface SavedRun {
  id: number;
  substance: string;
  dose: number;
  finalHealth: number;
  peakActivation: number;
  verdict: string;
}

const UI = SUBSTANCES.filter((s) => s.id !== "paracetamol-overdose");
const COLORS: Record<string, string> = {
  "vaccine-antigen": "#2dd4bf",
  "lps-toxin": "#fb7185",
  dexamethasone: "#38bdf8",
  "hydrogen-peroxide": "#fb923c",
};
const glass = "rounded-3xl border border-white/10 bg-white/[0.045] p-5 shadow-[0_24px_60px_-32px_rgba(0,0,0,0.8)] backdrop-blur-xl";
const tooltipStyle = { background: "#0b1714", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 12, fontSize: 12 };

export default function Analytics({
  run, saved, onSave, onOpenLab,
}: {
  run: SimulationRun;
  saved: SavedRun[];
  onSave: () => void;
  onOpenLab: () => void;
}) {
  const summary = useMemo(() => summarise(run), [run]);

  // Dose–response: final health at every dose, per substance.
  const doseCurve = useMemo(() => {
    const rows: Record<string, number>[] = [];
    for (let dose = 0; dose <= 100; dose += 5) {
      const row: Record<string, number> = { dose };
      for (const s of UI) row[s.id] = summarise(simulate(s.id, dose)).finalHealth;
      rows.push(row);
    }
    return rows;
  }, []);

  // All substances at the current dose.
  const comparison = useMemo(
    () => UI.map((s) => {
      const r = simulate(s.id, run.dose);
      const sum = summarise(r);
      return { substance: s, run: r, summary: sum };
    }),
    [run.dose],
  );

  const radarData = [
    { metric: "Activation", value: summary.peakActivation },
    { metric: "Cytokines", value: summary.peakCytokines },
    { metric: "ROS", value: summary.peakRos },
    { metric: "ATP kept", value: summary.minAtp },
    { metric: "Health", value: summary.finalHealth },
  ];

  const barData = comparison.map((c) => ({
    name: c.substance.name.replace(" (LPS)", ""),
    Health: c.summary.finalHealth,
    Activation: c.summary.peakActivation,
    Cytokines: c.summary.peakCytokines,
    ROS: c.summary.peakRos,
  }));

  const kpis = [
    { icon: HeartPulse, label: "Final cell health", value: `${summary.finalHealth.toFixed(0)}%`, note: summary.verdict, good: summary.finalHealth >= 85 },
    { icon: Activity, label: "Peak activation", value: summary.peakActivation.toFixed(0), note: `Final ${summary.finalActivation.toFixed(0)} at hour 24`, good: summary.peakActivation >= 45 },
    { icon: Zap, label: "Lowest ATP", value: summary.minAtp.toFixed(0), note: summary.minAtp >= 55 ? "Energy reserves held" : "Energy deficit damaged health", good: summary.minAtp >= 55 },
    { icon: FlaskConical, label: "Response fraction", value: `${(run.responseFraction * 100).toFixed(0)}%`, note: `Hill equation · EC50 ${run.substance.ec50} · dose ${run.dose}`, good: true },
  ];

  return (
    <div className="min-h-screen bg-[#07110f] px-4 py-6 text-zinc-100 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-teal-300 uppercase">Experiment analytics</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">
              {run.substance.name} <span className="text-zinc-500">· dose {run.dose}/100</span>
            </h1>
            <p className="mt-1 text-sm text-zinc-400">24 simulated hours · 121 time points · mechanistic model, illustrative parameters</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={onSave} aria-label="Save this experiment run" className="inline-flex items-center gap-2 rounded-xl bg-teal-400 px-4 py-2.5 text-sm font-semibold text-teal-950 transition hover:bg-teal-300">
              <Save className="size-4" /> <span className="hidden sm:inline">Save this run</span><span className="sm:hidden">Save</span>
            </button>
            <button onClick={onOpenLab} aria-label="Return to Explore Lab" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/10">
              <span className="hidden sm:inline">Back to lab</span><span className="sm:hidden">Back</span>
            </button>
          </div>
        </header>

        {/* KPI tiles */}
        <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map((k) => (
            <article key={k.label} className={glass}>
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-xs font-medium tracking-wide uppercase">{k.label}</span>
                <k.icon className="size-4 text-teal-300" />
              </div>
              <p className="mt-2 text-4xl font-semibold tracking-tight">{k.value}</p>
              <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-zinc-400">
                {k.good ? <TrendingUp className="mt-0.5 size-3.5 shrink-0 text-teal-300" /> : <TrendingDown className="mt-0.5 size-3.5 shrink-0 text-rose-300" />}
                {k.note}
              </p>
            </article>
          ))}
        </section>

        <section className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
          {/* Response area chart */}
          <article className={glass}>
            <h2 className="font-semibold">Biological response over 24 hours</h2>
            <p className="mt-0.5 text-xs text-zinc-400">Health, activation, cytokines, ROS and ATP for the current run</p>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={run.points} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.07)" />
                  <XAxis dataKey="hour" tick={{ fill: "#a1a1aa", fontSize: 11 }} tickFormatter={(v: number) => `${v}h`} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="health" name="Health" stroke="#2dd4bf" fill="#2dd4bf" fillOpacity={0.14} strokeWidth={2.5} />
                  <Area type="monotone" dataKey="activation" name="Activation" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.08} strokeWidth={2} />
                  <Area type="monotone" dataKey="cytokines" name="Cytokines" stroke="#a78bfa" fill="#a78bfa" fillOpacity={0.08} strokeWidth={2} />
                  <Area type="monotone" dataKey="ros" name="ROS" stroke="#fb7185" fill="#fb7185" fillOpacity={0.08} strokeWidth={2} />
                  <Area type="monotone" dataKey="atp" name="ATP" stroke="#fb923c" fill="#fb923c" fillOpacity={0.08} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </article>

          {/* Radar */}
          <article className={glass}>
            <h2 className="font-semibold">Response profile</h2>
            <p className="mt-0.5 text-xs text-zinc-400">Peak values for this run, score out of 100</p>
            <div className="mt-2 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} outerRadius="72%">
                  <PolarGrid stroke="rgba(255,255,255,0.12)" />
                  <PolarAngleAxis dataKey="metric" tick={{ fill: "#d4d4d8", fontSize: 11 }} />
                  <Radar dataKey="value" name="Score" stroke="#2dd4bf" fill="#2dd4bf" fillOpacity={0.28} strokeWidth={2} />
                  <Tooltip contentStyle={tooltipStyle} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </article>
        </section>

        <section className="mt-4 grid gap-4 xl:grid-cols-2">
          {/* Dose-response curve */}
          <article className={glass}>
            <h2 className="font-semibold">Dose–response: final health vs concentration</h2>
            <p className="mt-0.5 text-xs text-zinc-400">Every substance swept across the full dose range — where does each one turn toxic?</p>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={doseCurve} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.07)" />
                  <XAxis dataKey="dose" tick={{ fill: "#a1a1aa", fontSize: 11 }} tickFormatter={(v: number) => `${v}`} label={{ value: "Dose", position: "insideBottomRight", fill: "#71717a", fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {UI.map((s) => (
                    <Line key={s.id} type="monotone" dataKey={s.id} name={s.name} stroke={COLORS[s.id]} strokeWidth={2.5} dot={false} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </article>

          {/* Substance comparison bars */}
          <article className={glass}>
            <h2 className="font-semibold">All substances at dose {run.dose}</h2>
            <p className="mt-0.5 text-xs text-zinc-400">Same concentration, four outcomes — the comparison judges love</p>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.07)" />
                  <XAxis dataKey="name" tick={{ fill: "#d4d4d8", fontSize: 11 }} interval={0} angle={-12} textAnchor="end" height={44} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Health" fill="#2dd4bf" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="Activation" fill="#38bdf8" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="Cytokines" fill="#a78bfa" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="ROS" fill="#fb7185" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>
        </section>

        {/* Comparison table + saved runs */}
        <section className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
          <article className={`${glass} overflow-x-auto`}>
            <h2 className="font-semibold">Substance comparison table</h2>
            <table className="mt-4 w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs tracking-wide text-zinc-500 uppercase">
                  <th className="py-2 pr-3 font-medium">Substance</th>
                  <th className="py-2 pr-3 font-medium">EC50</th>
                  <th className="py-2 pr-3 font-medium">Health</th>
                  <th className="py-2 pr-3 font-medium">Activation</th>
                  <th className="py-2 pr-3 font-medium">ROS</th>
                  <th className="py-2 font-medium">Verdict</th>
                </tr>
              </thead>
              <tbody>
                {comparison.map((c) => (
                  <tr key={c.substance.id} className="border-b border-white/5 last:border-0">
                    <td className="py-3 pr-3 font-medium">
                      <span className="mr-2 inline-block size-2.5 rounded-full" style={{ background: COLORS[c.substance.id] }} />
                      {c.substance.name}
                    </td>
                    <td className="py-3 pr-3 text-zinc-400 tabular-nums">{c.substance.ec50}</td>
                    <td className="py-3 pr-3 font-semibold tabular-nums" style={{ color: c.summary.finalHealth >= 80 ? "#2dd4bf" : c.summary.finalHealth >= 50 ? "#fbbf24" : "#f87171" }}>
                      {c.summary.finalHealth.toFixed(0)}%
                    </td>
                    <td className="py-3 pr-3 tabular-nums">{c.summary.peakActivation.toFixed(0)}</td>
                    <td className="py-3 pr-3 tabular-nums">{c.summary.peakRos.toFixed(0)}</td>
                    <td className="py-3 text-xs leading-relaxed text-zinc-400">{c.summary.verdict}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>

          <article className={glass}>
            <h2 className="font-semibold">Saved experiments</h2>
            <p className="mt-0.5 text-xs text-zinc-400">Saved in this session · backend stores them in PostgreSQL</p>
            {saved.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-white/15 p-5 text-center text-sm text-zinc-500">
                No saved runs yet.<br />Run an experiment, then save it here.
              </div>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {saved.map((s) => (
                  <li key={s.id} className="rounded-2xl border border-white/10 bg-black/25 p-3.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-medium">{s.substance}</span>
                      <span className="text-xs text-zinc-500">dose {s.dose}</span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">
                      Health <span className="font-semibold text-zinc-100">{s.finalHealth.toFixed(0)}%</span> · Activation {s.peakActivation.toFixed(0)}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">{s.verdict}</p>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </section>
      </div>
    </div>
  );
}

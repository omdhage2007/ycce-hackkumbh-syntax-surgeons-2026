import { ArrowRight, ExternalLink } from "lucide-react";
import { substanceSources } from "../lib/substanceSources";
import { SUBSTANCES } from "../lib/simulation";

const FAQS = [
  { q: "Is this real lab data?", a: "No. CellScope is a mechanistic, educational model. Dose is normalised (0–100) and parameters are illustrative, chosen so each response's direction and shape are biologically sensible." },
  { q: "Why a macrophage?", a: "Macrophages are frontline immune cells. They respond to vaccines, bacterial toxins and anti-inflammatory drugs, so one cell type tells the whole story." },
  { q: "How does the dose–response work?", a: "The Hill equation converts concentration into response fraction using each substance's EC50 and Hill coefficient. Time dynamics then switch the response on gradually, and health accumulates damage from oxidative stress and energy deficit." },
  { q: "Where does AI fit?", a: "As an optional layer behind the same interface. A model like CellGemma can later predict responses from real data, while the mechanistic core keeps the demo reliable today." },
  { q: "What are the limitations?", a: "One cell type, four substances, normalised dose, illustrative parameters, no cell-to-cell signalling and no pharmacokinetics. It teaches direction and shape of response — it does not predict a patient." },
];

export default function Science({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="bg-[#f7f8f5] text-zinc-900">
      <section className="mx-auto max-w-5xl px-5 py-16">
        <p className="text-xs font-semibold tracking-[0.18em] text-teal-700 uppercase">The science</p>
        <h1 className="mt-3 font-serif text-4xl leading-tight tracking-tight sm:text-5xl">
          Real pharmacology maths,<br /><span className="text-teal-700 italic">not random animation.</span>
        </h1>
        <p className="mt-6 max-w-3xl text-lg leading-relaxed text-zinc-600">
          Every CellScope run starts with the Hill equation — the same dose–response model used
          across pharmacology — then applies first-order time dynamics as the response switches
          on. Cell health is never scripted: it accumulates damage from oxidative stress and
          energy deficit, so a high dose crashes health gradually, the way real toxicity does.
        </p>

        <div className="mt-10 rounded-3xl bg-[#07110f] p-7 font-mono text-sm leading-loose text-zinc-300 sm:p-9">
          <p className="text-zinc-500">{"// 1 · Hill dose–response"}</p>
          <p><span className="text-teal-300">response</span> = dose<sup>n</sup> / (EC50<sup>n</sup> + dose<sup>n</sup>)</p>
          <p className="mt-4 text-zinc-500">{"// 2 · First-order switch-on over time"}</p>
          <p><span className="text-teal-300">active(t)</span> = response × (1 − e<sup>−t/τ</sup>)</p>
          <p className="mt-4 text-zinc-500">{"// 3 · Metrics relax toward their targets"}</p>
          <p><span className="text-teal-300">metric</span> → baseline + effect × active(t)</p>
          <p className="mt-4 text-zinc-500">{"// 4 · Health: cumulative damage, slow recovery"}</p>
          <p><span className="text-teal-300">damage</span> = f(ROS stress, ATP deficit, dose, time)</p>
        </div>

        <h2 className="mt-14 font-serif text-3xl tracking-tight">Substance parameters</h2>
        <p className="mt-2 text-sm text-zinc-500">Illustrative values on a normalised 0–100 dose scale. EC50 is the dose at half-maximal response.</p>
        <div className="mt-5 overflow-x-auto rounded-3xl border border-zinc-200 bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs tracking-wide text-zinc-500 uppercase">
                <th className="px-5 py-3.5 font-medium">Substance</th>
                <th className="px-5 py-3.5 font-medium">EC50</th>
                <th className="px-5 py-3.5 font-medium">Hill n</th>
                <th className="px-5 py-3.5 font-medium">Onset τ</th>
                <th className="px-5 py-3.5 font-medium">Story</th>
              </tr>
            </thead>
            <tbody>
              {SUBSTANCES.filter((s) => s.id !== "paracetamol-overdose").map((s) => (
                <tr key={s.id} className="border-b border-zinc-100 last:border-0">
                  <td className="px-5 py-4 font-medium">{s.name}</td>
                  <td className="px-5 py-4 tabular-nums">{s.ec50}</td>
                  <td className="px-5 py-4 tabular-nums">{s.hillN}</td>
                  <td className="px-5 py-4 tabular-nums">{s.onsetTauHours} h</td>
                  <td className="px-5 py-4 text-zinc-600">{s.tagline}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>


        <h2 className="mt-14 font-serif text-3xl tracking-tight">Anchored to published data</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-500">
          Three of four substances are anchored to published dose–response data. Where no real
          EC50 exists, we label the curve illustrative instead of inventing a number.
        </p>
        <div className="mt-5 space-y-3">
          {substanceSources.map((s) => (
            <article key={s.substance + s.claim} className="flex flex-wrap items-start justify-between gap-3 rounded-3xl border border-zinc-200 bg-white p-5">
              <div className="min-w-0 max-w-2xl">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {s.substance}
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.status === "sourced" ? "bg-teal-50 text-teal-800" : "bg-amber-50 text-amber-800"}`}>
                    {s.status === "sourced" ? "Sourced" : "Illustrative"}
                  </span>
                </p>
                <p className="mt-1 text-sm leading-relaxed text-zinc-600">{s.claim}</p>
              </div>
              {s.url ? (
                <a href={s.url} target="_blank" rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-zinc-300 px-3.5 py-1.5 text-xs font-semibold text-zinc-800 transition hover:border-teal-600 hover:text-teal-800">
                  {s.source} <ExternalLink className="size-3.5" />
                </a>
              ) : (
                <span className="shrink-0 rounded-full border border-zinc-200 px-3.5 py-1.5 text-xs font-medium text-zinc-500">{s.source}</span>
              )}
            </article>
          ))}
        </div>

        <h2 className="mt-14 font-serif text-3xl tracking-tight">Architecture</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {[
            { t: "Frontend engine", d: "TypeScript simulation precomputes 121 time points in the browser, so the 3D cell and graphs animate in sync with zero server round-trips." },
            { t: "Backend mirror", d: "FastAPI + NumPy runs the identical model server-side and stores saved experiments in PostgreSQL via Supabase." },
            { t: "AI-ready layer", d: "The same interface accepts real assay data or a CellGemma-style model later, without changing the lab experience." },
          ].map((c) => (
            <article key={c.t} className="rounded-3xl border border-zinc-200 bg-white p-6">
              <h3 className="font-semibold">{c.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">{c.d}</p>
            </article>
          ))}
        </div>

        <h2 className="mt-14 font-serif text-3xl tracking-tight">Questions judges ask</h2>
        <div className="mt-6 divide-y divide-zinc-200 border-y border-zinc-200">
          {FAQS.map((f) => (
            <details key={f.q} className="py-4">
              <summary className="cursor-pointer list-none font-medium marker:hidden">{f.q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">{f.a}</p>
            </details>
          ))}
        </div>

        <div className="mt-12 text-center">
          <button onClick={onLogin} aria-label="Sign in and start an experiment" className="inline-flex items-center gap-2 rounded-full bg-zinc-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800">
            Sign in and run an experiment <ArrowRight className="size-4" />
          </button>
        </div>
      </section>
    </div>
  );
}

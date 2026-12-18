import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, FlaskConical, Loader2, Lock, Mail } from "lucide-react";
import CellScene from "./CellScene";
import type { TimePoint } from "../lib/simulation";

export const DEMO_EMAIL = "demo@cellscope.in";
export const DEMO_PASSWORD = "cell1234";
const HERO_POINT: TimePoint = { hour: 12, activation: 55, cytokines: 38, ros: 23, atp: 84, health: 96 };

export default function Login({
  notice, onLogin, onBack,
}: {
  notice: string | null;
  onLogin: (email: string) => void;
  onBack: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      if (email.trim().toLowerCase() === DEMO_EMAIL && password === DEMO_PASSWORD) {
        setSuccess(true);
        window.setTimeout(() => onLogin(DEMO_EMAIL), 650);
      } else {
        setError("Incorrect email or password. Use the demo account shown below.");
      }
    }, 800);
  };

  return (
    <div className="grid min-h-[calc(100vh-61px)] lg:grid-cols-2">
      {/* Left: 3D cell showcase */}
      <section className="relative hidden overflow-hidden bg-[#07110f] lg:block">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(20,184,166,0.22),transparent_55%)]" />
        <div className="absolute inset-0">
          <CellScene point={HERO_POINT} running />
        </div>
        <div className="absolute bottom-8 left-8 max-w-sm text-zinc-100">
          <p className="font-serif text-3xl leading-tight">MED-01 · Virtual Cell.</p>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            Sign in to triage CRISPRi perturbations across K562 and RPE1 oracles,
            or open the secondary 3D Explore Lab.
          </p>
        </div>
      </section>

      {/* Right: login card */}
      <section className="flex items-center justify-center bg-[#f7f8f5] px-5 py-8 sm:py-12">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white/80 p-6 shadow-[0_30px_70px_-35px_rgba(20,40,35,0.35)] backdrop-blur sm:p-8"
        >
          <span className="grid size-11 place-items-center rounded-2xl bg-teal-700 text-white">
            <FlaskConical className="size-5" />
          </span>
          <h1 className="mt-5 font-serif text-3xl tracking-tight text-zinc-900">Welcome to CellScope</h1>
          <p className="mt-1.5 text-sm text-zinc-500">Sign in to open the Triage UI and Explore Lab.</p>

          {notice && (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800">
              <AlertCircle className="mt-0.5 size-4 shrink-0" /> {notice}
            </p>
          )}
          {error && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
            </motion.p>
          )}
          {success && (
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-teal-50 px-3.5 py-2.5 text-sm font-medium text-teal-800">
              <CheckCircle2 className="size-4" /> Signed in — opening Triage UI…
            </p>
          )}

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="text-sm font-medium text-zinc-800">Email</label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
                <input id="email" type="email" autoComplete="email" value={email}
                  onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"
                  className="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pr-3.5 pl-10 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20" />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="text-sm font-medium text-zinc-800">Password</label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
                <input id="password" type={show ? "text" : "password"} autoComplete="current-password" value={password}
                  onChange={(e) => setPassword(e.target.value)} placeholder="••••••••"
                  className="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pr-11 pl-10 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20" />
                <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-zinc-400 transition hover:text-zinc-700">
                  {show ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading || success}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60">
              {loading ? <Loader2 className="size-4 animate-spin" /> : <>Sign in <ArrowRight className="size-4" /></>}
            </button>
          </form>

          <div className="mt-6 rounded-2xl border border-dashed border-teal-700/35 bg-teal-50/70 p-4 text-sm">
            <p className="font-semibold text-teal-900">Demo account</p>
            <p className="mt-1 font-mono text-[13px] text-teal-900">{DEMO_EMAIL}</p>
            <p className="font-mono text-[13px] text-teal-900">{DEMO_PASSWORD}</p>
            <button type="button"
              onClick={() => { setEmail(DEMO_EMAIL); setPassword(DEMO_PASSWORD); setError(null); }}
              className="mt-2.5 text-sm font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-950">
              Fill demo credentials
            </button>
          </div>

          <button type="button" onClick={onBack} className="mt-5 text-sm font-medium text-zinc-500 transition hover:text-zinc-900">
            ← Back to home
          </button>
        </motion.div>
      </section>
    </div>
  );
}

/**
 * CellScope — simulation engine (drop-in, no dependencies)
 *
 * Put this file at:  src/lib/simulation.ts
 *
 * Usage:
 *   import { SUBSTANCES, simulate, summarise } from "./lib/simulation";
 *   const run = simulate("vaccine-antigen", 55);   // dose 0–100, normalised
 *   run.points   -> 121 time points (0–24 simulated hours) for Recharts
 *   run.events   -> event-log lines ("Hour 3.2: cytokine release rising")
 *   summarise(run) -> peak/min/final values + one-line verdict for the UI
 *
 * Honesty note for the pitch (important — judges will probe this):
 * This is a mechanistic, educational model. Dose is NORMALISED (0–100),
 * not a clinical concentration, and the EC50 / effect values below are
 * illustrative parameters chosen so the direction and shape of each
 * response are biologically sensible (Hill dose–response, first-order
 * time dynamics, cumulative oxidative damage). Do NOT present them as
 * measured lab values. Say: "mechanistic model with Hill dose–response;
 * parameters are illustrative and the architecture accepts real assay
 * data / a CellGemma-style model behind the same interface."
 */

export type SubstanceId =
  | "vaccine-antigen"
  | "lps-toxin"
  | "dexamethasone"
  | "hydrogen-peroxide"
  | "paracetamol-overdose";

export interface Substance {
  id: SubstanceId;
  name: string;
  tagline: string;
  /** Normalised dose at which the response is half-maximal (0–100 scale). */
  ec50: number;
  /** Hill coefficient — steepness of the dose–response curve. */
  hillN: number;
  /** Hours for the response to mostly switch on. */
  onsetTauHours: number;
  /** Signed effect on each metric at full response, in points (0–100 scale). */
  effects: {
    activation: number;
    cytokines: number;
    ros: number; // reactive oxygen species = oxidative stress
    atp: number; // cellular energy
  };
  /** Extra cumulative health damage per hour at full response. */
  damagePerHour: number;
}

export const SUBSTANCES: Substance[] = [
  {
    id: "vaccine-antigen",
    name: "Vaccine antigen",
    tagline: "Trains the macrophage — activation up, health stable",
    ec50: 35,
    hillN: 1.6,
    onsetTauHours: 2.5,
    effects: { activation: 55, cytokines: 38, ros: 12, atp: -6 },
    damagePerHour: 0.15,
  },
  {
    id: "lps-toxin",
    name: "Bacterial toxin (LPS)",
    tagline: "Inflammatory storm — cytokines and stress spike",
    ec50: 30,
    hillN: 2.0,
    onsetTauHours: 1.2,
    effects: { activation: 70, cytokines: 75, ros: 55, atp: -35 },
    damagePerHour: 2.4,
  },
  {
    id: "dexamethasone",
    name: "Dexamethasone",
    tagline: "Anti-inflammatory — calms activation and cytokines",
    ec50: 40,
    hillN: 1.4,
    onsetTauHours: 2.0,
    effects: { activation: -13, cytokines: -10, ros: -8, atp: 4 },
    damagePerHour: 0,
  },
  {
    id: "hydrogen-peroxide",
    name: "Hydrogen peroxide",
    tagline: "Oxidative stress — ROS up, energy and health fall",
    ec50: 45,
    hillN: 1.8,
    onsetTauHours: 0.8,
    effects: { activation: 15, cytokines: 20, ros: 70, atp: -45 },
    damagePerHour: 3.0,
  },
  {
    // Kept from the original plan. Note: paracetamol toxicity is mainly a
    // liver-cell story, so hydrogen peroxide is the cleaner 4th substance
    // for a macrophage if a judge asks. Pick four for the UI.
    id: "paracetamol-overdose",
    name: "Paracetamol overdose",
    tagline: "Toxic dose — ATP crashes, health follows",
    ec50: 55,
    hillN: 2.2,
    onsetTauHours: 3.0,
    effects: { activation: 5, cytokines: 15, ros: 45, atp: -55 },
    damagePerHour: 2.8,
  },
];

export interface TimePoint {
  hour: number;
  activation: number;
  cytokines: number;
  ros: number;
  atp: number;
  health: number;
}

export interface SimulationRun {
  substance: Substance;
  dose: number;
  /** Fraction of maximal response from the Hill equation, 0–1. */
  responseFraction: number;
  points: TimePoint[];
  events: string[];
}

const BASELINE = { activation: 18, cytokines: 12, ros: 15, atp: 88, health: 96 };
const clamp = (v: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

/** Hill equation: response = dose^n / (EC50^n + dose^n). */
export function hillResponse(dose: number, ec50: number, hillN: number): number {
  const d = clamp(dose);
  if (d === 0) return 0;
  const dn = Math.pow(d, hillN);
  return dn / (Math.pow(ec50, hillN) + dn);
}

export function simulate(
  substanceId: SubstanceId,
  dose: number,
  durationHours = 24,
): SimulationRun {
  const substance = SUBSTANCES.find((s) => s.id === substanceId);
  if (!substance) throw new Error(`Unknown substance: ${substanceId}`);

  const response = hillResponse(dose, substance.ec50, substance.hillN);
  const dt = 0.05; // integration step (hours); output every 0.2 h
  const steps = Math.round(durationHours / dt);

  const state = { ...BASELINE };
  const points: TimePoint[] = [];
  const events: string[] = [];
  const fired = new Set<string>();

  const logOnce = (key: string, hour: number, text: string) => {
    if (!fired.has(key)) {
      fired.add(key);
      events.push(`Hour ${round1(hour)}: ${text}`);
    }
  };

  for (let i = 0; i <= steps; i++) {
    const hour = i * dt;
    // Response switches on with first-order kinetics toward its target.
    const switchedOn = response * (1 - Math.exp(-hour / substance.onsetTauHours));

    const target = {
      activation: clamp(BASELINE.activation + substance.effects.activation * switchedOn),
      cytokines: clamp(BASELINE.cytokines + substance.effects.cytokines * switchedOn),
      ros: clamp(BASELINE.ros + substance.effects.ros * switchedOn),
      atp: clamp(BASELINE.atp + substance.effects.atp * switchedOn),
    };

    // Each metric relaxes toward its target (rate ~0.8/hour).
    const k = 1 - Math.exp(-0.8 * dt);
    state.activation += (target.activation - state.activation) * k;
    state.cytokines += (target.cytokines - state.cytokines) * k;
    state.ros += (target.ros - state.ros) * k;
    state.atp += (target.atp - state.atp) * k;

    // Health: cumulative damage from oxidative stress + energy deficit,
    // slow recovery when both are low. This is what makes high doses
    // crash health over time instead of instantly.
    const stress = Math.max(0, state.ros - 45) / 55; // 0–1
    const energyDeficit = Math.max(0, 55 - state.atp) / 55; // 0–1
    const damage =
      (substance.damagePerHour * switchedOn + 1.6 * stress + 1.2 * energyDeficit) * dt;
    const recovery =
      stress === 0 && energyDeficit === 0 && state.health < BASELINE.health
        ? 0.25 * dt
        : 0;
    state.health = clamp(state.health - damage + recovery);

    if (state.cytokines > 30) logOnce("cyto", hour, "cytokine release rising");
    if (state.activation > 45) logOnce("act", hour, "macrophage fully activated");
    if (state.ros > 55) logOnce("ros", hour, "oxidative stress (ROS) high");
    if (state.atp < 50) logOnce("atp", hour, "ATP falling — cell running out of energy");
    if (state.health < 70) logOnce("h70", hour, "cell health declining");
    if (state.health < 40) logOnce("h40", hour, "cell health critical");
    if (substanceId === "dexamethasone" && state.cytokines < 8 && hour > 1)
      logOnce("calm", hour, "inflammation suppressed");

    if (i % 4 === 0) {
      points.push({
        hour: round1(hour),
        activation: round1(state.activation),
        cytokines: round1(state.cytokines),
        ros: round1(state.ros),
        atp: round1(state.atp),
        health: round1(state.health),
      });
    }
  }

  if (events.length === 0) events.push("No significant response at this dose.");
  return { substance, dose: clamp(dose), responseFraction: response, points, events };
}

export interface RunSummary {
  peakActivation: number;
  peakCytokines: number;
  peakRos: number;
  minAtp: number;
  finalActivation: number;
  finalCytokines: number;
  finalHealth: number;
  verdict: string;
}

export function summarise(run: SimulationRun): RunSummary {
  const p = run.points;
  const peak = (key: keyof TimePoint) => Math.max(...p.map((x) => x[key]));
  const finalHealth = p[p.length - 1].health;

  let verdict: string;
  if (run.dose === 0) verdict = "Baseline — healthy resting macrophage.";
  else if (run.substance.id === "dexamethasone")
    verdict = "Inflammation suppressed — activation and cytokines pushed below baseline.";
  else if (finalHealth >= 85 && peak("activation") >= 55)
    verdict = "Activated and healthy — the cell responded and learned.";
  else if (finalHealth >= 85) verdict = "Mild response — cell stays healthy.";
  else if (finalHealth >= 60) verdict = "Stressed — cell survives but health is damaged.";
  else if (finalHealth >= 35) verdict = "Severe damage — cell is failing.";
  else verdict = "Critical — dose is lethal to the cell in this model.";

  return {
    peakActivation: peak("activation"),
    peakCytokines: peak("cytokines"),
    peakRos: peak("ros"),
    minAtp: Math.min(...p.map((x) => x.atp)),
    finalActivation: p[p.length - 1].activation,
    finalCytokines: p[p.length - 1].cytokines,
    finalHealth,
    verdict,
  };
}

/**
 * Pitch lines that are TRUE if you use this file as-is (your remembered
 * technical terms — only claim what is implemented):
 * - "Dose–response follows the Hill equation; time dynamics are
 *    first-order kinetics with cumulative oxidative damage."
 * - "The full 24-hour run is precomputed into 121 time points, so the
 *    3D cell and graphs animate in sync with zero server round-trips —
 *    the demo cannot die on venue Wi-Fi."
 * Add debouncing on the dose slider + memoised runs (useMemo) in the UI
 * and you can also truthfully say: "slider input is debounced and runs
 * are cached, so dragging the dose never recomputes needlessly."
 */

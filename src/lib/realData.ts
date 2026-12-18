/**
 * Optional public-database layer for reviewing CellScope parameters.
 * Nothing in simulation.ts imports this module yet: the demo therefore keeps
 * working with its existing illustrative values when the network is absent.
 */
import { SUBSTANCES, type SubstanceId } from "./simulation";
import { substanceSources } from "./substanceSources";

export type DataSource = "ChEMBL" | "PubChem PUG REST" | "simulation.ts (illustrative)";

export interface Provenance {
  source: DataSource;
  sourceUrl: string;
  fetchedAt: string;
  note?: string;
  rawObservation?: { value: number; unit: string; type: string };
}

export interface SourcedValue<T> {
  value: T;
  provenance: Provenance;
}

export interface SourcedSubstanceParameters {
  id: SubstanceId;
  name: string;
  ec50: SourcedValue<number>;
  hillN: SourcedValue<number>;
  onsetTauHours: SourcedValue<number>;
  effects: {
    activation: SourcedValue<number>;
    cytokines: SourcedValue<number>;
    ros: SourcedValue<number>;
    atp: SourcedValue<number>;
  };
  damagePerHour: SourcedValue<number>;
}

interface Activity {
  standard_type?: string;
  standard_value?: string | number | null;
  standard_units?: string | null;
  standard_relation?: string | null;
  document_url?: string | null;
  assay_description?: string | null;
}

interface ChEMBLMoleculeResponse {
  molecules?: Array<{ molecule_chembl_id?: string; pref_name?: string }>;
}

interface ChEMBLActivityResponse {
  activities?: Activity[];
}

interface RetrievedBioactivity {
  source: Exclude<DataSource, "simulation.ts (illustrative)">;
  dose: number;
  url: string;
  note: string;
  rawObservation?: Provenance["rawObservation"];
}

const API_TIMEOUT_MS = 5000;
const cache = new Map<string, Promise<unknown>>();
const CHEMBL = "https://www.ebi.ac.uk/chembl/api/data";
const PUBCHEM = "https://pubchem.ncbi.nlm.nih.gov/rest/pug";

function cachedJson<T>(url: string): Promise<T> {
  const existing = cache.get(url);
  if (existing) return existing as Promise<T>;
  const request = (async () => {
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), API_TIMEOUT_MS);
    try {
      const response = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      return await response.json() as T;
    } finally {
      globalThis.clearTimeout(timer);
    }
  })();
  // Keep successful responses in memory; remove rejected promises so a later
  // retry can recover after a transient network outage.
  cache.set(url, request);
  void request.catch(() => cache.delete(url));
  return request;
}

const fallbackProvenance = (fetchedAt: string): Provenance => ({
  source: "simulation.ts (illustrative)",
  sourceUrl: "src/lib/simulation.ts",
  fetchedAt,
  note: "Current educational-model value; no qualifying public assay value was retrieved.",
});

function fallback<T>(value: T, fetchedAt: string): SourcedValue<T> {
  return { value, provenance: fallbackProvenance(fetchedAt) };
}

/**
 * Convert an assay concentration into the model's 0–100 dose scale.
 * The reference range is 10^-12 to 10^-3 mol/L (one picomolar to one
 * millimolar), mapped linearly in log10 concentration: dose =
 * 100 * (log10(molar concentration) + 12) / 9, clamped to [0,100].
 * EC50 is mapped as a concentration coordinate only; it does not imply that
 * these assay concentrations are clinically relevant or comparable cell types.
 */
export function concentrationToDose(value: number, unit: string): number | undefined {
  const factors: Record<string, number> = {
    M: 1, molar: 1, mM: 1e-3, uM: 1e-6, "µM": 1e-6, μM: 1e-6,
    nM: 1e-9, pM: 1e-12,
  };
  const molar = value * (factors[unit] ?? NaN);
  if (!Number.isFinite(molar) || molar <= 0) return undefined;
  const dose = 100 * (Math.log10(molar) + 12) / 9;
  return Math.round(Math.min(100, Math.max(0, dose)) * 10) / 10;
}

function activityDose(activities: Activity[]): { dose: number; type: string; rawValue: number; unit: string; url?: string } | undefined {
  const candidates = activities.flatMap((activity) => {
    if (!activity.standard_value || activity.standard_relation && activity.standard_relation !== "=") return [];
    const dose = concentrationToDose(Number(activity.standard_value), activity.standard_units ?? "");
    return dose === undefined ? [] : [{ dose, type: activity.standard_type ?? "bioactivity", rawValue: Number(activity.standard_value), unit: activity.standard_units ?? "", url: activity.document_url ?? undefined }];
  });
  // Prefer IC50/EC50 values and then a median to avoid selecting a single
  // outlying assay. IC50 and EC50 are retained as reported in the source.
  const potency = candidates.filter((x) => x.type === "IC50" || x.type === "EC50");
  const rows = potency.length ? potency : candidates;
  if (!rows.length) return undefined;
  const values = rows.map((x) => x.dose).sort((a, b) => a - b);
  const median = values[Math.floor(values.length / 2)];
  const selected = rows.find((row) => row.dose === median) ?? rows[0];
  return { ...selected, type: potency.length ? selected.type : "bioactivity" };
}

async function chemblDose(name: string): Promise<RetrievedBioactivity | undefined> {
  const searchUrl = `${CHEMBL}/molecule/search.json?q=${encodeURIComponent(name)}`;
  const search = await cachedJson<ChEMBLMoleculeResponse>(searchUrl);
  const molecules = search.molecules ?? [];
  const molecule = molecules.find((item) => item.pref_name?.toLowerCase() === name.toLowerCase())
    ?? molecules.find((item) => item.molecule_chembl_id);
  if (!molecule?.molecule_chembl_id) return undefined;
  const activityUrl = `${CHEMBL}/activity.json?molecule_chembl_id__exact=${encodeURIComponent(molecule.molecule_chembl_id)}&standard_type__in=IC50,EC50&standard_relation=%3D&limit=1000`;
  const response = await cachedJson<ChEMBLActivityResponse>(activityUrl);
  const hit = activityDose(response.activities ?? []);
  return hit ? {
    source: "ChEMBL",
    dose: hit.dose,
    url: activityUrl,
    note: `Median reported ${hit.type} concentration mapped to the normalized scale. Molecule search: ${searchUrl}`,
    rawObservation: { value: hit.rawValue, unit: hit.unit, type: hit.type },
  } : undefined;
}

// PubChem PUG REST exposes compound identity and linked assay IDs. Some assay
// summaries expose potency endpoints; recursively inspect the JSON while
// accepting only explicit EC50/IC50 names with a recognized concentration unit.
function findPubChemPotency(value: unknown): { dose: number; label: string; rawObservation: NonNullable<Provenance["rawObservation"]> } | undefined {
  if (Array.isArray(value)) {
    for (const item of value) { const found = findPubChemPotency(item); if (found) return found; }
    return undefined;
  }
  if (!value || typeof value !== "object") return undefined;
  const row = value as Record<string, unknown>;
  const label = String(row.Name ?? row.name ?? row.ActivityName ?? row.activity_name ?? "");
  if (/^(EC50|IC50)$/i.test(label)) {
    const raw = Number(row.Value ?? row.value ?? row.Result ?? row.result);
    const unit = String(row.Unit ?? row.unit ?? row.Units ?? row.units ?? "");
    const dose = concentrationToDose(raw, unit);
    if (dose !== undefined) return { dose, label: label.toUpperCase(), rawObservation: { value: raw, unit, type: label.toUpperCase() } };
  }
  for (const child of Object.values(row)) {
    const found = findPubChemPotency(child);
    if (found) return found;
  }
  return undefined;
}

async function pubchemDose(name: string): Promise<RetrievedBioactivity | undefined> {
  const cidUrl = `${PUBCHEM}/compound/name/${encodeURIComponent(name)}/cids/JSON`;
  const cidData = await cachedJson<{ IdentifierList?: { CID?: number[] } }>(cidUrl);
  const cid = cidData.IdentifierList?.CID?.[0];
  if (!cid) return undefined;
  const summaryUrl = `${PUBCHEM}/compound/cid/${cid}/assaysummary/JSON`;
  const summary = await cachedJson<unknown>(summaryUrl);
  const hit = findPubChemPotency(summary);
  return hit ? { source: "PubChem PUG REST", dose: hit.dose, url: summaryUrl, note: `PubChem ${hit.label} concentration mapped to the normalized scale. Compound lookup: ${cidUrl}`, rawObservation: hit.rawObservation } : undefined;
}

const targets = [
  { id: "dexamethasone" as const, query: "dexamethasone" },
  { id: "hydrogen-peroxide" as const, query: "hydrogen peroxide" },
];

/** Fetch candidate parameters for review. Any failed lookup leaves the current simulation value in place. */
export async function fetchSourcedParameters(): Promise<SourcedSubstanceParameters[]> {
  const fetchedAt = new Date().toISOString();
  const current = new Map(SUBSTANCES.map((substance) => [substance.id, substance]));
  return Promise.all(targets.map(async ({ id, query }) => {
    const original = current.get(id);
    if (!original) throw new Error(`Missing simulation parameters for ${id}`);
    let real: RetrievedBioactivity | undefined;
    try { real = await chemblDose(query); } catch { /* try the second public source */ }
    if (!real) {
      try { real = await pubchemDose(query); } catch { /* network/API failure: use illustrative fallback */ }
    }
    const ec50: SourcedValue<number> = real
      ? { value: real.dose, provenance: { source: real.source, sourceUrl: real.url, fetchedAt, note: real.note, rawObservation: real.rawObservation } }
      : fallback(original.ec50, fetchedAt);
    return {
      id,
      name: original.name,
      ec50,
      hillN: fallback(original.hillN, fetchedAt),
      onsetTauHours: fallback(original.onsetTauHours, fetchedAt),
      effects: {
        activation: fallback(original.effects.activation, fetchedAt),
        cytokines: fallback(original.effects.cytokines, fetchedAt),
        ros: fallback(original.effects.ros, fetchedAt),
        atp: fallback(original.effects.atp, fetchedAt),
      },
      damagePerHour: fallback(original.damagePerHour, fetchedAt),
    };
  }));
}

/** Immediate offline values, useful for rendering while a fetch is pending. */
export const ILLUSTRATIVE_PARAMETERS: SourcedSubstanceParameters[] = targets.map(({ id }) => {
  const original = SUBSTANCES.find((substance) => substance.id === id)!;
  const fetchedAt = new Date().toISOString();
  return {
    id, name: original.name,
    ec50: fallback(original.ec50, fetchedAt),
    hillN: fallback(original.hillN, fetchedAt),
    onsetTauHours: fallback(original.onsetTauHours, fetchedAt),
    effects: {
      activation: fallback(original.effects.activation, fetchedAt),
      cytokines: fallback(original.effects.cytokines, fetchedAt),
      ros: fallback(original.effects.ros, fetchedAt),
      atp: fallback(original.effects.atp, fetchedAt),
    },
    damagePerHour: fallback(original.damagePerHour, fetchedAt),
  };
});

/**
 * Compact, render-ready status for Science or other UI consumers. These
 * describe the values currently used by simulation.ts, which remain
 * illustrative until a later reviewed change wires sourced values into it.
 * `evidence` links to published support without implying that the model's
 * numeric effects or kinetics were measured directly in those papers.
 */
export interface DataProvenanceSummary {
  id: SubstanceId;
  name: string;
  parameterStatus: "sourced" | "illustrative";
  evidenceStatus: "sourced" | "illustrative";
  evidence: Array<{ source: string; url: string; claim: string }>;
}

export const SCIENCE_DATA_PROVENANCE: DataProvenanceSummary[] = SUBSTANCES.map((substance) => {
  const evidence = substanceSources
    .filter((entry) => entry.substance.toLowerCase() === substance.name.toLowerCase())
    .map(({ source, url, claim }) => ({ source, url, claim }));
  return {
    id: substance.id,
    name: substance.name,
    // The task explicitly leaves simulation.ts untouched, so no simulation
    // parameter is marked sourced until the model consumes a reviewed value.
    parameterStatus: "illustrative",
    evidenceStatus: evidence.some((entry) => entry.url) ? "sourced" : "illustrative",
    evidence,
  };
});

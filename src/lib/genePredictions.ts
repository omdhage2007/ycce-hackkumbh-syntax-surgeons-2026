import type { OracleId } from "./triageData";

export interface PredictedGeneShift {
  gene: string;
  delta: number;
  uncertainty: number | null;
}

export interface GeneKnockdownPrediction {
  targetGene: string;
  pathway?: string;
  uncertainty: number | null;
  uncertaintyLevel?: string;
  modelConfidence?: number | null;
  topUp: PredictedGeneShift[];
  topDown: PredictedGeneShift[];
}

export interface OracleGenePredictions {
  oracle: OracleId;
  status: "ready" | "generating";
  genes: GeneKnockdownPrediction[];
}

export interface GenePredictionsFile {
  schemaVersion: string | number;
  status: "ready" | "generating";
  generatedAt?: string;
  oracles: Record<OracleId, OracleGenePredictions>;
}

const EMPTY_RESULT: GenePredictionsFile = {
  schemaVersion: "1.0",
  status: "generating",
  oracles: {
    K562: { oracle: "K562", status: "generating", genes: [] },
    RPE1: { oracle: "RPE1", status: "generating", genes: [] },
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeShifts(
  rawList: unknown,
  expectedSign: "up" | "down",
): PredictedGeneShift[] {
  if (!Array.isArray(rawList)) return [];
  const parsed: PredictedGeneShift[] = [];
  for (const item of rawList) {
    if (!isRecord(item)) continue;
    const gene =
      typeof (item.gene ?? item.targetGene ?? item.target_gene ?? item.symbol) === "string"
        ? String(item.gene ?? item.targetGene ?? item.target_gene ?? item.symbol).trim()
        : "";
    const rawDelta = toFiniteNumber(
      item.delta_y ??
        item.delta ??
        item.log2FoldChange ??
        item.log2fc ??
        item.shift ??
        item.score ??
        item.value,
    );
    if (!gene || rawDelta === null) continue;
    const delta =
      expectedSign === "up" ? Math.abs(rawDelta) : -Math.abs(rawDelta);
    const uncertainty = toFiniteNumber(item.uncertainty ?? item.std);
    parsed.push({ gene, delta, uncertainty });
  }
  return parsed;
}

function normalizeGeneEntry(
  raw: unknown,
  fallbackGene?: string,
): GeneKnockdownPrediction | null {
  if (!isRecord(raw)) return null;
  const targetGene =
    typeof (raw.targetGene ?? raw.target_gene ?? raw.gene ?? raw.perturbation ?? fallbackGene) === "string"
      ? String(raw.targetGene ?? raw.target_gene ?? raw.gene ?? raw.perturbation ?? fallbackGene).trim()
      : "";
  if (!targetGene) return null;

  const modelConfidence = toFiniteNumber(raw.model_confidence ?? raw.modelConfidence);
  const uncertaintyLevel =
    typeof (raw.uncertaintyLevel ?? raw.uncertainty_level) === "string"
      ? String(raw.uncertaintyLevel ?? raw.uncertainty_level)
      : undefined;
  const pathway = typeof raw.pathway === "string" ? raw.pathway : undefined;

  const deltaPayload = isRecord(raw.predicted_delta_y) ? raw.predicted_delta_y : null;
  let topUp = normalizeShifts(
    raw.topUp ?? raw.top_up ?? raw.up ?? raw.upregulated ?? deltaPayload?.top_up ?? deltaPayload?.topUp,
    "up",
  );
  let topDown = normalizeShifts(
    raw.topDown ?? raw.top_down ?? raw.down ?? raw.downregulated ?? deltaPayload?.top_down ?? deltaPayload?.topDown,
    "down",
  );

  // Support combined `shifts` / `topShifts` array if caller didn't pre-split up/down
  if (topUp.length === 0 && topDown.length === 0 && Array.isArray(raw.shifts ?? raw.topShifts)) {
    const combined = (raw.shifts ?? raw.topShifts) as unknown[];
    const ups: PredictedGeneShift[] = [];
    const downs: PredictedGeneShift[] = [];
    for (const item of combined) {
      if (!isRecord(item)) continue;
      const g = typeof (item.gene ?? item.targetGene) === "string"
        ? String(item.gene ?? item.targetGene).trim()
        : "";
      const d = toFiniteNumber(item.delta ?? item.log2FoldChange ?? item.shift);
      if (!g || d === null) continue;
      const shift: PredictedGeneShift = {
        gene: g,
        delta: d,
        uncertainty: toFiniteNumber(item.uncertainty),
      };
      if (d >= 0) ups.push(shift);
      else downs.push(shift);
    }
    topUp = ups.sort((a, b) => b.delta - a.delta);
    topDown = downs.sort((a, b) => a.delta - b.delta);
  }

  if (topUp.length === 0 && topDown.length === 0) return null;

  const directUncertainty = toFiniteNumber(
    raw.uncertainty ?? raw.epistemic_uncertainty ?? raw.std,
  );
  const shiftUncertainties = [...topUp, ...topDown]
    .map((s) => s.uncertainty)
    .filter((u): u is number => u !== null);
  const uncertainty =
    directUncertainty ??
    (shiftUncertainties.length > 0
      ? shiftUncertainties.reduce((sum, u) => sum + u, 0) / shiftUncertainties.length
      : null);

  return {
    targetGene,
    pathway,
    uncertainty,
    uncertaintyLevel,
    modelConfidence,
    topUp,
    topDown,
  };
}

function normalizeOracleBlock(oracle: OracleId, rawBlock: unknown): OracleGenePredictions {
  if (!isRecord(rawBlock)) {
    return { oracle, status: "generating", genes: [] };
  }
  const rawStatus = typeof rawBlock.status === "string" ? rawBlock.status.toLowerCase() : "";
  if (
    rawStatus === "generating" ||
    rawStatus === "pending" ||
    rawStatus === "loading" ||
    rawStatus === "not_evaluated" ||
    rawStatus.startsWith("blocked")
  ) {
    return { oracle, status: "generating", genes: [] };
  }

  const rawGenes = rawBlock.genes ?? rawBlock.predictions ?? rawBlock.perturbations;
  const genes: GeneKnockdownPrediction[] = [];
  if (Array.isArray(rawGenes)) {
    for (const entry of rawGenes) {
      const normalized = normalizeGeneEntry(entry);
      if (normalized) genes.push(normalized);
    }
  } else if (isRecord(rawGenes)) {
    for (const [key, entry] of Object.entries(rawGenes)) {
      const normalized = normalizeGeneEntry(entry, key);
      if (normalized) genes.push(normalized);
    }
  }

  if (genes.length === 0) {
    return { oracle, status: "generating", genes: [] };
  }

  return {
    oracle,
    status: "ready",
    genes: genes.sort((a, b) => a.targetGene.localeCompare(b.targetGene)),
  };
}

/**
 * Parse `/gene_predictions.json` strictly without fabricating any values.
 * Returns `status: "generating"` with empty gene arrays if absent or incomplete.
 */
export function parseGenePredictions(raw: unknown): GenePredictionsFile {
  if (!isRecord(raw)) return EMPTY_RESULT;
  const topStatus = typeof raw.status === "string" ? raw.status.toLowerCase() : "";
  if (topStatus === "generating" || topStatus === "pending" || topStatus.startsWith("blocked")) {
    return EMPTY_RESULT;
  }

  const container =
    (isRecord(raw.oracles) && raw.oracles) ||
    (isRecord(raw.datasets) && raw.datasets) ||
    raw;

  const k562 = normalizeOracleBlock(
    "K562",
    container.K562 ?? container.K562_essential ?? container.k562,
  );
  const rpe1 = normalizeOracleBlock(
    "RPE1",
    container.RPE1 ?? container.RPE1_essential ?? container.rpe1,
  );

  const anyReady = k562.status === "ready" || rpe1.status === "ready";
  return {
    schemaVersion:
      typeof raw.schemaVersion === "string" || typeof raw.schema_version === "number"
        ? (raw.schemaVersion ?? raw.schema_version) as string | number
        : "1.0",
    status: anyReady ? "ready" : "generating",
    generatedAt: typeof raw.generatedAt === "string" ? raw.generatedAt : undefined,
    oracles: { K562: k562, RPE1: rpe1 },
  };
}

/** Build a plain-language summary of top predicted up and down shifts. */
export function formatKnockdownSummary(prediction: GeneKnockdownPrediction): string {
  const upNames = prediction.topUp.slice(0, 2).map((g) => g.gene);
  const downNames = prediction.topDown.slice(0, 2).map((g) => g.gene);

  const clauses: string[] = [];
  if (upNames.length > 0) {
    clauses.push(`${upNames.join(" & ")} ${upNames.length === 1 ? "rises" : "rise"}`);
  }
  if (downNames.length > 0) {
    clauses.push(`${downNames.join(" & ")} ${downNames.length === 1 ? "falls" : "fall"}`);
  }
  return clauses.length > 0
    ? `Switching off ${prediction.targetGene}: ${clauses.join(", ")}.`
    : `Switching off ${prediction.targetGene}: no directional shifts reported.`;
}

const envGenePredictionsUrl = (import.meta as { env?: Record<string, unknown> }).env
  ?.VITE_GENE_PREDICTIONS_URL;
const predictionsUrl =
  typeof envGenePredictionsUrl === "string" && envGenePredictionsUrl.trim()
    ? envGenePredictionsUrl.trim()
    : "/gene_predictions.json";

/**
 * Load `/gene_predictions.json` (offline-safe). If absent, unreachable, or still
 * generating, returns an empty `status: "generating"` payload — never fake data.
 */
export async function loadGenePredictions(
  url = predictionsUrl,
): Promise<GenePredictionsFile> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return EMPTY_RESULT;
    const json: unknown = await res.json();
    return parseGenePredictions(json);
  } catch {
    return EMPTY_RESULT;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

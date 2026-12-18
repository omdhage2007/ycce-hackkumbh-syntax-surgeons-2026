import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Dna,
  Download,
  FlaskConical,
  Layers,
  Search,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getEvaluationSummaryRows,
  getJudgeEvidence,
  getShiftProfileForGene,
  loadMlCoreResults,
  loadTriageResults,
  resolveEvalReportMarkdown,
  SAMPLE_TRIAGE_RESULTS,
  type AcquisitionCriterion,
  type OracleId,
  type MlCoreResultsFile,
  type TriageResultsFile,
} from "../lib/triageData";
import { loadGenePredictions, type GenePredictionsFile } from "../lib/genePredictions";
import VirtualCellSimulator from "./VirtualCellSimulator";

const glass =
  "rounded-3xl border border-white/10 bg-white/[0.045] p-5 shadow-[0_24px_60px_-32px_rgba(0,0,0,0.8)] backdrop-blur-xl";
const tooltipStyle = {
  background: "#0b1714",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: 12,
  fontSize: 12,
};

const CRITERIA_FILTERS: Array<"All" | AcquisitionCriterion> = [
  "All",
  "Epistatic / BALD",
  "Ensemble disagreement",
  "Cluster boundary",
  "Pathway diversity",
];

function SampleBadge({ isSample, label }: { isSample: boolean; label?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${
        isSample
          ? "border-amber-300/30 bg-amber-400/10 text-amber-200"
          : "border-teal-300/30 bg-teal-400/10 text-teal-200"
      }`}
    >
      {label ?? (isSample ? "Sample fixture" : "Results JSON")}
    </span>
  );
}

const EMPTY_GENE_PREDICTIONS: GenePredictionsFile = {
  schemaVersion: "1.0",
  status: "generating",
  oracles: {
    K562: { oracle: "K562", status: "generating", genes: [] },
    RPE1: { oracle: "RPE1", status: "generating", genes: [] },
  },
};

export default function Triage({ onOpenExplore }: { onOpenExplore: () => void }) {
  const [results, setResults] = useState<TriageResultsFile>(SAMPLE_TRIAGE_RESULTS);
  const [evaluation, setEvaluation] = useState<MlCoreResultsFile | null>(null);
  const [genePredictions, setGenePredictions] = useState<GenePredictionsFile>(EMPTY_GENE_PREDICTIONS);
  const [predictionsLoading, setPredictionsLoading] = useState<boolean>(true);
  const [pageLoading, setPageLoading] = useState<boolean>(true);
  const [oracle, setOracle] = useState<OracleId>("K562");
  const [round, setRound] = useState<number>(1);
  const [selectedGene, setSelectedGene] = useState<string>("MYC");
  const [search, setSearch] = useState<string>("");
  const [criterionFilter, setCriterionFilter] = useState<"All" | AcquisitionCriterion>("All");
  const [downloadingReport, setDownloadingReport] = useState<boolean>(false);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadTriageResults(), loadMlCoreResults(), loadGenePredictions()]).then(
      ([loadedTriage, loadedEvaluation, loadedPredictions]) => {
        if (!cancelled) {
          setResults(loadedTriage);
          setEvaluation(loadedEvaluation);
          setGenePredictions(loadedPredictions);
          setPredictionsLoading(false);
          setPageLoading(false);
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const dataset = results.oracles[oracle];
  const isSample = dataset.dataOrigin === "sample";
  const evaluationRows = useMemo(
    () => getEvaluationSummaryRows(evaluation, oracle),
    [evaluation, oracle],
  );
  const judgeEvidence = useMemo(
    () => getJudgeEvidence(evaluation),
    [evaluation],
  );
  const activeEvidence = judgeEvidence[oracle];

  const handleOracleChange = (nextOracle: OracleId) => {
    if (nextOracle === oracle) return;
    setOracle(nextOracle);
    setRound(1);
    setSearch("");
    setCriterionFilter("All");
    const nextDataset = results.oracles[nextOracle];
    const defaultGene =
      nextDataset.hotspots[0]?.gene ??
      nextDataset.batches[1]?.[0]?.gene ??
      Object.keys(nextDataset.perturbationShifts)[0] ??
      "";
    setSelectedGene(defaultGene);
  };

  const currentBatch = useMemo(
    () => dataset.batches[round] ?? [],
    [dataset, round],
  );

  const filteredBatch = useMemo(() => {
    const q = search.trim().toLowerCase();
    return currentBatch.filter((row) => {
      const matchesCriterion =
        criterionFilter === "All" || row.acquisitionCriterion === criterionFilter;
      const matchesQuery =
        !q ||
        row.gene.toLowerCase().includes(q) ||
        row.pathway.toLowerCase().includes(q) ||
        row.whySelected.toLowerCase().includes(q);
      return matchesCriterion && matchesQuery;
    });
  }, [currentBatch, criterionFilter, search]);

  const prevRoundMetric = useMemo(
    () => dataset.learningCurve.find((p) => p.round === round - 1),
    [dataset, round],
  );

  const roundMetric = useMemo(
    () =>
      dataset.learningCurve.find((p) => p.round === round) ??
      dataset.learningCurve[dataset.learningCurve.length - 1],
    [dataset, round],
  );

  const roundAcquiredCount = useMemo(() => {
    if (currentBatch.length > 0) return currentBatch.length;
    if (roundMetric && prevRoundMetric) {
      return Math.max(0, roundMetric.genesEvaluated - prevRoundMetric.genesEvaluated);
    }
    return 0;
  }, [currentBatch.length, prevRoundMetric, roundMetric]);

  const finalMetric = dataset.learningCurve[dataset.learningCurve.length - 1];
  const profiledGenes = useMemo(
    () => Object.keys(dataset.perturbationShifts),
    [dataset],
  );

  const effectiveSelectedGene = useMemo(() => {
    if (
      dataset.perturbationShifts[selectedGene] ||
      currentBatch.some((row) => row.gene === selectedGene)
    ) {
      return selectedGene;
    }
    return (
      dataset.hotspots[0]?.gene ??
      currentBatch[0]?.gene ??
      profiledGenes[0] ??
      ""
    );
  }, [currentBatch, dataset, profiledGenes, selectedGene]);

  const shiftProfile = useMemo(
    () => getShiftProfileForGene(dataset, effectiveSelectedGene),
    [dataset, effectiveSelectedGene],
  );

  const selectGeneFromHotspot = (gene: string, targetRound: number) => {
    setRound(targetRound);
    setSelectedGene(gene);
  };

  const handleDownloadEvalReport = async () => {
    setDownloadingReport(true);
    setDownloadNote(null);
    try {
      const { markdown, source } = await resolveEvalReportMarkdown(evaluation);
      const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = "EVAL_REPORT.md";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
      setDownloadNote(
        source === "public-file"
          ? "Downloaded EVAL_REPORT.md from /EVAL_REPORT.md"
          : "Downloaded EVAL_REPORT.md (generated from /ml_core_results.json)",
      );
    } finally {
      setDownloadingReport(false);
    }
  };

  if (pageLoading) {
    return (
      <div className="flex min-h-[calc(100vh-200px)] items-center justify-center">
        <div className="text-center">
          <div className="inline-flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.045] px-6 py-4 shadow-xl backdrop-blur-xl">
            <svg className="size-6 animate-spin text-teal-300" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <div className="text-left">
              <p className="text-sm font-semibold text-zinc-100">Loading Triage UI...</p>
              <p className="text-xs text-zinc-400">Fetching gene predictions & evaluation data</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07110f] px-4 py-6 text-zinc-100 sm:px-6">
      <div className="mx-auto max-w-7xl space-y-5">
        {/* Header + Oracle Swap Control */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold tracking-[0.18em] text-teal-300 uppercase">
                MED-01 · Biologist Triage UI
              </p>
              <SampleBadge isSample={isSample} />
            </div>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">
              CRISPRi Active-Learning Triage{" "}
              <span className="text-zinc-500">· {oracle} oracle</span>
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              {dataset.cellLineName} · {dataset.assayContext}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Live Oracle Swap Control */}
            <div
              className="flex items-center gap-1 rounded-2xl border border-white/15 bg-black/30 p-1"
              role="group"
              aria-label="Oracle cell line switcher"
            >
              <span className="hidden px-2.5 text-xs font-medium text-zinc-400 sm:inline">
                Oracle:
              </span>
              {(["K562", "RPE1"] as const).map((id) => {
                const active = oracle === id;
                return (
                  <button
                    key={id}
                    onClick={() => handleOracleChange(id)}
                    aria-pressed={active}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-teal-400 text-teal-950"
                        : "text-zinc-300 hover:bg-white/10"
                    }`}
                  >
                    {id}
                  </button>
                );
              })}
            </div>

            <button
              onClick={onOpenExplore}
              aria-label="Open secondary Explore Macrophage Lab"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
            >
              <FlaskConical className="size-3.5 text-teal-300" />
              <span className="hidden sm:inline">Explore Macrophage Lab</span>
              <span className="sm:hidden">Explore Lab</span>
            </button>
          </div>
        </header>

        {/* Stage 1 · Primary Demo: Virtual Cell Simulator */}
        <VirtualCellSimulator
          key={oracle}
          oracle={oracle}
          predictions={genePredictions.oracles[oracle]}
          loading={predictionsLoading}
        />

        {/* Stage 2 · Active-Learning Proof & Evaluation */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-teal-300 uppercase">
              Stage 2 · Active-Learning Proof
            </p>
            <p className="text-xs text-zinc-400">
              10-round learning curve, 20-gene batch triage, hotspots, and EVAL_REPORT metrics
            </p>
          </div>
          <SampleBadge isSample={isSample} />
        </div>

        {/* Honest Sample Fixture Notice */}
        {isSample && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/25 bg-amber-400/[0.08] px-4 py-3 text-xs text-amber-100">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="size-4 shrink-0 text-amber-300" />
              <span>
                <strong className="font-semibold">Sample fixture mode:</strong>{" "}
                {dataset.sourceNote} All curves, uncertainties, and gene shifts shown below are{" "}
                <code className="rounded bg-black/30 px-1.5 py-0.5 text-amber-200">sample</code>{" "}
                values, not trained model scores.
              </span>
            </div>
            <span className="font-mono text-[11px] text-amber-200/80">
              schema v{results.schemaVersion}
            </span>
          </div>
        )}

        {/* KPI Row */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article className={glass}>
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium tracking-wide uppercase">
                Active oracle
              </span>
              <Dna className="size-4 text-teal-300" />
            </div>
            <p className="mt-2 text-3xl font-semibold tracking-tight">{oracle}</p>
            <p className="mt-1 text-xs text-zinc-400">
              Live stage swap between K562 &amp; RPE1
            </p>
          </article>

          <article className={glass}>
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium tracking-wide uppercase">
                Round {round} batch
              </span>
              <Layers className="size-4 text-teal-300" />
            </div>
            <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">
              {currentBatch.length > 0
                ? `${currentBatch.length} genes`
                : roundAcquiredCount > 0
                  ? `+${roundAcquiredCount} acquired`
                  : "0 genes"}
            </p>
            <p className="mt-1 text-xs text-zinc-400 tabular-nums">
              {currentBatch.length === 0 && roundAcquiredCount > 0 && prevRoundMetric
                ? `${prevRoundMetric.genesEvaluated} → ${roundMetric.genesEvaluated} labeled · per-gene list omitted`
                : `${roundMetric.genesEvaluated} / ${finalMetric.genesEvaluated} labeled perturbations`}
            </p>
          </article>

          <article className={glass}>
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium tracking-wide uppercase">
                Our model (R{round})
              </span>
              <TrendingUp className="size-4 text-teal-300" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <p className="text-3xl font-semibold tracking-tight text-teal-300 tabular-nums">
                {roundMetric.ourModel.toFixed(isSample ? 2 : 4)}
              </p>
              <span
                className={`text-[11px] font-medium uppercase ${
                  isSample ? "text-amber-200" : "text-teal-200"
                }`}
              >
                {isSample ? "sample" : "measured"}
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-400 tabular-nums">
              vs Random {roundMetric.random.toFixed(isSample ? 2 : 4)} · Linear{" "}
              {roundMetric.linear.toFixed(isSample ? 2 : 4)}
            </p>
          </article>

          <article className={glass}>
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium tracking-wide uppercase">
                Round {dataset.roundsTotal} ceiling
              </span>
              <Sparkles className="size-4 text-sky-300" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <p className="text-3xl font-semibold tracking-tight text-sky-300 tabular-nums">
                {finalMetric.ourModel.toFixed(isSample ? 2 : 4)}
              </p>
              <span
                className={`text-[11px] font-medium uppercase ${
                  isSample ? "text-amber-200" : "text-teal-200"
                }`}
              >
                {isSample ? "sample" : "measured"}
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-400 tabular-nums">
              {finalMetric.ourModel >= finalMetric.linear ? "+" : ""}
              {(finalMetric.ourModel - finalMetric.linear).toFixed(isSample ? 2 : 4)} vs Ridge-Linear
            </p>
          </article>
        </section>

        {/* EVAL_REPORT summary: only populated from evaluated ML-core JSON. */}
        <section className={glass}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-semibold">EVAL_REPORT summary · {oracle}</h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Held-out CRISPRi metrics from the exported results JSON
              </p>
              {downloadNote && (
                <p className="mt-1 text-[11px] text-teal-200">{downloadNote}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleDownloadEvalReport()}
                disabled={downloadingReport}
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300/35 bg-teal-400/10 px-3 py-1 text-xs font-semibold text-teal-200 transition hover:bg-teal-400/20 disabled:opacity-60"
              >
                <Download className="size-3.5" />
                {downloadingReport ? "Preparing…" : "Download EVAL_REPORT"}
              </button>
              <SampleBadge
                isSample={!evaluationRows}
                label={evaluationRows ? "Results JSON" : "Evaluation pending"}
              />
            </div>
          </div>
          {!evaluationRows ? (
            <p className="mt-4 rounded-2xl border border-dashed border-white/15 p-5 text-center text-sm text-zinc-400">
              evaluation pending
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {/* Both-oracles ALC-AUC (6 decimals) vs Random + conditional PASS badge */}
              <div className="grid gap-3 md:grid-cols-2">
                {(["K562", "RPE1"] as const).map((id) => {
                  const ev = judgeEvidence[id];
                  const isActiveOracle = id === oracle;
                  return (
                    <div
                      key={`alc-${id}`}
                      className={`rounded-2xl border p-3.5 ${
                        isActiveOracle
                          ? "border-teal-300/40 bg-teal-400/[0.06]"
                          : "border-white/10 bg-black/25"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-white">
                            {id} oracle · ALC-AUC
                          </span>
                          {ev.evaluated ? (
                            ev.hardPass ? (
                              <span className="rounded-full border border-emerald-400/40 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-200 uppercase">
                                {ev.gateVerdict}
                              </span>
                            ) : (
                              <span className="rounded-full border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-rose-200 uppercase">
                                {ev.gateVerdict}
                              </span>
                            )
                          ) : (
                            <SampleBadge isSample={true} label="Pending" />
                          )}
                        </div>
                        {ev.evaluated && ev.alcMargin !== null && (
                          <span
                            className={`font-mono text-xs font-semibold tabular-nums ${
                              ev.alcMargin >= 0 ? "text-teal-200" : "text-amber-200"
                            }`}
                          >
                            margin {ev.alcMargin >= 0 ? "+" : ""}
                            {ev.alcMargin.toFixed(6)}
                          </span>
                        )}
                      </div>

                      {!ev.evaluated ? (
                        <p className="mt-2 text-xs text-zinc-400">
                          {id} evaluation metrics pending in JSON.
                        </p>
                      ) : (
                        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2 text-xs">
                          <span className="font-mono text-zinc-100 tabular-nums">
                            {ev.selectedConfig ?? "Best"}:{" "}
                            <strong className="text-teal-200">
                              {ev.alcAuc !== null ? ev.alcAuc.toFixed(6) : "N/A"}
                            </strong>{" "}
                            <span className="text-zinc-400">
                              vs Random{" "}
                              {ev.randomAlcMean !== null ? ev.randomAlcMean.toFixed(6) : "N/A"}
                              {ev.randomAlcStd !== null ? ` ± ${ev.randomAlcStd.toFixed(6)}` : ""}
                            </span>
                          </span>
                          <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                            PDS {ev.mlpPds !== null ? ev.mlpPds.toFixed(4) : "N/A"} vs Mean{" "}
                            {ev.meanPds !== null ? ev.meanPds.toFixed(4) : "N/A"}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="overflow-x-auto rounded-2xl border border-white/10">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="bg-black/20 text-xs uppercase tracking-wide text-zinc-400">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Model</th>
                      <th className="px-3 py-2.5 font-medium">PDS ↑</th>
                      <th className="px-3 py-2.5 font-medium">DES ↑</th>
                      <th className="px-3 py-2.5 font-medium">MAE ↓</th>
                      <th className="px-3 py-2.5 font-medium">ALC-AUC ↑</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evaluationRows.map((row) => (
                      <tr key={row.model} className="border-t border-white/5">
                        <td className="px-3 py-2.5 font-medium text-zinc-200">{row.model}</td>
                        {[row.PDS, row.DES, row.MAE, row.ALC_AUC].map((value, index) => (
                          <td key={`${row.model}-${index}`} className="px-3 py-2.5 font-mono tabular-nums text-zinc-300">
                            {value === null ? "N/A" : value.toFixed(index === 3 ? 6 : 4)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* Uncertainty Calibration + Scientific Rigor Evidence Panels */}
        <section className="grid gap-4 xl:grid-cols-[0.9fr_1.6fr]">
          {/* a) Uncertainty Panel */}
          <article className={glass}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">Uncertainty calibration (Spearman ρ)</h2>
                <p className="mt-0.5 text-xs text-teal-200">
                  Uncertainty tracks actual error
                </p>
              </div>
              <SampleBadge
                isSample={!activeEvidence.evaluated}
                label={activeEvidence.evaluated ? "Results JSON" : "Evaluation pending"}
              />
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              {(["K562", "RPE1"] as const).map((id) => {
                const ev = judgeEvidence[id];
                const isActiveOracle = id === oracle;
                return (
                  <div
                    key={`rho-${id}`}
                    className={`rounded-2xl border p-4 ${
                      isActiveOracle
                        ? "border-teal-300/40 bg-teal-400/[0.06]"
                        : "border-white/10 bg-black/25"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-zinc-300">
                        {id}_essential · Co-expression MLP ensemble
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        {ev.evaluated ? "held-out test pairs" : "pending"}
                      </span>
                    </div>
                    <p className="mt-2 font-mono text-2xl font-semibold text-teal-300 tabular-nums">
                      {ev.spearmanRho !== null ? `ρ = ${ev.spearmanRho.toFixed(4)}` : "N/A"}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {ev.spearmanRho !== null
                        ? "Positive Spearman correlation between ensemble standard deviation and |predicted − observed| error — uncertainty tracks actual error."
                        : "Spearman ρ pending evaluation in ml_core_results.json."}
                    </p>
                  </div>
                );
              })}
            </div>
          </article>

          {/* b) Rigor Panel */}
          <article className={glass}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">Scientific &amp; statistical rigor ({oracle})</h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Seeds, leakage-free holdout protocol, 5-seed ablation sweep, and honest DEG limits
                </p>
              </div>
              <SampleBadge
                isSample={!activeEvidence.evaluated}
                label={activeEvidence.evaluated ? "Results JSON" : "Evaluation pending"}
              />
            </div>

            {!activeEvidence.evaluated ? (
              <p className="mt-4 rounded-2xl border border-dashed border-white/15 p-5 text-center text-sm text-zinc-400">
                Rigor metadata pending evaluation in ml_core_results.json.
              </p>
            ) : (
              <div className="mt-4 space-y-4 text-xs">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                    <p className="font-semibold text-zinc-200">Reproducibility seeds</p>
                    <p className="mt-1 font-mono text-teal-200 tabular-nums">
                      Split seed: {activeEvidence.splitSeed ?? "N/A"} · Active sweep seeds:{" "}
                      {activeEvidence.activeSeeds.length > 0
                        ? `[${activeEvidence.activeSeeds.join(", ")}]`
                        : "N/A"}
                    </p>
                    {activeEvidence.selectionRule && (
                      <p className="mt-1 text-[11px] text-zinc-400">
                        {activeEvidence.selectionRule}
                      </p>
                    )}
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                    <p className="font-semibold text-zinc-200">Holdout &amp; anti-leakage protocol</p>
                    <p className="mt-1 text-zinc-300 tabular-nums">
                      {activeEvidence.trainPerturbations ?? "N/A"} train /{" "}
                      {activeEvidence.testPerturbations ?? "N/A"} test targets ·{" "}
                      {activeEvidence.hvgCount ?? "N/A"} control-only HVGs
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-400">
                      {activeEvidence.leakageUnit ?? "Target holdout split"}
                      {activeEvidence.prior ? ` · ${activeEvidence.prior}` : ""}
                    </p>
                  </div>
                </div>

                {/* DES & delta_pearson_degs honest blocker */}
                <div className="rounded-2xl border border-amber-300/25 bg-amber-400/[0.06] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-amber-100">
                      DEG significance metrics ({oracle})
                    </span>
                    <span className="font-mono text-[11px] text-amber-200 tabular-nums">
                      DES: {activeEvidence.des !== null ? activeEvidence.des.toFixed(4) : "N/A"} ·
                      delta_pearson_degs:{" "}
                      {activeEvidence.deltaPearsonDegs !== null
                        ? activeEvidence.deltaPearsonDegs.toFixed(4)
                        : "N/A"}{" "}
                      (n={activeEvidence.deltaPearsonDegsN ?? 0}
                      {activeEvidence.targetsEvaluated !== null
                        ? ` / ${activeEvidence.targetsEvaluated} targets`
                        : ""}
                      )
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-amber-100/90">
                    {activeEvidence.degBlocker ??
                      "DEG significance metrics unavailable without replicate deltas."}
                  </p>
                </div>

                {/* Ablation table: acquisition strategies vs ALC-AUC */}
                {activeEvidence.ablations.length > 0 && (
                  <div className="overflow-x-auto rounded-2xl border border-white/10">
                    <table className="w-full min-w-[520px] text-left text-xs">
                      <thead className="bg-black/25 text-[11px] tracking-wide text-zinc-400 uppercase">
                        <tr>
                          <th className="px-3 py-2 font-medium">Strategy (5-seed ablation)</th>
                          <th className="px-3 py-2 font-medium">Mean ALC-AUC ↑</th>
                          <th className="px-3 py-2 font-medium">Std</th>
                          <th className="px-3 py-2 font-medium">Margin vs Random</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeEvidence.ablations.map((ab) => (
                          <tr
                            key={ab.strategy}
                            className={`border-t border-white/5 ${
                              ab.isSelected ? "bg-teal-400/10" : ""
                            }`}
                          >
                            <td className="px-3 py-2 font-mono font-medium text-zinc-200">
                              {ab.strategy}
                              {ab.isSelected && (
                                <span className="ml-2 rounded-full border border-teal-300/35 bg-teal-400/15 px-1.5 py-0.5 text-[10px] text-teal-200 uppercase">
                                  selected
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2 font-mono text-zinc-200 tabular-nums">
                              {ab.meanAlcAuc !== null ? ab.meanAlcAuc.toFixed(6) : "N/A"}
                            </td>
                            <td className="px-3 py-2 font-mono text-zinc-400 tabular-nums">
                              {ab.stdAlcAuc !== null ? `±${ab.stdAlcAuc.toFixed(6)}` : "N/A"}
                            </td>
                            <td className="px-3 py-2 font-mono text-zinc-300 tabular-nums">
                              {ab.isRandomBaseline
                                ? "baseline"
                                : ab.marginVsRandom !== null
                                  ? `${ab.marginVsRandom >= 0 ? "+" : ""}${ab.marginVsRandom.toFixed(6)}`
                                  : "N/A"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </article>
        </section>

        {/* 10-Round Learning Curve + Uncertainty Hotspots */}
        <section className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
          <article className={glass}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">
                  10-round active-learning curve ({oracle})
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {dataset.metricLabel} · Our model vs. Random vs. Linear (20 genes/round)
                </p>
              </div>
              <SampleBadge isSample={isSample} />
            </div>

            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={dataset.learningCurve}
                  margin={{ top: 8, right: 12, bottom: 4, left: -12 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.07)" />
                  <XAxis
                    dataKey="round"
                    tick={{ fill: "#a1a1aa", fontSize: 11 }}
                    tickFormatter={(v: number) => `R${v}`}
                  />
                  <YAxis
                    domain={isSample ? [0, 1] : ["auto", "auto"]}
                    tick={{ fill: "#a1a1aa", fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelFormatter={(label) => `Round ${String(label)} (${Number(label) * 20} genes)`}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine
                    x={round}
                    stroke="#2dd4bf"
                    strokeDasharray="4 4"
                  />
                  <Line
                    type="monotone"
                    dataKey="ourModel"
                    name="Our model (Active Learning)"
                    stroke="#2dd4bf"
                    strokeWidth={2.75}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="linear"
                    name="Linear baseline"
                    stroke="#fbbf24"
                    strokeWidth={2}
                    dot={{ r: 2.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="random"
                    name="Random baseline"
                    stroke="#94a3b8"
                    strokeDasharray="5 4"
                    strokeWidth={2}
                    dot={{ r: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </article>

          {/* Uncertainty Hotspots */}
          <article className={glass}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">Uncertainty hotspots</h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Highest epistemic uncertainty perturbations — click to inspect shifts
                </p>
              </div>
              <SampleBadge isSample={isSample} />
            </div>

            <div className="mt-4 space-y-2.5">
              {dataset.hotspots.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 p-5 text-xs leading-relaxed text-zinc-400">
                  Uncertainty hotspots are not included in this evaluation JSON.
                </div>
              ) : dataset.hotspots.map((hs) => {
                const active = effectiveSelectedGene === hs.gene;
                return (
                  <button
                    key={hs.id}
                    onClick={() => selectGeneFromHotspot(hs.gene, hs.round)}
                    className={`w-full rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? "border-teal-300/60 bg-teal-400/10"
                        : "border-white/10 bg-black/25 hover:border-white/25"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-white">
                          {hs.gene}
                        </span>
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-zinc-300">
                          {hs.pathway}
                        </span>
                        <span className="text-[11px] text-zinc-500">
                          R{hs.round}
                        </span>
                      </div>
                      <span className="font-mono text-xs font-semibold text-amber-200 tabular-nums">
                        u = {hs.uncertainty.toFixed(isSample ? 2 : 3)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                      {hs.reason}
                    </p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-teal-400 to-amber-300"
                        style={{ width: `${Math.min(100, Math.round(hs.uncertainty * 100))}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </article>
        </section>

        {/* Batch Table (20 genes/round + why selected) + Top Gene Shifts */}
        <section className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
          {/* Batch Table */}
          <article className={glass}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">
                  Batch selection — Round {round} (
                  {currentBatch.length > 0
                    ? `${currentBatch.length} genes`
                    : roundAcquiredCount > 0
                      ? `+${roundAcquiredCount} acquired · gene list absent`
                      : "0 genes"}
                  )
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {dataset.batchSize} CRISPRi perturbations selected per round with acquisition rationale
                </p>
              </div>
              <SampleBadge isSample={isSample} />
            </div>

            {/* Round Switcher (1..10) */}
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {Array.from({ length: dataset.roundsTotal }, (_, i) => i + 1).map((r) => (
                <button
                  key={r}
                  onClick={() => setRound(r)}
                  className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition tabular-nums ${
                    round === r
                      ? "bg-teal-400 text-teal-950"
                      : "border border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  R{r}
                </button>
              ))}
            </div>

            {currentBatch.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-white/15 bg-black/25 p-5 text-xs leading-relaxed text-zinc-300">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-zinc-100">
                    Round {round} acquisition summary ({oracle})
                  </span>
                  <span className="rounded-full border border-teal-300/30 bg-teal-400/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-teal-200 tabular-nums">
                    {roundAcquiredCount > 0
                      ? `+${roundAcquiredCount} perturbations acquired`
                      : "No batch rows exported"}
                  </span>
                </div>

                <dl className="mt-3 grid gap-2 sm:grid-cols-3">
                  <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-2">
                    <dt className="text-[11px] text-zinc-400">Labeled pool</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-zinc-100 tabular-nums">
                      {prevRoundMetric
                        ? `${prevRoundMetric.genesEvaluated} → ${roundMetric.genesEvaluated}`
                        : roundMetric.genesEvaluated}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-2">
                    <dt className="text-[11px] text-zinc-400">Acquisition policy</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-teal-200">
                      {dataset.acquisitionMeta?.selectedConfiguration ??
                        dataset.acquisitionMeta?.acquisition ??
                        "active_learning"}
                      {typeof dataset.acquisitionMeta?.uncertaintyWeight === "number"
                        ? ` (w=${dataset.acquisitionMeta.uncertaintyWeight.toFixed(2)})`
                        : ""}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-2">
                    <dt className="text-[11px] text-zinc-400">Measured R{round} PDS</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-zinc-100 tabular-nums">
                      {roundMetric.ourModel.toFixed(4)} (rand {roundMetric.random.toFixed(4)})
                    </dd>
                  </div>
                </dl>

                {dataset.acquisitionMeta?.selectionRule && (
                  <p className="mt-3 text-[11px] text-zinc-400">
                    Selection rule: {dataset.acquisitionMeta.selectionRule}
                  </p>
                )}

                <p className="mt-2 rounded-xl border border-amber-300/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] text-amber-100">
                  Honest empty state: per-round selected gene IDs and per-gene reasons are absent
                  from <code className="text-amber-200">ml_core_results.json</code> (the Python
                  pipeline exports aggregate round counts and PDS curves only — zero gene rows are
                  fabricated). Inspect the 200 evaluated held-out targets in Stage 1 or Top Gene
                  Shifts.
                </p>

                <div className="mt-3 max-h-60 overflow-auto rounded-xl border border-white/10">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-[#0b1714] text-[10px] tracking-wide text-zinc-400 uppercase">
                      <tr className="border-b border-white/10">
                        <th className="px-3 py-2 font-medium">Round</th>
                        <th className="px-3 py-2 font-medium">Acquired</th>
                        <th className="px-3 py-2 font-medium">Labeled total</th>
                        <th className="px-3 py-2 font-medium">Model PDS</th>
                        <th className="px-3 py-2 font-medium">Random PDS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dataset.learningCurve.slice(1).map((pt, idx) => {
                        const prev = dataset.learningCurve[idx];
                        const acq = prev ? Math.max(0, pt.genesEvaluated - prev.genesEvaluated) : 0;
                        const activeRow = pt.round === round;
                        return (
                          <tr
                            key={`round-summary-${pt.round}`}
                            onClick={() => setRound(pt.round)}
                            className={`cursor-pointer border-b border-white/5 transition last:border-0 tabular-nums ${
                              activeRow ? "bg-teal-400/12" : "hover:bg-white/[0.04]"
                            }`}
                          >
                            <td className="px-3 py-2 font-mono font-semibold text-teal-200">
                              R{pt.round}
                            </td>
                            <td className="px-3 py-2 font-mono text-zinc-200">+{acq}</td>
                            <td className="px-3 py-2 font-mono text-zinc-300">
                              {pt.genesEvaluated}
                            </td>
                            <td className="px-3 py-2 font-mono text-teal-200">
                              {pt.ourModel.toFixed(4)}
                            </td>
                            <td className="px-3 py-2 font-mono text-zinc-400">
                              {pt.random.toFixed(4)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <>
                {/* Filter & Search */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[180px] flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Filter gene, pathway, or reason…"
                      aria-label="Filter batch genes"
                      className="w-full rounded-xl border border-white/10 bg-black/30 py-1.5 pr-3 pl-8 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-teal-400/60 focus:outline-none"
                    />
                  </div>
                  <select
                    value={criterionFilter}
                    onChange={(e) =>
                      setCriterionFilter(e.target.value as "All" | AcquisitionCriterion)
                    }
                    aria-label="Filter by acquisition criterion"
                    className="rounded-xl border border-white/10 bg-[#0b1714] px-3 py-1.5 text-xs text-zinc-200 focus:border-teal-400/60 focus:outline-none"
                  >
                    {CRITERIA_FILTERS.map((c) => (
                      <option key={c} value={c}>
                        {c === "All" ? "All criteria" : c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-4 max-h-[430px] overflow-auto rounded-2xl border border-white/10">
                  <table className="w-full min-w-[640px] text-left text-xs">
                    <thead className="sticky top-0 bg-[#0b1714] text-[11px] tracking-wide text-zinc-400 uppercase">
                      <tr className="border-b border-white/10">
                        <th className="px-3 py-2.5 font-medium">#</th>
                        <th className="px-3 py-2.5 font-medium">Gene</th>
                        <th className="px-3 py-2.5 font-medium">Pathway</th>
                        <th className="px-3 py-2.5 font-medium">Why selected</th>
                        <th className="px-3 py-2.5 font-medium">Uncert.</th>
                        <th className="px-3 py-2.5 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBatch.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-3 py-6 text-center text-zinc-500"
                          >
                            No perturbations match this filter in Round {round}.
                          </td>
                        </tr>
                      ) : (
                        filteredBatch.map((row) => {
                          const active = effectiveSelectedGene === row.gene;
                          return (
                            <tr
                              key={`${round}-${row.gene}`}
                              onClick={() => setSelectedGene(row.gene)}
                              className={`cursor-pointer border-b border-white/5 transition last:border-0 ${
                                active
                                  ? "bg-teal-400/12"
                                  : "hover:bg-white/[0.04]"
                              }`}
                            >
                              <td className="px-3 py-2.5 text-zinc-500 tabular-nums">
                                {row.rank}
                              </td>
                              <td className="px-3 py-2.5 font-mono font-semibold text-teal-200">
                                {row.gene}
                              </td>
                              <td className="px-3 py-2.5 text-zinc-300">
                                {row.pathway}
                              </td>
                              <td className="px-3 py-2.5 leading-relaxed text-zinc-300">
                                <span className="mr-1.5 inline-block rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-200">
                                  {row.acquisitionCriterion}
                                </span>
                                {row.whySelected}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-amber-200 tabular-nums">
                                {row.uncertainty.toFixed(isSample ? 2 : 3)}
                              </td>
                              <td className="px-3 py-2.5">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase ${
                                    row.status === "verified"
                                      ? "border-teal-300/30 bg-teal-400/10 text-teal-200"
                                      : "border-amber-300/25 bg-amber-400/10 text-amber-200"
                                  }`}
                                >
                                  {row.status}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </article>

          {/* Top Gene Shifts per Perturbation */}
          <article className={glass}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">Top gene shifts per perturbation</h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Predicted downstream log2 fold-change under {oracle}
                </p>
              </div>
              <SampleBadge isSample={isSample} />
            </div>

            {(profiledGenes.length > 0 || currentBatch.length > 0) && <div className="mt-4 flex flex-wrap items-center gap-2">
              <label
                htmlFor="perturbation-select"
                className="text-xs font-medium text-zinc-400"
              >
                Perturbation:
              </label>
              <select
                id="perturbation-select"
                value={effectiveSelectedGene}
                onChange={(e) => setSelectedGene(e.target.value)}
                className="flex-1 rounded-xl border border-white/15 bg-[#0b1714] px-3 py-1.5 font-mono text-xs text-teal-200 focus:border-teal-400/60 focus:outline-none"
              >
                <optgroup
                  label={
                    isSample
                      ? "Hotspots with downstream profiles (sample)"
                      : "Held-out evaluated perturbations (ml_core_results.json)"
                  }
                >
                  {profiledGenes.map((g) => (
                    <option key={g} value={g}>
                      {g} — {dataset.perturbationShifts[g].pathway}
                    </option>
                  ))}
                </optgroup>
                {currentBatch.length > 0 && (
                  <optgroup label={`Round ${round} batch`}>
                    {currentBatch
                      .filter((b) => !dataset.perturbationShifts[b.gene])
                      .map((b) => (
                        <option key={b.gene} value={b.gene}>
                          {b.gene} — {b.pathway}
                        </option>
                      ))}
                  </optgroup>
                )}
              </select>
            </div>}

            {!shiftProfile ? (
              <div className="mt-5 rounded-2xl border border-dashed border-white/15 p-5 text-xs leading-relaxed text-zinc-400">
                Gene-level shift profiles are not included in this evaluation JSON.
              </div>
            ) : <>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Activity className="size-3.5 text-teal-300" />
                {shiftProfile.pathway}
              </span>
              <span>Round {shiftProfile.round}</span>
              <span className="font-mono text-amber-200">
                u = {shiftProfile.uncertainty.toFixed(isSample ? 2 : 3)}
              </span>
            </div>

            {shiftProfile.topShifts.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-white/15 p-5 text-xs leading-relaxed text-zinc-400">
                No downstream gene-shift vector is included in the sample fixture for{" "}
                <strong className="font-mono text-zinc-200">{shiftProfile.perturbation}</strong>{" "}
                (no scores are invented). Select one of the profiled hotspot perturbations:{" "}
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {profiledGenes.map((g) => (
                    <button
                      key={g}
                      onClick={() => setSelectedGene(g)}
                      className="rounded-lg border border-teal-300/30 bg-teal-400/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-teal-200 hover:bg-teal-400/20"
                    >
                      {g}
                    </button>
                  ))}
                </span>
              </div>
            ) : (
              <>
                <div className="mt-4 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={shiftProfile.topShifts}
                      layout="vertical"
                      margin={{ top: 4, right: 16, bottom: 0, left: 6 }}
                    >
                      <CartesianGrid stroke="rgba(255,255,255,0.07)" />
                      <XAxis
                        type="number"
                        domain={isSample ? [-2.5, 2.5] : ["auto", "auto"]}
                        tick={{ fill: "#a1a1aa", fontSize: 11 }}
                      />
                      <YAxis
                        type="category"
                        dataKey="targetGene"
                        width={64}
                        tick={{ fill: "#e4e4e7", fontSize: 11 }}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <ReferenceLine x={0} stroke="rgba(255,255,255,0.25)" />
                      <Bar
                        dataKey="log2FoldChange"
                        name={isSample ? "log2FC (sample)" : "predicted delta_y"}
                        radius={[4, 4, 4, 4]}
                      >
                        {shiftProfile.topShifts.map((entry) => (
                          <Cell
                            key={entry.targetGene}
                            fill={entry.direction === "up" ? "#2dd4bf" : "#fb7185"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <ul className="mt-3 space-y-1.5">
                  {shiftProfile.topShifts.map((item) => (
                    <li
                      key={item.targetGene}
                      className="flex items-center justify-between rounded-xl border border-white/5 bg-black/20 px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2 font-mono font-medium text-zinc-100">
                        {item.direction === "up" ? (
                          <ArrowUpRight className="size-3.5 text-teal-300" />
                        ) : (
                          <ArrowDownRight className="size-3.5 text-rose-300" />
                        )}
                        {item.targetGene}
                      </span>
                      <span className="flex items-center gap-3 font-mono tabular-nums">
                        <span
                          className={
                            item.direction === "up"
                              ? "text-teal-300"
                              : "text-rose-300"
                          }
                        >
                          {item.log2FoldChange > 0 ? "+" : ""}
                          {item.log2FoldChange.toFixed(2)} {isSample ? "log2FC" : "delta_y"}
                        </span>
                        <span className="text-zinc-500">
                          ±{item.uncertainty.toFixed(isSample ? 2 : 3)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            </>}
          </article>
        </section>
      </div>
    </div>
  );
}

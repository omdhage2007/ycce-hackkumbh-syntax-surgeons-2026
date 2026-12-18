import { useEffect, useId, useMemo, useState, type KeyboardEvent } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Loader2,
  PowerOff,
  Search,
  Sparkles,
} from "lucide-react";
import {
  formatKnockdownSummary,
  type GeneKnockdownPrediction,
  type OracleGenePredictions,
} from "../lib/genePredictions";
import type { OracleId } from "../lib/triageData";

const glass =
  "rounded-3xl border border-white/10 bg-white/[0.045] p-5 shadow-[0_24px_60px_-32px_rgba(0,0,0,0.8)] backdrop-blur-xl";

function uncertaintyTone(prediction: GeneKnockdownPrediction): {
  label: string;
  classes: string;
} {
  const level = prediction.uncertaintyLevel?.toLowerCase();
  const value = prediction.uncertainty;
  const confSuffix =
    typeof prediction.modelConfidence === "number"
      ? ` · conf ${Math.round(prediction.modelConfidence * 100)}%`
      : "";
  if (level === "high" || (value !== null && value >= 0.6)) {
    return {
      label:
        (value !== null ? `High uncertainty · ${value.toFixed(3)}` : "High uncertainty") +
        confSuffix,
      classes: "border-rose-400/35 bg-rose-500/15 text-rose-200",
    };
  }
  if (level === "medium" || level === "moderate" || (value !== null && value >= 0.3)) {
    return {
      label:
        (value !== null ? `Moderate uncertainty · ${value.toFixed(3)}` : "Moderate uncertainty") +
        confSuffix,
      classes: "border-amber-300/35 bg-amber-400/15 text-amber-200",
    };
  }
  return {
    label:
      (value !== null ? `Low uncertainty · ${value.toFixed(3)}` : "Uncertainty N/A") +
      confSuffix,
    classes: "border-teal-300/35 bg-teal-400/15 text-teal-200",
  };
}

export default function VirtualCellSimulator({
  oracle,
  predictions,
  loading,
}: {
  oracle: OracleId;
  predictions: OracleGenePredictions;
  loading: boolean;
}) {
  const listboxId = useId();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [listOpen, setListOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedGene, setSelectedGene] = useState<string>("");
  const [switchedOffGene, setSwitchedOffGene] = useState<string | null>(null);

  // Debounce gene search input (200 ms)
  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim().toLowerCase());
    }, 200);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  const genes = predictions.genes;
  const isReady = predictions.status === "ready" && genes.length > 0;

  const filteredGenes = useMemo(() => {
    if (!debouncedQuery) return genes.slice(0, 60);
    return genes
      .filter(
        (g) =>
          g.targetGene.toLowerCase().includes(debouncedQuery) ||
          (g.pathway && g.pathway.toLowerCase().includes(debouncedQuery)),
      )
      .slice(0, 60);
  }, [genes, debouncedQuery]);

  const effectiveSelectedGene =
    genes.some((g) => g.targetGene === selectedGene)
      ? selectedGene
      : (filteredGenes[0]?.targetGene ?? genes[0]?.targetGene ?? "");

  const activePrediction = useMemo(
    () =>
      switchedOffGene
        ? (genes.find((g) => g.targetGene === switchedOffGene) ?? null)
        : null,
    [genes, switchedOffGene],
  );

  const maxAbsDelta = useMemo(() => {
    if (!activePrediction) return 1;
    const all = [...activePrediction.topUp, ...activePrediction.topDown].map((s) =>
      Math.abs(s.delta),
    );
    return Math.max(0.01, ...all);
  }, [activePrediction]);

  const chooseGene = (gene: string, triggerSwitchOff = false) => {
    setSelectedGene(gene);
    setSearchInput(gene);
    setListOpen(false);
    if (triggerSwitchOff) {
      setSwitchedOffGene(gene);
    }
  };

  const handleSwitchOff = () => {
    if (!isReady || !effectiveSelectedGene) return;
    setSwitchedOffGene(effectiveSelectedGene);
    setListOpen(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!isReady) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setListOpen(true);
      setActiveIndex((idx) =>
        filteredGenes.length === 0 ? 0 : (idx + 1) % filteredGenes.length,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setListOpen(true);
      setActiveIndex((idx) =>
        filteredGenes.length === 0
          ? 0
          : (idx - 1 + filteredGenes.length) % filteredGenes.length,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target =
        filteredGenes[Math.min(activeIndex, Math.max(0, filteredGenes.length - 1))]
          ?.targetGene ?? effectiveSelectedGene;
      if (target) chooseGene(target, true);
    } else if (e.key === "Escape") {
      setListOpen(false);
    }
  };

  const boundedIndex =
    filteredGenes.length === 0
      ? -1
      : Math.min(activeIndex, filteredGenes.length - 1);
  const activeOptionId =
    listOpen && boundedIndex >= 0
      ? `${listboxId}-opt-${filteredGenes[boundedIndex].targetGene}`
      : undefined;

  return (
    <section
      aria-labelledby="virtual-cell-sim-title"
      className={`${glass} border-teal-400/25 bg-[radial-gradient(circle_at_top_right,rgba(45,212,191,0.12),transparent_48%)]`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold tracking-[0.18em] text-teal-300 uppercase">
              Stage 1 · Primary Demo
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${
                isReady
                  ? "border-teal-300/35 bg-teal-400/10 text-teal-200"
                  : "border-amber-300/30 bg-amber-400/10 text-amber-200"
              }`}
            >
              {isReady ? `${oracle} predictions ready` : "predictions generating"}
            </span>
          </div>
          <h2 id="virtual-cell-sim-title" className="mt-1 text-2xl font-semibold tracking-tight">
            Virtual Cell Simulator{" "}
            <span className="text-zinc-500">· {oracle} CRISPRi knockdown</span>
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Pick a saved target gene in {oracle}, switch it OFF, and inspect precomputed top up/down
            transcriptional shifts from{" "}
            <code className="rounded bg-black/30 px-1.5 py-0.5 text-zinc-300">
              /gene_predictions.json
            </code>
            .
          </p>
          <p className="mt-1 text-xs text-zinc-500">The exported simulator shows up to 200 saved targets; the separate fresh blind test contains 412 K562 or 479 RPE1 targets. Those are a display subset and evaluation split, respectively.</p>
        </div>

        {isReady && (
          <span className="rounded-full border border-white/10 bg-black/30 px-3 py-1 text-xs text-zinc-300 tabular-nums">
            {genes.length} saved prediction examples
          </span>
        )}
      </div>

      {/* Controls: Searchable keyboard-accessible gene picker + Switch OFF gene */}
      <div className="mt-5 grid gap-3 lg:grid-cols-[1fr_auto]">
        <div className="relative">
          <label htmlFor="sim-gene-search" className="sr-only">
            Search target gene to switch off
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
          <input
            id="sim-gene-search"
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={listOpen && isReady}
            aria-controls={listboxId}
            aria-activedescendant={activeOptionId}
            disabled={!isReady}
            value={searchInput}
            onFocus={() => {
              if (isReady) setListOpen(true);
            }}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setActiveIndex(0);
              setListOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={
              isReady
                ? `Search ${oracle} gene symbol (e.g. ${genes[0]?.targetGene ?? "MYC"}) — Arrow keys + Enter`
                : `predictions generating for ${oracle}…`
            }
            className="w-full rounded-2xl border border-white/15 bg-black/35 py-3 pr-4 pl-10 font-mono text-sm text-zinc-100 placeholder:font-sans placeholder:text-zinc-500 focus:border-teal-400/70 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          />

          {listOpen && isReady && (
            <ul
              id={listboxId}
              role="listbox"
              aria-label={`${oracle} perturbation genes`}
              className="absolute z-30 mt-1.5 max-h-60 w-full overflow-auto rounded-2xl border border-white/15 bg-[#0b1714] p-1.5 shadow-2xl"
            >
              {filteredGenes.length === 0 ? (
                <li className="px-3 py-2.5 text-xs text-zinc-400">
                  No matching {oracle} gene in /gene_predictions.json.
                </li>
              ) : (
                filteredGenes.map((g, idx) => {
                  const isHighlighted = idx === boundedIndex;
                  const isSelected = g.targetGene === effectiveSelectedGene;
                  return (
                    <li
                      key={g.targetGene}
                      id={`${listboxId}-opt-${g.targetGene}`}
                      role="option"
                      aria-selected={isSelected}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        chooseGene(g.targetGene, false);
                      }}
                      className={`flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                        isHighlighted
                          ? "bg-teal-400/20 text-teal-100"
                          : isSelected
                            ? "bg-white/10 text-white"
                            : "text-zinc-300 hover:bg-white/[0.06]"
                      }`}
                    >
                      <span className="font-mono font-semibold">{g.targetGene}</span>
                      <span className="text-[11px] text-zinc-400">
                        {g.pathway ?? `${g.topUp.length}↑ / ${g.topDown.length}↓`}
                      </span>
                    </li>
                  );
                })
              )}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={handleSwitchOff}
          disabled={!isReady || !effectiveSelectedGene}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-400 px-5 py-3 text-sm font-semibold text-teal-950 transition hover:bg-teal-300 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-500"
        >
          <PowerOff className="size-4" />
          {isReady && effectiveSelectedGene
            ? `Switch OFF ${effectiveSelectedGene}`
            : "Switch OFF gene"}
        </button>
      </div>

      {/* Quick keyboard-focusable gene chips when ready */}
      {isReady && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] text-zinc-500">Quick pick ({oracle}):</span>
          {genes.slice(0, 8).map((g) => {
            const active = effectiveSelectedGene === g.targetGene;
            return (
              <button
                key={g.targetGene}
                type="button"
                onClick={() => chooseGene(g.targetGene, true)}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                  active
                    ? "border-teal-300/60 bg-teal-400/15 text-teal-200"
                    : "border-white/10 bg-black/25 text-zinc-300 hover:border-white/25"
                }`}
              >
                {g.targetGene}
              </button>
            );
          })}
        </div>
      )}

      {/* Output area */}
      {loading ? (
        <div className="mt-5 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 p-8 text-sm text-zinc-400">
          <Loader2 className="size-4 animate-spin text-teal-300" />
          Loading /gene_predictions.json…
        </div>
      ) : !isReady ? (
        <div
          role="status"
          className="mt-5 rounded-2xl border border-dashed border-amber-300/30 bg-amber-400/[0.06] p-6 text-center"
        >
          <p className="font-mono text-sm font-semibold text-amber-200">
            predictions generating
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
            <code className="rounded bg-black/30 px-1.5 py-0.5 text-zinc-300">
              /gene_predictions.json
            </code>{" "}
            is not available yet for the <strong className="text-zinc-200">{oracle}</strong>{" "}
            oracle. No synthetic gene predictions are fabricated — Stage 2 active-learning
            proof panels remain active below.
          </p>
        </div>
      ) : !activePrediction ? (
        <div className="mt-5 rounded-2xl border border-dashed border-white/15 p-6 text-center text-sm text-zinc-400">
          Select a gene above and press{" "}
          <strong className="text-teal-300">Switch OFF {effectiveSelectedGene}</strong> to
          simulate the {oracle} knockdown response.
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {/* Plain-language summary + uncertainty badge */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/30 p-4">
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-teal-300" />
              <div>
                <p className="text-sm font-medium text-white">
                  {formatKnockdownSummary(activePrediction)}
                </p>
                {activePrediction.pathway && (
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Perturbed pathway: {activePrediction.pathway} · Oracle: {oracle}
                  </p>
                )}
              </div>
            </div>
            <span
              className={`rounded-full border px-3 py-1 font-mono text-xs font-semibold ${uncertaintyTone(activePrediction).classes}`}
            >
              {uncertaintyTone(activePrediction).label}
            </span>
          </div>

          {/* Top Up (green bars) & Top Down (red bars) */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Top Up Genes */}
            <div className="rounded-2xl border border-emerald-400/20 bg-black/25 p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-emerald-300 uppercase">
                <ArrowUpRight className="size-4" />
                Top up-regulated genes
              </h3>
              {activePrediction.topUp.length === 0 ? (
                <p className="mt-3 text-xs text-zinc-500">
                  No up-regulated targets reported.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {activePrediction.topUp.map((item) => {
                    const widthPct = Math.max(
                      6,
                      Math.round((Math.abs(item.delta) / maxAbsDelta) * 100),
                    );
                    return (
                      <li key={`up-${item.gene}`} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold text-zinc-100">
                            {item.gene}
                          </span>
                          <span className="font-mono font-medium text-emerald-300 tabular-nums">
                            +{item.delta.toFixed(2)}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                            style={{ width: `${widthPct}%` }}
                            aria-label={`${item.gene} up +${item.delta.toFixed(2)}`}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Top Down Genes */}
            <div className="rounded-2xl border border-rose-400/20 bg-black/25 p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-rose-300 uppercase">
                <ArrowDownRight className="size-4" />
                Top down-regulated genes
              </h3>
              {activePrediction.topDown.length === 0 ? (
                <p className="mt-3 text-xs text-zinc-500">
                  No down-regulated targets reported.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {activePrediction.topDown.map((item) => {
                    const widthPct = Math.max(
                      6,
                      Math.round((Math.abs(item.delta) / maxAbsDelta) * 100),
                    );
                    return (
                      <li key={`down-${item.gene}`} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold text-zinc-100">
                            {item.gene}
                          </span>
                          <span className="font-mono font-medium text-rose-300 tabular-nums">
                            {item.delta.toFixed(2)}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-rose-500 transition-all duration-300"
                            style={{ width: `${widthPct}%` }}
                            aria-label={`${item.gene} down ${item.delta.toFixed(2)}`}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

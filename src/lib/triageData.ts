export type OracleId = "K562" | "RPE1";

export type AcquisitionCriterion =
  | "Epistatic / BALD"
  | "Ensemble disagreement"
  | "Cluster boundary"
  | "Pathway diversity";

export interface LearningCurvePoint {
  round: number;
  genesEvaluated: number;
  ourModel: number;
  random: number;
  linear: number;
}

export interface BatchGeneSelection {
  rank: number;
  gene: string;
  pathway: string;
  whySelected: string;
  acquisitionCriterion: AcquisitionCriterion;
  uncertainty: number;
  predictedShift: number;
  status: "sample" | "verified";
}

export interface UncertaintyHotspot {
  id: string;
  gene: string;
  pathway: string;
  round: number;
  uncertainty: number;
  ensembleSpread: number;
  reason: string;
}

export interface DownstreamGeneShift {
  targetGene: string;
  log2FoldChange: number;
  uncertainty: number;
  direction: "up" | "down";
}

export interface PerturbationShiftProfile {
  perturbation: string;
  pathway: string;
  round: number;
  uncertainty: number;
  topShifts: DownstreamGeneShift[];
}

export interface OracleTriageDataset {
  oracle: OracleId;
  cellLineName: string;
  assayContext: string;
  metricLabel: string;
  roundsTotal: number;
  batchSize: number;
  dataOrigin: "sample" | "results-json";
  sourceNote: string;
  acquisitionMeta?: {
    selectedConfiguration?: string;
    acquisition?: string;
    uncertaintyWeight?: number;
    selectionRule?: string;
    alcAuc?: number | null;
  };
  learningCurve: LearningCurvePoint[];
  batches: Record<number, BatchGeneSelection[]>;
  hotspots: UncertaintyHotspot[];
  perturbationShifts: Record<string, PerturbationShiftProfile>;
}

export interface TriageResultsFile {
  schemaVersion: "1.0";
  dataOrigin: "sample" | "results-json";
  generatedAt: string;
  oracles: Record<OracleId, OracleTriageDataset>;
}

export interface MlCoreBaselineMetrics {
  PDS?: number | null;
  DES?: number | null;
  delta_pearson_degs?: number | null;
  delta_pearson_degs_n?: number | null;
  MAE?: number | null;
  spearman_rho_uncertainty_vs_error?: number | null;
}

export interface MlCoreSweepStrategy {
  seeds?: number[];
  mean_ALC_AUC?: number | null;
  std_ALC_AUC?: number | null;
  runs?: Array<{ PDS_curve?: number[]; final_metrics?: MlCoreBaselineMetrics }>;
}

export interface MlCoreDatasetResults {
  status: string;
  shape?: { observations?: number; genes?: number };
  perturbations?: number;
  hvg_count?: number;
  hvg_selection?: string;
  prior?: string;
  split?: {
    train_perturbations?: number;
    test_perturbations?: number;
    seed?: number;
    leakage_unit?: string;
  };
  baselines?: Record<string, MlCoreBaselineMetrics>;
  gene_predictions?: unknown[];
  batches?: unknown;
  active_learning?: {
    seed?: number;
    acquisition?: string;
    uncertainty_weight?: number;
    selected_configuration?: string;
    selection_rule?: string;
    PDS_curve?: number[];
    labeled_counts?: number[];
    ALC_AUC?: number | null;
    final_metrics?: MlCoreBaselineMetrics;
    batches?: unknown;
    round_batches?: unknown;
    selected_batches?: unknown;
    round_selections?: unknown;
    acquisition_sweep?: Record<string, MlCoreSweepStrategy>;
    deg_derivation?: {
      method?: string | null;
      targets_evaluated?: number | null;
      blocker?: string | null;
      scoreable_targets?: number | null;
    };
    uniform_random_5_seed_summary?: {
      seeds?: number[];
      mean_ALC_AUC?: number | null;
      std_ALC_AUC?: number | null;
      mean_final_PDS?: number | null;
      std_final_PDS?: number | null;
      runs?: Array<{ PDS_curve?: number[]; final_metrics?: MlCoreBaselineMetrics }>;
    };
    hard_disqualifier_pass?: boolean;
    gate_verdict?: string;
    gate_note?: string;
  };
}

export interface MlCoreResultsFile {
  schema_version: 1;
  status: string;
  source?: string;
  run_mode?: string;
  generatedAt?: string;
  seed?: number;
  datasets?: Partial<Record<"K562_essential" | "RPE1_essential", MlCoreDatasetResults>>;
}

export interface EvaluationSummaryRow {
  model: string;
  PDS: number | null;
  DES: number | null;
  MAE: number | null;
  ALC_AUC: number | null;
}

export interface AblationStrategyRow {
  strategy: string;
  meanAlcAuc: number | null;
  stdAlcAuc: number | null;
  marginVsRandom: number | null;
  seeds: number[];
  isSelected: boolean;
  isRandomBaseline?: boolean;
}

export interface OracleJudgeEvidence {
  oracle: OracleId;
  evaluated: boolean;
  mlpPds: number | null;
  meanPds: number | null;
  hardPass: boolean;
  gateVerdict: string;
  spearmanRho: number | null;
  alcAuc: number | null;
  randomAlcMean: number | null;
  randomAlcStd: number | null;
  alcMargin: number | null;
  selectedConfig: string | null;
  selectionRule: string | null;
  splitSeed: number | null;
  activeSeeds: number[];
  trainPerturbations: number | null;
  testPerturbations: number | null;
  leakageUnit: string | null;
  hvgCount: number | null;
  hvgSelection: string | null;
  prior: string | null;
  des: number | null;
  deltaPearsonDegs: number | null;
  deltaPearsonDegsN: number | null;
  degMethod: string | null;
  degBlocker: string | null;
  targetsEvaluated: number | null;
  ablations: AblationStrategyRow[];
}

const K562_GENE_POOL: Array<[string, string]> = [
  // Round 1 (20)
  ["MYC", "Transcriptional Myc"], ["GATA1", "Erythroid TF"], ["BCR", "Kinase fusion"], ["ABL1", "Tyrosine kinase"],
  ["STAT5A", "JAK-STAT"], ["RPS6", "Ribosome / translation"], ["TP53", "DNA damage"], ["EIF2S1", "ISR / translation"],
  ["HSP90AA1", "Chaperone / proteostasis"], ["CDK6", "Cell cycle G1/S"], ["NPM1", "Nucleolar / ribosome"], ["DNMT1", "DNA methylation"],
  ["EZH2", "PRC2 chromatin"], ["POLR2A", "RNA Pol II"], ["SF3B1", "Spliceosome"], ["MDM2", "p53 checkpoint"],
  ["BCL2L1", "Apoptosis"], ["BRD4", "BET bromodomain"], ["KDM1A", "Histone demethylase"], ["PRMT5", "Arginine methyltransferase"],
  // Round 2 (20)
  ["RPL11", "Ribosome stress"], ["RPL5", "Ribosome stress"], ["EIF4E", "Cap translation"], ["MTOR", "mTORC1 signaling"],
  ["RPTOR", "mTORC1 signaling"], ["AKT1", "PI3K-AKT"], ["PIK3CA", "PI3K-AKT"], ["KRAS", "MAPK signaling"],
  ["MAPK1", "ERK / MAPK"], ["MAP2K1", "MEK / MAPK"], ["JAK2", "JAK-STAT"], ["PIM1", "Survival kinase"],
  ["TAL1", "Hematopoietic TF"], ["LMO2", "Hematopoietic TF"], ["RUNX1", "Lineage TF"], ["SPI1", "Myeloid TF"],
  ["CEBPA", "Myeloid TF"], ["IKZF1", "Zinc-finger TF"], ["ERG", "ETS transcription"], ["FLI1", "ETS transcription"],
  // Round 3 (20)
  ["MED1", "Mediator complex"], ["MED12", "Mediator complex"], ["CDK8", "Mediator kinase"], ["CDK9", "P-TEFb elongation"],
  ["CCNT1", "P-TEFb elongation"], ["SUPT5H", "DSIF elongation"], ["NELFA", "Pol II pausing"], ["EP300", "Histone acetyltransferase"],
  ["CREBBP", "Histone acetyltransferase"], ["KAT2A", "SAGA complex"], ["HDAC1", "Chromatin deacetylase"], ["HDAC3", "Chromatin deacetylase"],
  ["SMARCA4", "SWI/SNF remodeling"], ["ARID1A", "SWI/SNF remodeling"], ["CHD4", "NuRD complex"], ["MBD3", "NuRD complex"],
  ["KMT2A", "H3K4 methyltransferase"], ["SETD1A", "H3K4 methyltransferase"], ["SUZ12", "PRC2 chromatin"], ["EED", "PRC2 chromatin"],
  // Round 4 (20)
  ["U2AF1", "Spliceosome"], ["SRSF2", "Spliceosome"], ["ZRSR2", "Spliceosome"], ["PRPF8", "Spliceosome core"],
  ["SNRNP200", "Spliceosome helicase"], ["DDX5", "RNA helicase"], ["DHX9", "RNA helicase"], ["HNRNPK", "RNA binding"],
  ["ELAVL1", "mRNA stability"], ["PABPC1", "Poly(A) translation"], ["XRN1", "RNA decay"], ["DIS3", "RNA exosome"],
  ["EXOSC3", "RNA exosome"], ["METTL3", "m6A writer"], ["YTHDF2", "m6A reader"], ["FTO", "m6A eraser"],
  ["NOP56", "rRNA processing"], ["FBL", "rRNA methyltransferase"], ["DKC1", "snoRNP pseudouridine"], ["BOP1", "Ribosome biogenesis"],
  // Round 5 (20)
  ["HSPA5", "ER stress / UPR"], ["ERN1", "IRE1 UPR"], ["XBP1", "UPR TF"], ["ATF4", "Integrated stress"],
  ["DDIT3", "CHOP stress"], ["EIF2AK3", "PERK kinase"], ["ATF6", "UPR TF"], ["CANX", "ER folding"],
  ["CALR", "ER chaperone"], ["PDIA3", "Disulfide isomerase"], ["VCP", "ERAD / p97"], ["PSMB5", "20S proteasome"],
  ["PSMD1", "19S proteasome"], ["UBE2N", "Ubiquitin E2"], ["CUL3", "Cullin E3 ligase"], ["KEAP1", "NRF2 redox sensor"],
  ["NFE2L2", "NRF2 antioxidant"], ["HMOX1", "Heme / oxidative"], ["TXNRD1", "Thioredoxin redox"], ["GPX4", "Lipid peroxide"],
  // Round 6 (20)
  ["ATP5F1A", "OXPHOS Complex V"], ["NDUFS1", "OXPHOS Complex I"], ["SDHB", "TCA / Complex II"], ["UQCRC1", "OXPHOS Complex III"],
  ["COX4I1", "OXPHOS Complex IV"], ["CS", "TCA cycle"], ["IDH1", "TCA / NADPH"], ["IDH2", "Mitochondrial IDH"],
  ["OGDH", "TCA dehydrogenase"], ["MDH2", "Malate dehydrogenase"], ["PKM", "Glycolysis"], ["LDHA", "Lactate dehydrogenase"],
  ["HK2", "Hexokinase"], ["PFKP", "Glycolysis"], ["SLC2A1", "Glucose transport"], ["G6PD", "Pentose phosphate"],
  ["SHMT2", "One-carbon mito"], ["MTHFD2", "One-carbon mito"], ["NAMPT", "NAD+ salvage"], ["SIRT1", "NAD+ deacetylase"],
  // Round 7 (20)
  ["AURKA", "Mitotic spindle"], ["AURKB", "Chromosome passenger"], ["PLK1", "Mitotic kinase"], ["BUB1B", "Spindle checkpoint"],
  ["MAD2L1", "Spindle checkpoint"], ["CDC20", "APC/C co-activator"], ["CDK1", "Mitotic CDK"], ["CCNB1", "Mitotic cyclin"],
  ["TOP2A", "DNA topoisomerase"], ["PCNA", "Replication fork"], ["MCM2", "Replication helicase"], ["RRM2", "Ribonucleotide reductase"],
  ["CHEK1", "Replication stress"], ["ATR", "Replication checkpoint"], ["ATM", "DSB sensor"], ["BRCA1", "Homologous repair"],
  ["RAD51", "Homologous repair"], ["PARP1", "DNA repair"], ["XRCC5", "NHEJ repair"], ["LIG4", "NHEJ ligase"],
  // Round 8 (20)
  ["KLF1", "Erythroid TF"], ["FOG1", "Erythroid cofactor"], ["HBZ", "Globin locus"], ["HBG1", "Fetal globin"],
  ["BCL11A", "Globin repressor"], ["SOX6", "Erythroid maturation"], ["EPOR", "Erythropoietin R"], ["KIT", "SCF receptor"],
  ["LYN", "Src-family kinase"], ["SRC", "Src kinase"], ["CRKL", "BCR-ABL adapter"], ["GRB2", "RTK adapter"],
  ["SOS1", "Ras GEF"], ["PTPN11", "SHP2 phosphatase"], ["CBL", "RTK E3 ligase"], ["VAV1", "Rho GEF"],
  ["RAC1", "Actin GTPase"], ["RHOA", "Cytoskeleton"], ["ROCK1", "Actomyosin"], ["ACTB", "Cytoskeleton"],
  // Round 9 (20)
  ["RAB7A", "Endolysosomal"], ["LAMP1", "Lysosome"], ["CTSB", "Cathepsin protease"], ["ATP6V1A", "V-ATPase"],
  ["BECN1", "Autophagy"], ["ATG5", "Autophagy"], ["ATG7", "Autophagy"], ["ULK1", "Autophagy kinase"],
  ["SQSTM1", "Selective autophagy"], ["TFEB", "Lysosome TF"], ["VPS34", "PI3K class III"], ["NPC1", "Cholesterol export"],
  ["SREBF1", "Lipogenesis TF"], ["FASN", "Fatty acid synthase"], ["HMGCR", "Mevalonate pathway"], ["ACLY", "Acetyl-CoA"],
  ["CPT1A", "FAO transport"], ["PPARG", "Lipid nuclear R"], ["LDLR", "LDL uptake"], ["SCAP", "SREBP sensor"],
  // Round 10 (20)
  ["IRF1", "Interferon TF"], ["STAT1", "IFN-JAK-STAT"], ["STAT3", "Cytokine TF"], ["RELA", "NF-kB p65"],
  ["NFKB1", "NF-kB p50"], ["IKBKB", "IKK-beta"], ["TRAF6", "Innate adapter"], ["TNFAIP3", "A20 feedback"],
  ["SOCS1", "STAT feedback"], ["JUN", "AP-1 TF"], ["FOS", "AP-1 TF"], ["ATF3", "Stress AP-1"],
  ["EGR1", "Early response TF"], ["YY1", "Chromatin TF"], ["CTCF", "3D genome insulator"], ["RAD21", "Cohesin ring"],
  ["SMC1A", "Cohesin ring"], ["BRD2", "BET reader"], ["BRD3", "BET reader"], ["MYB", "Hematopoietic TF"],
];

const RPE1_GENE_POOL: Array<[string, string]> = [
  // Round 1 (20)
  ["TP53", "p53 checkpoint"], ["CDKN1A", "p21 arrest"], ["RB1", "G1/S checkpoint"], ["CCND1", "Cyclin D1"],
  ["CDK4", "G1 CDK"], ["CDK2", "S-phase CDK"], ["MDM2", "p53 E3 ligase"], ["MDM4", "p53 regulator"],
  ["EGFR", "EGF receptor"], ["AKT1", "PI3K-AKT"], ["MTOR", "mTORC1"], ["YAP1", "Hippo effector"],
  ["WWTR1", "TAZ / Hippo"], ["TGFBR1", "TGF-beta R1"], ["SMAD3", "TGF-beta TF"], ["VIM", "Epithelial-mesenchymal"],
  ["FN1", "Extracellular matrix"], ["RPL11", "Ribosome stress"], ["CHEK2", "DNA damage"], ["ATM", "DSB kinase"],
  // Round 2 (20)
  ["AURKA", "Mitotic centrosome"], ["PLK1", "Mitotic kinase"], ["CEP290", "Primary cilium"], ["IFT88", "Intraflagellar transport"],
  ["IFT20", "Ciliogenesis"], ["BBS1", "BBSome cilium"], ["ARL13B", "Ciliary membrane"], ["SMO", "Hedgehog GPCR"],
  ["GLI1", "Hedgehog TF"], ["PTCH1", "Hedgehog receptor"], ["LATS1", "Hippo kinase"], ["LATS2", "Hippo kinase"],
  ["STK3", "MST2 Hippo"], ["NF2", "Merlin cortex"], ["TEAD1", "Hippo TF"], ["TEAD4", "Hippo TF"],
  ["CTNNB1", "Wnt beta-catenin"], ["APC", "Wnt destruction"], ["GSK3B", "Wnt / metabolic"], ["AXIN1", "Wnt scaffold"],
  // Round 3 (20)
  ["MYC", "Cell growth TF"], ["MAX", "Myc partner"], ["E2F1", "G1/S TF"], ["FOXM1", "G2/M TF"],
  ["BIRC5", "Survivin"], ["TOP2A", "Topoisomerase II"], ["KIF11", "Mitotic kinesin"], ["TPX2", "Spindle assembly"],
  ["NUMA1", "Spindle pole"], ["CLTC", "Clathrin coat"], ["DNM2", "Dynamin scission"], ["RAB5A", "Early endosome"],
  ["RAB11A", "Recycling endosome"], ["CAV1", "Caveolae"], ["ITGB1", "Beta-1 integrin"], ["PTK2", "Focal adhesion FAK"],
  ["PXN", "Paxillin adhesion"], ["VCL", "Vinculin"], ["CDH2", "N-cadherin"], ["SNAI2", "EMT TF"],
  // Round 4 (20)
  ["RPS3", "40S ribosome"], ["RPS6", "40S ribosome"], ["RPL5", "60S ribosome"], ["RPL23", "60S ribosome"],
  ["EIF4A1", "Translation helicase"], ["EIF4G1", "Scaffold eIF4F"], ["EIF2S1", "ISR / eIF2a"], ["EEF2", "Elongation factor"],
  ["POLR1A", "RNA Pol I"], ["POLR2A", "RNA Pol II"], ["POLR3A", "RNA Pol III"], ["UBTF", "rDNA transcription"],
  ["NPM1", "Nucleolus"], ["FBL", "rRNA processing"], ["SF3B1", "Spliceosome"], ["SRSF1", "Splicing factor"],
  ["HNRNPC", "mRNA splicing"], ["XPO1", "Nuclear export"], ["RAN", "Nuclear transport"], ["KPNA2", "Importin alpha"],
  // Round 5 (20)
  ["HSPA5", "BiP / UPR"], ["ERN1", "IRE1 sensor"], ["XBP1", "UPR splicing"], ["EIF2AK3", "PERK UPR"],
  ["ATF4", "ISR TF"], ["DDIT3", "CHOP apoptosis"], ["SEC61A1", "ER translocon"], ["STT3A", "N-glycosylation"],
  ["COPB1", "COPI Golgi"], ["SEC23A", "COPII ER export"], ["GOLGA2", "GM130 Golgi"], ["ARF1", "Golgi GTPase"],
  ["PSMA1", "20S proteasome"], ["PSMB5", "Proteasome beta5"], ["PSMD2", "19S proteasome"], ["UBA1", "Ubiquitin E1"],
  ["VCP", "p97 segregase"], ["HSP90AB1", "Hsp90 chaperone"], ["DNAJB1", "Hsp40 co-chaperone"], ["BAG3", "Autophagy-chaperone"],
  // Round 6 (20)
  ["NDUFA9", "Complex I"], ["SDHA", "Complex II"], ["UQCRB", "Complex III"], ["COX5A", "Complex IV"],
  ["ATP5F1B", "ATP synthase"], ["TFAM", "mtDNA TF"], ["POLG", "mtDNA polymerase"], ["TOMM20", "Mito import"],
  ["TIMM23", "Mito inner import"], ["MFN2", "Mito fusion"], ["OPA1", "Cristae / fusion"], ["DNM1L", "DRP1 fission"],
  ["PINK1", "Mitophagy kinase"], ["PRKN", "Parkin E3"], ["SOD2", "Mito SOD"], ["PRDX3", "Mito peroxiredoxin"],
  ["SLC2A1", "GLUT1"], ["HK1", "Hexokinase 1"], ["GAPDH", "Glycolysis"], ["PKM", "Pyruvate kinase"],
  // Round 7 (20)
  ["ATR", "Replication stress"], ["CHEK1", "ATR effector"], ["WEE1", "G2/M checkpoint"], ["CDC25A", "CDK phosphatase"],
  ["PCNA", "Sliding clamp"], ["RFC1", "Clamp loader"], ["MCM7", "MCM helicase"], ["GINS1", "CMG helicase"],
  ["POLD1", "Pol delta"], ["POLE", "Pol epsilon"], ["RAD51", "HR recombinase"], ["BRCA2", "HR loader"],
  ["PALB2", "BRCA2 partner"], ["RPA1", "ssDNA binding"], ["H2AX", "Chromatin DSB"], ["TP53BP1", "NHEJ choice"],
  ["PARP1", "SSB repair"], ["ERCC1", "NER repair"], ["XPA", "NER scaffold"], ["MLH1", "Mismatch repair"],
  // Round 8 (20)
  ["SMARCA4", "BAF ATPase"], ["SMARCB1", "BAF core"], ["ARID1A", "BAF subunit"], ["BRD4", "BET reader"],
  ["EP300", "HAT p300"], ["KAT5", "Tip60 HAT"], ["HDAC1", "Class I HDAC"], ["HDAC2", "Class I HDAC"],
  ["KDM1A", "LSD1 demethylase"], ["KDM6A", "UTX H3K27"], ["EZH2", "PRC2 methylase"], ["SUZ12", "PRC2 core"],
  ["RING1", "PRC1 ubiquitin"], ["CBX3", "HP1 gamma"], ["DNMT1", "Maintenance DNMT"], ["UHRF1", "DNMT1 recruiter"],
  ["TET2", "5mC dioxygenase"], ["CTCF", "Insulator"], ["SMC3", "Cohesin"], ["NIPBL", "Cohesin loader"],
  // Round 9 (20)
  ["TGFB1", "TGF-beta ligand"], ["SMAD2", "R-SMAD"], ["SMAD4", "Co-SMAD"], ["SERPINE1", "PAI-1 fibrosis"],
  ["COL1A1", "Collagen I"], ["LOXL2", "Matrix crosslink"], ["MMP2", "Matrix protease"], ["TIMP1", "MMP inhibitor"],
  ["IL6", "Inflammatory IL-6"], ["CXCL8", "IL-8 chemokine"], ["NFKB1", "NF-kB p50"], ["RELA", "NF-kB p65"],
  ["STAT3", "gp130-STAT3"], ["JAK1", "Cytokine JAK1"], ["MAPK14", "p38 MAPK"], ["MAPK8", "JNK1 MAPK"],
  ["JUN", "AP-1 TF"], ["FOSL1", "FRA-1 AP-1"], ["HIF1A", "Hypoxia TF"], ["VEGFA", "Angiogenic factor"],
  // Round 10 (20)
  ["RPE65", "RPE visual cycle"], ["RLBP1", "Retinaldehyde"], ["BEST1", "RPE Cl- channel"], ["MITF", "Pigment / RPE TF"],
  ["OTX2", "Retinal TF"], ["PAX6", "Ocular TF"], ["SOX9", "Epithelial TF"], ["MERTK", "Phagocytosis RTK"],
  ["TYRO3", "TAM receptor"], ["AXL", "TAM RTK"], ["LAMP2", "Lysosome / CMA"], ["CTSD", "Cathepsin D"],
  ["TFEB", "Lysosome TF"], ["ATG5", "Autophagy"], ["BECN1", "Autophagy"], ["SQSTM1", "p62 cargo"],
  ["NFE2L2", "NRF2 redox"], ["KEAP1", "NRF2 sensor"], ["TXN", "Thioredoxin"], ["CAT", "Catalase"],
];

const CRITERIA: AcquisitionCriterion[] = [
  "Epistatic / BALD",
  "Ensemble disagreement",
  "Cluster boundary",
  "Pathway diversity",
];

function buildSampleBatches(
  pool: Array<[string, string]>,
  oracle: OracleId,
): Record<number, BatchGeneSelection[]> {
  const batches: Record<number, BatchGeneSelection[]> = {};
  for (let round = 1; round <= 10; round++) {
    const start = (round - 1) * 20;
    const rows: BatchGeneSelection[] = [];
    for (let idx = 0; idx < 20; idx++) {
      const [gene, pathway] = pool[start + idx];
      const criterion = CRITERIA[(round + idx) % CRITERIA.length];
      // Deterministic sample uncertainty decaying modestly as rounds progress
      const baseUncertainty = 0.88 - (round - 1) * 0.045 - idx * 0.012;
      const uncertainty = Math.round(Math.max(0.18, Math.min(0.95, baseUncertainty)) * 100) / 100;
      const predictedShift = Math.round((2.45 - idx * 0.075 - (round - 1) * 0.05) * 100) / 100;
      const reasonMap: Record<AcquisitionCriterion, string> = {
        "Epistatic / BALD": `High mutual information on ${pathway} state in ${oracle} (sample fixture)`,
        "Ensemble disagreement": `Divergent ensemble predictions across ${pathway} targets (sample fixture)`,
        "Cluster boundary": `Sits on under-sampled ${pathway} manifold boundary (sample fixture)`,
        "Pathway diversity": `Maximises coverage across unprobed ${pathway} nodes (sample fixture)`,
      };
      rows.push({
        rank: idx + 1,
        gene,
        pathway,
        whySelected: reasonMap[criterion],
        acquisitionCriterion: criterion,
        uncertainty,
        predictedShift,
        status: "sample",
      });
    }
    batches[round] = rows;
  }
  return batches;
}

function makeShiftProfile(
  perturbation: string,
  pathway: string,
  round: number,
  uncertainty: number,
  shifts: Array<[string, number, number]>,
): PerturbationShiftProfile {
  return {
    perturbation,
    pathway,
    round,
    uncertainty,
    topShifts: shifts.map(([targetGene, log2FoldChange, shiftUnc]) => ({
      targetGene,
      log2FoldChange,
      uncertainty: shiftUnc,
      direction: log2FoldChange >= 0 ? "up" : "down",
    })),
  };
}

/**
 * Sample fixture matching the TriageResultsFile schema.
 * Clearly labelled "sample" throughout the UI until real training/evaluation
 * JSON results are provided.
 */
export const SAMPLE_TRIAGE_RESULTS: TriageResultsFile = {
  schemaVersion: "1.0",
  dataOrigin: "sample",
  generatedAt: "sample-fixture",
  oracles: {
    K562: {
      oracle: "K562",
      cellLineName: "K562 (lymphoblast / erythroleukemia CRISPRi)",
      assayContext: "10-round active-learning batch selection · 20 perturbations/round (sample fixture)",
      metricLabel: "Transcriptional shift correlation (sample R)",
      roundsTotal: 10,
      batchSize: 20,
      dataOrigin: "sample",
      sourceNote: "Sample fixture matching results JSON schema — replace via /triage-results.json when real oracle run completes.",
      learningCurve: [
        { round: 1, genesEvaluated: 20, ourModel: 0.24, random: 0.16, linear: 0.19 },
        { round: 2, genesEvaluated: 40, ourModel: 0.36, random: 0.21, linear: 0.26 },
        { round: 3, genesEvaluated: 60, ourModel: 0.47, random: 0.25, linear: 0.32 },
        { round: 4, genesEvaluated: 80, ourModel: 0.56, random: 0.29, linear: 0.37 },
        { round: 5, genesEvaluated: 100, ourModel: 0.63, random: 0.33, linear: 0.41 },
        { round: 6, genesEvaluated: 120, ourModel: 0.69, random: 0.36, linear: 0.44 },
        { round: 7, genesEvaluated: 140, ourModel: 0.74, random: 0.39, linear: 0.47 },
        { round: 8, genesEvaluated: 160, ourModel: 0.78, random: 0.41, linear: 0.49 },
        { round: 9, genesEvaluated: 180, ourModel: 0.81, random: 0.43, linear: 0.51 },
        { round: 10, genesEvaluated: 200, ourModel: 0.83, random: 0.45, linear: 0.52 },
      ],
      batches: buildSampleBatches(K562_GENE_POOL, "K562"),
      hotspots: [
        {
          id: "k562-hs-1",
          gene: "MYC",
          pathway: "Transcriptional Myc",
          round: 1,
          uncertainty: 0.88,
          ensembleSpread: 0.41,
          reason: "Broad ribosomal & metabolic fan-out creates high epistatic variance in K562 (sample)",
        },
        {
          id: "k562-hs-2",
          gene: "GATA1",
          pathway: "Erythroid TF",
          round: 1,
          uncertainty: 0.87,
          ensembleSpread: 0.38,
          reason: "Lineage-switching erythroid regulon sits near an under-sampled boundary (sample)",
        },
        {
          id: "k562-hs-3",
          gene: "EIF2S1",
          pathway: "ISR / translation",
          round: 1,
          uncertainty: 0.81,
          ensembleSpread: 0.34,
          reason: "Cross-talk between ATF4 stress axis and globin translation (sample)",
        },
        {
          id: "k562-hs-4",
          gene: "SF3B1",
          pathway: "Spliceosome",
          round: 1,
          uncertainty: 0.74,
          ensembleSpread: 0.31,
          reason: "Splicing-factor knockdown triggers dispersed isoform-linked shifts (sample)",
        },
      ],
      perturbationShifts: {
        MYC: makeShiftProfile("MYC", "Transcriptional Myc", 1, 0.88, [
          ["NPM1", -1.92, 0.14],
          ["CDK4", -1.64, 0.18],
          ["RPL11", -1.48, 0.15],
          ["EIF4E", -1.31, 0.19],
          ["DDIT3", 1.24, 0.22],
          ["CDKN1A", 1.41, 0.17],
        ]),
        GATA1: makeShiftProfile("GATA1", "Erythroid TF", 1, 0.87, [
          ["HBG1", -2.18, 0.16],
          ["ALAS2", -1.84, 0.19],
          ["KLF1", -1.46, 0.21],
          ["SPI1", 1.38, 0.24],
          ["CEBPA", 1.12, 0.23],
          ["MYB", 0.94, 0.20],
        ]),
        EIF2S1: makeShiftProfile("EIF2S1", "ISR / translation", 1, 0.81, [
          ["ATF4", 2.04, 0.15],
          ["DDIT3", 1.76, 0.18],
          ["ASNS", 1.52, 0.17],
          ["RPS6", -1.29, 0.19],
          ["CCND1", -1.15, 0.21],
          ["MYC", -0.98, 0.22],
        ]),
        SF3B1: makeShiftProfile("SF3B1", "Spliceosome", 1, 0.74, [
          ["RBM39", 1.36, 0.20],
          ["SRSF2", 1.18, 0.22],
          ["MDM2", -1.42, 0.19],
          ["BCL2L1", -1.26, 0.21],
          ["CDKN1A", 1.49, 0.18],
          ["HBA1", -1.04, 0.25],
        ]),
      },
    },
    RPE1: {
      oracle: "RPE1",
      cellLineName: "hTERT-RPE1 (retinal epithelial CRISPRi)",
      assayContext: "10-round active-learning batch selection · 20 perturbations/round (sample fixture)",
      metricLabel: "Transcriptional shift correlation (sample R)",
      roundsTotal: 10,
      batchSize: 20,
      dataOrigin: "sample",
      sourceNote: "Sample fixture for live K562 / RPE1 oracle-swap testing — replace via /triage-results.json when real run completes.",
      learningCurve: [
        { round: 1, genesEvaluated: 20, ourModel: 0.22, random: 0.14, linear: 0.18 },
        { round: 2, genesEvaluated: 40, ourModel: 0.34, random: 0.19, linear: 0.24 },
        { round: 3, genesEvaluated: 60, ourModel: 0.45, random: 0.23, linear: 0.30 },
        { round: 4, genesEvaluated: 80, ourModel: 0.54, random: 0.27, linear: 0.35 },
        { round: 5, genesEvaluated: 100, ourModel: 0.61, random: 0.31, linear: 0.39 },
        { round: 6, genesEvaluated: 120, ourModel: 0.67, random: 0.34, linear: 0.42 },
        { round: 7, genesEvaluated: 140, ourModel: 0.72, random: 0.37, linear: 0.45 },
        { round: 8, genesEvaluated: 160, ourModel: 0.76, random: 0.39, linear: 0.47 },
        { round: 9, genesEvaluated: 180, ourModel: 0.79, random: 0.41, linear: 0.48 },
        { round: 10, genesEvaluated: 200, ourModel: 0.81, random: 0.42, linear: 0.50 },
      ],
      batches: buildSampleBatches(RPE1_GENE_POOL, "RPE1"),
      hotspots: [
        {
          id: "rpe1-hs-1",
          gene: "TP53",
          pathway: "p53 checkpoint",
          round: 1,
          uncertainty: 0.88,
          ensembleSpread: 0.39,
          reason: "Wild-type p53 G1/S arrest feedback drives strong state bifurcation in RPE1 (sample)",
        },
        {
          id: "rpe1-hs-2",
          gene: "YAP1",
          pathway: "Hippo effector",
          round: 1,
          uncertainty: 0.76,
          ensembleSpread: 0.35,
          reason: "Density-dependent Hippo/TEAD signaling shows high ensemble spread (sample)",
        },
        {
          id: "rpe1-hs-3",
          gene: "TGFBR1",
          pathway: "TGF-beta R1",
          round: 1,
          uncertainty: 0.73,
          ensembleSpread: 0.33,
          reason: "EMT and extracellular-matrix transition boundary in epithelial cells (sample)",
        },
        {
          id: "rpe1-hs-4",
          gene: "CEP290",
          pathway: "Primary cilium",
          round: 2,
          uncertainty: 0.81,
          ensembleSpread: 0.32,
          reason: "Ciliogenesis-quiescence coupling under-represented in initial pool (sample)",
        },
      ],
      perturbationShifts: {
        TP53: makeShiftProfile("TP53", "p53 checkpoint", 1, 0.88, [
          ["CDKN1A", -2.25, 0.12],
          ["MDM2", -1.88, 0.14],
          ["GADD45A", -1.49, 0.17],
          ["CCNB1", 1.37, 0.19],
          ["CDK2", 1.18, 0.21],
          ["PCNA", 1.09, 0.18],
        ]),
        YAP1: makeShiftProfile("YAP1", "Hippo effector", 1, 0.76, [
          ["CCN2", -1.94, 0.15],
          ["ANKRD1", -1.72, 0.18],
          ["CYR61", -1.58, 0.17],
          ["CDKN1B", 1.21, 0.20],
          ["VIM", -1.11, 0.22],
          ["TEAD4", -0.89, 0.23],
        ]),
        TGFBR1: makeShiftProfile("TGFBR1", "TGF-beta R1", 1, 0.73, [
          ["SERPINE1", -1.86, 0.16],
          ["FN1", -1.62, 0.18],
          ["CDH2", -1.24, 0.21],
          ["SMAD7", -1.39, 0.17],
          ["CDH1", 1.28, 0.20],
          ["ID1", 0.96, 0.24],
        ]),
        CEP290: makeShiftProfile("CEP290", "Primary cilium", 2, 0.81, [
          ["GLI1", -1.68, 0.19],
          ["PTCH1", -1.41, 0.21],
          ["ARL13B", -1.33, 0.17],
          ["CDK4", 1.14, 0.23],
          ["AURKA", 1.02, 0.22],
          ["IFT88", -0.95, 0.20],
        ]),
      },
    },
  },
};

export function getShiftProfileForGene(
  dataset: OracleTriageDataset,
  gene: string,
): PerturbationShiftProfile | undefined {
  const existing = dataset.perturbationShifts[gene];
  if (existing) return existing;

  // Locate gene in batches to surface a clearly-labelled sample placeholder if no explicit profile exists
  for (let r = 1; r <= dataset.roundsTotal; r++) {
    const match = dataset.batches[r]?.find((item) => item.gene === gene);
    if (match) {
      return {
        perturbation: match.gene,
        pathway: match.pathway,
        round: r,
        uncertainty: match.uncertainty,
        topShifts: [],
      };
    }
  }

  return Object.values(dataset.perturbationShifts)[0];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isValidTriageFile(raw: unknown): raw is TriageResultsFile {
  if (!isRecord(raw)) return false;
  const oracles = raw.oracles;
  return raw.schemaVersion === "1.0" && isRecord(oracles) && Boolean(oracles.K562 && oracles.RPE1);
}

function isEvaluatedMlCoreFile(raw: unknown): raw is MlCoreResultsFile {
  if (!isRecord(raw) || raw.schema_version !== 1) return false;
  if (
    raw.status !== "complete" &&
    raw.status !== "evaluated" &&
    raw.status !== "evaluating" &&
    raw.status !== "partial"
  ) {
    return false;
  }
  const datasets = raw.datasets;
  if (!isRecord(datasets)) return false;
  return ["K562_essential", "RPE1_essential"].some((key) => {
    const dataset = datasets[key];
    return isRecord(dataset) && dataset.status === "evaluated";
  });
}

function average(values: unknown[]): number | null {
  const finite = values.filter(isFiniteNumber);
  return finite.length ? finite.reduce((sum, value) => sum + value, 0) / finite.length : null;
}

function normalizeAcquisitionCriterion(value: unknown): AcquisitionCriterion {
  const text = typeof value === "string" ? value.toLowerCase() : "";
  if (text.includes("epistatic") || text.includes("bald")) return "Epistatic / BALD";
  if (text.includes("diversity") || text.includes("novelty")) return "Pathway diversity";
  if (text.includes("cluster") || text.includes("boundary")) return "Cluster boundary";
  return "Ensemble disagreement";
}

function parseBatchRow(item: unknown, fallbackRank: number): BatchGeneSelection | null {
  if (typeof item === "string") {
    const gene = item.trim();
    if (!gene) return null;
    return {
      rank: fallbackRank,
      gene,
      pathway: "—",
      whySelected: "Selected by active-learning acquisition policy.",
      acquisitionCriterion: "Ensemble disagreement",
      uncertainty: 0,
      predictedShift: 0,
      status: "verified",
    };
  }
  if (!isRecord(item)) return null;
  const rawGene = item.gene ?? item.target_gene ?? item.targetGene ?? item.perturbation;
  const gene = typeof rawGene === "string" ? rawGene.trim() : "";
  if (!gene) return null;

  const rank = isFiniteNumber(item.rank) ? item.rank : fallbackRank;
  const pathway =
    typeof item.pathway === "string" && item.pathway.trim()
      ? item.pathway.trim()
      : "—";
  const rawReason =
    item.whySelected ?? item.why_selected ?? item.reason ?? item.rationale ?? item.selection_reason;
  const whySelected =
    typeof rawReason === "string" && rawReason.trim()
      ? rawReason.trim()
      : "Selected by active-learning acquisition policy.";
  const acquisitionCriterion = normalizeAcquisitionCriterion(
    item.acquisitionCriterion ?? item.acquisition_criterion ?? item.criterion ?? item.acquisition,
  );
  const uncertainty = isFiniteNumber(
    item.uncertainty ?? item.epistemic_uncertainty ?? item.std,
  )
    ? (item.uncertainty ?? item.epistemic_uncertainty ?? item.std) as number
    : 0;
  const predictedShift = isFiniteNumber(
    item.predictedShift ?? item.predicted_shift ?? item.delta_y ?? item.delta,
  )
    ? (item.predictedShift ?? item.predicted_shift ?? item.delta_y ?? item.delta) as number
    : 0;

  return {
    rank,
    gene,
    pathway,
    whySelected,
    acquisitionCriterion,
    uncertainty,
    predictedShift,
    status: "verified",
  };
}

function extractBatches(
  rawDataset: MlCoreDatasetResults,
  active: NonNullable<MlCoreDatasetResults["active_learning"]>,
): Record<number, BatchGeneSelection[]> {
  const activeRecord = active as Record<string, unknown>;
  const sweepRecord = isRecord(activeRecord.acquisition_sweep)
    ? activeRecord.acquisition_sweep
    : null;
  const selectedConfig =
    typeof active.selected_configuration === "string"
      ? active.selected_configuration
      : "";
  const sweepEntry =
    sweepRecord && selectedConfig && isRecord(sweepRecord[selectedConfig])
      ? sweepRecord[selectedConfig]
      : null;
  const firstRun =
    sweepEntry && Array.isArray(sweepEntry.runs) && isRecord(sweepEntry.runs[0])
      ? sweepEntry.runs[0]
      : null;

  const rawBatches =
    active.batches ??
    active.round_batches ??
    active.selected_batches ??
    active.round_selections ??
    activeRecord.selected_targets ??
    firstRun?.batches ??
    firstRun?.selected_targets ??
    rawDataset.batches ??
    (rawDataset as unknown as Record<string, unknown>).selected_targets;
  const parsed: Record<number, BatchGeneSelection[]> = {};

  if (Array.isArray(rawBatches)) {
    rawBatches.forEach((entry, index) => {
      if (!isRecord(entry)) return;
      const roundNumber = isFiniteNumber(entry.round) ? entry.round : index + 1;
      const rows = entry.genes ?? entry.items ?? entry.selected ?? entry.rows ?? entry.perturbations;
      if (!Array.isArray(rows)) return;
      const items = rows
        .map((row, rowIndex) => parseBatchRow(row, rowIndex + 1))
        .filter((row): row is BatchGeneSelection => row !== null);
      if (items.length > 0) parsed[roundNumber] = items;
    });
    return parsed;
  }

  if (isRecord(rawBatches)) {
    for (const [key, value] of Object.entries(rawBatches)) {
      const roundMatch = /^(?:round_?|r)?(\d+)$/i.exec(key.trim());
      if (!roundMatch) continue;
      const roundNumber = Number(roundMatch[1]);
      const rows = Array.isArray(value)
        ? value
        : isRecord(value)
          ? (value.genes ?? value.items ?? value.selected ?? value.rows ?? value.perturbations)
          : null;
      if (!Number.isInteger(roundNumber) || roundNumber < 1 || !Array.isArray(rows)) continue;
      const items = rows
        .map((row, rowIndex) => parseBatchRow(row, rowIndex + 1))
        .filter((row): row is BatchGeneSelection => row !== null);
      if (items.length > 0) parsed[roundNumber] = items;
    }
  }

  return parsed;
}

function extractGeneShiftsAndHotspots(
  rawDataset: MlCoreDatasetResults,
  roundsTotal: number,
): {
  perturbationShifts: Record<string, PerturbationShiftProfile>;
  hotspots: UncertaintyHotspot[];
} {
  const rawPreds = Array.isArray(rawDataset.gene_predictions) ? rawDataset.gene_predictions : [];
  const perturbationShifts: Record<string, PerturbationShiftProfile> = {};
  const hotspotCandidates: Array<UncertaintyHotspot & { confidence: number | null }> = [];

  for (const entry of rawPreds) {
    if (!isRecord(entry)) continue;
    const targetGene = typeof entry.target_gene === "string" ? entry.target_gene.trim() : "";
    const deltaBlock = isRecord(entry.predicted_delta_y) ? entry.predicted_delta_y : null;
    if (!targetGene || !deltaBlock) continue;

    const parseDirection = (list: unknown, direction: "up" | "down"): DownstreamGeneShift[] => {
      if (!Array.isArray(list)) return [];
      const out: DownstreamGeneShift[] = [];
      for (const item of list) {
        if (!isRecord(item)) continue;
        const g = typeof item.gene === "string" ? item.gene.trim() : "";
        const dy = item.delta_y ?? item.delta;
        const unc = item.uncertainty;
        if (!g || !isFiniteNumber(dy)) continue;
        out.push({
          targetGene: g,
          log2FoldChange: direction === "up" ? Math.abs(dy) : -Math.abs(dy),
          uncertainty: isFiniteNumber(unc) ? unc : 0,
          direction,
        });
      }
      return out;
    };

    const ups = parseDirection(deltaBlock.top_up, "up").slice(0, 4);
    const downs = parseDirection(deltaBlock.top_down, "down").slice(0, 4);
    const topShifts = [...ups, ...downs].sort(
      (a, b) => Math.abs(b.log2FoldChange) - Math.abs(a.log2FoldChange),
    );
    if (topShifts.length === 0) continue;

    const meanUnc =
      average(topShifts.map((s) => s.uncertainty)) ?? 0;
    const modelConfidence = isFiniteNumber(entry.model_confidence) ? entry.model_confidence : null;
    const confLabel =
      modelConfidence !== null
        ? `Held-out target · conf ${Math.round(modelConfidence * 100)}%`
        : "Held-out target prediction";

    perturbationShifts[targetGene] = {
      perturbation: targetGene,
      pathway: confLabel,
      round: roundsTotal,
      uncertainty: meanUnc,
      topShifts,
    };

    hotspotCandidates.push({
      id: `ml-${targetGene.toLowerCase()}`,
      gene: targetGene,
      pathway: confLabel,
      round: roundsTotal,
      uncertainty: meanUnc,
      ensembleSpread: meanUnc,
      confidence: modelConfidence,
      reason: `Measured ensemble spread (mean std ${meanUnc.toFixed(3)}${
        modelConfidence !== null ? ` · model confidence ${Math.round(modelConfidence * 100)}%` : ""
      }) over top predicted downstream shifts.`,
    });
  }

  const hotspots = hotspotCandidates
    .sort((a, b) => b.uncertainty - a.uncertainty)
    .slice(0, 5)
    .map((item) => ({
      id: item.id,
      gene: item.gene,
      pathway: item.pathway,
      round: item.round,
      uncertainty: item.uncertainty,
      ensembleSpread: item.ensembleSpread,
      reason: item.reason,
    }));

  return { perturbationShifts, hotspots };
}

function toOracleDataset(
  oracle: OracleId,
  rawDataset: MlCoreDatasetResults,
  topLevelSeed?: number,
): OracleTriageDataset | null {
  const baselines = rawDataset.baselines;
  const active = rawDataset.active_learning;
  if (rawDataset.status !== "evaluated" || !baselines || !active) return null;

  const activeModel = baselines["Co-expression MLP deep ensemble"];
  const ridge = baselines["Ridge-Linear (control co-expression)"];
  const mean = baselines["Perturbation-Mean"];
  const zero = baselines["Control (zero)"];
  const pdsCurve = active.PDS_curve;
  const labeledCounts = active.labeled_counts;
  const randomRuns = active.uniform_random_5_seed_summary?.runs ?? [];
  if (
    !activeModel || !ridge || !mean || !zero ||
    !isFiniteNumber(activeModel.PDS) || !isFiniteNumber(activeModel.MAE) ||
    !isFiniteNumber(ridge.PDS) || !Array.isArray(pdsCurve) ||
    !Array.isArray(labeledCounts) || pdsCurve.length < 2 ||
    labeledCounts.length !== pdsCurve.length || !randomRuns.length
  ) return null;

  const randomCurve = pdsCurve.map((_, index) =>
    average(randomRuns.map((run) => run.PDS_curve?.[index])),
  );
  if (randomCurve.some((value) => value === null)) return null;

  const learningCurve: LearningCurvePoint[] = pdsCurve.map((ourModel, index) => ({
    round: index,
    genesEvaluated: labeledCounts[index],
    ourModel,
    random: randomCurve[index] as number,
    // Ridge is a fixed held-out baseline; repeat its measured score as the
    // reference line across the acquisition curve.
    linear: ridge.PDS as number,
  }));
  const roundsTotal = learningCurve.length - 1;
  const trainCount = rawDataset.split?.train_perturbations;
  const testCount = rawDataset.split?.test_perturbations;
  const hardGate = active.hard_disqualifier_pass;
  const batches = extractBatches(rawDataset, active);
  const { perturbationShifts, hotspots } = extractGeneShiftsAndHotspots(rawDataset, roundsTotal);
  const inferredBatchSize =
    labeledCounts.length >= 2 && isFiniteNumber(labeledCounts[1]) && isFiniteNumber(labeledCounts[0])
      ? Math.max(1, labeledCounts[1] - labeledCounts[0])
      : 20;

  return {
    oracle,
    cellLineName: oracle === "K562" ? "K562 (CRISPRi)" : "RPE1 (CRISPRi)",
    assayContext: `Replogle et al. CRISPRi pseudobulk · held-out perturbations${
      isFiniteNumber(testCount) ? ` · ${testCount} test` : ""
    }`,
    metricLabel: "Perturbation discrimination score (PDS)",
    roundsTotal,
    batchSize: inferredBatchSize,
    dataOrigin: "results-json",
    sourceNote: `Measured evaluation JSON${
      isFiniteNumber(topLevelSeed) ? ` · seed ${topLevelSeed}` : ""
    }${isFiniteNumber(trainCount) ? ` · ${trainCount} train perturbations` : ""} · PDS gate ${hardGate === true ? "passed" : hardGate === false ? "failed" : "unreported"}.`,
    acquisitionMeta: {
      selectedConfiguration: active.selected_configuration,
      acquisition: active.acquisition,
      uncertaintyWeight: active.uncertainty_weight,
      selectionRule: active.selection_rule,
      alcAuc: asMetric(active.ALC_AUC),
    },
    learningCurve,
    batches,
    hotspots,
    perturbationShifts,
  };
}

/** Convert evaluated ML-core metrics without carrying any sample genes/scores into real data. */
export function adaptMlCoreResults(raw: unknown): TriageResultsFile | null {
  if (!isEvaluatedMlCoreFile(raw)) return null;
  const generatedAt = typeof raw.generatedAt === "string" ? raw.generatedAt : "unknown";
  const datasets = raw.datasets ?? {};
  const k562 = datasets.K562_essential
    ? toOracleDataset("K562", datasets.K562_essential, raw.seed)
    : null;
  const rpe1 = datasets.RPE1_essential
    ? toOracleDataset("RPE1", datasets.RPE1_essential, raw.seed)
    : null;
  if (!k562 && !rpe1) return null;

  return {
    schemaVersion: "1.0",
    dataOrigin: "results-json",
    generatedAt,
    // If only one oracle has been evaluated, the other remains explicitly
    // sample-origin and keeps its sample badge rather than borrowing values.
    oracles: {
      K562: k562 ?? SAMPLE_TRIAGE_RESULTS.oracles.K562,
      RPE1: rpe1 ?? SAMPLE_TRIAGE_RESULTS.oracles.RPE1,
    },
  };
}

function asMetric(value: unknown): number | null {
  return isFiniteNumber(value) ? value : null;
}

/** Return the compact EVAL_REPORT comparison table for a single evaluated oracle. */
export function getEvaluationSummaryRows(
  results: MlCoreResultsFile | null,
  oracle: OracleId,
): EvaluationSummaryRow[] | null {
  if (!results || !isEvaluatedMlCoreFile(results)) return null;
  const dataset = results.datasets?.[oracle === "K562" ? "K562_essential" : "RPE1_essential"];
  if (!dataset || dataset.status !== "evaluated" || !dataset.baselines || !dataset.active_learning) return null;

  const baselines = dataset.baselines;
  const active = dataset.active_learning;
  const randomRuns = active.uniform_random_5_seed_summary?.runs ?? [];
  const randomMetrics = (field: keyof MlCoreBaselineMetrics) =>
    average(randomRuns.map((run) => run.final_metrics?.[field]));

  const modelRows = [
    { model: "Control", metrics: baselines["Control (zero)"], auc: null },
    { model: "Perturbation-Mean", metrics: baselines["Perturbation-Mean"], auc: null },
    { model: "Ridge-Linear", metrics: baselines["Ridge-Linear (control co-expression)"], auc: null },
    {
      model: "Co-expression MLP (active)",
      metrics: baselines["Co-expression MLP deep ensemble"],
      auc: asMetric(active.ALC_AUC),
    },
    {
      model: "Uniform Random (5 seeds)",
      metrics: null,
      auc: asMetric(active.uniform_random_5_seed_summary?.mean_ALC_AUC),
    },
  ];

  return modelRows.map(({ model, metrics, auc }) => ({
    model,
    PDS: metrics ? asMetric(metrics.PDS) : model.startsWith("Uniform") ? randomMetrics("PDS") : null,
    DES: metrics ? asMetric(metrics.DES) : model.startsWith("Uniform") ? randomMetrics("DES") : null,
    MAE: metrics ? asMetric(metrics.MAE) : model.startsWith("Uniform") ? randomMetrics("MAE") : null,
    ALC_AUC: auc,
  }));
}

function buildOracleJudgeEvidence(
  results: MlCoreResultsFile | null,
  oracle: OracleId,
): OracleJudgeEvidence {
  const datasetKey = oracle === "K562" ? "K562_essential" : "RPE1_essential";
  const ds = results?.datasets?.[datasetKey];
  const active = ds?.active_learning;
  const baselines = ds?.baselines;
  const evaluated = Boolean(ds && ds.status === "evaluated" && baselines && active);
  if (!evaluated || !ds || !baselines || !active) {
    return {
      oracle,
      evaluated: false,
      mlpPds: null,
      meanPds: null,
      hardPass: false,
      gateVerdict: "PENDING",
      spearmanRho: null,
      alcAuc: null,
      randomAlcMean: null,
      randomAlcStd: null,
      alcMargin: null,
      selectedConfig: null,
      selectionRule: null,
      splitSeed: null,
      activeSeeds: [],
      trainPerturbations: null,
      testPerturbations: null,
      leakageUnit: null,
      hvgCount: null,
      hvgSelection: null,
      prior: null,
      des: null,
      deltaPearsonDegs: null,
      deltaPearsonDegsN: null,
      degMethod: null,
      degBlocker: null,
      targetsEvaluated: null,
      ablations: [],
    };
  }

  const mlp = baselines["Co-expression MLP deep ensemble"];
  const pertMean = baselines["Perturbation-Mean"];
  const alcAuc = asMetric(active.ALC_AUC);
  const rand = active.uniform_random_5_seed_summary;
  const randomAlcMean = asMetric(rand?.mean_ALC_AUC);
  const randomAlcStd = asMetric(rand?.std_ALC_AUC);
  const alcMargin =
    alcAuc !== null && randomAlcMean !== null ? alcAuc - randomAlcMean : null;

  const sweep = active.acquisition_sweep ?? {};
  const ablations: AblationStrategyRow[] = Object.entries(sweep).map(
    ([strategy, item]) => {
      const mean = asMetric(item?.mean_ALC_AUC);
      const std = asMetric(item?.std_ALC_AUC);
      return {
        strategy,
        meanAlcAuc: mean,
        stdAlcAuc: std,
        marginVsRandom:
          mean !== null && randomAlcMean !== null ? mean - randomAlcMean : null,
        seeds: Array.isArray(item?.seeds) ? item.seeds.filter(isFiniteNumber) : [],
        isSelected: strategy === active.selected_configuration,
      };
    },
  );
  if (randomAlcMean !== null) {
    ablations.push({
      strategy: "Uniform Random (5 seeds)",
      meanAlcAuc: randomAlcMean,
      stdAlcAuc: randomAlcStd,
      marginVsRandom: 0,
      seeds: Array.isArray(rand?.seeds) ? rand.seeds.filter(isFiniteNumber) : [],
      isSelected: false,
      isRandomBaseline: true,
    });
  }

  const hardPass = active.hard_disqualifier_pass === true;
  const gateVerdict =
    typeof active.gate_verdict === "string" && active.gate_verdict.trim()
      ? active.gate_verdict.trim()
      : hardPass
        ? "PASS"
        : active.hard_disqualifier_pass === false
          ? "FAIL"
          : "NOT_ASSESSED";

  return {
    oracle,
    evaluated: true,
    mlpPds: asMetric(mlp?.PDS),
    meanPds: asMetric(pertMean?.PDS),
    hardPass,
    gateVerdict,
    spearmanRho: asMetric(mlp?.spearman_rho_uncertainty_vs_error),
    alcAuc,
    randomAlcMean,
    randomAlcStd,
    alcMargin,
    selectedConfig:
      typeof active.selected_configuration === "string"
        ? active.selected_configuration
        : typeof active.acquisition === "string"
          ? active.acquisition
          : null,
    selectionRule:
      typeof active.selection_rule === "string" ? active.selection_rule : null,
    splitSeed: asMetric(ds.split?.seed ?? results?.seed),
    activeSeeds: Array.isArray(rand?.seeds) ? rand.seeds.filter(isFiniteNumber) : [],
    trainPerturbations: asMetric(ds.split?.train_perturbations),
    testPerturbations: asMetric(ds.split?.test_perturbations),
    leakageUnit:
      typeof ds.split?.leakage_unit === "string" ? ds.split.leakage_unit : null,
    hvgCount: asMetric(ds.hvg_count),
    hvgSelection: typeof ds.hvg_selection === "string" ? ds.hvg_selection : null,
    prior: typeof ds.prior === "string" ? ds.prior : null,
    des: asMetric(mlp?.DES),
    deltaPearsonDegs: asMetric(mlp?.delta_pearson_degs),
    deltaPearsonDegsN: asMetric(mlp?.delta_pearson_degs_n),
    degMethod:
      typeof active.deg_derivation?.method === "string"
        ? active.deg_derivation.method
        : null,
    degBlocker:
      typeof active.deg_derivation?.blocker === "string"
        ? active.deg_derivation.blocker
        : null,
    targetsEvaluated: asMetric(active.deg_derivation?.targets_evaluated),
    ablations,
  };
}

/** Extract Uncertainty, Rigor, ALC-AUC, and Ablation evidence for both K562 and RPE1. */
export function getJudgeEvidence(
  results: MlCoreResultsFile | null,
): Record<OracleId, OracleJudgeEvidence> {
  return {
    K562: buildOracleJudgeEvidence(results, "K562"),
    RPE1: buildOracleJudgeEvidence(results, "RPE1"),
  };
}

const envUrl = (import.meta as { env?: Record<string, unknown> }).env
  ?.VITE_TRIAGE_RESULTS_URL;
const resultsUrl =
  typeof envUrl === "string" && envUrl.trim()
    ? envUrl.trim()
    : "/ml_core_results.json";
let payloadPromise: Promise<unknown | null> | null = null;

async function loadRawResultsPayload(): Promise<unknown | null> {
  if (!payloadPromise) {
    payloadPromise = (async () => {
      const controller = new AbortController();
      const timer = globalThis.setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(resultsUrl, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        return response.ok ? await response.json() as unknown : null;
      } catch {
        return null;
      } finally {
        globalThis.clearTimeout(timer);
      }
    })();
  }
  return payloadPromise;
}

/** Evaluated ML results for summary tables; null means evaluation is pending. */
export async function loadMlCoreResults(): Promise<MlCoreResultsFile | null> {
  const raw = await loadRawResultsPayload();
  return isEvaluatedMlCoreFile(raw) ? raw : null;
}

/** Load a native triage file or adapt evaluated ML-core JSON, sample fallback otherwise. */
export async function loadTriageResults(): Promise<TriageResultsFile> {
  const raw = await loadRawResultsPayload();
  if (isValidTriageFile(raw)) return raw;
  return adaptMlCoreResults(raw) ?? SAMPLE_TRIAGE_RESULTS;
}

function fmtMetric(value: unknown, decimals = 4): string {
  return isFiniteNumber(value) ? value.toFixed(decimals) : "N/A";
}

/** Generate EVAL_REPORT.md Markdown strictly from measured ml_core_results.json fields. */
export function generateEvalReportMarkdown(results: MlCoreResultsFile | null): string {
  if (!results || !results.datasets) {
    return [
      "# MED-01 CRISPRi perturbation prediction evaluation",
      "",
      "Evaluation status: **pending** (no evaluated `/ml_core_results.json` summary loaded).",
      "",
    ].join("\n");
  }

  const lines: string[] = [
    "# MED-01 CRISPRi perturbation prediction evaluation",
    "",
    `Evaluation status: **${results.status || "unknown"}**`,
  ];
  if (results.source) lines.push(`Source: ${results.source}`);
  if (results.run_mode || isFiniteNumber(results.seed)) {
    lines.push(
      `Config: mode=${results.run_mode ?? "unknown"} · seed=${isFiniteNumber(results.seed) ? results.seed : "N/A"}`,
    );
  }
  lines.push("");

  const orderedKeys: Array<"K562_essential" | "RPE1_essential"> = [
    "K562_essential",
    "RPE1_essential",
  ];
  const modelOrder = [
    "Control (zero)",
    "Perturbation-Mean",
    "Ridge-Linear (control co-expression)",
    "Co-expression MLP deep ensemble",
  ];

  for (const key of orderedKeys) {
    const ds = results.datasets[key];
    lines.push(`## ${key}`);
    lines.push("");
    if (!ds || ds.status !== "evaluated") {
      lines.push(`Status: ${ds?.status ?? "not_evaluated"} (no measured scores yet).`);
      lines.push("");
      continue;
    }

    if (ds.shape && isFiniteNumber(ds.shape.observations) && isFiniteNumber(ds.shape.genes)) {
      lines.push(`- Shape: ${ds.shape.observations} observations × ${ds.shape.genes} genes`);
    }
    if (
      ds.split &&
      isFiniteNumber(ds.split.train_perturbations) &&
      isFiniteNumber(ds.split.test_perturbations)
    ) {
      lines.push(
        `- Split: ${ds.split.train_perturbations} train / ${ds.split.test_perturbations} test targets${
          isFiniteNumber(ds.split.seed) ? ` (seed=${ds.split.seed})` : ""
        }${ds.split.leakage_unit ? ` · leakage_unit: ${ds.split.leakage_unit}` : ""}`,
      );
    }
    if (isFiniteNumber(ds.hvg_count)) {
      lines.push(
        `- Selected HVGs: ${ds.hvg_count}${ds.hvg_selection ? ` (${ds.hvg_selection})` : ""}`,
      );
    }
    if (ds.prior) {
      lines.push(`- Co-expression prior: ${ds.prior}`);
    }
    lines.push("");

    lines.push("| Model | PDS ↑ | DES ↑ | delta_pearson_degs ↑ | MAE ↓ | Spearman ρ uncertainty vs error |");
    lines.push("|---|---:|---:|---:|---:|---:|");
    const baselines = ds.baselines ?? {};
    for (const modelName of modelOrder) {
      const m = baselines[modelName];
      if (!m) continue;
      const degN = isFiniteNumber(m.delta_pearson_degs_n)
        ? ` (n=${m.delta_pearson_degs_n})`
        : "";
      lines.push(
        `| ${modelName} | ${fmtMetric(m.PDS)} | ${fmtMetric(m.DES)} | ${fmtMetric(m.delta_pearson_degs)}${degN} | ${fmtMetric(m.MAE)} | ${fmtMetric(m.spearman_rho_uncertainty_vs_error)} |`,
      );
    }
    lines.push("");

    const active = ds.active_learning;
    if (active) {
      const verdict =
        active.gate_verdict ??
        (active.hard_disqualifier_pass === true
          ? "PASS"
          : active.hard_disqualifier_pass === false
            ? "FAIL"
            : "NOT_ASSESSED");
      lines.push(`- Hard PDS gate: **${verdict}**${active.gate_note ? ` — ${active.gate_note}` : ""}`);
      const rand = active.uniform_random_5_seed_summary;
      const randMean = asMetric(rand?.mean_ALC_AUC);
      const bestAlc = asMetric(active.ALC_AUC);
      const marginStr =
        bestAlc !== null && randMean !== null
          ? ` (margin ${(bestAlc - randMean >= 0 ? "+" : "")}${(bestAlc - randMean).toFixed(6)})`
          : "";
      lines.push(
        `- Best acquisition (${active.selected_configuration ?? active.acquisition ?? "unknown"}): ALC-AUC = ${fmtMetric(active.ALC_AUC, 6)}${marginStr}`,
      );
      if (rand) {
        const seedList = Array.isArray(rand.seeds) && rand.seeds.length ? ` [seeds: ${rand.seeds.join(", ")}]` : "";
        lines.push(
          `- Uniform Random (5 seeds${seedList}): ALC-AUC = ${fmtMetric(rand.mean_ALC_AUC, 6)} ± ${fmtMetric(rand.std_ALC_AUC, 6)} · final PDS = ${fmtMetric(rand.mean_final_PDS, 4)} ± ${fmtMetric(rand.std_final_PDS, 4)}`,
        );
      }
      if (active.final_metrics && isFiniteNumber(active.final_metrics.PDS)) {
        lines.push(`- Active-learning final PDS: ${fmtMetric(active.final_metrics.PDS, 4)}`);
      }
      if (active.selection_rule) lines.push(`- Selection rule: ${active.selection_rule}`);
      if (active.deg_derivation?.blocker) {
        lines.push(`- DEG derivation note: ${active.deg_derivation.blocker}`);
      }
      const sweep = active.acquisition_sweep;
      if (sweep && Object.keys(sweep).length > 0) {
        lines.push("");
        lines.push("### Acquisition Strategy Ablation (5 seeds)");
        lines.push("");
        lines.push("| Strategy | Seeds | Mean ALC-AUC ↑ | Std | Δ vs Random |");
        lines.push("|---|---|---:|---:|---:|");
        for (const [strategy, item] of Object.entries(sweep)) {
          const mean = asMetric(item?.mean_ALC_AUC);
          const std = asMetric(item?.std_ALC_AUC);
          const delta =
            mean !== null && randMean !== null
              ? `${mean - randMean >= 0 ? "+" : ""}${(mean - randMean).toFixed(6)}`
              : "N/A";
          const seeds = Array.isArray(item?.seeds) && item.seeds.length ? item.seeds.join(", ") : "N/A";
          lines.push(
            `| ${strategy} | ${seeds} | ${fmtMetric(mean, 6)} | ${fmtMetric(std, 6)} | ${delta} |`,
          );
        }
      }
      lines.push("");
    }
  }

  return lines.join("\n");
}

/** Fetch `/EVAL_REPORT.md` when served in `public/`, otherwise synthesize from `ml_core_results.json`. */
export async function resolveEvalReportMarkdown(
  results: MlCoreResultsFile | null,
  url = "/EVAL_REPORT.md",
): Promise<{ markdown: string; source: "public-file" | "generated-summary" }> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "text/markdown, text/plain" },
    });
    const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
    if (response.ok && !contentType.includes("text/html")) {
      const text = await response.text();
      const trimmed = text.trimStart().toLowerCase();
      if (text.trim().length > 0 && !trimmed.startsWith("<!doctype") && !trimmed.startsWith("<html")) {
        return { markdown: text, source: "public-file" };
      }
    }
  } catch {
    // Fall back to summary generation from ml_core_results.json
  } finally {
    globalThis.clearTimeout(timer);
  }
  return { markdown: generateEvalReportMarkdown(results), source: "generated-summary" };
}

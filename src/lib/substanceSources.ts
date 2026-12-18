import type { SubstanceId } from "./simulation";

export type ActiveSubstanceId = Exclude<SubstanceId, "paracetamol-overdose">;

export type AuthenticatedDatabase =
  | "ChEMBL"
  | "PubChem"
  | "Open Targets"
  | "Reactome"
  | "UniProt"
  | "PubMed"
  | "Model assumption";

export interface SubstanceSource {
  substance:
    | "Vaccine antigen"
    | "Bacterial toxin (LPS)"
    | "Dexamethasone"
    | "Hydrogen peroxide";
  substanceId: ActiveSubstanceId;
  claim: string;
  source: string;
  url: string;
  status: "sourced" | "illustrative";
  database: AuthenticatedDatabase;
}

/**
 * Verified citations from ChEMBL, PubChem, Open Targets, Reactome, UniProt,
 * and PubMed/PMC for human macrophage responses. Slider dose in simulation.ts
 * remains normalised (0–100) and illustrative.
 */
export const substanceSources: SubstanceSource[] = [
  // ── Vaccine antigen ──────────────────────────────────────────────────────────
  {
    substance: "Vaccine antigen",
    substanceId: "vaccine-antigen",
    claim:
      "Primary human lung macrophages exposed to recombinant SARS-CoV-2 spike protein (1–10 µg/mL; 7.4–74 nM) release TNF-α, IL-6, IL-1β, and CXCL8 with unchanged MTT viability at 18 h.",
    source: "PubMed PMID: 36769357",
    url: "https://pubmed.ncbi.nlm.nih.gov/36769357/",
    status: "sourced",
    database: "PubMed",
  },
  {
    substance: "Vaccine antigen",
    substanceId: "vaccine-antigen",
    claim:
      "SARS-CoV-2 spike S1/S2 subunits (500 ng/mL) induce IL6, TNFA, and IL1B in human THP-1 macrophages via TLR2-dependent NF-κB activation.",
    source: "PubMed PMID: 34866574",
    url: "https://pubmed.ncbi.nlm.nih.gov/34866574/",
    status: "sourced",
    database: "PubMed",
  },
  {
    substance: "Vaccine antigen",
    substanceId: "vaccine-antigen",
    claim:
      "Whole alum-adjuvanted HBV vaccine (Engerix-B, 50 µg Al/mL, 4 h) in primary human PBMC-derived macrophages increases TNF-α and ROS (1.07× vehicle), preserves ATP-linked OCR, and lowers maximal OCR (0.62×) and spare respiratory capacity.",
    source: "PubMed PMID: 36823452",
    url: "https://pubmed.ncbi.nlm.nih.gov/36823452/",
    status: "sourced",
    database: "PubMed",
  },
  {
    substance: "Vaccine antigen",
    substanceId: "vaccine-antigen",
    claim:
      "Aluminum adjuvants (10–100 µg/mL, 24–72 h) in THP-1 macrophages increase TNF-α (IL-6 undetected), raise ROS, and reduce ATP/viability at 72 h; particulate adjuvants also engage the NLRP3 inflammasome (Q96P20).",
    source: "PubMed PMID: 32388105 / Reactome R-HSA-844456",
    url: "https://pubmed.ncbi.nlm.nih.gov/32388105/",
    status: "sourced",
    database: "PubMed",
  },
  {
    substance: "Vaccine antigen",
    substanceId: "vaccine-antigen",
    claim:
      "Exogenous protein antigens enter MHC Class II antigen presentation and Class I cross-presentation pathways in human antigen-presenting cells.",
    source: "Reactome R-HSA-2132295",
    url: "https://reactome.org/content/detail/R-HSA-2132295",
    status: "sourced",
    database: "Reactome",
  },
  {
    substance: "Vaccine antigen",
    substanceId: "vaccine-antigen",
    claim:
      "No universal EC50 or direct pure-antigen intracellular ATP curve exists across vaccine antigen classes; normalised EC50 (35) and ATP (-6) remain illustrative.",
    source: "Data gap flagged",
    url: "",
    status: "illustrative",
    database: "Model assumption",
  },

  // ── Bacterial toxin (LPS) ────────────────────────────────────────────────────
  {
    substance: "Bacterial toxin (LPS)",
    substanceId: "lps-toxin",
    claim:
      "E. coli O55:B5 lipopolysaccharide signals via human CD14 (P08571), MD-2 (Q9Y6Y9), and TLR4 (O00206) through MyD88-dependent NF-κB/MAPK and TRIF cascades.",
    source: "Reactome R-HSA-166016 / ChEMBL CHEMBL1909064",
    url: "https://reactome.org/content/detail/R-HSA-166016",
    status: "sourced",
    database: "Reactome",
  },
  {
    substance: "Bacterial toxin (LPS)",
    substanceId: "lps-toxin",
    claim:
      "Human TLR4 target dossier (ENSG00000136869) annotates innate immune cascades and clinical TLR4/MD-2 antagonists.",
    source: "Open Targets ENSG00000136869",
    url: "https://platform.opentargets.org/target/ENSG00000136869",
    status: "sourced",
    database: "Open Targets",
  },
  {
    substance: "Bacterial toxin (LPS)",
    substanceId: "lps-toxin",
    claim:
      "LPS stimulates TNF-α release with EC50 ≈ 2 ng/mL in primary human monocyte-derived macrophages (vs. ~0.1 ng/mL in monocytes; 273 pg/mL in PMID: 9631245); standard assays use 10–1,000 ng/mL.",
    source: "PubMed PMID: 9154331",
    url: "https://pubmed.ncbi.nlm.nih.gov/9154331/",
    status: "sourced",
    database: "PubMed",
  },
  {
    substance: "Bacterial toxin (LPS)",
    substanceId: "lps-toxin",
    claim:
      "In primary human monocyte-derived macrophages, 16–24 h LPS stimulation preserves OXPHOS, slightly increases total intracellular ATP, does not raise mitochondrial ROS, and does not reduce viability — diverging from murine BMDMs and the model's illustrative ATP (-35) and damage (2.4/h) parameters.",
    source: "PubMed PMID: 30825774",
    url: "https://pubmed.ncbi.nlm.nih.gov/30825774/",
    status: "sourced",
    database: "PubMed",
  },
  {
    substance: "Bacterial toxin (LPS)",
    substanceId: "lps-toxin",
    claim:
      "Prolonged LPS exposure (36 h) suppresses subsequent stimulated O2−/H2O2 respiratory burst in human blood-derived macrophages with EC50 = 1.95 ng/mL (resting) and 7.22 ng/mL (IFN-γ-primed).",
    source: "PubMed PMID: 2539412",
    url: "https://pubmed.ncbi.nlm.nih.gov/2539412/",
    status: "sourced",
    database: "PubMed",
  },

  // ── Dexamethasone ────────────────────────────────────────────────────────────
  {
    substance: "Dexamethasone",
    substanceId: "dexamethasone",
    claim:
      "Dexamethasone (C22H29FO5, MW 392.5 g/mol) is a glucocorticoid receptor (NR3C1, P04150) agonist with human GR binding Ki = 5.5 nM.",
    source: "ChEMBL CHEMBL384467 / PubChem CID 5743",
    url: "https://www.ebi.ac.uk/chembl/explore/compound/CHEMBL384467",
    status: "sourced",
    database: "ChEMBL",
  },
  {
    substance: "Dexamethasone",
    substanceId: "dexamethasone",
    claim:
      "In human THP-1 cells, dexamethasone inhibits LPS-induced IL-6 (IC50 = 7.0 nM) and TNF-α (IC50 = 50.0 nM), with cytotoxicity only at IC50 = 100 µM (100,000 nM).",
    source: "ChEMBL CHEMBL967084 / PMID: 18625560",
    url: "https://www.ebi.ac.uk/chembl/explore/assay/CHEMBL967084",
    status: "sourced",
    database: "ChEMBL",
  },
  {
    substance: "Dexamethasone",
    substanceId: "dexamethasone",
    claim:
      "Dexamethasone achieves GR-mediated anti-inflammatory transrepression in human THP-1 cells with IC50 = 2.512 nM, and inhibits LPS-induced TNF-α in human whole blood (EC50 = 6.9 nM) and PBMCs (IC50 = 10.0 nM).",
    source: "ChEMBL CHEMBL1261750 / CHEMBL1914174",
    url: "https://www.ebi.ac.uk/chembl/explore/assay/CHEMBL1261750",
    status: "sourced",
    database: "ChEMBL",
  },
  {
    substance: "Dexamethasone",
    substanceId: "dexamethasone",
    claim:
      "NR3C1 (ENSG00000113580) ligand binding dissociates HSP90 chaperones (R-HSA-3371497) and drives nuclear receptor transcription/transrepression (R-HSA-383280).",
    source: "Open Targets ENSG00000113580 / UniProt P04150",
    url: "https://platform.opentargets.org/target/ENSG00000113580",
    status: "sourced",
    database: "Open Targets",
  },
  {
    substance: "Dexamethasone",
    substanceId: "dexamethasone",
    claim:
      "Dexamethasone downregulates NADPH oxidase (gp91-phox, p47-phox) and inhibits superoxide release in human THP-1 cells and monocytes.",
    source: "PubMed PMID: 9794432",
    url: "https://pubmed.ncbi.nlm.nih.gov/9794432/",
    status: "sourced",
    database: "PubMed",
  },
  {
    substance: "Dexamethasone",
    substanceId: "dexamethasone",
    claim:
      "No direct published human macrophage intracellular ATP concentration dataset was found; the model's +4 ATP parameter is illustrative.",
    source: "Data gap flagged",
    url: "",
    status: "illustrative",
    database: "Model assumption",
  },

  // ── Hydrogen peroxide ────────────────────────────────────────────────────────
  {
    substance: "Hydrogen peroxide",
    substanceId: "hydrogen-peroxide",
    claim:
      "Hydrogen peroxide (H2O2, MW 34.015 g/mol) lacks a ChEMBL human macrophage IC50 entry (ChEMBL lists 60–195 µM cytotoxicity IC50 in non-macrophage human lines).",
    source: "PubChem CID 784 / ChEMBL CHEMBL71595",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/784",
    status: "sourced",
    database: "PubChem",
  },
  {
    substance: "Hydrogen peroxide",
    substanceId: "hydrogen-peroxide",
    claim:
      "At 100 µM, H2O2 drops human U937 viability to 19% and elevates nitric oxide, TNF-α, IL-1, IL-6, and ROS in U937-derived macrophages.",
    source: "PubMed PMID: 30733764",
    url: "https://pubmed.ncbi.nlm.nih.gov/30733764/",
    status: "sourced",
    database: "PubMed",
  },
  {
    substance: "Hydrogen peroxide",
    substanceId: "hydrogen-peroxide",
    claim:
      "In human promonocytic U937 cells, 0.2 mM H2O2 induces caspase-9/3-dependent apoptosis, whereas 2 mM H2O2 causes PARP-mediated ATP depletion and switches cell death to necrosis.",
    source: "PubMed PMID: 12867996",
    url: "https://pubmed.ncbi.nlm.nih.gov/12867996/",
    status: "sourced",
    database: "PubMed",
  },
  {
    substance: "Hydrogen peroxide",
    substanceId: "hydrogen-peroxide",
    claim:
      "In primary human PBMC-derived macrophages, 500 µM H2O2 elevates intracellular H2DCFDA ROS fluorescence 1.99× over vehicle.",
    source: "PubMed PMID: 36823452",
    url: "https://pubmed.ncbi.nlm.nih.gov/36823452/",
    status: "sourced",
    database: "PubMed",
  },
  {
    substance: "Hydrogen peroxide",
    substanceId: "hydrogen-peroxide",
    claim:
      "H2O2 gates TRPM2 Ca2+ channels in human THP-1 macrophages (PMID: 23596170) and is detoxified via Catalase (P04040), Peroxiredoxin-1 (Q06830), and NRF2 (Q16236).",
    source: "Reactome R-HSA-3299685 / UniProt P04040",
    url: "https://reactome.org/content/detail/R-HSA-3299685",
    status: "sourced",
    database: "Reactome",
  },
];

export function getSourcesForSubstance(
  substanceId: ActiveSubstanceId,
): SubstanceSource[] {
  return substanceSources.filter((item) => item.substanceId === substanceId);
}

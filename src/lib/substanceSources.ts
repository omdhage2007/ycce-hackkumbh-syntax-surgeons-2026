/**
 * Verified citations anchoring CellScope parameters to published data.
 * Checked 18 Dec 2026. Slider dose is normalised per substance (0–100),
 * never a molar concentration.
 */
export interface SubstanceSource {
  substance: string;
  claim: string;
  source: string;
  url: string;
  status: "sourced" | "illustrative";
}

export const substanceSources: SubstanceSource[] = [
  {
    substance: "Dexamethasone",
    claim: "IC50 7.3 nM (TNF-α), 10.4 nM (IL-6) in human macrophages — maps to 43–45 on our dose scale, validating the engine EC50",
    source: "PMC4545868",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4545868/table/Tab2/",
    status: "sourced",
  },
  {
    substance: "Dexamethasone",
    claim: "Glucocorticoid receptor EC50 9.5 nM · PubChem CID 5743 · ChEMBL CHEMBL384467",
    source: "PMC7793542",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7793542/table/T1/",
    status: "sourced",
  },
  {
    substance: "Dexamethasone",
    claim: "Human THP-1 ChEMBL bioassays: LPS-induced IL-6 IC50 = 7.0 nM (CHEMBL967084), TNF-α IC50 = 50.0 nM (CHEMBL967083), GR transrepression IC50 = 2.51 nM (CHEMBL1261750), cytotoxicity IC50 = 100 µM (CHEMBL967085)",
    source: "ChEMBL CHEMBL967084",
    url: "https://www.ebi.ac.uk/chembl/explore/assay/CHEMBL967084",
    status: "sourced",
  },
  {
    substance: "Bacterial toxin (LPS)",
    claim: "Active from 0.1 ng/mL, plateau at 10 ng/mL; TNF-α/IL-6 rise via TLR4–NF-κB",
    source: "J Immunol 1997",
    url: "https://scienceon.kisti.re.kr/srch/selectPORSrchArticle.do?cn=NART02506896",
    status: "sourced",
  },
  {
    substance: "Bacterial toxin (LPS)",
    claim: "100 ng/mL → TNF-α 410 pg/mL, IL-6 450 pg/mL in THP-1 macrophages",
    source: "Pharmaceuticals 2023",
    url: "https://mdpi-res.com/d_attachment/pharmaceuticals/pharmaceuticals-16-00063/article_deploy/pharmaceuticals-16-00063-v2.pdf?version=1673421055",
    status: "sourced",
  },
  {
    substance: "Bacterial toxin (LPS)",
    claim: "Primary human monocyte-derived macrophages stimulated with LPS alone (16 h) preserve OXPHOS, increase intracellular ATP, keep mitochondrial ROS unchanged, and retain viability — high-dose health crash models acute endotoxin stress",
    source: "PubMed 30825774",
    url: "https://pubmed.ncbi.nlm.nih.gov/30825774/",
    status: "sourced",
  },
  {
    substance: "Hydrogen peroxide",
    claim: "ATP falls at 100–500 µM; viability lost at ≥500 µM in macrophage-like cells",
    source: "PubMed 8386686",
    url: "https://pubmed.ncbi.nlm.nih.gov/8386686/",
    status: "sourced",
  },
  {
    substance: "Vaccine antigen",
    claim: "Whole alum-adjuvanted HBV vaccine (50 µg Al/mL, 4 h) in primary human macrophages induces TNF-α and mild ROS (1.07× vehicle), preserves ATP-linked OCR, and reduces maximal OCR (0.62×) and spare respiratory capacity",
    source: "PubMed 36823452",
    url: "https://pubmed.ncbi.nlm.nih.gov/36823452/",
    status: "sourced",
  },
  {
    substance: "Vaccine antigen",
    claim: "Illustrative curve — no universal EC50 exists for an antigen class; labelled as such in-app",
    source: "Model assumption",
    url: "",
    status: "illustrative",
  },
];

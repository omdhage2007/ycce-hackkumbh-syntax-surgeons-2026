# CellScope — Authenticated Substance Data Sources & Parameter Audit

> **Scope:** Primary literature and curated database records for the four CellScope stimuli acting on **human macrophages** (primary human monocyte-derived macrophages [hMDMs], human lung macrophages [HLMs], THP-1, and U937 macrophage/promonocytic models).
> **Authenticated sources only:** ChEMBL, PubChem, Open Targets, Reactome, UniProt, and PubMed / PMC.
> **Important:** `src/lib/simulation.ts` uses a normalised `0–100` dose scale with illustrative parameters; it was **not** modified. Discrepancies between the illustrative simulation and published human macrophage biology are documented in Section 5.

---

## Quick Comparison Matrix (Published Human Macrophage Evidence)

| Substance | Primary Receptor / Pathway | Published EC50 / IC50 or Effective Range (Human Macrophages) | Activation | Cytokines (TNF-α / IL-6) | ROS | ATP | Cell Viability |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Vaccine antigen** | MHC-I/II presentation; TLR2/TLR4/ACE2 (viral proteins); NLRP3 & LAP (with Al adjuvants) | Recombinant SARS-CoV-2 Spike: **1–10 µg/mL (7.4–74 nM)** in HLMs; **500 ng/mL–100 nM** in THP-1. Whole Al-vaccine: **50 µg Al/mL**. *No universal antigen EC50 exists.* | ↑ | ↑ (TNF-α & IL-6 for Spike; TNF-α early for Al-vaccine, IL-6 variable) | ↑ (mild at 4 h with whole vaccine; higher with Al at 72 h or 100 nM Spike) | ↔ / ↓ reserve (4 h whole vaccine preserves ATP-linked OCR, cuts spare capacity; Al lowers ATP at 72 h; *no pure-antigen ATP curve*) | ↔ (18 h Spike in HLMs) to ↓ (100 nM Spike in THP-1; Al adjuvants at 24–72 h) |
| **Bacterial LPS** | TLR4 / MD-2 (LY96) / CD14 → MyD88 & TRIF → NF-κB / MAPK | **EC50 ≈ 2 ng/mL** (TNF-α in hMDMs); **273 pg/mL** (monocytes); standard assay **10–1,000 ng/mL** | ↑ | ↑↑ | ↔ / ↑ (unchanged mito-ROS in hMDMs; ↑ NOX2/H2O2 in THP-1 with LPS+IFN-γ; chronic LPS blunts burst) | **↑ / ↔** in primary hMDMs (OXPHOS preserved, ATP increases); ↓ only in THP-1 + IFN-γ or mouse BMDMs | ↔ (16–24 h LPS alone in hMDMs does **not** kill cells; pyroptosis requires second signal e.g. ATP) |
| **Dexamethasone** | Nuclear glucocorticoid receptor (NR3C1) → NF-κB/AP-1 transrepression | **IC50 = 2.51 nM** (THP-1 GR transrepression); **7.0 nM** (THP-1 LPS-IL-6); **50.0 nM** (THP-1 LPS-TNF-α); **6.9–10.0 nM** (whole blood / PBMC TNF-α); **Ki = 5.5 nM** (hGR) | ↓ (suppresses stimulated activation; M2/deactivated shift) | ↓↓ (against LPS-stimulated release) | ↓ (downregulates THP-1 NADPH oxidase `gp91-phox`/`p47-phox` and monocyte O2−) | **No direct human macrophage data found** | ↔ at therapeutic nM doses (THP-1 cytotoxicity **IC50 = 100 µM**) |
| **Hydrogen peroxide** | Direct thiol/lipid/DNA oxidation; TRPM2 Ca²⁺ channel; PARP1 hyperactivation; Catalase / PRDX1 / NRF2 defense | **100 µM** (U937 viability 19%); **200 µM** (U937 apoptosis); **500 µM** (hMDM ROS 1.99×); **2 mM** (U937 ATP crash & necrosis). *No ChEMBL macrophage IC50; non-macrophage human IC50 = 60–195 µM.* | ↑ (redox/NF-κB, HMGB1, TRPM2) | ↑ (TNF-α, IL-6 in U937 macrophages; amplifies LPS) | ↑↑ | ↓↓ at high dose (**2 mM** PARP-mediated ATP depletion; preserved at 0.2 mM apoptosis) | ↓↓ (dose-dependent apoptosis → necrosis) |

---

## 1. Vaccine Antigen

> **Data-scope flag:** "Vaccine antigen" is an umbrella category rather than a single defined chemical entity; consequently, it has **no ChEMBL compound ID and no single PubChem CID**. Quantitative human macrophage studies exist for specific recombinant antigens (e.g., SARS-CoV-2 Spike glycoprotein) and complete adjuvanted vaccines / aluminum adjuvants, which are documented separately below.

### Mechanism (Receptor & Pathway)
- **Antigen processing & presentation:** Endocytosed/phagocytosed protein antigens are processed into peptides for loading onto MHC Class II ([Reactome R-HSA-2132295](https://reactome.org/content/detail/R-HSA-2132295)) and cross-presented on MHC Class I ([Reactome R-HSA-983169](https://reactome.org/content/detail/R-HSA-983169)).
- **Pattern-recognition & adjuvant sensing:** Viral glycoprotein antigens such as SARS-CoV-2 Spike activate **TLR2-dependent NF-κB signaling** in human THP-1 macrophages ([PMID: 34866574](https://pubmed.ncbi.nlm.nih.gov/34866574/)) and engage **ACE2 / TMPRSS2** in primary human lung macrophages (HLMs) ([PMID: 36769357](https://pubmed.ncbi.nlm.nih.gov/36769357/)). Aluminum oxyhydroxide adjuvants and whole alum-adjuvanted vaccines (e.g., Engerix-B) are rapidly phagocytosed via **LC3-associated phagocytosis (LAP)** and canonical autophagy ([PMID: 36823452](https://pubmed.ncbi.nlm.nih.gov/36823452/)) and activate the **NLRP3 inflammasome** ([UniProt Q96P20](https://www.uniprot.org/uniprotkb/Q96P20); [Reactome R-HSA-844456](https://reactome.org/content/detail/R-HSA-844456); [Open Targets ENSG00000162711](https://platform.opentargets.org/target/ENSG00000162711)).

### Published EC50 / IC50 or Effective Concentration Range
- **FLAGGED GAP — No single universal EC50/IC50:** No ChEMBL bioactivity record or universal half-maximal concentration exists across heterogeneous vaccine antigens.
- **Recombinant SARS-CoV-2 Spike protein (primary HLMs):** Tested across `0.01–10 µg/mL`; statistically significant cytokine release occurred at **`1–10 µg/mL` (`7.4–74 nM`)** ([PMID: 36769357](https://pubmed.ncbi.nlm.nih.gov/36769357/)).
- **Recombinant SARS-CoV-2 S1/S2 subunits (THP-1 macrophages):** Potent cytokine induction at **`500 ng/mL`** ([PMID: 34866574](https://pubmed.ncbi.nlm.nih.gov/34866574/)); full-length Spike induced apoptosis/ROS/TNF-α at **`100 nM`** ([PMID: 34616396](https://pubmed.ncbi.nlm.nih.gov/34616396/)).
- **Whole alum-adjuvanted HBV vaccine (Engerix 20) & aluminum oxyhydroxide (primary human PBMC-derived macrophages):** Tested at **`50 µg Al/mL`** over 4 h ([PMID: 36823452](https://pubmed.ncbi.nlm.nih.gov/36823452/)).
- **Aluminum-based adjuvants (Alhydrogel, Adju-Phos, Alum) in THP-1 macrophages:** Tested at **`10–100 µg/mL`** over 24–72 h ([PMID: 32388105](https://pubmed.ncbi.nlm.nih.gov/32388105/)).

### Direction of Effects on Human Macrophages
- **Activation (↑):** Spike protein upregulates M1/antigen-presentation markers `HLA-DR`/`MHC-II` and phagocytosis in human macrophages ([PMID: 34616396](https://pubmed.ncbi.nlm.nih.gov/34616396/), [PMID: 36769357](https://pubmed.ncbi.nlm.nih.gov/36769357/)); vaccine-candidate proteins/polysaccharides upregulate `CD80`, `CD86`, and `HLA-DR` ([PMID: 28802400](https://pubmed.ncbi.nlm.nih.gov/28802400/), [PMID: 40559657](https://pubmed.ncbi.nlm.nih.gov/40559657/)).
- **Cytokines — TNF-α & IL-6 (↑, formulation-dependent):**
  - Soluble Spike protein induces **TNF-α** and **IL-6** release in primary HLMs ([PMID: 36769357](https://pubmed.ncbi.nlm.nih.gov/36769357/)) and `TNFA`/`IL6` in THP-1 macrophages ([PMID: 34866574](https://pubmed.ncbi.nlm.nih.gov/34866574/)).
  - Whole aluminum-adjuvanted vaccine (`50 µg Al/mL`, 4 h) significantly increased **TNF-α** (more strongly than adjuvant alone), whereas **IL-6 was unchanged at 4 h** ([PMID: 36823452](https://pubmed.ncbi.nlm.nih.gov/36823452/)). Aluminum adjuvants alone increased TNF-α in THP-1 at 24 h while IL-6 remained undetectable ([PMID: 32388105](https://pubmed.ncbi.nlm.nih.gov/32388105/)).
- **ROS (↑ mild-to-moderate):** Whole vaccine (`50 µg Al/mL`, 4 h) produced a small but statistically significant increase in intracellular ROS (`1.07×` vehicle median vs `1.99×` for `500 µM` H₂O₂) in primary human macrophages ([PMID: 36823452](https://pubmed.ncbi.nlm.nih.gov/36823452/)). Higher concentrations of `100 nM` Spike ([PMID: 34616396](https://pubmed.ncbi.nlm.nih.gov/34616396/)) or 72 h Alhydrogel/Adju-Phos (`50–100 µg/mL`) ([PMID: 32388105](https://pubmed.ncbi.nlm.nih.gov/32388105/)) elevated ROS more strongly.
- **ATP (FLAGGED GAP for pure antigen; ↔ acutely / ↓ reserve & late adjuvant toxicity):**
  - **Gap:** No direct published intracellular ATP measurement for a pure protein vaccine antigen alone in primary human macrophages was found.
  - With whole aluminum-adjuvanted vaccine (`50 µg Al/mL`, 4 h) in primary human macrophages, **ATP-linked OCR was unchanged** (`1.16×` vehicle, n.s.), while **maximal OCR (`0.62×`) and spare respiratory capacity fell significantly** ([PMID: 36823452](https://pubmed.ncbi.nlm.nih.gov/36823452/)). At 72 h in THP-1 macrophages, Alhydrogel and Adju-Phos reduced ATP content in a dose-dependent manner alongside viability loss ([PMID: 32388105](https://pubmed.ncbi.nlm.nih.gov/32388105/)).
- **Cell Viability (↔ for pure antigen in HLMs; ↓ at high Spike or particulate adjuvant exposure):** Primary HLMs exposed to `1–10 µg/mL` Spike for 18 h showed **no difference in MTT viability** vs control ([PMID: 36769357](https://pubmed.ncbi.nlm.nih.gov/36769357/)). Conversely, `100 nM` Spike increased caspase-3/6-associated apoptosis in THP-1 ([PMID: 34616396](https://pubmed.ncbi.nlm.nih.gov/34616396/)), and particulate aluminum adjuvants (`10–100 µg/mL`) reduced THP-1 viability at 24–72 h ([PMID: 32388105](https://pubmed.ncbi.nlm.nih.gov/32388105/)).

---

## 2. Bacterial LPS (Lipopolysaccharide)

- **Curated Identifiers:** [ChEMBL CHEMBL1909064](https://www.ebi.ac.uk/chembl/explore/compound/CHEMBL1909064) (Lipopolysaccharide *E. coli* O55:B5). *(Note: LPS is a heterogeneous glycolipid macromolecule and has no single PubChem small-molecule CID.)*

### Mechanism (Receptor & Pathway)
- LPS binds **CD14** ([UniProt P08571](https://www.uniprot.org/uniprotkb/P08571)) and transfers to the **TLR4 / MD-2 (LY96)** receptor complex ([UniProt O00206](https://www.uniprot.org/uniprotkb/O00206), [UniProt Q9Y6Y9](https://www.uniprot.org/uniprotkb/Q9Y6Y9); [Open Targets ENSG00000136869](https://platform.opentargets.org/target/ENSG00000136869)).
- Initiates the **Toll Like Receptor 4 (TLR4) Cascade** ([Reactome R-HSA-166016](https://reactome.org/content/detail/R-HSA-166016)), splitting into the plasma-membrane **MyD88:MAL(TIRAP) cascade** ([Reactome R-HSA-166058](https://reactome.org/content/detail/R-HSA-166058)) activating NF-κB / p38 / ERK / JNK MAPK, and the endosomal **MyD88-independent (TRIF) cascade** ([Reactome R-HSA-166166](https://reactome.org/content/detail/R-HSA-166166)). Also primes **NLRP3** ([Reactome R-HSA-844456](https://reactome.org/content/detail/R-HSA-844456)).

### Published EC50 / IC50 or Effective Concentration Range
- **TNF-α release in primary human monocyte-derived macrophages (hMDMs):** **`EC50 ≈ 2 ng/mL`** (compared with **`~0.1 ng/mL`** in peripheral blood monocytes, tracking CD14 downregulation upon differentiation) ([PMID: 9154331](https://pubmed.ncbi.nlm.nih.gov/9154331/)).
- **TNF-α release in human peripheral blood monocytes:** **`EC50 = 273 pg/mL` (`0.273 ng/mL`)**, half-time `t1/2 = 4.5 h` ([PMID: 9631245](https://pubmed.ncbi.nlm.nih.gov/9631245/)).
- **Suppression of subsequent PMA/opsonized-particle respiratory burst in hMDMs (36 h exposure):** **`EC50 = 1.95 ng/mL`** (resting) and **`7.22 ng/mL`** (IFN-γ-activated) ([PMID: 2539412](https://pubmed.ncbi.nlm.nih.gov/2539412/)).
- **Standard experimental activation range in human macrophages:** **`10 ng/mL` to `1 µg/mL`** for robust TNF-α (`P01375`) and IL-6 (`P05231`) secretion in HLMs and hMDMs ([PMID: 36059986](https://pubmed.ncbi.nlm.nih.gov/36059986/), [PMID: 38762951](https://pubmed.ncbi.nlm.nih.gov/38762951/)). *(Note: ChEMBL `CHEMBL1909064` lists DrugMatrix enzyme/binding records, not human macrophage cytokine EC50s.)*

### Direction of Effects on Human Macrophages
- **Activation (↑):** Upregulates `CD80` surface expression and M1 inflammatory transcriptional programs in hMDMs ([PMID: 30825774](https://pubmed.ncbi.nlm.nih.gov/30825774/), [PMID: 38762951](https://pubmed.ncbi.nlm.nih.gov/38762951/)).
- **Cytokines — TNF-α & IL-6 (↑↑):** Strong induction of TNF-α and IL-6 mRNA and secreted protein ([PMID: 9154331](https://pubmed.ncbi.nlm.nih.gov/9154331/), [PMID: 30825774](https://pubmed.ncbi.nlm.nih.gov/30825774/), [PMID: 36059986](https://pubmed.ncbi.nlm.nih.gov/36059986/)).
- **ROS (↔ mitochondrial in hMDMs / ↑ cytosolic in THP-1 / ↓ burst after prolonged exposure):**
  - In primary **hMDMs** stimulated with LPS alone (16 h), **mitochondrial ROS production was NOT significantly altered** ([PMID: 30825774](https://pubmed.ncbi.nlm.nih.gov/30825774/)).
  - In **THP-1** macrophages, LPS (alone or with IFN-γ) increases cytosolic/NOX2-derived ROS and H₂O₂ ([PMID: 35177920](https://pubmed.ncbi.nlm.nih.gov/35177920/), [PMID: 35339753](https://pubmed.ncbi.nlm.nih.gov/35339753/)).
  - Prolonged (36 h) LPS exposure blunts stimulated O₂⁻/H₂O₂ burst in hMDMs (`EC50 = 1.95 ng/mL`) ([PMID: 2539412](https://pubmed.ncbi.nlm.nih.gov/2539412/)).
- **ATP (↑ / ↔ in primary human macrophages — species divergence vs mouse):**
  - In **primary hMDMs** stimulated with LPS (16 h), **OXPHOS (basal, ATP-linked, and maximal OCR) was preserved**, glycolysis (ECAR) slightly decreased, and **total intracellular ATP levels increased** (unlike murine BMDMs, where LPS crashed OCR and ATP) ([PMID: 30825774](https://pubmed.ncbi.nlm.nih.gov/30825774/)).
  - *Model caveat:* When **THP-1** macrophages were co-stimulated with **LPS + IFN-γ**, oxidative metabolism decreased and glycolysis increased by 117% ([PMID: 35339753](https://pubmed.ncbi.nlm.nih.gov/35339753/)).
- **Cell Viability (↔ for extracellular LPS alone):** Primary hMDMs exposed to LPS for 16–24 h showed **no loss of cell viability** by live/dead, MTT, or LDH assays ([PMID: 30825774](https://pubmed.ncbi.nlm.nih.gov/30825774/)). Macrophage pyroptosis / lytic death in vitro typically requires a second inflammasome trigger (e.g., extracellular ATP or nigericin) ([PMID: 36610161](https://pubmed.ncbi.nlm.nih.gov/36610161/), [PMID: 34217685](https://pubmed.ncbi.nlm.nih.gov/34217685/)).

---

## 3. Dexamethasone

- **Curated Identifiers:** [ChEMBL CHEMBL384467](https://www.ebi.ac.uk/chembl/explore/compound/CHEMBL384467) · [PubChem CID 5743](https://pubchem.ncbi.nlm.nih.gov/compound/5743) (`C₂₂H₂₉FO₅`, MW `392.5 g/mol`).

### Mechanism (Receptor & Pathway)
- Potent agonist of the nuclear **Glucocorticoid receptor (`NR3C1`)** ([UniProt P04150](https://www.uniprot.org/uniprotkb/P04150); [Open Targets ENSG00000113580](https://platform.opentargets.org/target/ENSG00000113580); ChEMBL mechanism `Glucocorticoid receptor agonist` on `CHEMBL2034`).
- Ligand binding dissociates the cytoplasmic **HSP90 chaperone complex** ([Reactome R-HSA-3371497](https://reactome.org/content/detail/R-HSA-3371497)), driving nuclear translocation ([Reactome R-HSA-383280](https://reactome.org/content/detail/R-HSA-383280)) and **transrepression of NF-κB / AP-1** pro-inflammatory transcription, alongside transactivation of anti-inflammatory genes (e.g., M2-associated/deactivation markers).

### Published EC50 / IC50 (Curated ChEMBL + Primary Literature)
- **Human GR binding affinity:** **`Ki = 5.5 nM`** (ChEMBL `CHEMBL384467` on `CHEMBL2034`, [PMID: 8360885](https://pubmed.ncbi.nlm.nih.gov/8360885/)).
- **GR-mediated transrepression in human THP-1 cells:** **`IC50 = 2.512 nM`** ([ChEMBL CHEMBL1261750](https://www.ebi.ac.uk/chembl/explore/assay/CHEMBL1261750), [PMID: 20727743](https://pubmed.ncbi.nlm.nih.gov/20727743/)).
- **Inhibition of LPS-induced IL-6 in human THP-1 cells (ELISA):** **`IC50 = 7.0 nM`** ([ChEMBL CHEMBL967084](https://www.ebi.ac.uk/chembl/explore/assay/CHEMBL967084), [PMID: 18625560](https://pubmed.ncbi.nlm.nih.gov/18625560/)).
- **Inhibition of LPS-induced TNF-α in human THP-1 cells (ELISA):** **`IC50 = 50.0 nM`** ([ChEMBL CHEMBL967083](https://www.ebi.ac.uk/chembl/explore/assay/CHEMBL967083), [PMID: 18625560](https://pubmed.ncbi.nlm.nih.gov/18625560/)).
- **Inhibition of LPS-induced TNF-α in human PBMCs & whole blood:** **`IC50 = 10.0 nM`** in PBMCs ([ChEMBL CHEMBL756458](https://www.ebi.ac.uk/chembl/explore/assay/CHEMBL756458), [PMID: 11229767](https://pubmed.ncbi.nlm.nih.gov/11229767/)); **`EC50 = 6.9 nM`** in human whole blood ([ChEMBL CHEMBL1914174](https://www.ebi.ac.uk/chembl/explore/assay/CHEMBL1914174), [PMID: 21899328](https://pubmed.ncbi.nlm.nih.gov/21899328/)).
- **Cytotoxicity in human THP-1 cells:** **`IC50 = 100,000 nM` (`100 µM`)** ([ChEMBL CHEMBL967085](https://www.ebi.ac.uk/chembl/explore/assay/CHEMBL967085), [PMID: 18625560](https://pubmed.ncbi.nlm.nih.gov/18625560/)) — >1,400–14,000× above anti-inflammatory IC50s.

### Direction of Effects on Human Macrophages
- **Activation (↓ inflammatory / ↑ M2 deactivation):** Suppresses NF-κB-driven macrophage activation ([PMID: 12065499](https://pubmed.ncbi.nlm.nih.gov/12065499/), [PMID: 20727743](https://pubmed.ncbi.nlm.nih.gov/20727743/)) and induces a deactivated / M2-skewed transcriptional state in human mononuclear phagocytes ([PMID: 11345586](https://pubmed.ncbi.nlm.nih.gov/11345586/), [PMID: 37488670](https://pubmed.ncbi.nlm.nih.gov/37488670/)).
- **Cytokines — TNF-α & IL-6 (↓↓ against stimulated release):** Potently inhibits LPS-induced IL-6 (`IC50 = 7.0 nM`) and TNF-α (`IC50 = 50.0 nM`) in human THP-1 cells ([PMID: 18625560](https://pubmed.ncbi.nlm.nih.gov/18625560/)); note that oxidative stress (`H2O2`) reduces HDAC2/PP2A activity and induces corticosteroid resistance in U937 monocytes ([PMID: 23758162](https://pubmed.ncbi.nlm.nih.gov/23758162/), [PMID: 24419178](https://pubmed.ncbi.nlm.nih.gov/24419178/)).
- **ROS (↓ in human phagocytes; species caveat in mice):** In cytokine-differentiated human **THP-1** cells, dexamethasone downregulated NADPH oxidase (`gp91-phox`, `p47-phox`, cytochrome `b558`) and inhibited PMA-stimulated superoxide release ([PMID: 9794432](https://pubmed.ncbi.nlm.nih.gov/9794432/)); in human monocytes it inhibited bacteria/fungi-triggered superoxide production ([PMID: 16187092](https://pubmed.ncbi.nlm.nih.gov/16187092/)). *(Contrast: in murine RAW264.7 macrophages, Dex increased ROS/apoptosis via KLF9, [PMID: 31894280](https://pubmed.ncbi.nlm.nih.gov/31894280/).)*
- **ATP (FLAGGED GAP):** **No direct published human macrophage intracellular ATP concentration dataset found** in ChEMBL or the queried PubMed literature.
- **Cell Viability (↔ at pharmacological concentrations):** Cytotoxicity in human THP-1 occurs only at **`IC50 = 100 µM`** ([ChEMBL CHEMBL967085](https://www.ebi.ac.uk/chembl/explore/assay/CHEMBL967085)), far above nanomolar therapeutic concentrations.

---

## 4. Hydrogen Peroxide (H₂O₂)

- **Curated Identifiers:** [ChEMBL CHEMBL71595](https://www.ebi.ac.uk/chembl/explore/compound/CHEMBL71595) · [PubChem CID 784](https://pubchem.ncbi.nlm.nih.gov/compound/784) (`H₂O₂`, MW `34.015 g/mol`).

### Mechanism (Receptor & Pathway)
- Membrane-permeable oxidant that reacts with transition metals (Fenton chemistry → hydroxyl radicals) and oxidizes protein cysteines and DNA; also gates the Ca²⁺-permeable **TRPM2** cation channel ([PMID: 23596170](https://pubmed.ncbi.nlm.nih.gov/23596170/), [PMID: 16604090](https://pubmed.ncbi.nlm.nih.gov/16604090/)) and triggers **PARP1-mediated NAD⁺/ATP depletion** at high concentrations ([PMID: 12867996](https://pubmed.ncbi.nlm.nih.gov/12867996/)).
- Counteracted by **Detoxification of Reactive Oxygen Species** ([Reactome R-HSA-3299685](https://reactome.org/content/detail/R-HSA-3299685)) and **Tolerance of reactive oxygen produced by macrophages** ([Reactome R-HSA-1222387](https://reactome.org/content/detail/R-HSA-1222387)), mediated by Catalase ([UniProt P04040](https://www.uniprot.org/uniprotkb/P04040)), Peroxiredoxin-1 ([UniProt Q06830](https://www.uniprot.org/uniprotkb/Q06830)), and NRF2 ([UniProt Q16236](https://www.uniprot.org/uniprotkb/Q16236)).

### Published EC50 / IC50 or Effective Concentration Range
- **FLAGGED GAP in ChEMBL & standardized hMDM IC50:** ChEMBL (`CHEMBL71595`) contains **no human macrophage IC50/EC50**; its curated human cell-line cytotoxicity IC50s are **`60 µM` (`60,000 nM`)** in NCI-H1299 (48 h) and **`195 µM` (`195,000 nM`)** in SH-SY5Y (24 h). Similarly, queried PubMed records report fixed-concentration challenges rather than a single standardized primary hMDM IC50.
- **Human U937 promonocytic / macrophage challenge thresholds:**
  - **`100 µM` (`0.1 mM`)**: Reduced U937 viability to **19%** and elevated NO, TNF-α, IL-1, IL-6, and ROS in U937-derived macrophages ([PMID: 30733764](https://pubmed.ncbi.nlm.nih.gov/30733764/)).
  - **`200 µM` (`0.2 mM`)**: Induced caspase-9/caspase-3-mediated **apoptosis** in U937 cells ([PMID: 12867996](https://pubmed.ncbi.nlm.nih.gov/12867996/)).
  - **`2 mM` (`2,000 µM`)**: Caused severe **intracellular ATP depletion** (prevented by PARP inhibitor 3-ABA) and switched death to **necrosis** ([PMID: 12867996](https://pubmed.ncbi.nlm.nih.gov/12867996/), [PMID: 16532269](https://pubmed.ncbi.nlm.nih.gov/16532269/)).
- **Primary human PBMC-derived macrophages:** **`500 µM` (`0.5 mM`)** for 45 min–4 h increased intracellular H₂DCFDA ROS fluorescence **`1.99×`** over vehicle ([PMID: 36823452](https://pubmed.ncbi.nlm.nih.gov/36823452/)).

### Direction of Effects on Human Macrophages
- **Activation (↑ mild / redox-stress signaling):** Activates TRPM2 Ca²⁺ influx in THP-1 macrophages ([PMID: 23596170](https://pubmed.ncbi.nlm.nih.gov/23596170/)), stimulates active HMGB1 secretion at nontoxic doses and passive release upon necrosis ([PMID: 17135572](https://pubmed.ncbi.nlm.nih.gov/17135572/)), and elevates NO/redox markers ([PMID: 30733764](https://pubmed.ncbi.nlm.nih.gov/30733764/)).
- **Cytokines — TNF-α & IL-6 (↑ moderate):** Increases TNF-α, IL-1, and IL-6 in U937-derived macrophages at `100 µM` ([PMID: 30733764](https://pubmed.ncbi.nlm.nih.gov/30733764/)) and amplifies LPS-induced cytokines while impairing glucocorticoid sensitivity ([PMID: 24419178](https://pubmed.ncbi.nlm.nih.gov/24419178/)).
- **ROS (↑↑):** Nearly doubles intracellular ROS (`1.99×` at `500 µM`) in primary human macrophages ([PMID: 36823452](https://pubmed.ncbi.nlm.nih.gov/36823452/)) and drives intracellular peroxide over-accumulation in U937 ([PMID: 16532269](https://pubmed.ncbi.nlm.nih.gov/16532269/)).
- **ATP (↓↓ at high cytotoxic doses):** Millimolar H₂O₂ (**`2 mM`**) triggers PARP-mediated NAD⁺ consumption and severe **ATP depletion** in U937 cells, whereas **`0.2 mM`** induces apoptosis without catastrophic ATP collapse ([PMID: 12867996](https://pubmed.ncbi.nlm.nih.gov/12867996/), [PMID: 16532269](https://pubmed.ncbi.nlm.nih.gov/16532269/)).
- **Cell Viability (↓↓ steep, dose-dependent):** Progresses from sublethal signaling (<`100 µM`) → caspase-dependent apoptosis (`200 µM`) → ATP-depleted necrosis (`2 mM`) in U937 ([PMID: 12867996](https://pubmed.ncbi.nlm.nih.gov/12867996/), [PMID: 30733764](https://pubmed.ncbi.nlm.nih.gov/30733764/)).

---

## 5. Comparison vs. Current Illustrative Parameters (`src/lib/simulation.ts`)

`src/lib/simulation.ts` uses baseline `{ activation: 18, cytokines: 12, ros: 15, atp: 88, health: 96 }` on a normalised `0–100` dose scale. Below is **every place where sourced human macrophage data disagree in direction or rough magnitude** with the illustrative model:

1. **Bacterial LPS — `atp: -35` (DIRECTION DISAGREEMENT in primary human macrophages):**
   - *Model:* Predicts a large ATP drop (`-35` points) alongside an oxidative burst (`ros: +55`).
   - *Sourced data:* In primary **human** monocyte-derived macrophages (hMDMs) stimulated with LPS alone (16 h), OXPHOS (basal, ATP-linked, and maximal OCR) was **preserved** and **total intracellular ATP actually increased**, with **no significant increase in mitochondrial ROS** ([PMID: 30825774](https://pubmed.ncbi.nlm.nih.gov/30825774/)). The `atp: -35` crash reflects the **murine** BMDM Warburg/iNOS phenotype (or THP-1 co-stimulated with LPS + IFN-γ, [PMID: 35339753](https://pubmed.ncbi.nlm.nih.gov/35339753/)), not LPS alone on primary human macrophages.

2. **Bacterial LPS — `damagePerHour: 2.4` & `ros: +55` (MAGNITUDE DISAGREEMENT on viability/toxicity):**
   - *Model:* At dose `90`, LPS crashes cell health from `96` to `36` within 24 h (driven by `damagePerHour: 2.4`, `ros: +55`, `atp: -35`).
   - *Sourced data:* In primary hMDMs, 16–24 h exposure to extracellular LPS alone **does not reduce viability** (live/dead, MTT, and LDH assays unchanged; [PMID: 30825774](https://pubmed.ncbi.nlm.nih.gov/30825774/)). Rapid lytic macrophage death (pyroptosis) generally requires a second inflammasome signal (e.g., extracellular ATP or nigericin) rather than extracellular LPS alone ([PMID: 36610161](https://pubmed.ncbi.nlm.nih.gov/36610161/)).

3. **Dexamethasone — `cytokines: -10` / `activation: -13` & `atp: +4` (CONTEXT/MAGNITUDE DISAGREEMENT + UNVERIFIED ATP):**
   - *Model:* Shifts resting baseline cytokines (`12 → ~2`, a 10-point drop) and increases `atp: +4`, with `ec50: 40` (numerically higher on the 0–100 scale than LPS `30` or vaccine `35`).
   - *Sourced data:*
     - **ATP:** No direct human macrophage ATP measurement was found to support `atp: +4` (unverified gap).
     - **Potency & context:** In molar terms, dexamethasone is extraordinarily potent (**`IC50 = 2.5–50 nM`** in human THP-1/PBMCs, [PMID: 18625560](https://pubmed.ncbi.nlm.nih.gov/18625560/), [PMID: 20727743](https://pubmed.ncbi.nlm.nih.gov/20727743/)) and suppresses **LPS-stimulated** cytokine surges by >50–90% rather than merely depressing unstimulated baseline; its normalised `ec50: 40` vs LPS `30` does not reflect relative molar potency (nanomolar drug vs ng/mL endotoxin vs millimolar H₂O₂).
     - **Safety margin:** Matches `damagePerHour: 0` (`IC50 = 100 µM` cytotoxicity in THP-1 = >2,000× TNF IC50).

4. **Vaccine Antigen — `cytokines: +38` & `atp: -6` / `damagePerHour: 0.15` (FORMULATION & RESERVE NUANCES):**
   - *Model:* Moderate activation (`+55`), cytokines (`+38`), mild ROS (`+12`), slight ATP dip (`-6`), and minimal damage (`0.15/h`, health `96` at dose `55`).
   - *Sourced data:*
     - **Direction match for Spike / whole vaccine** on activation, TNF-α, and mild ROS (`1.07×` at 4 h with Engerix, [PMID: 36823452](https://pubmed.ncbi.nlm.nih.gov/36823452/)).
     - **Nuance/gap:** Pure aluminum adjuvants induced TNF-α but **not detectable IL-6** in THP-1 (24 h) or 4 h primary PBMCs ([PMID: 32388105](https://pubmed.ncbi.nlm.nih.gov/32388105/), [PMID: 36823452](https://pubmed.ncbi.nlm.nih.gov/36823452/)); acute 4 h whole vaccine preserved ATP-linked OCR while **reducing mitochondrial spare respiratory capacity**, and particulate aluminum adjuvants caused delayed (24–72 h) viability/ATP drops at `10–100 µg/mL`. No pure-antigen ATP curve exists.

5. **Hydrogen Peroxide — `atp: -45` & `ec50: 45` (THRESHOLD / BIPHASIC DISAGREEMENT):**
   - *Model:* Smooth Hill curve (`ec50: 45`, `hillN: 1.8`) driving `ros: +70`, `atp: -45`, `damagePerHour: 3.0`.
   - *Sourced data:* Direction agrees across all five metrics (activation, cytokines, ROS, ATP collapse, viability loss). However, biologically H₂O₂ shows a **sharp mechanistic threshold**: at `100–200 µM` it induces ROS, cytokines, and **caspase-dependent apoptosis without severe ATP collapse**, whereas **`2 mM`** triggers PARP1 hyperactivation that **crashes intracellular ATP and switches death to necrosis** ([PMID: 12867996](https://pubmed.ncbi.nlm.nih.gov/12867996/), [PMID: 30733764](https://pubmed.ncbi.nlm.nih.gov/30733764/)). Furthermore, `onsetTauHours: 0.8` is appropriately the fastest of all four stimuli, matching 45 min–3 h oxidative bursts.

---

## 6. Model Limitations

CellScope is an educational, single-cell mechanistic simulator (`0–100` normalised dose scale), not a quantitative pharmacokinetic or clinical predictor. Its key scientific limitations must be stated transparently:

1. **LPS alone vs. acute endotoxin stress (`PMID: 30825774`):** Published measurements in primary human monocyte-derived macrophages (hMDMs) show that 16–24 h stimulation with **LPS alone preserves oxidative phosphorylation, increases intracellular ATP, leaves mitochondrial ROS unchanged, and does not reduce cell viability** ([PMID: 30825774](https://pubmed.ncbi.nlm.nih.gov/30825774/)). In contrast, CellScope's `lps-toxin` profile (`atp: -35`, `ros: +55`, `damagePerHour: 2.4`; dose `90` → health `36`) produces a steep energetic and viability crash. That behaviour **models acute endotoxin stress** (such as multi-signal inflammasome/pyroptotic injury or severe septic/murine Warburg-like bioenergetic failure) rather than resting primary human macrophages exposed to extracellular LPS alone.
2. **Normalised dose scale vs. molar potency:** The `0–100` dose slider is normalised per substance rather than mapped to a shared molar axis, so `ec50` values (`30`, `35`, `40`, `45`) cannot be compared as real-world potencies (nanomolar dexamethasone vs. ng/mL LPS vs. sub-millimolar H₂O₂).
3. **Unmeasured parameters & class heterogeneity:** No direct human macrophage intracellular ATP curve was found for dexamethasone (`atp: +4`) or for pure soluble vaccine antigen (`atp: -6`), and no single universal EC50 exists across vaccine antigen/adjuvant classes; those parameters remain illustrative.
4. **Single isolated cell:** The engine omits paracrine cytokine feedback, adaptive T-cell crosstalk, secondary inflammasome triggers (e.g., extracellular ATP), and in vivo absorption/clearance.

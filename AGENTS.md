# CellScope — MED-01 Virtual Cell
Stack: React + TS + Vite, Three.js, Recharts, Tailwind. Backend: FastAPI + Supabase.
Pages: Landing, Login (demo@cellscope.in / cell1234), Virtual Lab, Analytics, Science.
Rules:
- NEVER change simulation numbers without Om's review. Vaccine dose 55 = health 96.
  Toxin dose 90 = health 36. Frontend/backend must match.
- Dose is normalised 0-100. Parameters must be sourced or labelled illustrative.
- Frontend must demo without backend/internet. No feature may break that.
- Light minimal landing/science, dark teal lab/analytics. No purple gradients.
- Agents work on their own branches, never main. Run npm run build before pushing.

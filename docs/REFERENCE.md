# Acaera NBA Prototype - Reference

Status: **P0 built and verified** (type-check clean, 14 tests pass, production build OK, no console errors). Waiting for user review before P1.

## 1. What this is
A frontend-only clickable prototype for an NBA accreditation readiness product ("Acaera"). It shows UI components and flows for a fictional college. It is a wireframe, not a product: no backend, no login, edits live in memory.

Sample college: Demo College of Engineering, Lucknow. Tier II, CAY 2025-26. Program shown: CSE.

## 2. Module system (M0 - M15)
The spec splits the product into 16 modules. Each has:
- **Priority**: P0 (build first), P1 (second wave), P2 (later).
- **Reality tag**: how real the feature is (or would be) at launch.
  - **PARTLY LIVE**: part of it works on real data/logic (e.g. CO-PO maths is computed, not mocked).
  - **CONCEPT**: shown to communicate the idea; sample data only.

| ID | Module | Covers (NBA scope) | Pri | Reality | Built |
|----|--------|--------------------|-----|---------|-------|
| M0 | Shell, Setup and Tier Toggle | SAR Part A / DCS Part A; Annexure III | P0 | CONCEPT | Yes |
| M1 | Readiness Dashboard | All 9 criteria; award rules | P0 | CONCEPT | Yes |
| M2 | Eligibility and Pre-Qualifier Checker | Annexure I; award conditions 4.2.1/4.2.2 | P0 | CONCEPT | Yes |
| M3 | Criterion 1 Outcome-Based Curriculum | 1.1-1.5 (120) | P1 | PARTLY LIVE | No |
| M4 | CO-PO Attainment and Closing the Loop | 3.7.1, 3.7.2, 3.8 (75); feeds 8.1.1/8.1.2 | P0 | PARTLY LIVE | Yes |
| M5 | Teaching-Learning and Assessment Evidence | Criterion 2 (120) + 3.1-3.6 (70) | P1 | PARTLY LIVE | No |
| M6 | Student Performance Calculators | Criterion 4 (120) | P0 | CONCEPT | Yes |
| M7 | Faculty Information and Contributions | Criterion 5 (100) + Criterion 6 (120) | P0 | CONCEPT | Yes |
| M8 | Facilities and Technical Support | Criterion 7 (100) | P2 | CONCEPT | No |
| M9 | Continuous Improvement Tracker | Criterion 8 (80) | P1 | PARTLY LIVE | No |
| M10 | Student Support and Governance | Criterion 9 (120, 14 sub-criteria) | P1 | CONCEPT | No |
| M11 | Evidence Vault and Visit File Tracker | Annexure VI: 10 institute + 28 program files | P0 | CONCEPT | Yes |
| M12 | Visit-Day Mode and Mock Evaluation | Annexure V visit schedule | P1 | CONCEPT | No |
| M13 | SAR and DCS Export Pack | e-SAR tables; DCS report | P0 | CONCEPT | Yes |
| M14 | Integration Hub (Sidecar Import) | Cross-cutting | P2 | CONCEPT | No |
| M15 | Roles, Sign-off and Audit Trail | SAR Part C declaration | P2 | CONCEPT | No |

How the modules group:
- **Frame** (M0, M1, M2): setup, scoreboard, can-we-qualify gates. Everything else feeds M1.
- **Criteria workbenches** (M3-M10): one per NBA criterion or pair. Criteria 1-9 total 1000 marks (Tier II).
- **Evidence and delivery** (M11, M12, M13): files, visit day, exports.
- **Platform** (M14, M15): imports, roles, audit.

Source of truth for this table in code: `src/lib/modules.ts`.

## 3. What is built (P0 screens)
34 screens, tabbed per module via `?s=`, screen IDs follow the spec.

| Module | Screens |
|--------|---------|
| M0 Setup (`/setup`) | S0.1-S0.4: tier and program, CAY, role, restore sample data |
| M1 Dashboard (`/`) | S1.1 home (score ring 698.4, grades), S1.2 criterion drill-down, S1.3 what-if (extra PhD, intake, placement; gap-closer) |
| M2 Eligibility (`/eligibility`) | S2.1-S2.3 pre-qualifiers, award path, PhD gate (30%) |
| M4 Attainment (`/attainment`) | S4.1-S4.4 CO/PO attainment for CS301 (CS302 is DRAFT, excluded), closing the loop |
| M6 Performance (`/performance`) | S6.1-S6.6 Criterion 4 calculators: enrolment, success rate, API, placement, etc. |
| M7 Faculty (`/faculty`) | S7.1-S7.6 roster, SFR (17.18/18.29/19.55), FQI, cadre, retention, FDP, contributions (Criteria 5 and 6) |
| M11 Evidence (`/evidence`) | S11.1-S11.4 38 Annexure VI files, 75% completeness, linked to register rows |
| M13 Export (`/export`) | S13.1-S13.4 e-SAR tables, DCS report |
| Others | Greyed in nav; `/planned/:id` shows scope and sample marks only |

Cross-cutting behaviour:
- Tier I / II toggle swaps clauses and marks from the register.
- Role switcher (6 roles) sets landing page and editable modules; read-only roles get disabled forms.
- Sub-criterion drawer: rubric, formula, evidence slots, history.
- SAMPLE DATA chip, repeating watermark, print CSS.

## 4. Architecture
Data flow: `data/sample.ts` -> Zustand `store.ts` (editable inputs + what-if overlay) -> `lib/model.ts` `deriveModel` -> pages. Formulas only from `lib/nba.ts`.

`nba.ts` groups: grading (`gradeOf`), Criterion 4 (enrolment, success, API, placement), Criterion 5 (SFR, FQI, cadre, retention), Criterion 6 (visiting, FDP, bands, seed money), attainment (`coLevel`, `poAttainment`, `rollupCourses`), eligibility (`phdShare`, `preQualifiers`, `awardPath`), what-if (`gapCloser`, `phdHiresNeeded`).

Register: `criteria_register.json`; `rowId = ref2/ref1`; `clauseOf`/`marksOf` pick per tier. Evidence files link to rows by clause prefix or `id:<rowId>`.

Baseline marks: self-assessed rows are fixed at the sample baseline and spread proportionally so criterion totals are 98/84/79/66/78/52/84 (as specified). Criteria 4 and 5 are fully computed; calculator rows recompute from edits, so dashboard total = sum of rows. Tier I calculator marks are scaled by m1/m2.

## 5. Assumptions (need user confirmation)
a. **4.2 success rate**: spec prints bases 126/124/122 but also floors at N+N2=126 - inconsistent. Sanctioned intake of the two oldest batches set to 118 and 116 so printed numbers reproduce.
b. **5.4 visiting faculty**: sample 6 marks only works without the provision mark; shown as "provision: policy pending".
c. **6.1.x percentage bands**: mark inside a band interpolated linearly (guideline leaves it to the evaluator); stated on screen.
d. **Tier I calculator marks** scaled from the Tier II basis (e.g. 6.2.6 at half weight).
e. **Self-assessed marks** fixed at baseline; only calculator edits move the score.
f. **CS302** (Computer Networks, 12 of 62 assessed) added to show the DRAFT gate; spec only had CS301.
g. **Improvement actions / "Suggest actions"** queue in memory for M9; text is a template, not live AI.
h. **Tier II award rule** reuses the Tier I rule behind a "pending verification" banner (per spec).
i. Edits reset on reload; "Restore sample data" in M0.

## 6. Verification state
- `npx tsc --noEmit`: clean. `npm test`: 14/14. `npm run build`: OK.
- Browser-checked at about 980 px width only (1440 px not checked). No console errors.

## 7. Known loose ends
- Dev server may still be running on port 5174; stop it from its terminal.
- `dist/` exists and is safe to delete.
- P1/P2 modules not started.

## 8. Next steps (after user review)
1. User confirms assumptions a and b, and any UI feedback on P0.
2. P1 wave: M3, M5, M9, M10, M12. Then P2: M8, M14, M15.
3. For each: add page in `src/pages/`, route in `App.tsx`, `built: true` in `modules.ts`, formulas (if any) into `nba.ts` with tests, sample data into `sample.ts`.

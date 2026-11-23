# Acaera NBA Prototype - Plan, Execution Steps, Status

Last updated: 2026-11-23. Companion docs: `../CLAUDE.md` (rules), `REFERENCE.md` (modules, architecture, assumptions).

NOTE: The earlier planning chat (claude.ai/chat/2b5cb8a1-...) was not readable from Claude Code (private chat link). Anything decided only in that chat is NOT captured here. Paste its content into the session or into `docs/CHAT_NOTES.md` and merge it into this plan.

## 1. Goal
Clickable frontend-only wireframe of the NBA readiness tool, built from `Acaera_NBA_Wireframe_Build_Spec_v0.1.md` and `criteria_register.json`, for UI components and reference. No backend. Fictional sample college (Demo College of Engineering, Lucknow, Tier II, CAY 2025-26).

## 2. Phases

| Phase | Modules | Status |
|-------|---------|--------|
| P0 | M0, M1, M2, M4, M6, M7, M11, M13 | DONE, awaiting user review |
| P1 | M3, M5, M9, M10, M12 | NOT STARTED (needs go-ahead) |
| P2 | M8, M14, M15 | NOT STARTED |

## 3. Execution steps taken (P0)
1. Read spec and register; judged no blocking questions; recorded assumptions.
2. Scaffolded Vite + React + TS + Tailwind (navy/sky palette), Zustand + immer, Recharts, router, vitest.
3. Wrote `lib/nba.ts` (all formulas, pure) and `nba.test.ts` (14 tests vs spec Section 6).
4. Wrote types, register helpers, sample data, derived model, module metadata, formula text.
5. Built store, shared UI primitives, shell (top bar, eligibility strip, side nav, module page, drawer), blocks.
6. Built pages in order: Dashboard, Setup, Eligibility, Attainment, Performance, Faculty, Evidence, Export, Planned placeholder.
7. Reconciled spec inconsistencies (success-rate base, 5.4 provision) so all Section 6 numbers reproduce.
8. Verified: `tsc` clean, 14/14 tests, production build, browser spot-checks (about 980 px, no console errors).
9. Handed off for review. Wrote CLAUDE.md, REFERENCE.md, PLAN.md.

## 4. Where we are now
- P0 complete and verified; user review pending.
- Open questions for the user: confirm intake 118/116 (4.2), 5.4 provision handling, and whether to start P1.
- Not checked: 1440 px layout.
- Loose ends: dev server possibly still on port 5174; `dist/` can be deleted.

## 5. What it covers (NBA scope)
Built: pre-qualifiers and award rules (M2), dashboard over all 9 criteria (M1), 3.7/3.8 CO-PO attainment (M4), Criterion 4 (M6), Criteria 5 and 6 (M7), Annexure VI evidence files (M11), e-SAR/DCS export (M13), setup and tier/role toggles (M0).
Not built: Criterion 1 (M3), Criteria 2-3 evidence (M5), Criterion 7 (M8), Criterion 8 (M9), Criterion 9 (M10), visit mode (M12), integration hub (M14), roles/audit (M15). Their marks still appear on the dashboard from the register.

## 6. Plan for next phases (proposed, pending approval)
Per module, same recipe: page in `src/pages/`, route in `App.tsx`, `built: true` in `modules.ts`, formulas in `nba.ts` with tests, sample data in `sample.ts`, ModulePage wrapper with reality tag and sample chip.

P1 order (suggested):
1. M9 Continuous Improvement Tracker (already receives queued actions from M1/M4; PARTLY LIVE)
2. M3 Criterion 1 Curriculum (PARTLY LIVE; feeds PO/PSO lists)
3. M5 Teaching-Learning and Assessment (Criteria 2, 3.1-3.6)
4. M10 Student Support and Governance (14 sub-criteria)
5. M12 Visit-Day Mode and Mock Evaluation (uses M11 files)
P2: M8 Facilities, M14 Integration Hub, M15 Roles/Sign-off/Audit.

Definition of done for each module: tsc clean, tests green, build OK, browser check, no student names or PAN, reality tag and sample marker visible.

## 7. Decision log
- Formulas only in `lib/nba.ts`.
- Edits in memory only; "Restore sample data" in M0.
- Faculty shown as pseudonyms; PAN fully masked.
- Planned modules show a placeholder, not hidden.

## 8. Update 2026-11-23: sign-in, branches, pending actions
Done: dummy sign-in with role dropdown; Director and Dean replace Principal (same view and power); four branches with their own data and a branch switcher; HoD scoped to own department; Professor scoped to own courses with course tabs; Pending actions page and role homes with who-it-is-waiting-on and due dates; Notify placeholder; planned-module pages with summary, weightage and phase. 21 tests pass.
Next candidates: real notifications (read tasks.ts), assign/reassign tasks, P1 modules (M3, M5, M9, M10, M12), P2 (M8, M14, M15).

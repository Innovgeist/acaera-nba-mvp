# Acaera NBA Readiness Prototype - Claude guide

Clickable **frontend-only wireframe** of an NBA (National Board of Accreditation) readiness tool. No backend, no auth, no API calls. All data is fictional sample data, held in memory (resets on reload).

Full detail: `docs/REFERENCE.md` (read it before changing formulas, data or module scope).
Source inputs (one level up, `C:\Users\sales\Desktop\Gradeguru\`): `Acaera_NBA_Wireframe_Build_Spec_v0.1.md` (the spec) and `criteria_register.json` (copied to `src/data/`). `gradeguru-lms/` is a style/reference source only.

## Commands
- `npm install` then `npm run dev` (Vite; port 5173, or 5174 if taken)
- `npm test` (vitest: formula tests, branch tests, and a smoke test that renders every page for every role; must stay green)
- `npx tsc --noEmit` (strict TS - must stay clean)
- `npm run build`

## Stack
React 18, Vite 5, TypeScript strict, Tailwind v3, Recharts, Zustand + immer, react-router HashRouter, lucide-react, vitest.
Brand (taken from https://www.acaera.in/, Inter font; logo at public/acaera-icon.png): Dark Navy `#2b5280` (`navy-*`), Sky Blue `#5186c6` (`sky-*`) in `tailwind.config.js`.

## Hard rules (from the user)
1. **All NBA formulas live only in `src/lib/nba.ts`** as pure functions. `model.ts` composes them; pages/components never re-implement a formula.
2. Every module page shows its **reality tag** (PARTLY LIVE or CONCEPT) and a **SAMPLE DATA** marker (`RealityTag`, `SampleChip`, via `ModulePage`).
3. **Never show student names or PAN numbers.** Faculty are pseudonyms (F-001...). PAN is fully masked.
4. **No backend.** Do not add servers or network fetches. Amended by the user (Dec 2026): the browser's **IndexedDB** may hold the user directory, audit trail, session and (from phase B) uploaded documents, through `src/lib/persist.ts` only. Branch sample data stays in memory and resets on reload. Client-side access control is demo only and must never be described as security.
5. Sample college: Demo College of Engineering, Lucknow, Tier II, CAY 2025-26 (spec Section 6). Numbers must keep reproducing: total 698.35, PhD share 29.98%, SFR 18.34, enrolment 83.06, placement 64.46.
6. Scope is phased: **P0 built** (M0, M1, M2, M4, M6, M7, M11, M13). Do **not** start P1/P2 without the user's go-ahead. Go-ahead given for the users-and-documents work (M15 roles and audit, M11 upgrade): see `docs/PLAN_users_and_documents.md`. Phase A is built; B to E follow in order.
7. Confirm before destructive shell commands. Do not kill all node processes (a blanket `taskkill /IM node.exe` was denied once).

## Layout
- `src/lib/nba.ts` formulas; `nba.test.ts` tests against spec Section 6
- `src/lib/model.ts` derived model (`deriveModel`, `topRisks`, `courseResults`, `outcomeTable`, `evidenceFor`)
- `src/lib/register.ts` register helpers (`rowId`, `clauseOf`, `marksOf`, `linkMatches`); tier toggle swaps clause and marks per tier
- `src/lib/modules.ts` module metadata + ROLES; `formulas.ts` formula text for the drawer
- `src/data/sample.ts` `initialData()`; `criteria_register.json` the register
- `src/store.ts` Zustand store; hooks `useModel`, `useBaseline`, `useCanEdit`
- `src/components/` `ui.tsx` primitives, `Shell.tsx` layout + `ModulePage`, `Drawer.tsx`, `blocks.tsx`
- `src/pages/` one file per module; `Planned.tsx` placeholder for unbuilt modules
- `src/App.tsx` routes

## Conventions
- New module page: wrap in `ModulePage` (gives header, reality tag, sample chip, `?s=` tabs, read-only banner). Add route in `App.tsx`, flip `built: true` in `modules.ts`.
- Editable inputs go through the store; derive everything else. Dashboard total must equal the sum of sub-criterion rows.
- Read-only roles are enforced with `<fieldset disabled>` (`useCanEdit`).
- Accessibility: grade chips always show the letter, charts need a text alternative, tablists are keyboard navigable.
- Print CSS hides chrome; watermark is `body::after` in `index.css`.

## Open assumptions awaiting user confirmation
See "Assumptions" in `docs/REFERENCE.md` (success-rate base 118/116, 5.4 provision mark, band interpolation, Tier I scaling, CS302 added).

## Sign-in, roles and branches
- App opens on `/signin`: real email + password against a directory kept in IndexedDB (demo security only). `session` in the store; `Layout` redirects to `/signin` when null. `App.tsx` `Gate` waits for `store.ready` (saved state read, directory seeded, session restored) before routing.
- Seeded demo accounts (`src/data/users.ts`): one per role, one HoD per branch, one per professor; all use `DEMO_PASSWORD` (shown on the sign-in page). Emails are fictional `.example`; names are role titles and professor IDs. Invited users get a one-time code and activate on the Activate tab. 5 wrong passwords lock an email for 30 s.
- Top-bar user menu: Switch user (demo shortcut, no password, audit-logged; disabled by `?noswitch` before the `#`) and Sign out. Store directory actions: `login`, `activate`, `inviteUser`, `setUserStatus`, `changeUserRole`, `reissueInvite`, `switchUser`, `resetDemo`; every one writes the audit trail (`audit`).
- Roles (`ROLES` in `src/lib/modules.ts`): director, dean (same view and power; replaced Principal), hod, faculty (Professor), iqac (workspace admin), four office roles (registrar, tnp, library, accounts), consultant. Per role: persona, landing, `nav`, `editable`, `home`, `seesPlanned`, `strip`, `switchBranch`. `canOpen()` is the route guard. `src/lib/offices.ts` maps file owner strings to office roles (`ownsFile`).
- Permissions: ONE table in `src/lib/access.ts` (`PERMISSIONS`, `can`, `denyReason`; hooks `useCan`, `useActor`). Screens must use it, never their own role checks. `access.test.ts` covers the grid.
- Storage: `src/lib/persist.ts` (IndexedDB kv + blob store, memory fallback with a visible warning), `src/lib/crypto.ts` (PBKDF2, pure-JS SHA-256 fallback for plain-http demos, SHA-256 for document hashes).
- Four branches (CSE, IT, ECE, MECH) in `src/data/branches.ts`: CSE is the spec sample; others are deterministic variations. Store keeps the active branch in `data` and the rest in `stash`; `setBranch` swaps them. Use `useAllBranches()` for cross-branch views.
- HoD and Professor are tied to one branch; Professor is tied to a person (e.g. F-014) via `course.faculty = 'Faculty F-014'`.
- Pending work: `src/lib/tasks.ts` derives `Task[]` (files, course sheets, outcomes, gates) with deterministic due dates; `visibleTo()` applies role scope; `useTasks()` is the hook. `/pending` and `pages/RoleHome.tsx` render it. Notification system later: read this same list.
- Planned modules: `MODULE_SUMMARY` in modules.ts + `pages/Planned.tsx` (weight from the register via `moduleWeight`).
- When adding a module, add it to the right roles' `nav`.

## UI conventions (shared kit in `src/components/ui.tsx`)
- One page header: `PageHeader` (title, one plain line, tags on the right). Do not hand-roll page header cards. `ModulePage` already uses it.
- One loader: `Spinner`, `PageLoader`, and `<Btn loading>`. One empty state: `EmptyState`. Table headers use `th` (sentence case, no all-caps).
- Page-to-page navigation shows `PageLoader` for 0.5 second (`NAV_DELAY_MS` in `src/lib/config.ts`, applied in `Layout`). Sign-in uses the same delay. Tab switches inside a page are never delayed. URL options go before the `#`: `?fast` (no delay), `?delay=2500` (custom).
- Header is light (white, like acaera.in). The side menu lists built modules; planned ones sit under "Coming later".
- `src/smoke.test.tsx` renders every route for every role and all branches. Add new routes to its `PATHS` list.


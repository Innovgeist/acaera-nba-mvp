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
- Seeded demo accounts (`src/data/users.ts`): one per role, one HoD per branch, one per professor; all use `DEMO_PASSWORD` (shown on the sign-in page). Emails use the demo domain `@demo.acaera.in` (`EMAIL_DOMAIN`; chosen by the user); every seeded account has a sample last sign-in. Rules: one Head of Department per department (suspended accounts do not count); nobody may review or verify a document they uploaded (`selfReviewWhy` in `docflow.ts`, applies to IQAC too); IQAC assigns courses to professors in Admin, Users, Courses (`assignCourse`, persisted as `courseOwners`, cleared on Reset); read-only roles (`isReadOnlyRole`) see "Pending (overview)" with no count badge. Names are role titles and professor IDs. Invited users get a one-time code and activate on the Activate tab. 5 wrong passwords lock an email for 30 s.
- Top-bar user menu: Switch user (demo shortcut, no password, audit-logged; disabled by `?noswitch` before the `#`) and Sign out. Store directory actions: `login`, `activate`, `inviteUser`, `setUserStatus`, `changeUserRole`, `reissueInvite`, `switchUser`, `resetDemo`; every one writes the audit trail (`audit`).
- Roles (`ROLES` in `src/lib/modules.ts`): director, dean (same view and power; replaced Principal), hod, faculty (Professor), iqac (workspace admin), four office roles (registrar, tnp, library, accounts), consultant. Per role: persona, landing, `nav`, `editable`, `home`, `seesPlanned`, `strip`, `switchBranch`. `canOpen()` is the route guard. `src/lib/offices.ts` maps file owner strings to office roles (`ownsFile`).
- Permissions: ONE table in `src/lib/access.ts` (`PERMISSIONS`, `can`, `denyReason`; hooks `useCan`, `useActor`). Screens must use it, never their own role checks. `access.test.ts` covers the grid.
- Documents (phase B, built): `store.documents` (global `DocRecord[]`, persisted; bytes in IndexedDB keyed by version id, sample documents rebuilt on demand). Store actions `uploadDocuments`, `addVersion`, `deleteDocument` (recycle bin), `restoreDocument`, `setOutdated`, `verifyFile`; all permission-checked via `can`/`fileTarget` and audit-logged. Pure rules live in `src/lib/docs.ts`; bytes in `docblobs.ts`.
- **Evidence file status is derived from documents.** `EvidenceFile.status/coverage/evidence/updated/uploads` are a cache written ONLY by `syncFiles` (called through `syncAll` in the store after every document change, on `init` and on `resetData`). Never write those fields by hand. Rules in `deriveFile`: uploading to a reviewed file makes it "uploaded" until IQAC verifies. Seeded documents (`seedAll`) must keep reproducing the sample (5 not started / 8 in progress / 8 uploaded / 16 reviewed / 1 stale for CSE); `docs.test.ts` and `documents.test.ts` enforce it.
- Workflow (phase C, built): review state machine in `src/lib/docflow.ts` (`nextState`, `ACTION_PERMISSION`, `reviewerRole`). Program documents go HoD review/approve, then IQAC verifies; institute documents go straight to IQAC; verified is final (a new version sends it back). Store actions: `reviewDocument` (request changes needs a reason), `addComment`, `createRequest`, `cancelRequest`, `markRead`, `markAllRead`, `remind`. Uploads complete matching open requests automatically (`fulfil`) and tell reviewers; every step writes `comments`, the audit trail and `notifications`.
- Requests are real pending items: `tasksFor` turns open `store.requests` into tasks with the asker's due date (kind `request`, `assigneeId`), replacing the generic "file not ready" task for that file. `visibleTo` scopes request tasks to the assignee. The Pending "Notify" button sends a real in-app reminder via `recipientOf` + `remind`.
- Inbox and bell: `/inbox` (`pages/Inbox.tsx`, pure `lib/inbox.ts` `buildInbox`, hook `useInbox`) shows what waits on the signed-in person, one row per file for reviews; the top bar has a notification bell (`Shell.tsx`) and the menu an Inbox badge. Professors now have the Evidence Vault (own Faculty-owned files, own department only).
- **Seeded activity** (`src/lib/activity.ts` `seedActivity`, run once on first start via `activitySeeded`, and by Reset demo): review threads (in review, approved, changes requested) in every department and the institute files, IQAC questions to each office, ~19 open requests with overdue/due-soon/on-track dates plus completed ones, notifications, and ~70 audit events. It only moves documents between states that keep the file counts unchanged, and generated documents get a real owner account instead of "system". `activity.test.ts`, `inbox.test.ts` and `workflow.test.ts` guard the invariants (counts, "assignee may upload", realistic inbox sizes).
- Documents shown to a role follow `doc.view` per document (a role can see every file's status but only the documents it may view).
- Vault screens: S11.2 File detail is `pages/EvidenceDetail.tsx` (upload by picker or drag and drop, preview, download, versions, verify, recycle bin); S11.5 Year grid in `pages/Evidence.tsx`. Copy `FileList`s to an array immediately (the browser empties them when the input is reset).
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


## Administration (phase D, built)
- `/admin` (`pages/Admin.tsx`, module M15; tabs Users, What each role can do, Audit trail, Demo data via `?s=`). Open to director, dean, iqac, hod, consultant; each tab is gated by `can()` (`user.view`, `audit.view`, `user.manage`). The roles grid is rendered straight from `PERMISSIONS`.
- `src/lib/snapshot.ts`: pure export/import (`buildSnapshot`, `parseSnapshot` validation), audit filter/CSV/words, `auditVisibleTo` (HoD sees only their department). Store: `exportDemo`, `importDemo` (IQAC only, signs everyone out), `resetDemo`.
- Demo ships with `seedExtras()` (users.ts): two invited accounts with visible codes and one suspended account, plus matching audit events. They are added on first run and Reset demo, not to `seedList()` (tests rely on that list being all-active).
- `admin.test.ts` covers it.

## Polish (phase E, built)
- Visit pack: Export screen S13.5 (`ScreenDef.readOnlyOk` lets read-only roles use it). Pure `lib/pack.ts` (`planPack`: approved/verified, no personal data, `pack.export` scope; `buildPack`) and `lib/zip.ts` (stored ZIP writer + `readZip`). File names use the local date (`localDay`), never UTC.
- Professor course checklist: `lib/checklist.ts` (P.5, P.14, P.13, P.15 from the person's own documents), shown per course in `FacultyHome`.
- Demo guide: `lib/journeys.ts` (journeys A-G, tested against real seeded accounts) rendered by `pages/Guide.tsx`. Keep journeys in sync when flows change.
- `pack.test.ts` covers zip, pack, checklist and journeys.

## UI audit fixes (after phase E)
- Toasts disappear after 5 s (`Toast` in Shell). Landing on `/` or `/home` with a role that lacks it redirects silently (no warning toast).
- File status wording is "Verified" (was "Reviewed"); `GradeLegend` shows Y/C/W/D on the dashboard; evidence year columns show the academic year under the CAYm code; the Guide glossary covers NBA, IQAC, CAY, grades, gates, Verified, Pending vs Inbox.
- Pending lists name holders once ("Head of Department", "Professor F-014"). Sidebar badge reads "N overdue". Screen codes (S1.1 etc.) are not shown on tabs.
- Still open from the audit: phone/narrow layout, hiding Tier/Year controls for roles that do not own them (needs a decision), Consultant landing and Inbox, Librarian menu check.

# Plan: user management and document upload (frontend only, demo grade)

Status: decisions made (Dec 2026): IndexedDB yes; email + password; four separate office roles; pseudonymous IDs with fictional emails; real files allowed with a warning; marks CSV in phase F; go-ahead for M15 and the M11 upgrade. Phases A (foundation), B (documents) and C (review workflow, requests, inbox, bell, seeded demo activity) BUILT and browser-verified. Phases D built (admin screens, audit, export/import, reset); E built (visit pack, course checklist, journey-based demo guide). Where this plan says "one-time codes for invited users" the same applies, and seeded demo accounts share one demo password.

## 1. Goal
A demo in which each stakeholder can really do their part of NBA preparation inside the browser: sign in as themselves, upload real files, review each other's work, assign and chase, and see the dashboard react. No backend. The audience should not be able to tell it is frontend-only until they reload on another machine.

The strongest demo moment is a hand-off across stakeholders in one sitting: IQAC requests a document, the Librarian uploads it, IQAC verifies it, the Director's home shows the change. Everything below exists to make that chain real.

## 2. What exists today (from the code)
| Area | Today | Gap |
|---|---|---|
| Sign-in | `Session {role, branch, person}`. No user record, no password, picked from a form (`SignIn.tsx`). | No users, no invite, no suspend, no "switch user". |
| Roles | 7 roles in `ROLES` (`lib/modules.ts`): `nav`, `editable` (module list), `switchBranch`. `useCanEdit(module)` is the only permission check. | Coarse. No action-level rights (upload, review, approve, assign, delete). No scope other than branch. |
| Evidence | `EvidenceFile` per Annexure VI file (38): `status`, `coverage[3]`, `evidence` (a count), `owner` (free text), `uploads: string[]` (fake names). Upload button is simulated (`Evidence.tsx` Detail). | No real file, no version, no reviewer, no comments, no history. Owner is a string parsed by regex (`tasks.ts holderOf`). Dates hard-coded `20 Nov 2026`. |
| Tasks | Derived from data with deterministic fake due dates (`tasks.ts`). `visibleTo()` filters by role string. | Not assignable, no real due dates, no state of its own. |
| Persistence | In memory only. Reload wipes session and edits. CLAUDE.md hard rule 4 forbids more. | A real upload must survive reload to be believable. |
| Audit / notifications | None. `Notify` button is a stub. M15 (Roles, sign-off, audit) is planned P2. | Needed. |

This work is effectively **M15 (roles, sign-off, audit)** plus an upgrade of **M11 (evidence vault)** plus a light **M14 (import)**. Hard rule 6 says P1/P2 need the user's go-ahead, so this plan asks for it (decision 7).

## 3. Principles
1. **Derive, don't store.** File status, coverage, evidence counts and completeness are computed from the documents, the same way the score is computed from rows. Today they are stored fields; they become derived.
2. **One permission function.** `can(user, action, target)` in a pure `lib/access.ts`, unit-tested over the whole role x action x scope grid. Pages never write their own role checks.
3. **One workflow function.** Document state transitions live in a pure `lib/docflow.ts` (state machine). Pages call it; it returns the new state or a reason it is refused.
4. **Honest about what it is.** Client-side access control is not security. Every screen that relates to users, files or sign-in carries the CONCEPT tag. The spoken line: "In production this runs on SSO and a server; here the browser plays that part."
5. **Privacy rules still hold.** No student names, no PAN. Real files may contain them, so the app never parses or displays file content (except the user's own preview), shows a warning on upload, and student-level data is out of scope (see 9.2).
6. **Seed must reproduce the sample.** The seeded documents must derive exactly today's counts: 5 not started, 8 in progress, 8 uploaded, 16 reviewed, 1 stale (38 files), and every evidence % on the dashboard. Existing tests stay green.

## 4. Stakeholders and what each can do
Scopes: `college` (all branches), `branch`, `office` (files owned by their office), `own` (own courses or own uploads).

| Action | Director / Dean | IQAC | HoD | Professor | Office owner | Consultant |
|---|---|---|---|---|---|---|
| View documents | all (approved + in review) | all | own branch | own courses + department-shared | own office's files | visit-visible only |
| Upload / new version | no | any file | branch files | own course files | own office's files | no |
| Delete | no | any (soft) | branch (soft) | own drafts | own drafts | no |
| Submit for review | n/a | yes | yes | yes | yes | no |
| Review (approve / request changes) | no | institute files | branch files | no | no | no |
| Final verify ("Reviewed") | sign-off only | yes | no | no | no | no |
| Request a document / assign owner | no | yes | branch | no | no | no |
| Comment | yes | yes | yes | own files | own files | yes (mock review) |
| Manage users | view directory | **yes (workspace admin)** | no | no | no | no |
| Audit trail | yes | yes | own branch | no | no | read |
| Export visit pack | yes | yes | branch | no | no | read |

Notes: IQAC Coordinator is the workspace admin because they are the champion and day-to-day owner (spec 3.2). Director and Dean keep identical rights (existing rule). Office owner is **one role with a sub-type** (Registrar, T&P, Library, Accounts), not four roles; the sub-type decides which institute files are theirs.

## 5. Data model (new and changed)
```
User            id, handle (F-014, HoD-CSE ...), displayName (pseudonym), email (fictional .example),
                role, branch?, officeType?, personId? (professor), status: invited|active|suspended,
                passwordHash? (PBKDF2, local only), createdBy, createdAt, lastSignIn
Assignment      id, fileId, year (CAYm1..3 | all), ownerUserId, reviewerRole, dueDate, createdBy, note
Document        id, fileId (the Annexure VI slot), branch|'College', courseCode?, years[], title, description,
                docDate, confidentiality: internal|visit-visible, containsPersonalData: bool,
                currentVersionId, deleted?: {by, at}
DocVersion      id, documentId, n, filename, mime, size, sha256, blobKey, uploadedBy, uploadedAt, note
Review          id, documentId, versionId, state, reviewerUserId, at
                state machine: draft -> submitted -> in_review -> changes_requested -> submitted ...
                                              -> approved (HoD/branch) -> verified (IQAC, final)
Comment         id, documentId, versionId?, authorId, body, at, resolved
Notification    id, toUserId, kind, refId, text, at, readAt
AuditEvent      id, at, actorId, action, targetType, targetId, before?, after? (append only)
```
- `EvidenceFile.owner` (free text) becomes `ownerUserId` or `ownerOffice`; `uploads[]`, `evidence`, `coverage`, `status` become derived from Documents. `holderOf()` regex in `tasks.ts` goes away.
- File status derivation: no document = not_started; some of the three years covered = in_progress; all three submitted = uploaded; all three verified = reviewed; any covered year older than the assessment window = stale.
- Binary content lives outside Zustand: IndexedDB object store `blobs` keyed by `blobKey`. Zustand holds metadata only.

## 6. Storage and persistence (needs your decision 1)
- Layer `src/lib/persist.ts`: tiny IndexedDB wrapper (`blobs`, `state`), schema version + migrations, every call in try/catch. Falls back to memory with a visible banner when storage is blocked (private windows, some previews).
- Zustand `persist` for the directory, documents metadata, reviews, comments, notifications, audit. Branch datasets keep today's seed and reset behaviour.
- "Reset demo" (admin) wipes everything and reseeds. "Export demo state / Import demo state" (JSON, plus blobs as a ZIP) moves a rehearsed demo between laptops, since there is no server.
- Ask the browser for persistent storage (`navigator.storage.persist()`), show usage via `navigator.storage.estimate()`.
- Limits to design for: 10 MB per file, 200 MB total soft cap with a clear message; Safari may evict script-writable storage after inactivity (mention in the demo guide: rehearse the same day).
- This amends CLAUDE.md hard rule 4 ("no persistence beyond in-memory"). The spec (3.6) already allows localStorage in try/catch.

## 7. Real behaviours to build (and what stays simulated)
Real:
- Upload by picker and drag and drop, multi-file, progress from `FileReader`, type and size checks (pdf, docx, xlsx, csv, png, jpg).
- SHA-256 per version (WebCrypto), shown on the document, used to flag exact duplicates.
- Preview (PDF and images in-page; others download only), download, version history, restore an older version.
- Standard naming suggestion, e.g. `CSE_P.07_CAYm1_v2.pdf`.
- Comments, approve / request changes with mandatory reason, soft delete with recycle bin.
- Role-scoped lists ("Awaiting my review", "My uploads", "Requested from me").
- In-app notification bell per user; an "email preview" dialog shows the message that production would send (no email is sent).
- Audit trail with filters and CSV export.
- Users: invite (role, branch, office type, professor id), activate with a one-time code shown on screen, suspend, change role, reset code. Quick "Switch user" so one presenter can play the whole chain.

Simulated, and labelled so:
- Email delivery, SSO, virus scanning (we do **not** show a "scanned" badge), cross-device sync, real security.

## 8. Screens
1. **Sign-in v2**: demo accounts grouped by role (one click), plus email and one-time code for invited users. Top bar gets an avatar menu: Switch user, Notifications, Sign out.
2. **Users and roles** (IQAC full, others read): directory table, invite dialog, status chips, role change, plus "What each role can do" matrix (section 4) rendered from the same `can()` data so the screen cannot drift from the rules.
3. **Evidence vault** (upgrade of M11): a 38 x 3 grid (file x year) with cell states; click a cell to upload or open. File detail gets Versions, Preview, Comments, Review panel, Linked sub-criteria (existing).
4. **Request a document** dialog (IQAC and HoD): choose file and year, owner, due date. Creates an Assignment and a task for that owner.
5. **Inbox**: Awaiting my review, Requested from me, My uploads, Changes requested.
6. **Course file checklist** (Professor, inside Attainment and My workspace): per course the files NBA reviewers scrutinise (syllabus, CO list, question papers, assessment records, CO-PO sheet), each uploadable.
7. **Audit trail** page (M15-lite) and **Notifications** drawer.
8. **Visit pack** export (client-side ZIP: approved documents plus an index CSV) on the Export page.
9. Pending actions: real assignments appear alongside the derived items; due dates come from the assigner.

## 9. Design decisions worth discussing
1. **Status derived from documents**: keeps one truth and keeps the dashboard honest, but the seed must be generated to reproduce today's numbers (principle 6). Seed documents are metadata plus a small generated placeholder PDF (hand-written minimal PDF writer, no dependency) so every seeded file can be previewed and downloaded, marked "sample document".
2. **Student data**: the spec says aggregates only. A marks CSV upload that computes CO attainment would be the most convincing live feature, but it means handling student rows. Safe design: parse in the browser, keep only per-CO aggregates, discard rows, never store or show roll numbers. Recommended as a later phase, not in the first cut (decision 6).
3. **Permissions as data**: the matrix in section 4 is one table in code; `can()`, the "What each role can do" screen, the tests and the demo guide are all generated from it.
4. **Cross-tab sync** (BroadcastChannel) lets a second window act as another user live; cheap, impressive, and honest if described as "two browser windows on this machine".
5. **Dates**: replace the hard-coded `20 Nov 2026` with real timestamps; keep deterministic due dates only for the derived (non-assigned) tasks.

## 10. Phases
| Phase | Delivers | Done when |
|---|---|---|
| A. Foundation | `persist.ts`, User directory + seeded users per role and branch, sign-in v2 and Switch user, `access.ts` with `can()`, audit log, tests for the full permission grid | Signing in as each seeded user shows only what the matrix allows; reload keeps users |
| B. Documents | Upload, preview, download, versions, hash, soft delete; evidence status derived; seed documents reproduce today's counts; vault grid | Upload a PDF as Office owner, reload, it is still there, dashboard evidence % moved; all existing tests green |
| C. Workflow | Submit, review, approve, verify, comments, requests and assignments, tasks integration, notification bell | Journeys J1 and J2 below work end to end with Switch user |
| D. Admin | Users and roles screen, invite and suspend, role matrix screen, audit trail page, reset and export/import of demo state | J5 works; suspended user cannot sign in; state moves to another laptop |
| E. Polish | Professor course checklist, Office owner and Consultant views, seeded realistic activity, visit pack ZIP, demo guide rewritten around the journeys | Full demo script runs without dead ends |
| F. Optional | Marks CSV to CO attainment (aggregates only), roster import (M14-lite), cross-tab live sync | Per decision |

Each phase ends with `tsc`, the full test suite, a build, and a browser check of the journeys touched.

## 11. Journeys (the demo scripts, also the acceptance tests)
- **J1 Institute file.** IQAC requests the Library annual report from the Library owner, due in 5 days. Library owner signs in (Switch user), sees the task, uploads a PDF. IQAC sees "Awaiting my review", previews, verifies. The file turns Reviewed; the dashboard evidence % and the Director's home overdue count change.
- **J2 Course file.** Professor F-014 uploads the CS301 question paper. HoD CSE requests changes with a comment. Professor uploads version 2. HoD approves, IQAC verifies. Audit trail shows five events.
- **J3 Department file.** HoD uploads faculty appointment letters for CAYm1 and CAYm2, assigns CAYm3 to the department office.
- **J4 Oversight.** Director opens home, sees what is waiting on whom, opens the audit trail, cannot upload (and the UI says why).
- **J5 Admin.** IQAC invites a new Professor, activates with the one-time code, assigns a course, then suspends the account; sign-in is refused with a clear message.
- **J6 Consultant.** Consultant reads approved documents, leaves a mock-review comment, cannot change anything.

## 12. Risks
| Risk | Mitigation |
|---|---|
| Presenter's browser blocks or clears storage | Detect, banner, memory fallback; export/import; rehearse same day |
| Real files contain student names | Warning on upload, never parsed, never shown outside the user's own preview, "contains personal data" flag excludes from visit pack |
| Audience believes this is secure | CONCEPT tags, spoken line, no "scanned" or "encrypted" claims |
| Seed drifts from tested numbers | Seed built from the existing file table; test asserts the derived counts |
| Scope growth | Phases A to D are the minimum for a credible demo; E and F are optional |

## 13. Decisions needed
1. Persistence in IndexedDB (amends hard rule 4)? Recommended: yes.
2. Sign-in realism: quick demo accounts plus one-time codes for invited users (recommended), or full email and password?
3. People names: keep pseudonyms and IDs (recommended, matches the "no names" rule), or fictional names for non-faculty roles?
4. Office owner as one role with a sub-type (recommended) or four separate roles?
5. Allow real files from the presenter's machine (recommended, with the warning), or only bundled sample documents?
6. Marks CSV to CO attainment: later phase F (recommended) or include earlier?
7. Go-ahead to treat M15 and the M11 upgrade as in scope now (hard rule 6)?

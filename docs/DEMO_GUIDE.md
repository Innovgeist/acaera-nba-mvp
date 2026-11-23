# Acaera NBA Prototype - Client Demo Guide (P0)

For: the person presenting the demo. The same content is inside the app under **Demo guide** (top bar or left nav).

## 1. Before you start
- Run `npm install` once, then `npm run dev`, and open the address it prints (usually http://localhost:5173).
- Everything is **fictional sample data**: Demo College of Engineering, Lucknow, Tier II, academic year 2025-26.
- There is no server. Edits live in the browser and reset on reload. To reset mid-demo: **Setup > Tier and program > Restore sample data**.
- Set the browser to 1440 px wide or full screen for the best view.

## 2. The 30-second pitch
> Acaera helps a college prepare for NBA accreditation. It shows the likely score, tells you what blocks the award, calculates marks with the official formulas, tracks the evidence files, and prepares the submission. You enter data once and it flows everywhere.

## 3. Be upfront about what is real
Every module carries a tag:
- **PARTLY LIVE**: the calculation logic really works (for example CO-PO attainment).
- **CONCEPT**: shown to explain the idea, sample data only.
A yellow "SAMPLE DATA" marker and a faint watermark appear everywhere. No student names or PAN numbers are shown; faculty appear as F-001 style IDs.
This is a UI wireframe, not a finished product: no login, no database, no live AI.

## 4. The modules (M-numbers explained)
The product is split into 16 modules, M0 to M15. This build contains the 8 highest-priority ones (P0).

| Module | In plain words | Tag |
|---|---|---|
| M0 Setup | Pick tier (I or II), year, program, and who is using it | CONCEPT |
| M1 Dashboard | One-page scoreboard out of 1,000 marks, grade per criterion, what blocks the award | CONCEPT |
| M2 Eligibility | Entry conditions and award rules, with a "gap closer" | CONCEPT |
| M4 Attainment | Course marks turned into Course Outcome and Programme Outcome attainment | PARTLY LIVE |
| M6 Student Performance | Criterion 4 calculators: admissions, success rate, placement | CONCEPT |
| M7 Faculty | Roster plus Criteria 5 and 6: student-faculty ratio, qualifications, development, research | CONCEPT |
| M11 Evidence Vault | Tracker for the 38 files the visiting team expects | CONCEPT |
| M13 Export | Submission tables, consistency checks, print/PDF and CSV | CONCEPT |

Not built yet (greyed in the left nav): M3 Curriculum, M5 Teaching and Assessment, M8 Facilities, M9 Improvement Tracker, M10 Governance, M12 Visit Mode, M14 Integration, M15 Roles and Audit. Their marks still appear on the dashboard.

## 5. Suggested 10-minute demo path
| # | Where | Do this | Say this |
|---|---|---|---|
| 1 | Dashboard | Point at the score ring (about 698 of 1,000) and the nine criterion tiles. Click one tile. | "Leadership sees where we stand in 10 seconds." |
| 2 | Dashboard > Top risks | Click a risk line. | "It tells us what to fix first." |
| 3 | Eligibility | Show the PhD gate failing (under 30%). | "Clear rule-based reasons, not opinions." |
| 4 | Dashboard > What-if simulator | Add 1 PhD faculty member. Gate turns green, score moves. | "We can test a hiring decision before making it." |
| 5 | Top bar | Flip Tier I / Tier II. | "One setup serves both NBA formats." |
| 6 | Attainment | Open CS301, change a value, watch PO attainment update. Note CS302 is a draft and is excluded. | "Faculty enter data once; outcomes and gaps follow." |
| 7 | Student Performance / Faculty | Change an admissions or faculty number; return to Dashboard. | "The NBA manual's formulas are built in; no spreadsheets." |
| 8 | Evidence Vault | Show the file tracker and the stale/missing alerts. | "Visit readiness is a checklist with owners." |
| 9 | Top bar > Role | Switch to Principal, then Faculty. | "Each person lands where they need to be; some roles are read-only." |
| 10 | Export | Show the consistency checker, then Print / Save as PDF. | "Same data produces the submission tables." |

## 6. Where each thing lives (screen IDs)
- M0: S0.1 Role chooser, S0.2 Institute profile, S0.3 Tier and program, S0.4 Academic-year context
- M1: S1.1 Home dashboard, S1.2 Criterion drill-down, S1.3 What-if simulator
- M2: S2.1 Pre-qualifier checklist, S2.2 Award-path panel, S2.3 Gap-closer
- M4: S4.1 Course attainment sheet, S4.2 Targets and levels, S4.3 PO/PSO attainment, S4.4 Gap list and hand-off
- M6: S6.1 Admissions, S6.2 Enrolment ratio, S6.3 Success rate, S6.4 Academic performance, S6.5 Placement, S6.6 Professional activities
- M7: S7.1 Faculty roster, S7.2 SFR calculator, S7.3 Qualification/cadre/retention, S7.4 Visiting faculty, S7.5 Development (6.1), S7.6 Research (6.2)
- M11: S11.1 File tracker, S11.2 File detail, S11.3 Evidence slots, S11.4 Stale and missing alerts
- M13: S13.1 DCS preview, S13.2 Consistency checker, S13.3 SAR table map, S13.4 Export and publish

## 7. Likely client questions
- **Is this real NBA scoring?** The formulas follow the NBA manual and reproduce the sample numbers. Marks the college self-assesses are fixed in the demo; calculator-driven rows recompute.
- **Is there AI?** The "suggest actions" text is a template in this wireframe, not a live AI call.
- **Where is the data stored?** Nowhere; it is in the browser for the demo only.
- **When will the other modules come?** P1 (M3, M5, M9, M10, M12) is the next wave, then P2 (M8, M14, M15), subject to your feedback.
- **Does it handle Tier I and Tier II?** Yes, the toggle swaps clauses and marks. The Tier II award rule is marked "pending verification".

## 8. Glossary
NBA: National Board of Accreditation. SAR: Self-Assessment Report. DCS: Data Capturing Sheet. CAY: Current Academic Year. CO / PO / PSO: Course / Programme / Programme Specific Outcome. SFR: Student-Faculty Ratio. Grade letters Y / W / C appear as text, never colour alone.

## 9. Known limits to avoid in the demo
- Do not claim the success-rate base or the 5.4 visiting-faculty handling are final; they are open assumptions (see REFERENCE.md).
- Edits reset on reload; do not refresh mid-demo.
- Unbuilt modules show only a scope placeholder.

## 10. Sign-in and roles
The app opens on a **dummy sign-in page**. Pick a role from the dropdown (no password), then a branch or professor where asked. Use **Sign out** (top right) to become someone else. Menu, home page, data scope and edit rights all follow the role, and pages outside a role redirect to its workspace.

Four branches have their own sample data: **CSE, IT, ECE, MECH**. CSE is the spec sample. ECE is the weakest (PhD share about 11%, most overdue items); MECH is the healthiest on pending work.

| Role | Sees | Pending view |
|---|---|---|
| Director and Dean (same view and power) | All branches. "My workspace" compares the four branches; pick one to open its full dashboard. Branch selector in the top bar. | All branches: most overdue first, who it is waiting on, Notify button |
| Head of Department | Own department only, in full detail: dashboard, eligibility, attainment, student performance, faculty, evidence | Department roll-up grouped by who it is waiting on (professors, offices) |
| Professor | Own courses only. Course tabs (e.g. CS301, CS303 for F-014) | Pending items per selected course |
| IQAC Coordinator | Everything, all branches, edits all built modules | Everything |
| Office owner | Only the files their office must provide | Their files |
| External consultant | Everything, read-only | Everything |

### Suggested 10-minute script
1. **Sign in as Director.** Four branches at a glance; ECE "needs most attention"; show the most overdue list and press Notify (a message says real notifications come later).
2. **Explore ECE.** Open its dashboard, then Pending actions: items grouped by who they wait on.
3. **Sign out, sign in as HoD, ECE.** Same data but only their department; pending grouped by professor and office.
4. **Sign in as Professor F-014 (CSE).** Two courses; pick a course tab to see only that course's pending items. Open the course sheet and enter data in Attainment.
5. **Sign in as Office owner.** Only their files and progress.
6. **Close on a planned module** (Governance) to show summary, weightage and phase, then the Demo guide.

### How "pending" works
Tasks are generated from the sample data: evidence files not started, in progress or stale; course sheets with marks missing; outcomes below target; award gates not met. Each has an owner and a due date relative to today, so the demo always shows a mix of overdue, due soon and on track. One file in the sample has no owner and shows as "Unassigned". This single list is what the future notification system will read; the Notify button is the placeholder for it.

## 11. Planned modules in the app
Planned modules (greyed in the menu for Director, Dean, IQAC and consultant) have a page with a plain summary, what they will do, their **weightage** (marks and % of 1,000, read from the criteria register) and the build phase.

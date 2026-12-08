/** The demo scripts shown in the Demo guide. Each one is a hand-off between real accounts; `who` uses the seeded email local parts. */

export interface JourneyStep { text: string; path?: string }
export interface Journey {
  id: string;
  title: string;
  /** Seeded account local parts, in the order the presenter signs in. */
  who: string[];
  goal: string;
  steps: JourneyStep[];
  say: string;
}

export const JOURNEYS: Journey[] = [
  {
    id: 'A', title: 'Where the college stands', who: ['director'],
    goal: 'Leadership sees the score, what blocks the award, and fixes a gap on screen.',
    steps: [
      { text: 'Sign in as the Director. Open My workspace: four departments side by side, with the most overdue items.', path: '/home' },
      { text: 'Open Eligibility and show the PhD gate failing (under 30%).', path: '/eligibility' },
      { text: 'Open Dashboard, then the What-if simulator tab. Add one PhD faculty member: the gate turns green and the score moves.', path: '/?s=S1.3' },
      { text: 'Open Attainment and edit a CS301 value to watch PO attainment change.', path: '/attainment' },
    ],
    say: 'One screen tells leadership where the college stands and what to fix first.',
  },
  {
    id: 'B', title: 'An institute file: ask, upload, verify', who: ['iqac', 'library', 'iqac'],
    goal: 'The IQAC Coordinator asks the Library for a document; the Library provides it; IQAC verifies.',
    steps: [
      { text: 'Sign in as the IQAC Coordinator. Open the Library annual report (I.8). Use "Ask someone to provide this file", choose the Librarian, pick the years and a due date.', path: '/evidence?s=S11.2&f=I.8' },
      { text: 'Sign out and sign in as the Librarian. The bell and Pending actions show the request with its due date. Open the file and upload a PDF.', path: '/pending' },
      { text: 'Back as the IQAC Coordinator, the Inbox shows the file waiting. Preview the document, approve and verify it.', path: '/inbox' },
      { text: 'The file shows Verified again, and the Director\'s workspace reflects it.', path: '/evidence?s=S11.2&f=I.8' },
    ],
    say: 'A request, an upload and a check, each by the person who owns that step, with the due date and the history kept.',
  },
  {
    id: 'C', title: 'A course file: changes requested, resubmit, approve, verify', who: ['f014', 'hod.cse', 'iqac'],
    goal: 'A professor answers a reviewer, and the review chain closes.',
    steps: [
      { text: 'Sign in as Professor F-014. My workspace shows the course file checklist; the Inbox lists a document sent back with a reason.', path: '/inbox' },
      { text: 'Open it, read the discussion, and upload a new version or resubmit.', path: '/evidence?s=S11.2&f=P.15' },
      { text: 'Sign in as the CSE Head of Department. The bell says it was resubmitted. Approve it (asking for changes needs a written reason).', path: '/inbox' },
      { text: 'Sign in as the IQAC Coordinator and verify. The file turns Verified.', path: '/inbox' },
    ],
    say: 'Course evidence goes through the same review a visiting team would apply, and every step is attributed.',
  },
  {
    id: 'D', title: 'Oversight and limits', who: ['director', 'consultant'],
    goal: 'Leadership and visitors can see everything they should, and nothing more.',
    steps: [
      { text: 'Sign in as the Director. Open Admin, then the Audit trail: who did what and when. Filter by person or kind of action and download the CSV.', path: '/admin?s=audit' },
      { text: 'Open any evidence file. The Director can read it but cannot upload, and the page says why.', path: '/evidence' },
      { text: 'Open "What each role can do": the grid the whole app obeys.', path: '/admin?s=roles' },
      { text: 'Sign in as the External consultant: read-only, and only documents marked visible to the visiting team.', path: '/evidence' },
    ],
    say: 'Access follows one published table, so the college can see who may do what and who did what.',
  },
  {
    id: 'E', title: 'Add and remove people', who: ['iqac'],
    goal: 'The IQAC Coordinator invites a person, who activates the account; then an account is suspended.',
    steps: [
      { text: 'Sign in as the IQAC Coordinator. Open Admin, Users. Two invitations are already waiting with their codes; a former Accounts officer is suspended.', path: '/admin' },
      { text: 'Invite a new Professor (a pseudonym ID such as F-040) and note the one-time code.', path: '/admin' },
      { text: 'Sign out, open Sign in, Activate tab, enter the email, the code and a new password. Sign in as the new person.', path: '/signin' },
      { text: 'As IQAC suspend the account. The next sign-in is refused with a clear message.', path: '/admin' },
    ],
    say: 'Invitations, activation, suspension and role changes are real, and each one is written to the audit trail.',
  },
  {
    id: 'F', title: 'The visit pack', who: ['iqac'],
    goal: 'Everything the visiting team may see, as one download.',
    steps: [
      { text: 'Sign in as the IQAC Coordinator and open Export, then the Visit pack tab.', path: '/export?s=S13.5' },
      { text: 'Show what is in (approved and verified), what is left out (still in review, marked personal data) and download the ZIP with its index.', path: '/export?s=S13.5' },
    ],
    say: 'The pack is built from the review status, so unreviewed or personal documents can never leak into it.',
  },
  {
    id: 'G', title: 'The safety net', who: ['iqac'],
    goal: 'Move the prepared demo to another laptop, or start over.',
    steps: [
      { text: 'Open Admin, then Demo data. Download an export of the whole workspace.', path: '/admin?s=data' },
      { text: 'On another laptop, import the file to get the same people, documents and history. Or choose Reset to return to the starting demo.', path: '/admin?s=data' },
    ],
    say: 'Everything stays in this browser. Rehearse on the machine you will present from.',
  },
];

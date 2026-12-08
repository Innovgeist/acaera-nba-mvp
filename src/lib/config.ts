/**
 * Demo realism: how long a page-to-page navigation shows the loader (default 0.5 second).
 * Tab switches, filters and edits inside a page are never delayed.
 * URL options, placed before the #, for example http://localhost:5173/?fast#/ :
 *   ?fast        no delay (handy while developing)
 *   ?delay=2500  a custom delay in milliseconds
 */
function readDelay(): number {
  if (typeof window === 'undefined') return 500;
  const q = window.location.search;
  if (/[?&]fast\b/.test(q)) return 0;
  const m = /[?&]delay=(\d{1,5})\b/.exec(q);
  return m ? Number(m[1]) : 500;
}

export const NAV_DELAY_MS = readDelay();

/**
 * "Switch user" lets one presenter play every stakeholder in a single sitting without typing passwords.
 * It is a demo shortcut: add ?noswitch before the # to turn it off and show the strict sign-in only.
 */
export const SWITCH_USER_ENABLED: boolean = typeof window === 'undefined' || !/[?&]noswitch\b/.test(window.location.search);

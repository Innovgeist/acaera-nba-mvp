/**
 * Demo realism: how long a page-to-page navigation shows the loader (default 1 second).
 * Tab switches, filters and edits inside a page are never delayed.
 * URL options, placed before the #, for example http://localhost:5173/?fast#/ :
 *   ?fast        no delay (handy while developing)
 *   ?delay=2500  a custom delay in milliseconds
 */
function readDelay(): number {
  if (typeof window === 'undefined') return 1000;
  const q = window.location.search;
  if (/[?&]fast\b/.test(q)) return 0;
  const m = /[?&]delay=(\d{1,5})\b/.exec(q);
  return m ? Number(m[1]) : 1000;
}

export const NAV_DELAY_MS = readDelay();

import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from './App';
import { BRANCHES } from './data/branches';
import { MODULES, ROLES, canOpen } from './lib/modules';
import { useStore } from './store';
import type { BranchId, RoleId } from './types';

/** Every page a role may open, in the order the menu shows them. */
const PATHS = ['/home', '/pending', '/inbox', '/admin', '/guide', '/', '/setup', '/eligibility', '/attainment', '/performance', '/faculty', '/evidence', '/export', ...MODULES.filter((m) => !m.built).map((m) => `/planned/${m.id}`)];

function render(path: string): string {
  // Server rendering reads zustand's "initial" snapshot, so copy the live signed-in state into it first.
  Object.assign(useStore.getInitialState(), useStore.getState());
  return renderToString(
    <StaticRouter location={path}>
      <AppRoutes />
    </StaticRouter>,
  );
}

function signInAs(role: RoleId, branch: BranchId, person?: string) {
  useStore.getState().resetData?.();
  useStore.getState().signIn({ role, branch, person });
}

describe('every page renders for every role', () => {
  beforeEach(() => useStore.getState().signOut());

  for (const r of ROLES) {
    const branch: BranchId = r.id === 'hod' || r.id === 'faculty' ? 'ECE' : 'CSE';
    const person = r.id === 'faculty' ? 'F-214' : undefined;
    for (const p of PATHS.filter((x) => canOpen(r.id, x))) {
      it(`${r.id} opens ${p}`, () => {
        signInAs(r.id, branch, person);
        const html = render(p);
        expect(html.length).toBeGreaterThan(500);
        expect(html).toContain('Acaera');
        expect(html).not.toMatch(/Unknown module|undefined|NaN|\[object Object\]/);
      });
    }
  }

  for (const r of ROLES.filter((x) => canOpen(x.id, '/evidence'))) {
    const branch: BranchId = r.id === 'hod' ? 'ECE' : 'CSE';
    for (const q of ['?s=S11.2&f=I.8', '?s=S11.2&f=P.14', '?s=S11.5']) {
      it(`${r.id} opens the evidence vault screen ${q}`, () => {
        signInAs(r.id, branch);
        const html = render(`/evidence${q}`);
        expect(html).toContain(q.includes('S11.5') ? 'Year grid' : 'Upload documents');
        expect(html).not.toMatch(/Unknown module|undefined|NaN|\[object Object\]/);
      });
    }
  }

  it('every branch renders the Director home and its own dashboard', () => {
    for (const b of BRANCHES) {
      signInAs('director', b.id);
      expect(render('/home')).toContain(b.name);
      expect(render('/')).toContain('Nine criteria');
    }
  });

  it('shows the sign-in page without a session', () => {
    expect(render('/signin')).toContain('Sign in');
  });
});

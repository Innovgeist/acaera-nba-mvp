import { useEffect, type ReactNode } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { PageLoader } from './components/ui';
import { Layout } from './components/Shell';
import { useStore } from './store';
import Attainment from './pages/Attainment';
import Dashboard from './pages/Dashboard';
import Eligibility from './pages/Eligibility';
import Evidence from './pages/Evidence';
import Export from './pages/Export';
import Faculty from './pages/Faculty';
import Guide from './pages/Guide';
import RoleHome from './pages/RoleHome';
import Performance from './pages/Performance';
import Planned from './pages/Planned';
import Setup from './pages/Setup';
import SignIn from './pages/SignIn';
import Pending from './pages/Pending';
import Inbox from './pages/Inbox';
import Admin from './pages/Admin';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="signin" element={<SignIn />} />
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="setup" element={<Setup />} />
        <Route path="eligibility" element={<Eligibility />} />
        <Route path="attainment" element={<Attainment />} />
        <Route path="performance" element={<Performance />} />
        <Route path="faculty" element={<Faculty />} />
        <Route path="evidence" element={<Evidence />} />
        <Route path="export" element={<Export />} />
        <Route path="guide" element={<Guide />} />
        <Route path="home" element={<RoleHome />} />
        <Route path="pending" element={<Pending />} />
        <Route path="inbox" element={<Inbox />} />
        <Route path="admin" element={<Admin />} />
        <Route path="planned/:id" element={<Planned />} />
        <Route path="*" element={<Dashboard />} />
      </Route>
    </Routes>
  );
}

/** Waits for saved accounts and the session to be read from this browser before showing any page, so there is no flash of the sign-in page after a reload. */
function Gate({ children }: { children: ReactNode }) {
  const ready = useStore((s) => s.ready);
  useEffect(() => {
    // Hydration normally starts this itself; this covers the case where it already finished before the page mounted.
    if (!ready && useStore.persist.hasHydrated()) void useStore.getState().init();
  }, [ready]);
  if (!ready) return <div className="grid min-h-screen place-items-center bg-paper"><PageLoader label="your workspace" /></div>;
  return <>{children}</>;
}

export default function App() {
  return (
    <HashRouter>
      <Gate>
        <AppRoutes />
      </Gate>
    </HashRouter>
  );
}

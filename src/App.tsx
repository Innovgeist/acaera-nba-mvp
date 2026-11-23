import { HashRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Shell';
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

export default function App() {
  return (
    <HashRouter>
      <Routes>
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
          <Route path="planned/:id" element={<Planned />} />
          <Route path="*" element={<Dashboard />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

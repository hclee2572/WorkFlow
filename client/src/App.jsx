import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ProjectProvider } from './context/ProjectContext';
import MainLayout from './layouts/MainLayout';
import Dashboard from './pages/Dashboard';
import Design from './pages/Design';
import PublicAffairs from './pages/PublicAffairs';
import Construction from './pages/Construction';
import Purchasing from './pages/Purchasing';
import Materials from './pages/Materials';
import Quality from './pages/Quality';
import Delivery from './pages/Delivery';
import SiteProjectAdmin from './pages/SiteProjectAdmin';
import Vendors from './pages/Vendors';
import './index.css';

function App() {
  return (
    <ProjectProvider>
      <Router>
        <Routes>
          <Route path="/" element={<MainLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="design" element={<Design />} />
            <Route path="public-affairs" element={<PublicAffairs />} />
            <Route path="construction" element={<Construction />} />
            <Route path="purchasing" element={<Purchasing />} />
            <Route path="materials" element={<Materials />} />
            <Route path="quality" element={<Quality />} />
            <Route path="delivery" element={<Delivery />} />
            <Route path="admin/sites" element={<SiteProjectAdmin />} />
            <Route path="vendors" element={<Vendors />} />
          </Route>
        </Routes>
      </Router>
    </ProjectProvider>
  );
}

export default App;

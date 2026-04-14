import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import KBBrowser from './pages/KBBrowser'
import PoisonLab from './pages/PoisonLab'
import DetectionCenter from './pages/DetectionCenter'
import QACompare from './pages/QACompare'
import Report from './pages/Report'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/*"
          element={
            <Layout>
              <Routes>
                <Route index element={<Dashboard />} />
                <Route path="kb" element={<KBBrowser />} />
                <Route path="poison" element={<PoisonLab />} />
                <Route path="detection" element={<DetectionCenter />} />
                <Route path="qa" element={<QACompare />} />
                <Route path="report" element={<Report />} />
              </Routes>
            </Layout>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}

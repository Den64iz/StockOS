import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ToastProvider } from './components/ToastProvider'
import Layout from './components/Layout'
import StockPage from './pages/StockPage'
import SalesLogPage from './pages/SalesLogPage'
import BarcodeScannerPage from './pages/BarcodeScannerPage'
import DashboardPage from './pages/DashboardPage'
import CsvImportPage from './pages/CsvImportPage'
import SettingsPage from './pages/SettingsPage'

function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<StockPage />} />
            <Route path="/sales" element={<SalesLogPage />} />
            <Route path="/scanner" element={<BarcodeScannerPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/import" element={<CsvImportPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </Layout>
      </ToastProvider>
    </BrowserRouter>
  )
}

export default App

import { Suspense, lazy } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import SmoothScrollProvider from './components/SmoothScrollProvider';
import { ArchiveProvider } from './context/ArchiveContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import HomePage from './pages/HomePage';

const MembersPage = lazy(() => import('./pages/MembersPage'));
const InventoryPage = lazy(() => import('./pages/InventoryPage'));
const IdeasPage = lazy(() => import('./pages/IdeasPage'));

function RouteFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#faf8f5] dark:bg-[#070b14]">
      <div className="w-8 h-8 rounded-full border-2 border-gold-500 border-t-transparent animate-spin" />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <ArchiveProvider>
          <HashRouter>
            <SmoothScrollProvider>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/members" element={<MembersPage />} />
                  <Route path="/inventory" element={<InventoryPage />} />
                  <Route path="/ideas" element={<IdeasPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </SmoothScrollProvider>
          </HashRouter>
        </ArchiveProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

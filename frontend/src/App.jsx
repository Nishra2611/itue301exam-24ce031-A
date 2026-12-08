import { lazy, Suspense } from 'react';
import { Route, Routes, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext.jsx';
import NavBar from './components/NavBar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { FlowingPageBackdrop } from './components/RouteRibbon.jsx';
import LoginPage from './pages/LoginPage.jsx';
import BookParcelPage from './pages/BookParcelPage.jsx';
import MyParcelsPage from './pages/MyParcelsPage.jsx';
import TrackParcelPage from './pages/TrackParcelPage.jsx';

// Lazy-loaded: emitted as its own chunk and downloaded only when /agent is opened
const AgentPanel = lazy(() => import('./pages/AgentPanel.jsx'));

export default function App() {
  return (
    <ToastProvider>
      <NavBar />
      <div className="page-wrap">
        <FlowingPageBackdrop />
        <main className="page">
          <Routes>
            <Route path="/" element={<LoginPage />} />
            <Route path="/track" element={<TrackParcelPage />} />
            <Route path="/track/:trackingId" element={<TrackParcelPage />} />
            <Route
              path="/book"
              element={
                <ProtectedRoute role="customer" fallback="/agent">
                  <BookParcelPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-parcels"
              element={
                <ProtectedRoute role="customer" fallback="/agent">
                  <MyParcelsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/agent"
              element={
                <ProtectedRoute role="agent" fallback="/my-parcels">
                  <Suspense fallback={<p className="status-line" role="status"><span className="spinner" aria-hidden="true" /> Loading agent tools…</p>}>
                    <AgentPanel />
                  </Suspense>
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </ToastProvider>
  );
}

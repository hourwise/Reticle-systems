import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import Define from '@pages/Define';
import PhoenixEvidence from '@pages/PhoenixEvidence';
import PhoenixHome from '@pages/PhoenixHome';
import PhoenixReadiness from '@pages/PhoenixReadiness';
import PhoenixRequirements from '@pages/PhoenixRequirements';

const LegacyLayout = lazy(() => import('@components/layout/Layout'));
const LegacyAuth = lazy(() => import('@pages/Auth'));
const LegacyIntake = lazy(() => import('@pages/Intake'));
const LegacyDashboard = lazy(() => import('@pages/Dashboard'));
const LegacyReport = lazy(() => import('@pages/Report'));
const LegacyAuthGuard = lazy(() => import('@components/AuthGuard'));

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PhoenixHome />} />
          <Route path="/define" element={<Define />} />
          <Route path="/evidence" element={<PhoenixEvidence />} />
          <Route path="/requirements" element={<PhoenixRequirements />} />
          <Route path="/readiness" element={<PhoenixReadiness />} />
          <Route
            element={
              <Suspense fallback={null}>
                <LegacyLayout />
              </Suspense>
            }
          >
            <Route path="/auth" element={<LegacyAuth />} />
            <Route
              path="/intake"
              element={
                <LegacyAuthGuard>
                  <LegacyIntake />
                </LegacyAuthGuard>
              }
            />
            <Route
              path="/dashboard"
              element={
                <LegacyAuthGuard>
                  <LegacyDashboard />
                </LegacyAuthGuard>
              }
            />
            <Route
              path="/report/:projectId"
              element={
                <LegacyAuthGuard>
                  <LegacyReport />
                </LegacyAuthGuard>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;

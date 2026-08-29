import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import Define from '@pages/Define';

const LegacyLayout = lazy(() => import('@components/layout/Layout'));
const LegacyHome = lazy(() => import('@pages/Home'));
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
          <Route path="/define" element={<Define />} />
          <Route
            element={
              <Suspense fallback={null}>
                <LegacyLayout />
              </Suspense>
            }
          >
            <Route path="/" element={<LegacyHome />} />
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

import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import Layout from '@components/layout/Layout';
import Home from '@pages/Home';
import Auth from '@pages/Auth';
import Intake from '@pages/Intake';
import Dashboard from '@pages/Dashboard';
import Report from '@pages/Report';
import AuthGuard from '@components/AuthGuard';

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/auth" element={<Auth />} />
            <Route
              path="/intake"
              element={
                <AuthGuard>
                  <Intake />
                </AuthGuard>
              }
            />
            <Route
              path="/dashboard"
              element={
                <AuthGuard>
                  <Dashboard />
                </AuthGuard>
              }
            />
            <Route
              path="/report/:projectId"
              element={
                <AuthGuard>
                  <Report />
                </AuthGuard>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;

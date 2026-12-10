import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/Layout.jsx';
import { GuestRoute } from './components/GuestRoute';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { Dashboard } from './pages/Dashboard';
import Home from './pages/Home.jsx';
import { Login } from './pages/Login';
import MyRequests from './pages/MyRequests.jsx';
import NotFound from './pages/NotFound.jsx';
import { Register } from './pages/Register';
import RequestPage from './pages/RequestPage.jsx';

/*
 * Merged routes: Dani's auth routes (PR #1) plus the T-04 page frame.
 * BrowserRouter lives here only (main.jsx renders <App /> directly).
 * Pages that use the T-04 Layout (navbar) are student/staff only, as in the
 * SRS mock-ups (Figures 3.9 and 3.10).
 */
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            className: 'text-sm font-medium',
          }}
        />

        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="new-request" element={<RequestPage />} />
            <Route path="my-requests" element={<MyRequests />} />
            <Route path="log-in" element={<Navigate to="/login" replace />} />
            <Route path="*" element={<NotFound />} />
          </Route>

          <Route
            path="/login"
            element={
              <GuestRoute>
                <Login />
              </GuestRoute>
            }
          />
          {/* T-04 navbar and SRS Figure 3.8 use /log-in; keep it working. */}
          <Route path="/log-in" element={<Navigate to="/login" replace />} />
          <Route
            path="/register"
            element={
              <GuestRoute>
                <Register />
              </GuestRoute>
            }
          />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['student', 'staff']}>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/technician"
            element={
              <ProtectedRoute allowedRoles={['technician']}>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          <Route
            element={
              <ProtectedRoute allowedRoles={['student', 'staff']}>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/new-request" element={<RequestPage />} />
            <Route path="/my-requests" element={<MyRequests />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/Layout.jsx';
import { GuestRoute } from './components/GuestRoute';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import AdminTaskPage from './pages/AdminTaskPage.jsx';
import AdminWorkersPage from './pages/AdminWorkersPage.jsx';
import { Dashboard } from './pages/Dashboard';
import EditRequestPage from './pages/EditRequestPage.jsx';
import Home from './pages/Home.jsx';
import { Login } from './pages/Login';
import MyRequests from './pages/MyRequests.jsx';
import NotFound from './pages/NotFound.jsx';
import { Register } from './pages/Register';
import RequestDetailPage from './pages/RequestDetailPage.jsx';
import RequestPage from './pages/RequestPage.jsx';
import TechnicianDashboardPage from './pages/TechnicianDashboardPage.jsx';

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
            <Route path="log-in" element={<Navigate to="/login" replace />} />
          </Route>

          <Route
            path="/login"
            element={
              <GuestRoute>
                <Login />
              </GuestRoute>
            }
          />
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

          {/* Requester routes (student, staff) */}
          <Route
            element={
              <ProtectedRoute allowedRoles={['student', 'staff']}>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/new-request" element={<RequestPage />} />
            <Route path="/my-requests" element={<MyRequests />} />
            <Route path="/my-requests/:id" element={<RequestDetailPage />} />
            <Route path="/my-requests/:id/edit" element={<EditRequestPage />} />
          </Route>

          {/* Administrator routes */}
          <Route
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/admin/requests/:id" element={<RequestDetailPage />} />
            <Route
              path="/admin/assign"
              element={<AdminTaskPage />}
            />
            <Route
              path="/admin/workers"
              element={<AdminWorkersPage />}
            />
          </Route>

          {/* Maintenance worker routes */}
          <Route
            element={
              <ProtectedRoute allowedRoles={['technician']}>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/technician" element={<TechnicianDashboardPage />} />
            <Route path="/technician/requests/:id" element={<RequestDetailPage />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

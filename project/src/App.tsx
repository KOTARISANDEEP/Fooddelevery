import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import LoginSelection from './pages/LoginSelection';
import AdminLogin from './pages/AdminLogin';
import UserLogin from './pages/UserLogin';
import DeliveryLogin from './pages/DeliveryLogin';
import AdminRegister from './pages/AdminRegister';
import UserRegister from './pages/UserRegister';
import DeliveryRegister from './pages/DeliveryRegister';
import AdminDashboard from './pages/AdminDashboard';
import UserDashboard from './pages/UserDashboard';
import DeliveryDashboard from './pages/DeliveryDashboard';
import { AuthProvider, useAuth } from './AuthContext';

function ProtectedRoute({
  children,
  allowedRole,
}: {
  children: JSX.Element;
  allowedRole: 'admin' | 'user' | 'delivery';
}) {
  const { user, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-orange-50 via-white to-orange-50">
        <div className="text-gray-600 text-sm">Loading your workspace...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login-selection" replace />;
  }

  // If role is not yet stored (older accounts) allow access to the route
  // they explicitly navigated to after login.
  if (role && role !== allowedRole) {
    // If logged in but wrong role, send them to appropriate dashboard if known
    if (role === 'admin') return <Navigate to="/admin/dashboard" replace />;
    if (role === 'user') return <Navigate to="/user/dashboard" replace />;
    if (role === 'delivery') return <Navigate to="/delivery/dashboard" replace />;
    return <Navigate to="/login-selection" replace />;
  }

  return children;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login-selection" element={<LoginSelection />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/register" element={<AdminRegister />} />
          <Route path="/user/login" element={<UserLogin />} />
          <Route path="/user/register" element={<UserRegister />} />
          <Route path="/delivery/login" element={<DeliveryLogin />} />
          <Route path="/delivery/register" element={<DeliveryRegister />} />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRole="admin">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/user/dashboard"
            element={
              <ProtectedRoute allowedRole="user">
                <UserDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/delivery/dashboard"
            element={
              <ProtectedRoute allowedRole="delivery">
                <DeliveryDashboard />
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;

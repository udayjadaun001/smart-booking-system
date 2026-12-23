import { Navigate, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import { useAuth } from "./context/AuthContext";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import CustomerPage from "./pages/CustomerPage";
import ProviderPage from "./pages/ProviderPage";
import AdminPage from "./pages/AdminPage";
import ChangePasswordPage from "./pages/ChangePasswordPage";
import { useState } from "react";
import SplashScreen from "./components/SplashScreen";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";

function HomeRouter() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-500">
        Loading...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "ADMIN") return <Navigate to="/admin" replace />;
  if (user.role === "PROVIDER") return <Navigate to="/provider" replace />;
  return <CustomerPage />;
}

export default function App() {
   const [showSplash, setShowSplash] = useState(true);
   if (showSplash) {
    return <SplashScreen onDone={() => setShowSplash(false)} />;
  }
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}
      <Navbar />
      <Routes>
        <Route path="/" element={<HomeRouter />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/provider"
          element={
            <ProtectedRoute allowedRoles={["PROVIDER", "ADMIN"]}>
              <ProviderPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={["ADMIN"]}>
              <AdminPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />

        <Route
          path="/change-password"
          element={
          <ProtectedRoute>
          <ChangePasswordPage />
          </ProtectedRoute>
            }
          />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
<Route path="/reset-password" element={<ResetPasswordPage />} />
      </Routes>
    </div>
  );
}
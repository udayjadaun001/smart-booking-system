import { Navigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-500">
        Loading...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="max-w-md mx-auto mt-20 p-6 bg-white rounded-xl border border-slate-200 text-center">
        <h2 className="text-lg font-semibold text-slate-800">Access Denied</h2>
        <p className="text-sm text-slate-500 mt-1">
          Your role ({user.role}) does not have permission to view this page.
        </p>
        <Link
          to="/"
          className="inline-block mt-4 text-sm font-medium text-indigo-600 hover:underline"
        >
          Go back home
        </Link>
      </div>
    );
  }

  return children;
}
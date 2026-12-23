import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const ROLE_COLORS = {
  ADMIN: "bg-purple-100 text-purple-700",
  PROVIDER: "bg-amber-100 text-amber-700",
  CUSTOMER: "bg-emerald-100 text-emerald-700",
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isRegister = location.pathname === "/register";
  const isLogin = !isRegister;

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="text-xl font-bold text-indigo-600 tracking-tight">
          SmartBook
        </Link>

        {user ? (
          <nav className="flex items-center gap-4">
            {user.role === "CUSTOMER" && (
              <Link to="/" className="text-sm font-medium text-slate-700 hover:text-indigo-600">
                Book & My Bookings
              </Link>
            )}
            {user.role === "PROVIDER" && (
              <Link to="/provider" className="text-sm font-medium text-slate-700 hover:text-indigo-600">
                Provider Studio
              </Link>
            )}
            {user.role === "ADMIN" && (
              <Link to="/admin" className="text-sm font-medium text-slate-700 hover:text-indigo-600">
                Admin Dashboard
              </Link>
            )}

            <div className="hidden sm:flex items-center gap-2">
              <span className="text-sm text-slate-600">{user.name}</span>
              <span
                className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  ROLE_COLORS[user.role] || "bg-slate-100 text-slate-700"
                }`}
              >
                {user.role}
              </span>
            </div>

            <Link
              to="/change-password"
              className="text-sm font-medium text-slate-700 hover:text-indigo-600"
            >
              Password
            </Link>

            <button
              onClick={handleLogout}
              className="text-sm font-medium text-red-600 hover:text-red-700 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-50 transition cursor-pointer"
            >
              Logout
            </button>
          </nav>
        ) : (
          <nav className="flex items-center gap-2">
            <Link
              to="/login"
              className={`text-sm font-medium px-4 py-1.5 rounded-lg transition-all duration-200 ${
                isLogin
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-700 hover:text-indigo-600 hover:bg-slate-100"
              }`}
            >
              Login
            </Link>
            <Link
              to="/register"
              className={`text-sm font-medium px-4 py-1.5 rounded-lg transition-all duration-200 ${
                isRegister
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-700 hover:text-indigo-600 hover:bg-slate-100"
              }`}
            >
              Sign Up
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
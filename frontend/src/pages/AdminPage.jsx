import { useEffect, useState } from "react";
import { apiRequest } from "../api";

function formatIST(iso) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function AdminPage() {
  const [tab, setTab] = useState("bookings");
  const [stats, setStats] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [users, setUsers] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadAll() {
    const [s, b, u, n] = await Promise.all([
      apiRequest("/admin/stats"),
      apiRequest("/admin/bookings"),
      apiRequest("/admin/users"),
      apiRequest("/admin/notifications"),
    ]);
    setStats(s);
    setBookings(b);
    setUsers(u);
    setNotifications(n);
  }

  useEffect(() => {
    loadAll().catch((err) => setError(err.message));
  }, []);

  async function handleStatusChange(bookingId, status) {
    setError("");
    setMessage("");
    try {
      await apiRequest(`/admin/bookings/${bookingId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setMessage(`Booking #${bookingId} updated to ${status}`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  const statCards = stats
    ? [
        { label: "Total Users", value: stats.totalUsers },
        { label: "Providers", value: stats.totalProviders },
        { label: "Active Services", value: stats.totalServices },
        { label: "Total Bookings", value: stats.totalBookings },
        { label: "Confirmed", value: stats.confirmedBookings },
        { label: "Cancelled", value: stats.cancelledBookings },
        { label: "Failed Emails", value: stats.failedNotifications },
      ]
    : [];

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">
          Live overview of users, bookings, and notification delivery.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
          {message}
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="bg-white p-4 rounded-xl border border-slate-200"
          >
            <p className="text-xs text-slate-500">{card.label}</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        {["bookings", "users", "notifications"].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 transition cursor-pointer ${
              tab === t
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {tab === "bookings" && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 uppercase">
                <tr>
                  <th className="px-6 py-3">ID</th>
                  <th className="px-6 py-3">Customer</th>
                  <th className="px-6 py-3">Provider</th>
                  <th className="px-6 py-3">Service</th>
                  <th className="px-6 py-3">Time (IST)</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-6 py-3 font-medium">#{b.id}</td>
                    <td className="px-6 py-3">{b.customer.name}</td>
                    <td className="px-6 py-3">{b.provider.name}</td>
                    <td className="px-6 py-3">{b.service.name}</td>
                    <td className="px-6 py-3">{formatIST(b.startTime)}</td>
                    <td className="px-6 py-3">
                      <select
                        value={b.status}
                        onChange={(e) => handleStatusChange(b.id, e.target.value)}
                        className="px-2 py-1 border border-slate-300 rounded-md text-xs bg-white"
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="CONFIRMED">CONFIRMED</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="CANCELLED">CANCELLED</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "users" && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 uppercase">
                <tr>
                  <th className="px-6 py-3">ID</th>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Email</th>
                  <th className="px-6 py-3">Role</th>
                  <th className="px-6 py-3">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-6 py-3 font-medium">#{u.id}</td>
                    <td className="px-6 py-3">{u.name}</td>
                    <td className="px-6 py-3">{u.email}</td>
                    <td className="px-6 py-3 font-semibold text-xs">{u.role}</td>
                    <td className="px-6 py-3 text-xs text-slate-500">
                      {formatIST(u.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "notifications" && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 uppercase">
                <tr>
                  <th className="px-6 py-3">ID</th>
                  <th className="px-6 py-3">Booking</th>
                  <th className="px-6 py-3">Recipient</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Error</th>
                  <th className="px-6 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {notifications.map((n) => (
                  <tr key={n.id}>
                    <td className="px-6 py-3 font-medium">#{n.id}</td>
                    <td className="px-6 py-3">#{n.bookingId}</td>
                    <td className="px-6 py-3">{n.recipient}</td>
                    <td className="px-6 py-3">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          n.status === "SENT"
                            ? "bg-emerald-100 text-emerald-700"
                            : n.status === "FAILED"
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {n.status}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-xs text-red-600">{n.error || "—"}</td>
                    <td className="px-6 py-3 text-xs text-slate-500">
                      {formatIST(n.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
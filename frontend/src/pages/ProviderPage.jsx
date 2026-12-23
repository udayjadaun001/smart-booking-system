import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import { useAuth } from "../context/AuthContext";

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const STATUS_STYLES = {
  CONFIRMED: "bg-emerald-100 text-emerald-700",
  PENDING: "bg-amber-100 text-amber-700",
  CANCELLED: "bg-red-100 text-red-700",
  COMPLETED: "bg-slate-200 text-slate-700",
};

function formatIST(iso) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function ProviderPage() {
  const { user } = useAuth();
  const [services, setServices] = useState([]);
  const [availability, setAvailability] = useState([]);
  const [bookings, setBookings] = useState([]);

  const [svcForm, setSvcForm] = useState({
    name: "",
    description: "",
    durationMinutes: 30,
    price: 300,
  });
  const [availForm, setAvailForm] = useState({
    dayOfWeek: 1,
    startTime: "09:00",
    endTime: "17:00",
  });

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadData() {
    const [svcData, availData, bkgData] = await Promise.all([
      apiRequest(`/services?providerId=${user.id}`),
      apiRequest(`/availability/${user.id}`),
      apiRequest("/bookings"),
    ]);
    setServices(svcData);
    setAvailability(availData);
    setBookings(bkgData);
  }

  useEffect(() => {
    loadData().catch((err) => setError(err.message));
  }, [user.id]);

  async function handleAddService(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await apiRequest("/services", {
        method: "POST",
        body: JSON.stringify({
          name: svcForm.name,
          description: svcForm.description,
          durationMinutes: Number(svcForm.durationMinutes),
          price: Number(svcForm.price),
        }),
      });
      setSvcForm({ name: "", description: "", durationMinutes: 30, price: 300 });
      setMessage("Service added!");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteService(id) {
    setError("");
    setMessage("");
    try {
      await apiRequest(`/services/${id}`, { method: "DELETE" });
      setMessage("Service deactivated.");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddAvailability(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await apiRequest("/availability", {
        method: "POST",
        body: JSON.stringify({
          dayOfWeek: Number(availForm.dayOfWeek),
          startTime: availForm.startTime,
          endTime: availForm.endTime,
        }),
      });
      setMessage("Availability added!");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteAvailability(id) {
    setError("");
    setMessage("");
    try {
      await apiRequest(`/availability/${id}`, { method: "DELETE" });
      setMessage("Availability removed.");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCancelBooking(id) {
    setError("");
    setMessage("");
    try {
      await apiRequest(`/bookings/${id}/cancel`, { method: "PATCH" });
      setMessage(`Booking #${id} cancelled.`);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Provider Studio</h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage your services, working hours, and incoming appointments.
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Services card */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
          <h2 className="text-lg font-semibold text-slate-800">My Services</h2>
          <form onSubmit={handleAddService} className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Service name"
              value={svcForm.name}
              onChange={(e) => setSvcForm({ ...svcForm, name: e.target.value })}
              className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="text"
              placeholder="Short description"
              value={svcForm.description}
              onChange={(e) => setSvcForm({ ...svcForm, description: e.target.value })}
              className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="number"
              min={5}
              max={480}
              required
              placeholder="Duration (min)"
              value={svcForm.durationMinutes}
              onChange={(e) => setSvcForm({ ...svcForm, durationMinutes: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="number"
              min={0}
              step="0.01"
              required
              placeholder="Price (₹)"
              value={svcForm.price}
              onChange={(e) => setSvcForm({ ...svcForm, price: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <button
              type="submit"
              className="col-span-2 bg-indigo-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 cursor-pointer"
            >
              Add Service
            </button>
          </form>

          <ul className="divide-y divide-slate-100">
            {services.map((s) => (
              <li key={s.id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium text-slate-900">{s.name}</p>
                  <p className="text-xs text-slate-500">
                    {s.durationMinutes} min · ₹{s.price}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteService(s.id)}
                  className="text-xs text-red-600 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Availability card */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
          <h2 className="text-lg font-semibold text-slate-800">Working Hours</h2>
          <form onSubmit={handleAddAvailability} className="grid grid-cols-3 gap-3">
            <select
              value={availForm.dayOfWeek}
              onChange={(e) => setAvailForm({ ...availForm, dayOfWeek: e.target.value })}
              className="col-span-3 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              {DAYS.map((day, idx) => (
                <option key={day} value={idx}>
                  {day}
                </option>
              ))}
            </select>
            <input
              type="time"
              required
              value={availForm.startTime}
              onChange={(e) => setAvailForm({ ...availForm, startTime: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="time"
              required
              value={availForm.endTime}
              onChange={(e) => setAvailForm({ ...availForm, endTime: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <button
              type="submit"
              className="bg-indigo-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 cursor-pointer"
            >
              Add Slot
            </button>
          </form>

          <ul className="divide-y divide-slate-100">
            {availability.map((slot) => (
              <li key={slot.id} className="py-3 flex items-center justify-between text-sm">
                <span className="font-medium text-slate-800">
                  {DAYS[slot.dayOfWeek]} — {slot.startTime} to {slot.endTime}
                </span>
                <button
                  onClick={() => handleDeleteAvailability(slot.id)}
                  className="text-xs text-red-600 hover:underline cursor-pointer"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Provider bookings */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-800">Appointments</h2>
        </div>
        {bookings.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No appointments booked yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 uppercase">
                <tr>
                  <th className="px-6 py-3">ID</th>
                  <th className="px-6 py-3">Customer</th>
                  <th className="px-6 py-3">Service</th>
                  <th className="px-6 py-3">Date & Time (IST)</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-6 py-3 font-medium">#{b.id}</td>
                    <td className="px-6 py-3">
                      {b.customer.name}
                      <div className="text-xs text-slate-400">{b.customer.email}</div>
                    </td>
                    <td className="px-6 py-3">{b.service.name}</td>
                    <td className="px-6 py-3">{formatIST(b.startTime)}</td>
                    <td className="px-6 py-3">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          STATUS_STYLES[b.status] || "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right">
                      {(b.status === "CONFIRMED" || b.status === "PENDING") && (
                        <button
                          onClick={() => handleCancelBooking(b.id)}
                          className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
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
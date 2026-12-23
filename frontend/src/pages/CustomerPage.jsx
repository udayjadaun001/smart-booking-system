import { useEffect, useState } from "react";
import { apiRequest } from "../api";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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

export default function CustomerPage() {
  const [services, setServices] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [selectedService, setSelectedService] = useState(null);
  const [availability, setAvailability] = useState([]);

  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [notes, setNotes] = useState("");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function loadData() {
    const [svcData, bkgData] = await Promise.all([
      apiRequest("/services"),
      apiRequest("/bookings"),
    ]);
    setServices(svcData);
    setBookings(bkgData);
  }

  useEffect(() => {
    loadData().catch((err) => setError(err.message));
  }, []);

  async function handleSelectService(svc) {
    setSelectedService(svc);
    setError("");
    setMessage("");
    try {
      const slots = await apiRequest(`/availability/${svc.providerId}`);
      setAvailability(slots);
    } catch {
      setAvailability([]);
    }
  }

  async function handleBook(e) {
    e.preventDefault();
    if (!selectedService) return;
    setError("");
    setMessage("");
    setSubmitting(true);

    try {
      const data = await apiRequest("/bookings", {
        method: "POST",
        body: JSON.stringify({
          serviceId: selectedService.id,
          date,
          time,
          notes,
        }),
      });
      setMessage(data.message || "Booking confirmed!");
      setNotes("");
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(bookingId) {
    setError("");
    setMessage("");
    try {
      await apiRequest(`/bookings/${bookingId}/cancel`, { method: "PATCH" });
      setMessage(`Booking #${bookingId} cancelled.`);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Book an Appointment</h1>
        <p className="text-sm text-slate-500 mt-1">
          Choose a service, check the provider's working hours, and reserve your slot.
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Services list */}
        <div className="lg:col-span-2 space-y-3">
          <h2 className="text-lg font-semibold text-slate-800">Available Services</h2>
          {services.length === 0 ? (
            <div className="bg-white p-6 rounded-xl border border-slate-200 text-sm text-slate-500">
              No active services available yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {services.map((svc) => {
                const isSelected = selectedService?.id === svc.id;
                return (
                  <button
                    key={svc.id}
                    onClick={() => handleSelectService(svc)}
                    className={`text-left p-5 rounded-xl border transition cursor-pointer bg-white ${
                      isSelected
                        ? "border-indigo-600 ring-2 ring-indigo-100"
                        : "border-slate-200 hover:border-indigo-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-slate-900">{svc.name}</h3>
                      <span className="font-bold text-indigo-600">₹{svc.price}</span>
                    </div>
                    {svc.description && (
                      <p className="text-xs text-slate-500 mt-1">{svc.description}</p>
                    )}
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                      <span>Provider: {svc.provider.name}</span>
                      <span>{svc.durationMinutes} min</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Booking form */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 h-fit">
          <h2 className="text-lg font-semibold text-slate-800">Reserve Slot</h2>
          {!selectedService ? (
            <p className="text-sm text-slate-500 mt-2">
              Select a service on the left to see available hours and book.
            </p>
          ) : (
            <>
              <div className="mt-3 p-3 rounded-lg bg-slate-50 text-xs text-slate-600 space-y-1">
                <p className="font-semibold text-slate-800">
                  {selectedService.name} — ₹{selectedService.price} ({selectedService.durationMinutes} min)
                </p>
                <p className="font-medium text-slate-700 mt-1">Provider Working Hours:</p>
                {availability.length === 0 ? (
                  <p className="text-red-600">No working hours configured yet.</p>
                ) : (
                  <ul className="space-y-0.5">
                    {availability.map((slot) => (
                      <li key={slot.id}>
                        {DAYS[slot.dayOfWeek]}: {slot.startTime} – {slot.endTime}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <form onSubmit={handleBook} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Time (24h)</label>
                  <input
                    type="time"
                    required
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Notes (optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Any special request"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-indigo-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition cursor-pointer"
                >
                  {submitting ? "Booking..." : "Confirm Booking"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* My Bookings */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-800">My Bookings</h2>
        </div>
        {bookings.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">You have no bookings yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 uppercase">
                <tr>
                  <th className="px-6 py-3">ID</th>
                  <th className="px-6 py-3">Service</th>
                  <th className="px-6 py-3">Provider</th>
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
                      {b.service.name} <span className="text-slate-400">₹{b.service.price}</span>
                    </td>
                    <td className="px-6 py-3">{b.provider.name}</td>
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
                          onClick={() => handleCancel(b.id)}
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
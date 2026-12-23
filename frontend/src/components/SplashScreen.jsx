import { useEffect, useState } from "react";

export default function SplashScreen({ onDone }) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 1200);
    const doneTimer = setTimeout(() => onDone(), 1650);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [onDone]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-white via-indigo-50/70 to-slate-100 transition-opacity duration-500 ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Animated SmartBook Logo */}
      <div className="animate-sb-pop shadow-xl shadow-indigo-200/80 rounded-2xl">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 64 64"
          className="w-20 h-20"
        >
          <rect width="64" height="64" rx="16" fill="#4F46E5" />
          <rect x="14" y="20" width="36" height="30" rx="5" fill="#FFFFFF" />
          <rect x="14" y="20" width="36" height="10" rx="5" fill="#C7D2FE" />
          <rect x="22" y="13" width="5" height="12" rx="2.5" fill="#FFFFFF" />
          <rect x="37" y="13" width="5" height="12" rx="2.5" fill="#FFFFFF" />
          <path
            d="M25 38l5 5 10-10"
            fill="none"
            stroke="#4F46E5"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-sb-check"
          />
        </svg>
      </div>

      {/* Brand Wordmark */}
      <h1 className="animate-sb-rise mt-5 text-3xl font-bold tracking-tight text-slate-900">
        Smart<span className="text-indigo-600">Book</span>
      </h1>
      <p className="animate-sb-rise-delay mt-1 text-sm text-slate-500">
        Effortless appointment scheduling
      </p>

      {/* Progress Bar */}
      <div className="mt-7 w-40 h-1 rounded-full bg-indigo-100 overflow-hidden">
        <div className="h-full w-full bg-indigo-600 rounded-full animate-sb-progress" />
      </div>
    </div>
  );
}
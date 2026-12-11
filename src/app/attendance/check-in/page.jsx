"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, LocateFixed, QrCode } from "lucide-react";

function getDeviceId() {
  const key = "attendance-device-id";
  const current = window.localStorage.getItem(key);
  if (current) return current;
  const generated = window.crypto.randomUUID();
  window.localStorage.setItem(key, generated);
  return generated;
}

function AttendanceCheckInContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [location, setLocation] = useState(null);
  const [locationError, setLocationError] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!navigator.geolocation) {
      queueMicrotask(() =>
        setLocationError("This browser does not support location validation.")
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        setLocation({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracyMeters: coords.accuracy,
        }),
      () =>
        setLocationError(
          "Location access is required. Allow location access and retry."
        ),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  }, []);

  const submit = async () => {
    setIsSubmitting(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch(
        "/api/auth/payroll-attendance/attendance/scan",
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token,
            deviceId: getDeviceId(),
            ...location,
          }),
        }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to record attendance.");
      }
      setStatus(result.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 p-4 dark:bg-slate-950">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="grid h-12 w-12 place-items-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
          <QrCode size={24} aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
          Employee attendance
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Sign in, allow location access, and confirm your attendance. This
          company QR is stable, but your account and attendance policies are
          verified on every check-in.
        </p>
        {!token ? (
          <p className="mt-6 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
            This attendance link is incomplete.
          </p>
        ) : (
          <>
            <div className="mt-6 flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
              <LocateFixed size={18} aria-hidden="true" />
              {location
                ? "Location captured"
                : locationError || "Waiting for location..."}
            </div>
            {error ? (
              <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </p>
            ) : null}
            {status ? (
              <p className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                <CheckCircle2 size={18} aria-hidden="true" />
                {status}
              </p>
            ) : null}
            <button
              type="button"
              disabled={isSubmitting || !token}
              onClick={submit}
              className="mt-5 w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Recording..." : "Confirm attendance"}
            </button>
          </>
        )}
      </section>
    </main>
  );
}

export default function AttendanceCheckInPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-slate-100 dark:bg-slate-950" />}>
      <AttendanceCheckInContent />
    </Suspense>
  );
}

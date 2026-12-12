"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, LocateFixed, QrCode, ScanLine, ShieldCheck } from "lucide-react";
import Navbar from "@/components/Navbar";
import { usePublicTranslation } from "@/app/PublicLanguageContext";

function getDeviceId() {
  const key = "attendance-device-id";
  const current = window.localStorage.getItem(key);
  if (current) return current;
  const generated = window.crypto.randomUUID();
  window.localStorage.setItem(key, generated);
  return generated;
}

function getTokenFromScannedValue(value) {
  try {
    const scannedUrl = new URL(value);
    if (scannedUrl.pathname !== "/attendance/check-in") return "";
    return scannedUrl.searchParams.get("token") || "";
  } catch {
    return "";
  }
}

async function fetchEmployeeAttendanceStatus() {
  const response = await fetch(
    "/api/auth/payroll-attendance/attendance/scan",
    { credentials: "include", cache: "no-store" }
  );
  const result = await response.json();
  if (response.status === 401) return { loginRequired: true };
  if (!response.ok || !result.success) {
    throw new Error(result.error || "Failed to load attendance status.");
  }
  return { employee: result.data };
}

function AttendanceCheckInContent() {
  const searchParams = useSearchParams();
  const { t } = usePublicTranslation();
  const translateRef = useRef(t);
  const initialToken = searchParams.get("token") || "";
  const [token, setToken] = useState(initialToken);
  const [location, setLocation] = useState(null);
  const locationRef = useRef(location);
  const [locationError, setLocationError] = useState("");
  const [employee, setEmployee] = useState(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingEmployee, setIsLoadingEmployee] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [loginRequired, setLoginRequired] = useState(false);
  const videoRef = useRef(null);
  const scannerControlsRef = useRef(null);
  const scanRequestIdRef = useRef(0);
  const pendingTokenRef = useRef(initialToken);
  const hasScannedRef = useRef(false);

  useEffect(() => {
    translateRef.current = t;
  }, [t]);

  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  const loadEmployeeStatus = useCallback(async () => {
    try {
      const result = await fetchEmployeeAttendanceStatus();
      if (result.loginRequired) {
        setLoginRequired(true);
        setEmployee(null);
        return;
      }
      setLoginRequired(false);
      setEmployee(result.employee);
      setError("");
    } catch (requestError) {
      setError(
        translateRef.current(
          requestError.message || "Failed to load attendance status."
        )
      );
    } finally {
      setIsLoadingEmployee(false);
    }
  }, []);

  const submit = useCallback(
    async (attendanceToken) => {
      if (!attendanceToken) return;
      pendingTokenRef.current = attendanceToken;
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
              token: attendanceToken,
              deviceId: getDeviceId(),
              ...(locationRef.current || {}),
            }),
          }
        );
        const result = await response.json();
        if (response.status === 401) setLoginRequired(true);
        if (!response.ok || !result.success) {
          throw new Error(result.error || "Unable to record attendance.");
        }

        const { type, employeeCode, fullName, date } = result.data;
        setEmployee({
          employeeCode,
          fullName,
          date,
          nextAction: type === "check-in" ? "check-out" : "complete",
        });
        setStatus(
          type === "check-in"
            ? translateRef.current("Check-in recorded for {employeeCode}.", {
                employeeCode,
              })
            : translateRef.current("Check-out recorded for {employeeCode}.", {
                employeeCode,
              })
        );
        pendingTokenRef.current = "";
      } catch (requestError) {
        setError(
          translateRef.current(
            requestError.message || "Unable to record attendance."
          )
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    fetchEmployeeAttendanceStatus()
      .then((result) => {
        if (!active) return;
        if (result.loginRequired) {
          setLoginRequired(true);
          setEmployee(null);
          return;
        }
        setEmployee(result.employee);
        if (initialToken && result.employee.nextAction !== "complete") {
          pendingTokenRef.current = initialToken;
          void submit(initialToken);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(
            translateRef.current(
              requestError.message || "Failed to load attendance status."
            )
          );
        }
      })
      .finally(() => {
        if (active) setIsLoadingEmployee(false);
      });

    return () => {
      active = false;
    };
  }, [initialToken, submit]);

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

  const stopScanner = useCallback(() => {
    scanRequestIdRef.current += 1;
    scannerControlsRef.current?.stop();
    scannerControlsRef.current = null;
    const stream = videoRef.current?.srcObject;
    stream?.getTracks?.().forEach((track) => track.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => () => stopScanner(), [stopScanner]);

  useEffect(() => {
    function handleLoginComplete(event) {
      if (event.detail?.role !== "USER") return;
      setLoginRequired(false);
      void loadEmployeeStatus().then(() => {
        if (pendingTokenRef.current) void submit(pendingTokenRef.current);
      });
    }

    window.addEventListener("sharma:login-complete", handleLoginComplete);
    return () =>
      window.removeEventListener("sharma:login-complete", handleLoginComplete);
  }, [loadEmployeeStatus, submit]);

  const startCameraScan = async () => {
    setError("");
    setStatus("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(t("Camera scanning is not available in this browser."));
      return;
    }
    if (!window.isSecureContext) {
      setError(t("Camera scanning requires a secure HTTPS connection."));
      return;
    }

    const requestId = scanRequestIdRef.current + 1;
    scanRequestIdRef.current = requestId;
    setIsScanning(true);
    hasScannedRef.current = false;
    try {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      if (scanRequestIdRef.current !== requestId) return;
      const reader = new BrowserQRCodeReader();
      const video = videoRef.current;
      if (!video) throw new Error("Unable to start the camera preview.");

      const controls = await reader.decodeFromConstraints(
        {
          audio: false,
          video: { facingMode: { ideal: "environment" } },
        },
        video,
        (result, _decodeError, callbackControls) => {
          if (
            !result ||
            hasScannedRef.current ||
            scanRequestIdRef.current !== requestId
          ) return;
          hasScannedRef.current = true;
          scannerControlsRef.current = callbackControls;
          stopScanner();
          setIsScanning(false);

          const scannedToken = getTokenFromScannedValue(result.getText());
          if (!scannedToken) {
            setError(t("This QR code is not a Sharma Technologies attendance code."));
            return;
          }

          setToken(scannedToken);
          pendingTokenRef.current = scannedToken;
          void submit(scannedToken);
        }
      );
      if (scanRequestIdRef.current !== requestId) {
        controls.stop();
        return;
      }
      scannerControlsRef.current = controls;
    } catch (scanError) {
      if (scanRequestIdRef.current !== requestId) return;
      stopScanner();
      setIsScanning(false);
      const message =
        scanError.name === "NotAllowedError"
          ? "Allow camera access to scan the attendance QR."
          : scanError.name === "NotFoundError"
            ? "No camera was found on this device."
            : scanError.message || "Unable to access the camera.";
      setError(t(message));
    }
  };

  const requestLogin = () => {
    window.dispatchEvent(new Event("sharma:request-login"));
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950">
      <Navbar />
      <main className="grid min-h-screen place-items-center px-4 pb-8 pt-24">
        <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            <QrCode size={24} aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
            {t("Employee attendance")}
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {t("Sign in to be matched to your active employee profile, then scan the company QR. Attendance is recorded automatically as check-in or check-out.")}
          </p>

          {isLoadingEmployee ? (
            <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
              {t("Looking up your employee profile...")}
            </p>
          ) : employee ? (
            <div className="mt-5 flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
              <ShieldCheck size={19} aria-hidden="true" />
              <span>
                {t("Recognized employee")}: <strong>{employee.employeeCode}</strong>
                <span className="block text-xs opacity-80">{employee.fullName}</span>
              </span>
            </div>
          ) : loginRequired ? (
            <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              {t("Sign in with the account linked to your employee profile.")}
            </div>
          ) : null}

          <div className="mt-4 flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
            <LocateFixed size={18} aria-hidden="true" />
            {location
              ? t("Location captured")
              : t(locationError || "Waiting for location...")}
          </div>

          {!token ? (
            <div className="mt-4 space-y-3">
              {employee?.nextAction === "complete" ? (
                <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {t("Attendance is already complete for today.")}
                </p>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    muted
                    playsInline
                    className={`${isScanning ? "block" : "hidden"} aspect-square w-full rounded-xl bg-slate-950 object-cover`}
                  />
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      if (isScanning) {
                        stopScanner();
                        setIsScanning(false);
                      } else {
                        void startCameraScan();
                      }
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <ScanLine size={18} aria-hidden="true" />
                    {isScanning
                      ? t("Stop camera")
                      : t("Scan company QR with camera")}
                  </button>
                  {isScanning ? (
                    <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                      {t("Point your camera at the company QR code...")}
                    </p>
                  ) : null}
                </>
              )}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {employee?.nextAction === "complete" ? (
                <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {t("Attendance is already complete for today.")}
                </p>
              ) : (
                <p className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
                  {t("Next action")}:{" "}
                  {t(employee?.nextAction === "check-out" ? "Check out" : "Check in")}
                </p>
              )}
              <button
                type="button"
                disabled={
                  isSubmitting ||
                  !token ||
                  !employee ||
                  employee.nextAction === "complete"
                }
                onClick={() => void submit(token)}
                className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting
                  ? t("Recording attendance...")
                  : t("Confirm attendance")}
              </button>
            </div>
          )}

          {loginRequired ? (
            <button
              type="button"
              onClick={requestLogin}
              className="mt-3 w-full rounded-lg border border-indigo-200 px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-900 dark:text-indigo-300 dark:hover:bg-indigo-950/40"
            >
              {t("Sign in")}
            </button>
          ) : null}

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
        </section>
      </main>
    </div>
  );
}

export default function AttendanceCheckInPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-slate-100 dark:bg-slate-950" />}>
      <AttendanceCheckInContent />
    </Suspense>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import { Clock3, Download, QrCode, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import RichTextEditor from "@/app/dashboard/RichTextEditor";
import { getRichTextText } from "@/lib/richText";

const EMPTY_POLICY = {
  locationRequired: false,
  officeLatitude: "",
  officeLongitude: "",
  radiusMeters: 100,
  ipRestrictionEnabled: false,
  allowedIpRanges: "",
  requireKnownDevice: true,
  qrLifetimeSeconds: 30,
  timeZone: "UTC",
};

const GEOLOCATION_PERMISSION_DENIED = 1;
const GEOLOCATION_TIMEOUT = 3;

function policyToForm(policy) {
  return {
    locationRequired: policy.locationRequired,
    officeLatitude: policy.officeLatitude ?? "",
    officeLongitude: policy.officeLongitude ?? "",
    radiusMeters: policy.radiusMeters,
    ipRestrictionEnabled: policy.ipRestrictionEnabled,
    allowedIpRanges: (policy.allowedIpRanges || []).join("\n"),
    requireKnownDevice: policy.requireKnownDevice,
    qrLifetimeSeconds: policy.qrLifetimeSeconds,
    timeZone: policy.timeZone,
  };
}

export default function AttendanceQrPanel({ t }) {
  const [qrImage, setQrImage] = useState("");
  const [permanentPayload, setPermanentPayload] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [expiresAt, setExpiresAt] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [policy, setPolicy] = useState(EMPTY_POLICY);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isFetchingOfficeLocation, setIsFetchingOfficeLocation] = useState(false);
  const [locationAccuracy, setLocationAccuracy] = useState(null);

  const captureOfficeLocation = useCallback(
    async (disableLocationRequirementOnError = false) => {
      setIsFetchingOfficeLocation(true);
      setLocationAccuracy(null);
      if (disableLocationRequirementOnError) {
        setPolicy((current) => ({ ...current, locationRequired: true }));
      }

      try {
        const coordinates = await new Promise((resolve, reject) => {
          if (!navigator.geolocation) {
            reject(new Error("Geolocation is not supported by this browser."));
            return;
          }

          navigator.geolocation.getCurrentPosition(
            ({ coords }) =>
              resolve({
                latitude: coords.latitude,
                longitude: coords.longitude,
                accuracy: coords.accuracy,
              }),
            (error) => {
              const message =
                error.code === GEOLOCATION_PERMISSION_DENIED
                  ? "Location permission was denied."
                  : error.code === GEOLOCATION_TIMEOUT
                    ? "Location request timed out."
                    : "Unable to get your current location.";
              reject(new Error(message));
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
          );
        });

        setPolicy((current) => ({
          ...current,
          locationRequired: true,
          officeLatitude: String(coordinates.latitude),
          officeLongitude: String(coordinates.longitude),
        }));
        setLocationAccuracy(Math.round(coordinates.accuracy));
      } catch (error) {
        if (disableLocationRequirementOnError) {
          setPolicy((current) => ({ ...current, locationRequired: false }));
        }
        toast.error(t(error.message || "Unable to get your current location."));
      } finally {
        setIsFetchingOfficeLocation(false);
      }
    },
    [t]
  );

  const refreshQr = useCallback(async () => {
    try {
      const response = await fetch(
        "/api/auth/payroll-attendance/attendance/qr",
        { credentials: "include", cache: "no-store" }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to generate attendance QR.");
      }
      setQrImage(
        await QRCode.toDataURL(result.data.payload, {
          width: 320,
          margin: 2,
          errorCorrectionLevel: "M",
        })
      );
      setPermanentPayload(result.data.permanentPayload);
      setCompanyName(result.data.companyName);
      setExpiresAt(new Date(result.data.expiresAt));
    } catch (error) {
      toast.error(t(error.message || "Unable to generate attendance QR."));
    }
  }, [t]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/auth/payroll-attendance/attendance/qr", {
        credentials: "include",
        cache: "no-store",
      }).then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.error || "Unable to generate attendance QR.");
        }
        return result.data;
      }),
      fetch("/api/auth/payroll-attendance/attendance/policy", {
        credentials: "include",
        cache: "no-store",
      }).then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.error || "Unable to load attendance policy.");
        }
        return result.data;
      }),
    ])
      .then(async ([qr, savedPolicy]) => {
        if (!active) return;
        setQrImage(
          await QRCode.toDataURL(qr.payload, {
            width: 320,
            margin: 2,
            errorCorrectionLevel: "M",
          })
        );
        setPermanentPayload(qr.permanentPayload);
        setCompanyName(qr.companyName);
        setExpiresAt(new Date(qr.expiresAt));
        setPolicy(policyToForm(savedPolicy));
        if (
          savedPolicy.locationRequired &&
          (savedPolicy.officeLatitude == null ||
            savedPolicy.officeLongitude == null)
        ) {
          captureOfficeLocation();
        }
      })
      .catch((error) => {
        if (active) toast.error(t(error.message || "Unable to load attendance security."));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [captureOfficeLocation, t]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const remaining = expiresAt
        ? Math.max(0, Math.ceil((expiresAt.getTime() - Date.now()) / 1000))
        : 0;
      setSecondsLeft(remaining);
      if (expiresAt && remaining === 0) {
        setExpiresAt(null);
        refreshQr();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt, refreshQr]);

  const policyPayload = useMemo(
    () => ({
      locationRequired: policy.locationRequired,
      officeLatitude:
        policy.officeLatitude === "" ? null : Number(policy.officeLatitude),
      officeLongitude:
        policy.officeLongitude === "" ? null : Number(policy.officeLongitude),
      radiusMeters: Number(policy.radiusMeters),
      ipRestrictionEnabled: policy.ipRestrictionEnabled,
      allowedIpRanges: getRichTextText(policy.allowedIpRanges)
        .split(/[\n,\s]+/)
        .map((range) => range.trim())
        .filter(Boolean),
      requireKnownDevice: policy.requireKnownDevice,
      qrLifetimeSeconds: Number(policy.qrLifetimeSeconds),
      timeZone: policy.timeZone,
    }),
    [policy]
  );

  const savePolicy = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const response = await fetch(
        "/api/auth/payroll-attendance/attendance/policy",
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(policyPayload),
        }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to save attendance policy.");
      }
      setPolicy(policyToForm(result.data));
      toast.success(t("Attendance security policy saved."));
      await refreshQr();
    } catch (error) {
      toast.error(t(error.message || "Unable to save attendance policy."));
    } finally {
      setIsSaving(false);
    }
  };

  const downloadPermanentQr = async () => {
    setIsDownloading(true);
    try {
      const image = await QRCode.toDataURL(permanentPayload, {
        width: 1024,
        margin: 4,
        errorCorrectionLevel: "H",
      });
      const companySlug =
        companyName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "company";
      const link = document.createElement("a");
      link.href = image;
      link.download = `${companySlug}-attendance-qr.png`;
      document.body.append(link);
      link.click();
      link.remove();
      toast.success(t("Company attendance QR downloaded."));
    } catch (error) {
      toast.error(t(error.message || "Unable to download attendance QR."));
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <section className="grid gap-5 lg:grid-cols-[minmax(280px,0.7fr)_minmax(0,1.3fr)]">
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <QrCode size={18} className="text-indigo-600" aria-hidden="true" />
          <h2 className="font-semibold text-slate-900 dark:text-white">
            {t("Live attendance QR")}
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {t("Display this QR at the attendance point. It rotates automatically.")}
        </p>
        <div className="mt-4 grid place-items-center rounded-xl bg-slate-50 p-4 dark:bg-slate-950">
          {isLoading ? (
            <div className="h-64 w-64 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
          ) : qrImage ? (
            <Image
              src={qrImage}
              alt={t("Rotating attendance QR code")}
              width={256}
              height={256}
              unoptimized
              className="h-64 w-64"
            />
          ) : null}
        </div>
        <div className="mt-3 flex items-center justify-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
          <Clock3 size={15} aria-hidden="true" />
          {t("Refreshes in")} {secondsLeft}s
        </div>
        <p className="mt-3 text-center text-sm font-medium text-slate-700 dark:text-slate-200">
          {companyName}
        </p>
        <button
          type="button"
          onClick={downloadPermanentQr}
          disabled={isLoading || !permanentPayload || isDownloading}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300 dark:hover:bg-indigo-950"
        >
          <Download size={16} aria-hidden="true" />
          {isDownloading
            ? t("Preparing download...")
            : t("Download permanent company QR")}
        </button>
        <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
          {t("This company QR does not expire. Employees must sign in, and attendance security policies still apply.")}
        </p>
      </div>

      <form
        onSubmit={savePolicy}
        className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center gap-2">
          <ShieldCheck size={18} className="text-indigo-600" aria-hidden="true" />
          <h2 className="font-semibold text-slate-900 dark:text-white">
            {t("Attendance security policy")}
          </h2>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={policy.locationRequired}
              disabled={isLoading || isFetchingOfficeLocation}
              onChange={(event) => {
                if (event.target.checked) {
                  captureOfficeLocation(true);
                } else {
                  setLocationAccuracy(null);
                  setPolicy((current) => ({
                    ...current,
                    locationRequired: false,
                  }));
                }
              }}
            />
            {t("Require office location")}
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={policy.requireKnownDevice}
              onChange={(event) =>
                setPolicy((current) => ({
                  ...current,
                  requireKnownDevice: event.target.checked,
                }))
              }
            />
            {t("Enroll and require known device")}
          </label>
          {isFetchingOfficeLocation ? (
            <p className="text-sm text-indigo-600 dark:text-indigo-300 sm:col-span-2">
              {t("Fetching current office location...")}
            </p>
          ) : locationAccuracy !== null ? (
            <p className="text-sm text-emerald-700 dark:text-emerald-300 sm:col-span-2">
              {t("Office location captured (±{accuracy} m accuracy).", {
                accuracy: locationAccuracy,
              })}
            </p>
          ) : null}
          <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
            {t("Office latitude")}
            <input
              type="number"
              step="any"
              disabled={isFetchingOfficeLocation}
              value={policy.officeLatitude}
              onChange={(event) => {
                setLocationAccuracy(null);
                setPolicy((current) => ({
                  ...current,
                  officeLatitude: event.target.value,
                }));
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
            {t("Office longitude")}
            <input
              type="number"
              step="any"
              disabled={isFetchingOfficeLocation}
              value={policy.officeLongitude}
              onChange={(event) => {
                setLocationAccuracy(null);
                setPolicy((current) => ({
                  ...current,
                  officeLongitude: event.target.value,
                }));
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
            {t("Allowed radius (meters)")}
            <input
              type="number"
              min="1"
              max="100000"
              value={policy.radiusMeters}
              onChange={(event) =>
                setPolicy((current) => ({
                  ...current,
                  radiusMeters: event.target.value,
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
            {t("QR lifetime (seconds)")}
            <input
              type="number"
              min="10"
              max="300"
              value={policy.qrLifetimeSeconds}
              onChange={(event) =>
                setPolicy((current) => ({
                  ...current,
                  qrLifetimeSeconds: event.target.value,
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={policy.ipRestrictionEnabled}
              onChange={(event) =>
                setPolicy((current) => ({
                  ...current,
                  ipRestrictionEnabled: event.target.checked,
                }))
              }
            />
            {t("Restrict by IP address")}
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
            {t("Attendance time zone")}
            <select
              value={policy.timeZone}
              onChange={(event) =>
                setPolicy((current) => ({
                  ...current,
                  timeZone: event.target.value,
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="UTC">UTC</option>
              <option value="America/New_York">America/New_York</option>
              <option value="Etc/UTC">Etc/UTC</option>
              <option value="Asia/Kolkata">Asia/Kolkata</option>
              <option value="Asia/Kathmandu">Asia/Kathmandu</option>
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300 sm:col-span-2">
            {t("Allowed IPs or CIDR ranges")}
            <RichTextEditor
              id="attendance-allowed-ip-ranges"
              value={policy.allowedIpRanges}
              ariaLabel={t("Allowed IPs or CIDR ranges")}
              onChange={(allowedIpRanges) =>
                setPolicy((current) => ({
                  ...current,
                  allowedIpRanges,
                }))
              }
              maxLength={2000}
              t={t}
              compact
              placeholder="203.0.113.10&#10;203.0.113.0/24"
            />
          </label>
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={isSaving || isFetchingOfficeLocation}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {isFetchingOfficeLocation
              ? t("Fetching location...")
              : isSaving
                ? t("Saving...")
                : t("Save security policy")}
          </button>
        </div>
      </form>
    </section>
  );
}

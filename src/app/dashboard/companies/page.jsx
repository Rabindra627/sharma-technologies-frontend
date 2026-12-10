"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  ArrowUpDown,
  Building2,
  Bold,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Italic,
  ImagePlus,
  List,
  ListOrdered,
  AlignCenter,
  AlignLeft,
  AlignRight,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Underline,
  Users,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  useDashboardAccess,
  useDashboardTranslation,
} from "@/app/dashboard/DashboardSettingsContext";

const EMPTY_FORM = {
  name: "",
  registrationNumber: "",
  taxId: "",
  email: "",
  phone: "",
  website: "",
  address: "",
  city: "",
  country: "",
  industry: "",
  size: "",
  description: "",
  bannerUrl: "",
  logoUrl: "",
  active: true,
  ownerUserId: "",
};

const COUNTRY_OPTIONS = [
  "Afghanistan",
  "Australia",
  "Bangladesh",
  "Bhutan",
  "Brazil",
  "Canada",
  "China",
  "France",
  "Germany",
  "India",
  "Indonesia",
  "Japan",
  "Malaysia",
  "Nepal",
  "Netherlands",
  "New Zealand",
  "Pakistan",
  "Philippines",
  "Singapore",
  "South Africa",
  "South Korea",
  "Sri Lanka",
  "Thailand",
  "United Arab Emirates",
  "United Kingdom",
  "United States",
];

const GEOLOCATION_PERMISSION_DENIED = 1;
const GEOLOCATION_TIMEOUT = 3;

const EDITOR_TOOLS = [
  { command: "bold", label: "Bold", Icon: Bold },
  { command: "italic", label: "Italic", Icon: Italic },
  { command: "underline", label: "Underline", Icon: Underline },
  { command: "insertUnorderedList", label: "Bulleted list", Icon: List },
  { command: "insertOrderedList", label: "Numbered list", Icon: ListOrdered },
  { command: "justifyLeft", label: "Align left", Icon: AlignLeft },
  { command: "justifyCenter", label: "Align center", Icon: AlignCenter },
  { command: "justifyRight", label: "Align right", Icon: AlignRight },
];

function CompanyDescriptionEditor({ value, onChange, t }) {
  const editorRef = useRef(null);

  useEffect(() => {
    if (
      editorRef.current &&
      editorRef.current.innerHTML !== (value || "")
    ) {
      editorRef.current.innerHTML = value || "";
    }
  }, [value]);

  const runCommand = (command) => {
    editorRef.current?.focus();
    document.execCommand(command, false);
    onChange(editorRef.current?.innerHTML || "");
  };

  const handlePaste = (event) => {
    event.preventDefault();
    const text = event.clipboardData.getData("text/plain");
    document.execCommand("insertText", false, text);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950">
      <div className="flex flex-wrap gap-1 border-b border-slate-200 p-1.5 dark:border-slate-700">
        {EDITOR_TOOLS.map(({ command, label, Icon }) => (
          <button
            key={command}
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand(command)}
            title={t(label)}
            aria-label={t(label)}
            className="rounded-lg p-2 text-slate-500 transition-colors duration-200 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 dark:text-slate-400 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
          >
            <Icon size={15} />
          </button>
        ))}
      </div>
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={t("Company description")}
        onInput={(event) => onChange(event.currentTarget.innerHTML)}
        onPaste={handlePaste}
        className="min-h-28 max-h-52 overflow-y-auto px-3 py-2.5 text-sm outline-none [&_p]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
      />
    </div>
  );
}

async function readJson(response, fallback) {
  const result = await response.json();
  if (!response.ok || result.success === false) {
    throw new Error(result.error || fallback);
  }
  return result;
}

async function requestCompanies() {
  const response = await fetch("/api/auth/companies", {
    cache: "no-store",
    credentials: "include",
  });
  const result = await readJson(response, "Unable to load companies.");
  return result;
}

export default function CompaniesPage() {
  const { isAdmin } = useDashboardAccess();
  const { t } = useDashboardTranslation();
  const [companies, setCompanies] = useState([]);
  const [analytics, setAnalytics] = useState({
    totalCompanies: 0,
    activeCompanies: 0,
    inactiveCompanies: 0,
  });
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [countryFilter, setCountryFilter] = useState("all");
  const [industryFilter, setIndustryFilter] = useState("all");
  const [activeMetric, setActiveMetric] = useState("all");
  const [sortField, setSortField] = useState("name");
  const [sortDirection, setSortDirection] = useState("asc");
  const [page, setPage] = useState(1);
  const pageSize = 8;
  const [currentLocations, setCurrentLocations] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [confirmationCompany, setConfirmationCompany] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [bannerFile, setBannerFile] = useState(null);
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState("");
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState("");

  const requestCurrentLocation = (companyId) => {
    const key = String(companyId);
    setCurrentLocations((current) => ({
      ...current,
      [key]: { status: "loading" },
    }));

    if (!navigator.geolocation) {
      setCurrentLocations((current) => ({
        ...current,
        [key]: {
          status: "error",
          message: "Geolocation is not supported by this browser.",
        },
      }));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCurrentLocations((current) => ({
          ...current,
          [key]: {
            status: "success",
            latitude: coords.latitude,
            longitude: coords.longitude,
            accuracy: Math.round(coords.accuracy),
          },
        }));
      },
      (error) => {
        const message =
          error.code === GEOLOCATION_PERMISSION_DENIED
            ? "Location permission was denied."
            : error.code === GEOLOCATION_TIMEOUT
              ? "Location request timed out."
              : "Unable to get your current location.";
        setCurrentLocations((current) => ({
          ...current,
          [key]: { status: "error", message },
        }));
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15_000 }
    );
  };

  const loadCompanies = useCallback(async () => {
    const result = await requestCompanies();
    setCompanies(result.data);
    setAnalytics(result.analytics);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      requestCompanies(),
      isAdmin
        ? fetch("/api/auth/users", {
            cache: "no-store",
            credentials: "include",
          }).then((response) => response.json())
        : Promise.resolve([]),
    ])
      .then(([companyResult, userResult]) => {
        if (!active) return;
        setCompanies(companyResult.data);
        setAnalytics(companyResult.analytics);
        setUsers(Array.isArray(userResult) ? userResult : []);
      })
      .catch((error) => {
        if (active) toast.error(t(error.message || "Unable to load companies."));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, t]);

  useEffect(() => {
    return () => {
      if (bannerPreviewUrl) URL.revokeObjectURL(bannerPreviewUrl);
      if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
    };
  }, [bannerPreviewUrl, logoPreviewUrl]);

  useEffect(() => {
    if (!confirmationCompany) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setConfirmationCompany(null);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [confirmationCompany]);

  const countryOptions = useMemo(
    () =>
      [...new Set(companies.map((company) => company.country).filter(Boolean))]
        .sort((left, right) => left.localeCompare(right)),
    [companies]
  );
  const industryOptions = useMemo(
    () =>
      [...new Set(companies.map((company) => company.industry).filter(Boolean))]
        .sort((left, right) => left.localeCompare(right)),
    [companies]
  );

  const filteredCompanies = useMemo(() => {
    const query = search.trim().toLowerCase();
    return companies.filter((company) => {
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" ? company.active !== false : company.active === false);
      const matchesMetric =
        activeMetric === "all" ||
        (activeMetric === "active"
          ? company.active !== false
          : company.active === false);
      const matchesCountry =
        countryFilter === "all" || company.country === countryFilter;
      const matchesIndustry =
        industryFilter === "all" || company.industry === industryFilter;
      const matchesSearch =
        !query ||
        [
          company.name,
          company.registrationNumber,
          company.taxId,
          company.email,
          company.city,
          company.country,
          company.industry,
        ].some((value) => String(value || "").toLowerCase().includes(query));
      return (
        matchesStatus &&
        matchesMetric &&
        matchesCountry &&
        matchesIndustry &&
        matchesSearch
      );
    });
  }, [
    activeMetric,
    companies,
    countryFilter,
    industryFilter,
    search,
    statusFilter,
  ]);

  const visibleCompanies = useMemo(
    () =>
      [...filteredCompanies].sort((left, right) => {
        const getSortValue = (company) =>
          sortField === "ownerUserId"
            ? company.ownerUserId?.name || ""
            : sortField === "active"
              ? company.active === false
                ? "inactive"
                : "active"
              : company[sortField] || "";
        const leftValue = String(getSortValue(left)).toLowerCase();
        const rightValue = String(getSortValue(right)).toLowerCase();
        if (leftValue === rightValue) return 0;
        return sortDirection === "asc"
          ? leftValue.localeCompare(rightValue)
          : rightValue.localeCompare(leftValue);
      }),
    [filteredCompanies, sortDirection, sortField]
  );

  const totalPages = Math.max(1, Math.ceil(visibleCompanies.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedCompanies = visibleCompanies.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const selectMetric = (metric) => {
    setActiveMetric((current) => (current === metric ? "all" : metric));
    setPage(1);
  };

  const sortBy = (field) => {
    if (sortField === field) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortField(field);
    setSortDirection("asc");
    setPage(1);
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setCountryFilter("all");
    setIndustryFilter("all");
    setActiveMetric("all");
    setPage(1);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setBannerFile(null);
    setBannerPreviewUrl("");
    setLogoFile(null);
    setLogoPreviewUrl("");
    setFormOpen(true);
  };

  const openEdit = (company) => {
    setEditingId(company._id);
    setForm({
      name: company.name || "",
      registrationNumber: company.registrationNumber || "",
      taxId: company.taxId || "",
      email: company.email || "",
      phone: company.phone || "",
      website: company.website || "",
      address: company.address || "",
      city: company.city || "",
      country: company.country || "",
      industry: company.industry || "",
      size: company.size || "",
      description: company.description || "",
      bannerUrl: company.bannerUrl || "",
      logoUrl: company.logoUrl || "",
      active: company.active !== false,
      ownerUserId: String(company.ownerUserId?._id || company.ownerUserId || ""),
    });
    setBannerFile(null);
    setBannerPreviewUrl("");
    setLogoFile(null);
    setLogoPreviewUrl("");
    setFormOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const response = await fetch(
        editingId
          ? `/api/auth/companies/${encodeURIComponent(editingId)}`
          : "/api/auth/companies",
        {
          method: editingId ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );
      const result = await readJson(response, "Unable to save company.");
      const companyId = editingId || result.data?._id;
      if (companyId && bannerFile) {
        const bannerData = new FormData();
        bannerData.append("banner", bannerFile);
        const bannerResponse = await fetch(
          `/api/auth/companies/${encodeURIComponent(companyId)}/banner`,
          {
            method: "POST",
            credentials: "include",
            body: bannerData,
          }
        );
        const bannerResult = await readJson(
          bannerResponse,
          "Unable to update company banner."
        );
        if (!bannerResult.success) throw new Error("Unable to update company banner.");
      }
      if (companyId && logoFile) {
        const logoData = new FormData();
        logoData.append("logo", logoFile);
        const logoResponse = await fetch(
          `/api/auth/companies/${encodeURIComponent(companyId)}/logo`,
          {
            method: "POST",
            credentials: "include",
            body: logoData,
          }
        );
        const logoResult = await readJson(
          logoResponse,
          "Unable to update company logo."
        );
        if (!logoResult.success) throw new Error("Unable to update company logo.");
      }
      toast.success(t(result.message));
      setFormOpen(false);
      await loadCompanies();
    } catch (error) {
      toast.error(t(error.message || "Unable to save company."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleBannerChange = (event) => {
    const file = event.currentTarget.files?.[0] || null;
    setBannerFile(file);
    setBannerPreviewUrl(file ? URL.createObjectURL(file) : "");
  };

  const handleLogoChange = (event) => {
    const file = event.currentTarget.files?.[0] || null;
    setLogoFile(file);
    setLogoPreviewUrl(file ? URL.createObjectURL(file) : "");
  };

  const removeBanner = async () => {
    if (!editingId) {
      setBannerFile(null);
      setBannerPreviewUrl("");
      setForm((current) => ({ ...current, bannerUrl: "" }));
      return;
    }
    try {
      const response = await fetch(
        `/api/auth/companies/${encodeURIComponent(editingId)}/banner`,
        { method: "DELETE", credentials: "include" }
      );
      await readJson(response, "Unable to remove company banner.");
      setBannerFile(null);
      setBannerPreviewUrl("");
      setForm((current) => ({ ...current, bannerUrl: "" }));
      toast.success(t("Company banner removed."));
    } catch (error) {
      toast.error(t(error.message || "Unable to remove company banner."));
    }
  };

  const removeLogo = async () => {
    if (!editingId) {
      setLogoFile(null);
      setLogoPreviewUrl("");
      setForm((current) => ({ ...current, logoUrl: "" }));
      return;
    }
    try {
      const response = await fetch(
        `/api/auth/companies/${encodeURIComponent(editingId)}/logo`,
        { method: "DELETE", credentials: "include" }
      );
      await readJson(response, "Unable to remove company logo.");
      setLogoFile(null);
      setLogoPreviewUrl("");
      setForm((current) => ({ ...current, logoUrl: "" }));
      toast.success(t("Company logo removed."));
    } catch (error) {
      toast.error(t(error.message || "Unable to remove company logo."));
    }
  };

  const toggleStatus = async (company) => {
    try {
      const response = await fetch(
        `/api/auth/companies/${encodeURIComponent(company._id)}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ active: company.active === false }),
        }
      );
      const result = await readJson(response, "Unable to update company status.");
      setCompanies((current) =>
        current.map((item) => (item._id === company._id ? result.data : item))
      );
      toast.success(
        t(company.active === false ? "Company activated." : "Company deactivated.")
      );
    } catch (error) {
      toast.error(t(error.message || "Unable to update company status."));
    }
  };

  const deleteCompany = async (company) => {
    try {
      const response = await fetch(
        `/api/auth/companies/${encodeURIComponent(company._id)}`,
        { method: "DELETE", credentials: "include" }
      );
      const result = await readJson(response, "Unable to delete company.");
      setCompanies((current) =>
        current.filter((item) => item._id !== company._id)
      );
      setConfirmationCompany(null);
      toast.success(t(result.message));
    } catch (error) {
      toast.error(t(error.message || "Unable to delete company."));
    }
  };

  const refresh = async () => {
    setIsRefreshing(true);
    try {
      await loadCompanies();
      toast.success(t("Company directory refreshed."));
    } catch (error) {
      toast.error(t(error.message || "Unable to refresh companies."));
    } finally {
      setIsRefreshing(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950";
  const secondaryButtonClass =
    "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-700 dark:hover:bg-blue-950/50 dark:hover:text-blue-300";
  const primaryButtonClass =
    "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-blue-600/30 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30 active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-500 dark:text-white dark:shadow-blue-950/40 dark:hover:bg-blue-400";
  const iconButtonClass =
    "inline-flex items-center justify-center rounded-lg p-2 text-slate-500 transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 active:translate-y-0 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100";

  return (
    <MotionConfig reducedMotion="user">
      <motion.main
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6 p-4 sm:p-6 lg:p-8"
      >
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
              {t("Organization Directory")}
            </p>
            <h1 className="text-2xl font-bold tracking-tight">{t("Company Management")}</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {t("Manage company profiles, ownership, registration details, and status.")}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={refresh}
              disabled={isRefreshing}
              className={secondaryButtonClass}
            >
              <RefreshCw className={isRefreshing ? "animate-spin" : ""} size={16} />
              {t("Refresh")}
            </button>
            {isAdmin && (
              <button
                onClick={openCreate}
                className={primaryButtonClass}
              >
                <Plus size={16} />
                {t("Add company")}
              </button>
            )}
          </div>
        </header>

        <section className="grid gap-3 sm:grid-cols-3">
          {[
            ["all", t("Total companies"), analytics.totalCompanies, Building2, "blue"],
            ["active", t("Active companies"), analytics.activeCompanies, CheckCircle2, "emerald"],
            ["inactive", t("Inactive companies"), analytics.inactiveCompanies, Users, "slate"],
          ].map(([metric, label, value, Icon, color]) => {
            const selected = activeMetric === metric;
            return (
              <motion.button
                key={metric}
                type="button"
                onClick={() => selectMetric(metric)}
                whileHover={{ y: -4, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                transition={{ type: "spring", stiffness: 320, damping: 22 }}
                className={`group relative overflow-hidden rounded-2xl border p-4 text-left shadow-sm transition-colors duration-300 ${
                  selected
                    ? "border-blue-300 bg-blue-50/70 ring-4 ring-blue-500/10 dark:border-blue-700 dark:bg-blue-950/30"
                    : "border-slate-200 bg-white hover:border-blue-200 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-900"
                }`}
              >
                <span className={`absolute -right-8 -top-10 h-24 w-24 rounded-full blur-2xl transition-opacity duration-300 ${
                  selected ? "opacity-30" : "opacity-0 group-hover:opacity-20"
                } ${color === "emerald" ? "bg-emerald-400" : color === "slate" ? "bg-slate-400" : "bg-blue-400"}`} />
                <div className="relative flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
                  <span className={`rounded-xl p-2 transition-transform duration-300 group-hover:rotate-3 group-hover:scale-110 ${
                    color === "emerald"
                      ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50"
                      : color === "slate"
                        ? "bg-slate-100 text-slate-600 dark:bg-slate-800"
                        : "bg-blue-50 text-blue-600 dark:bg-blue-950/50"
                  }`}>
                    <Icon size={18} />
                  </span>
                </div>
                <p className="relative mt-2 text-2xl font-bold">{value}</p>
                <p className="relative mt-1 text-[11px] text-slate-400">
                  {selected ? t("Showing in table") : t("Click to filter")}
                </p>
              </motion.button>
            );
          })}
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="grid gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_180px_180px_180px_auto]">
            <label className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder={t("Search companies...")}
                className={`${inputClass} pl-9`}
              />
            </label>
            <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} className={inputClass} aria-label={t("Filter by status")}>
              <option value="all">{t("All statuses")}</option>
              <option value="active">{t("Active")}</option>
              <option value="inactive">{t("Inactive")}</option>
            </select>
            <select value={countryFilter} onChange={(event) => { setCountryFilter(event.target.value); setPage(1); }} className={inputClass} aria-label={t("Filter by country")}>
              <option value="all">{t("All countries")}</option>
              {countryOptions.map((country) => <option key={country} value={country}>{country}</option>)}
            </select>
            <select value={industryFilter} onChange={(event) => { setIndustryFilter(event.target.value); setPage(1); }} className={inputClass} aria-label={t("Filter by industry")}>
              <option value="all">{t("All industries")}</option>
              {industryOptions.map((industry) => <option key={industry} value={industry}>{industry}</option>)}
            </select>
            <button type="button" onClick={clearFilters} className={secondaryButtonClass}>
              {t("Clear filters")}
            </button>
          </div>

          {isLoading ? (
            <div className="p-10 text-center text-sm text-slate-500">{t("Loading companies...")}</div>
          ) : visibleCompanies.length === 0 ? (
            <div className="p-10 text-center">
              <Building2 className="mx-auto mb-3 text-slate-300" size={32} />
              <p className="font-semibold">{t("No companies found")}</p>
              <p className="mt-1 text-sm text-slate-500">{t("Add a company or adjust your filters.")}</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-slate-950/50 dark:text-slate-400">
                    <tr>
                      {[
                        ["name", "Company"],
                        ["country", "Country"],
                        ["industry", "Industry"],
                        ["ownerUserId", "Owner"],
                        ["active", "Status"],
                      ].map(([field, label]) => (
                        <th key={field} className="px-4 py-3 font-semibold">
                          <button type="button" onClick={() => sortBy(field)} className="inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 transition-colors hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 dark:hover:bg-blue-950/40 dark:hover:text-blue-300">
                            {t(label)}
                            <ArrowUpDown size={12} />
                          </button>
                        </th>
                      ))}
                      <th className="px-4 py-3 text-right font-semibold">{t("Actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {paginatedCompanies.map((company, index) => {
                      const location = currentLocations[company._id];
                      const locationPanelId = `company-location-${company._id}`;

                      return (
                      <motion.tr
                        key={company._id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(index * 0.035, 0.25) }}
                        className="group transition-colors duration-200 hover:bg-blue-50/60 dark:hover:bg-blue-950/20"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {company.logoUrl ? (
                              <div
                                role="img"
                                aria-label={`${company.name} ${t("logo")}`}
                                className="h-10 w-10 shrink-0 rounded-lg bg-contain bg-center bg-no-repeat"
                                style={{ backgroundImage: `url("${company.logoUrl}")` }}
                              />
                            ) : (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50"><Building2 size={18} /></div>
                            )}
                            <div className="min-w-0">
                              <p className="max-w-[240px] truncate font-semibold text-slate-900 dark:text-slate-100">{company.name}</p>
                              <p className="truncate text-xs text-slate-500">{company.email || company.website || t("No contact details")}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {company.country ? (
                            <div>
                              <span className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => requestCurrentLocation(company._id)}
                                  disabled={location?.status === "loading"}
                                  aria-label={t("Get current location for {company}", {
                                    company: company.name,
                                  })}
                                  aria-controls={location ? locationPanelId : undefined}
                                  aria-expanded={Boolean(location)}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-wait disabled:opacity-60 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
                                >
                                  <MapPin size={13} aria-hidden="true" />
                                </button>
                                {company.country}
                              </span>
                              {location && (
                                <p
                                  id={locationPanelId}
                                  role={location.status === "error" ? "alert" : "status"}
                                  className="mt-1 max-w-[220px] text-[11px] leading-relaxed text-slate-500 dark:text-slate-400"
                                >
                                  {location.status === "loading"
                                    ? t("Getting current location...")
                                    : location.status === "error"
                                      ? t(location.message)
                                      : t(
                                          "Current location: {latitude}, {longitude} (±{accuracy} m accuracy)",
                                          {
                                            latitude: location.latitude.toFixed(5),
                                            longitude: location.longitude.toFixed(5),
                                            accuracy: location.accuracy,
                                          }
                                        )}
                                </p>
                              )}
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{company.industry || "—"}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{company.ownerUserId?.name || "—"}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${company.active === false ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"}`}>
                            {t(company.active === false ? "Inactive" : "Active")}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {isAdmin ? (
                            <div className="flex justify-end gap-1 opacity-70 transition-opacity group-hover:opacity-100">
                              <button onClick={() => toggleStatus(company)} className={`${secondaryButtonClass} px-2 py-1.5 text-xs shadow-none`}>
                                {t(company.active === false ? "Activate" : "Deactivate")}
                              </button>
                              <button onClick={() => openEdit(company)} className={`${iconButtonClass} text-blue-600 dark:text-blue-400`} title={t("Edit company")}><Pencil size={15} /></button>
                              <button onClick={() => setConfirmationCompany(company)} className={`${iconButtonClass} text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/40 dark:hover:text-red-300`} title={t("Delete company")}><Trash2 size={15} /></button>
                            </div>
                          ) : (
                            <span className="block text-right text-xs text-slate-400">{t("View only")}</span>
                          )}
                        </td>
                      </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500 dark:border-slate-800">
                <p>{t("Showing {start} to {end} of {total} companies", {
                  start: visibleCompanies.length ? (safePage - 1) * pageSize + 1 : 0,
                  end: Math.min(safePage * pageSize, visibleCompanies.length),
                  total: visibleCompanies.length,
                })}</p>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={safePage <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className={`${iconButtonClass} border border-slate-200 dark:border-slate-700`} aria-label={t("Previous page")}><ChevronLeft size={15} /></button>
                  <span>{t("Page")} {safePage} {t("of")} {totalPages}</span>
                  <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} className={`${iconButtonClass} border border-slate-200 dark:border-slate-700`} aria-label={t("Next page")}><ChevronRight size={15} /></button>
                </div>
              </div>
            </>
          )}
        </section>

        <AnimatePresence>
          {confirmationCompany && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  setConfirmationCompany(null);
                }
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ type: "spring", stiffness: 340, damping: 26 }}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="delete-company-title"
                aria-describedby="delete-company-description"
                className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600 ring-4 ring-red-50 dark:bg-red-950/50 dark:text-red-400 dark:ring-red-950/30">
                      <ShieldAlert size={24} aria-hidden="true" />
                    </div>
                    <div>
                      <h2 id="delete-company-title" className="text-lg font-bold text-slate-900 dark:text-white">
                        {t("Delete company?")}
                      </h2>
                      <p id="delete-company-description" className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                        {t("This action permanently deletes")}{" "}
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {confirmationCompany.name}
                        </span>
                        . {t("This cannot be undone.")}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50/80 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/40">
                  <button
                    type="button"
                    onClick={() => setConfirmationCompany(null)}
                    className={secondaryButtonClass}
                  >
                    {t("Cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCompany(confirmationCompany)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-red-600/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-red-700 hover:shadow-red-600/30 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-500/30 active:translate-y-0 active:scale-[0.98] dark:bg-red-500 dark:hover:bg-red-400"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                    {t("Delete company")}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {formOpen && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
              <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} className="max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
                <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-5 py-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
                  <div>
                    <h2 className="font-semibold">{t(editingId ? "Edit company" : "Add company")}</h2>
                    <p className="text-xs text-slate-500">{t("Company profile details")}</p>
                  </div>
                  <button onClick={() => setFormOpen(false)} className={iconButtonClass} aria-label={t("Close")}>
                    <X size={18} />
                  </button>
                </div>
                <form onSubmit={handleSubmit} className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="sm:col-span-2 lg:col-span-3">
                    <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
                      <div>
                        <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {t("Company logo")}
                        </span>
                        <div className="relative flex h-28 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-950">
                          {logoPreviewUrl || form.logoUrl ? (
                            <div
                              role="img"
                              aria-label={t("Company logo preview")}
                              className="h-20 w-20 rounded-xl bg-contain bg-center bg-no-repeat"
                              style={{
                                backgroundImage: `url("${logoPreviewUrl || form.logoUrl}")`,
                              }}
                            />
                          ) : (
                            <div className="text-center text-slate-400">
                              <Building2 size={28} className="mx-auto" />
                              <p className="mt-1 text-[11px]">{t("No logo")}</p>
                            </div>
                          )}
                          <label className="absolute bottom-2 right-2 cursor-pointer rounded-lg border border-slate-200 bg-white/95 px-2 py-1 text-[11px] font-semibold text-slate-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200">
                            {t(logoPreviewUrl || form.logoUrl ? "Change logo" : "Upload logo")}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={handleLogoChange}
                              className="sr-only"
                            />
                          </label>
                          {(logoPreviewUrl || form.logoUrl) && (
                            <button
                              type="button"
                              onClick={removeLogo}
                              className="absolute bottom-2 left-2 rounded-lg border border-red-200 bg-white/95 px-2 py-1 text-[11px] font-semibold text-red-600 shadow-sm transition hover:bg-red-50 dark:border-red-900/70 dark:bg-slate-900/95 dark:text-red-400"
                            >
                              {t("Remove")}
                            </button>
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {t("Company banner")}
                        </span>
                    <div
                      className="relative flex h-28 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 bg-cover bg-center dark:border-slate-700 dark:bg-slate-950"
                      style={{
                        backgroundImage: bannerPreviewUrl || form.bannerUrl
                          ? `url("${bannerPreviewUrl || form.bannerUrl}")`
                          : undefined,
                      }}
                    >
                      {!bannerPreviewUrl && !form.bannerUrl && (
                        <div className="text-center text-slate-500">
                          <ImagePlus className="mx-auto mb-1" size={24} />
                          <p className="text-xs font-medium">{t("Add company banner")}</p>
                        </div>
                      )}
                      <label className="absolute bottom-2 right-2 cursor-pointer rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 focus-within:ring-4 focus-within:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:border-blue-700 dark:hover:bg-blue-950/50 dark:hover:text-blue-300">
                        {t(bannerPreviewUrl || form.bannerUrl ? "Change banner" : "Upload banner")}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleBannerChange}
                          className="sr-only"
                        />
                      </label>
                      {(bannerPreviewUrl || form.bannerUrl) && (
                        <button
                          type="button"
                          onClick={removeBanner}
                          className="absolute bottom-2 left-2 rounded-lg border border-red-200 bg-white/95 px-3 py-1.5 text-xs font-semibold text-red-600 shadow-sm transition hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-500/20 dark:border-red-900/70 dark:bg-slate-900/95 dark:text-red-400 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                        >
                          {t("Remove banner")}
                        </button>
                      )}
                    </div>
                      </div>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">{t("PNG, JPG, or WebP. Maximum 5 MB for each image.")}</p>
                  </div>
                  {[
                    ["name", "Company name", true],
                    ["registrationNumber", "Registration number"],
                    ["taxId", "Tax ID"],
                    ["email", "Company email"],
                    ["phone", "Phone"],
                    ["website", "Website"],
                    ["address", "Address", false, "sm:col-span-2 lg:col-span-3"],
                    ["city", "City"],
                    ["industry", "Industry"],
                  ].map(([field, label, required, span]) => (
                    <label key={field} className={span || ""}>
                      <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{t(label)}{required && " *"}</span>
                      <input value={form[field]} onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))} required={required} className={inputClass} />
                    </label>
                  ))}
                  <label>
                    <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{t("Country")}</span>
                    <select value={form.country} onChange={(event) => setForm((current) => ({ ...current, country: event.target.value }))} className={inputClass}>
                      <option value="">—</option>
                      {COUNTRY_OPTIONS.map((country) => <option key={country} value={country}>{country}</option>)}
                    </select>
                  </label>
                  <label>
                    <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{t("Company size")}</span>
                    <select value={form.size} onChange={(event) => setForm((current) => ({ ...current, size: event.target.value }))} className={inputClass}>
                      <option value="">—</option>
                      {["1-10", "11-50", "51-200", "201-500", "501-1000", "1000+"].map((size) => <option key={size} value={size}>{size}</option>)}
                    </select>
                  </label>
                  <label>
                    <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{t("Company owner")}</span>
                    <select value={form.ownerUserId} onChange={(event) => setForm((current) => ({ ...current, ownerUserId: event.target.value }))} className={inputClass}>
                      <option value="">—</option>
                      {users.map((user) => <option key={user._id} value={user._id}>{user.name} ({user.email})</option>)}
                    </select>
                  </label>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">{t("Description")}</span>
                    <CompanyDescriptionEditor
                      value={form.description}
                      onChange={(description) =>
                        setForm((current) => ({ ...current, description }))
                      }
                      t={t}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-3">
                    <input type="checkbox" checked={form.active} onChange={(event) => setForm((current) => ({ ...current, active: event.target.checked }))} />
                    {t("Company is active")}
                  </label>
                  <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800 sm:col-span-2 lg:col-span-3">
                    <button type="button" onClick={() => setFormOpen(false)} className={secondaryButtonClass}>{t("Cancel")}</button>
                    <button type="submit" disabled={isSaving} className={primaryButtonClass}>
                      {isSaving ? t("Saving...") : t(editingId ? "Save changes" : "Create company")}
                    </button>
                  </div>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.main>
    </MotionConfig>
  );
}

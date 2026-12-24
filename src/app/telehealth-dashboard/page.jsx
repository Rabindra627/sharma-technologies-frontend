"use client";

import { useCallback, useEffect, useState } from "react";

const DEPARTMENTS = ["Cardiology", "Dermatology", "General Medicine", "Neurology", "Orthopedics", "Pediatrics", "Pulmonology"];

function Icon({ name, size = 20 }) {
  const paths = {
    home: "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z",
    calendar: "M7 3v3m10-3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1z",
    doctors: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m7-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm10 2v6m3-3h-6",
    chat: "M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z",
    prescription: "M6 3h10l2 2v16H6zM9 8h6m-6 4h6m-6 4h4",
    settings: "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm7.4-3.5l1.6-1.2-2-3.4-1.9.8a8 8 0 0 0-2-1.1L15 5h-4l-.2 2.1a8 8 0 0 0-2 1.1l-1.9-.8-2 3.4L6.5 12l-1.6 1.2 2 3.4 1.9-.8a8 8 0 0 0 2 1.1l.2 2.1h4l.2-2.1a8 8 0 0 0 2-1.1l1.9.8z",
    profile: "M20 21a8 8 0 0 0-16 0m8-9a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    heart: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z",
    logout: "M10 17l5-5-5-5m5 5H3m11-8h5a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2h-5",
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name] || paths.home} />
    </svg>
  );
}

export default function TelehealthDashboardPage() {
  return <TelehealthDashboardApp />;
}

export function TelehealthDashboardApp({ initialMode = "login" }) {
  const [screen, setScreen] = useState("auth");
  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState("patient");
  const [tenant, setTenant] = useState("default");
  const [accessId, setAccessId] = useState("");
  const [profile, setProfile] = useState(null);
  const [activeNav, setActiveNav] = useState("Overview");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [data, setData] = useState({ consultations: [], doctors: [], departments: [] });

  const headers = useCallback(() => ({
    "Content-Type": "application/json",
    "X-Tenant-Id": tenant,
  }), [tenant]);

  const loadDashboard = useCallback(async (tenantId, currentRole) => {
    const moduleRequests = currentRole === "doctor"
      ? ["/api/telehealth/consultations", "/api/telehealth/prescriptions"]
      : ["/api/telehealth/consultations", "/api/telehealth/departments"];
    const responses = await Promise.all(moduleRequests.map((url) => fetch(url, { headers: { "X-Tenant-Id": tenantId } })));
    const json = await Promise.all(responses.map((response) => response.json()));
    setData((current) => ({
      ...current,
      consultations: json[0]?.data || [],
      prescriptions: json[1]?.data || [],
      doctors: currentRole === "patient" ? (json[1]?.data || []) : current.doctors,
      departments: currentRole === "patient" ? (json[1]?.departments || []) : [],
    }));
  }, []);

  useEffect(() => {
    if (screen === "dashboard" && profile) {
      // Fetch synchronization is asynchronous; lint suppresses the false positive for the effect entry point.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void loadDashboard(tenant, role);
    }
  }, [screen, profile, tenant, role, loadDashboard]);

  async function login(event) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/telehealth/login/${role}`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ accessId }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Login failed.");
      setProfile(json.data);
      setAccessId(json.accessId);
      setActiveNav("Overview");
      setScreen("dashboard");
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitRegistration(event) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    if (role === "doctor") {
      body.availableSlots = body.availableSlots ? body.availableSlots.split(",").map((value) => value.trim()).filter(Boolean) : [];
    }
    try {
      const response = await fetch(`/api/telehealth/registration/${role}`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify(body),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Registration failed.");
      setAccessId(json.accessId);
      setNotice(`Registration complete. Save your access ID: ${json.accessId}`);
      setMode("login");
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    setProfile(null);
    setScreen("auth");
    setAccessId("");
  }

  if (screen === "auth") {
    return (
      <main className="min-h-screen bg-[#eef3f8] text-slate-900">
        <div className="grid min-h-screen lg:grid-cols-[1.08fr_.92fr]">
          <section className="relative hidden overflow-hidden bg-[#102a43] px-14 py-10 text-white lg:flex lg:flex-col">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(45,212,191,.22),transparent_32%),radial-gradient(circle_at_85%_80%,rgba(59,130,246,.18),transparent_30%)]" />
            <div className="relative z-10 flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-teal-400 text-[#102a43]"><Icon name="heart" size={25} /></div>
              <div><p className="font-bold">Sharma</p><p className="-mt-1 text-xs tracking-[0.28em] text-teal-200">TELEHEALTH</p></div>
            </div>
            <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-center py-5">
              <div className="max-w-xl">
                <p className="mb-4 text-xs font-bold uppercase tracking-[0.32em] text-teal-300">Connected care</p>
                <h1 className="text-5xl font-semibold leading-[1.05]">Better care starts with a better connection.</h1>
                <p className="mt-5 max-w-lg text-lg leading-8 text-slate-300">A unified clinic workspace for secure consultations, department care, and clinician-led treatment.</p>
              </div>
              <div className="clinic-scene relative mt-5 h-52 w-full max-w-xl overflow-hidden" aria-hidden="true">
                <div className="absolute inset-x-0 bottom-0 h-16 rounded-t-[48px] border-t border-white/10 bg-gradient-to-b from-white/[0.07] to-transparent" />
                <div className="clinic-building absolute bottom-8 left-1/2 h-36 w-[68%] -translate-x-1/2 rounded-t-xl border border-white/10 bg-[#15395a]/90 shadow-2xl">
                  <div className="absolute -top-7 left-1/2 flex h-7 w-32 -translate-x-1/2 items-center justify-center rounded-t-lg bg-teal-300/90 text-[#102a43]">
                    <span className="text-[10px] font-bold tracking-[0.16em]">SHARMA CLINIC</span>
                  </div>
                  <div className="absolute left-1/2 top-9 grid h-12 w-12 -translate-x-1/2 place-items-center rounded-full border-4 border-white/20 bg-teal-400 text-[#102a43]">
                    <Icon name="heart" size={22} />
                  </div>
                  <div className="absolute inset-x-4 bottom-0 grid grid-cols-5 gap-2">
                    {[0, 1, 2, 3, 4].map((windowIndex) => (
                      <div key={windowIndex} className="h-12 rounded-t-md border border-white/10 bg-sky-200/10" />
                    ))}
                  </div>
                  <div className="absolute bottom-0 left-1/2 h-16 w-16 -translate-x-1/2 rounded-t-full border-x-4 border-t-4 border-white/20 bg-[#071d34]" />
                </div>
                <div className="patient-walker patient-walker-one absolute bottom-3 left-[23%]">
                  <div className="h-3 w-3 rounded-full bg-teal-200" />
                  <div className="mx-auto h-6 w-2.5 rounded-full bg-slate-100" />
                  <div className="mx-auto h-4 w-6 rounded-b-full bg-sky-300" />
                </div>
                <div className="patient-walker patient-walker-two absolute bottom-3 left-[23%]">
                  <div className="h-3 w-3 rounded-full bg-amber-100" />
                  <div className="mx-auto h-6 w-2.5 rounded-full bg-slate-100" />
                  <div className="mx-auto h-4 w-6 rounded-b-full bg-indigo-300" />
                </div>
              </div>
            </div>
            <p className="relative z-10 text-sm text-slate-400">HIPAA/GDPR-aware workflow foundation · Human-in-the-loop prescribing</p>
          </section>

          <section className="flex min-h-screen items-center justify-center px-5 py-10">
            <div className="w-full max-w-md">
              <div className="mb-8 flex items-center gap-3 lg:hidden">
                <div className="grid h-11 w-11 place-items-center rounded-2xl bg-teal-600 text-white"><Icon name="heart" /></div>
                <div><p className="font-bold">Sharma Telehealth</p></div>
              </div>
              <p className="text-sm font-semibold text-teal-700">{mode === "login" ? "Welcome back" : "Create your account"}</p>
              <h2 className="mt-2 text-3xl font-bold">{mode === "login" ? "Sign in to your workspace" : "Join your care network"}</h2>
              <p className="mt-2 text-sm text-slate-500">{mode === "login" ? "Use your clinic tenant and access ID." : "Register and receive a secure tenant access ID."}</p>

              <div className="mt-7 grid grid-cols-2 rounded-xl bg-slate-200 p-1">
                {["patient", "doctor"].map((item) => (
                  <button key={item} type="button" onClick={() => setRole(item)} className={`rounded-lg py-2.5 text-sm font-semibold capitalize transition ${role === item ? "bg-white shadow-sm" : "text-slate-500"}`}>{item}</button>
                ))}
              </div>

              {mode === "login" ? (
                <form onSubmit={login} className="mt-5 space-y-4">
                  <Field label="Clinic tenant" value={tenant} onChange={setTenant} placeholder="default" />
                  <Field label={`${role === "patient" ? "Patient" : "Doctor"} access ID`} value={accessId} onChange={(value) => setAccessId(value.toUpperCase())} placeholder={role === "patient" ? "PT-..." : "DR-..."} />
                  <button disabled={busy} className="w-full rounded-xl bg-[#087f5b] px-4 py-3.5 font-semibold text-white shadow-lg shadow-teal-900/10 transition hover:bg-[#076d4f] disabled:opacity-60">{busy ? "Signing in..." : "Sign in"}</button>
                </form>
              ) : (
                <form onSubmit={submitRegistration} className="mt-5 space-y-4">
                  <Field label="Clinic tenant" value={tenant} onChange={setTenant} placeholder="default" />
                  <Field label="Full name" name="name" required placeholder="Full name" />
                  {role === "patient" ? (
                    <>
                      <Field label="Phone" name="phone" placeholder="+1 555 000 000" />
                      <label className="block text-sm font-semibold text-slate-700">Department preference<select name="departmentPreference" className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 font-normal"><option value="">General / not sure</option>{DEPARTMENTS.map((department) => <option key={department}>{department}</option>)}</select></label>
                    </>
                  ) : (
                    <>
                      <Field label="Specialization" name="specialty" required placeholder="Cardiology" />
                      <label className="block text-sm font-semibold text-slate-700">Department<select name="department" required className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 font-normal">{DEPARTMENTS.map((department) => <option key={department}>{department}</option>)}</select></label>
                      <Field label="Clinic name" name="clinicName" placeholder="Clinic name" />
                      <Field label="License ID" name="licenseId" required placeholder="License ID" />
                      <Field label="Available slots (comma-separated ISO dates)" name="availableSlots" placeholder="2026-12-30T10:00:00Z" />
                    </>
                  )}
                  <button disabled={busy} className="w-full rounded-xl bg-[#087f5b] px-4 py-3.5 font-semibold text-white disabled:opacity-60">{busy ? "Creating account..." : "Create account"}</button>
                </form>
              )}

              {notice && <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50 px-4 py-3 text-sm text-teal-900">{notice}</div>}
              <p className="mt-5 text-center text-sm text-slate-500">
                {mode === "login" ? "New to Sharma Telehealth?" : "Already have an access ID?"}
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== "undefined") {
                      window.history.pushState({}, "", mode === "login" ? "/register" : "/");
                    }
                    setMode(mode === "login" ? "register" : "login");
                    setNotice("");
                  }}
                  className="ml-1 font-semibold text-teal-700"
                >
                  {mode === "login" ? "Create account" : "Sign in"}
                </button>
              </p>
            </div>
          </section>
        </div>
      </main>
    );
  }

  const nav = role === "patient"
    ? [{ label: "Overview", icon: "home" }, { label: "Find specialists", icon: "doctors" }, { label: "Appointments", icon: "calendar" }, { label: "Messages", icon: "chat" }, { label: "Profile & settings", icon: "settings" }]
    : [{ label: "Overview", icon: "home" }, { label: "Consultation queue", icon: "calendar" }, { label: "Prescriptions", icon: "prescription" }, { label: "Messages", icon: "chat" }, { label: "Profile & settings", icon: "settings" }];

  return (
    <main className="min-h-screen bg-[#f4f7fa] text-slate-900">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-200 bg-white px-4 py-6 lg:flex">
        <div className="flex items-center gap-3 px-2"><div className="grid h-10 w-10 place-items-center rounded-xl bg-teal-600 text-white"><Icon name="heart" /></div><div><p className="font-bold">Sharma</p><p className="text-[10px] tracking-[0.24em] text-teal-700">TELEHEALTH</p></div></div>
        <nav className="mt-10 space-y-1">
          {nav.map((item) => (
            <button key={item.label} onClick={() => setActiveNav(item.label)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${activeNav === item.label ? "bg-teal-50 text-teal-800" : "text-slate-500 hover:bg-slate-50"}`}><Icon name={item.icon} />{item.label}</button>
          ))}
        </nav>
        <div className="mt-auto rounded-2xl bg-[#102a43] p-4 text-white">
          <p className="text-xs text-slate-300">Signed in tenant</p><p className="mt-1 font-semibold">{tenant}</p>
          <button onClick={logout} className="mt-4 flex items-center gap-2 text-sm text-slate-300"><Icon name="logout" size={17} />Sign out</button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-18 items-center justify-between border-b border-slate-200 bg-white/90 px-5 py-4 backdrop-blur lg:px-8">
          <div><p className="text-xs font-semibold uppercase tracking-wider text-teal-700">{role} workspace</p><h1 className="text-xl font-bold">{activeNav}</h1></div>
          <div className="flex items-center gap-3"><div className="hidden text-right sm:block"><p className="text-sm font-semibold">{profile?.name}</p><p className="text-xs text-slate-500">{profile?.accessId}</p></div><div className="grid h-10 w-10 place-items-center rounded-full bg-teal-100 font-bold text-teal-800">{profile?.name?.[0] || "U"}</div></div>
        </header>
        <DashboardContent activeNav={activeNav} role={role} profile={profile} tenant={tenant} accessId={accessId} data={data} setActiveNav={setActiveNav} setProfile={setProfile} />
        <nav className="fixed inset-x-3 bottom-3 flex justify-around rounded-2xl border border-slate-200 bg-white px-2 py-2 shadow-xl lg:hidden">
          {nav.map((item) => <button key={item.label} onClick={() => setActiveNav(item.label)} className={`grid min-w-16 place-items-center rounded-xl py-1.5 text-[10px] ${activeNav === item.label ? "bg-teal-50 text-teal-800" : "text-slate-400"}`}><Icon name={item.icon} size={18} /><span className="mt-1">{item.label}</span></button>)}
        </nav>
      </div>
    </main>
  );
}

function Field({ label, value, defaultValue, onChange, name, required, placeholder }) {
  return (
    <label className="block text-sm font-semibold text-slate-700">
      {label}
      <input name={name} required={required} value={value} defaultValue={defaultValue} onChange={onChange ? (event) => onChange(event.target.value) : undefined} placeholder={placeholder} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 font-normal outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10" />
    </label>
  );
}

function DashboardContent({ activeNav, role, profile, tenant, accessId, data, setActiveNav, setProfile }) {
  if (activeNav === "Profile & settings") return <ProfileSettings role={role} profile={profile} tenant={tenant} setProfile={setProfile} />;
  if (activeNav === "Find specialists") return <SpecialistDirectory tenant={tenant} accessId={accessId} />;
  if (activeNav === "Prescriptions") return <Placeholder title="Prescription workspace" text="Review drafts, deterministic safety checks, and verified clinician signing." />;
  if (activeNav === "Messages") return <Placeholder title="Secure messages" text="Patient-clinician communication will appear here." />;
  if (activeNav === "Appointments" || activeNav === "Consultation queue") return (
    <section className="p-5 pb-24 lg:p-8">
      <h2 className="text-2xl font-bold">{role === "patient" ? "Appointments" : "Consultation queue"}</h2>
      <div className="mt-5 space-y-3">
        {data.consultations?.length ? data.consultations.map((item) => <article key={item._id} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="font-bold capitalize">{item.status}</p><p className="mt-1 text-sm text-slate-500">{new Date(item.scheduledAt).toLocaleString()}</p></article>) : <EmptyState title="No consultations" text="Scheduled consultations will appear here." />}
      </div>
    </section>
  );
  return (
    <section className="p-5 pb-24 lg:p-8">
      <div className="overflow-hidden rounded-3xl bg-[#102a43] p-7 text-white shadow-xl shadow-slate-900/10">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-teal-300">{role === "patient" ? "Patient overview" : "Doctor overview"}</p>
        <h2 className="mt-3 text-3xl font-semibold">Good to see you, {profile?.name?.split(" ")[0]}.</h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">{role === "patient" ? "Manage care, find specialists by department, and keep appointments in one place." : "Review your consultation queue and manage clinician-led care safely."}</p>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Consultations" value={data.consultations?.length || 0} />
        <Metric label={role === "patient" ? "Departments" : "Prescriptions"} value={role === "patient" ? data.departments?.length || 0 : data.prescriptions?.length || 0} />
        <Metric label="Tenant" value={tenant} />
        <Metric label="Access" value={accessId} />
      </div>
      {role === "patient" && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <ActionCard title="Find the right specialist" text="Browse doctors by clinic department." action="Browse specialists" onClick={() => setActiveNav("Find specialists")} />
          <ActionCard title="Your appointments" text="Review upcoming and completed visits." action="View appointments" onClick={() => setActiveNav("Appointments")} />
        </div>
      )}
    </section>
  );
}

function ProfileSettings({ role, profile, tenant, setProfile }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    body.accessId = profile.accessId;
    try {
      const response = await fetch(`/api/telehealth/profile/${role}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "X-Tenant-Id": tenant },
        body: JSON.stringify(body),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Profile update failed.");
      setProfile(json.data);
      setNotice("Profile updated successfully.");
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="p-5 pb-24 lg:p-8">
      <div className="flex items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-teal-700">Account</p><h2 className="mt-1 text-3xl font-bold">Profile & settings</h2></div>
        <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-teal-500 to-teal-700 text-xl font-bold text-white shadow-lg">{profile?.name?.[0] || "U"}</div>
      </div>
      <form onSubmit={save} className="mt-6 grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <h3 className="font-bold">Professional information</h3>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <Field label="Full name" name="name" defaultValue={profile?.name || ""} />
            <Field label="Email" name="email" defaultValue={profile?.email || ""} />
            <Field label="Phone" name="phone" defaultValue={profile?.phone || ""} />
            {role === "doctor" && <Field label="Specialization" name="specialty" defaultValue={profile?.specialty || ""} />}
            {role === "doctor" && <Field label="Department" name="department" defaultValue={profile?.department || ""} />}
            {role === "doctor" && <Field label="Clinic" name="clinicName" defaultValue={profile?.clinicName || ""} />}
            {role === "doctor" && <Field label="Experience (years)" name="experienceYears" defaultValue={profile?.experienceYears || 0} />}
            <label className="block text-sm font-semibold text-slate-700 md:col-span-2">Bio<textarea name="bio" defaultValue={profile?.bio || ""} rows="5" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 font-normal outline-none focus:border-teal-500" /></label>
          </div>
          <button disabled={busy} className="mt-5 rounded-xl bg-[#087f5b] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Saving..." : "Save profile"}</button>
          {notice && <p className="mt-4 text-sm text-teal-700">{notice}</p>}
        </div>
        <aside className="space-y-4">
          <div className="rounded-3xl bg-[#102a43] p-6 text-white"><p className="text-xs uppercase tracking-widest text-teal-300">Workspace</p><p className="mt-3 text-xl font-bold">{profile?.name}</p><p className="mt-1 text-sm text-slate-300">{profile?.accessId}</p></div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6"><p className="font-bold">Privacy & security</p><p className="mt-2 text-sm text-slate-500">Manage account access and tenant permissions. Production authentication should use MFA and secure sessions.</p></div>
        </aside>
      </form>
    </section>
  );
}

function Metric({ label, value }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="absolute -right-8 -top-8 h-20 w-20 rounded-full bg-teal-100/70 transition group-hover:scale-125" />
      <div className="relative flex items-start justify-between gap-3">
        <div><p className="text-sm font-medium text-slate-500">{label}</p><p className="mt-3 truncate text-2xl font-bold tracking-tight">{value}</p></div>
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-700"><Icon name={label === "Consultations" ? "calendar" : label === "Prescriptions" ? "prescription" : "heart"} size={19} /></div>
      </div>
    </div>
  );
}

function ActionCard({ title, text, action, onClick }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-6"><h3 className="font-bold">{title}</h3><p className="mt-2 text-sm text-slate-500">{text}</p><button onClick={onClick} className="mt-5 text-sm font-bold text-teal-700">{action} →</button></div>;
}

function Placeholder({ title, text }) {
  return <section className="p-5 pb-24 lg:p-8"><h2 className="text-2xl font-bold">{title}</h2><div className="mt-5 rounded-2xl border border-slate-200 bg-white p-8"><p className="text-slate-500">{text}</p></div></section>;
}

function EmptyState({ title, text }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><p className="font-bold">{title}</p><p className="mt-2 text-sm text-slate-500">{text}</p></div>;
}

function SpecialistDirectory({ tenant, accessId }) {
  const [departments, setDepartments] = useState([]);
  const [department, setDepartment] = useState("");
  const [doctors, setDoctors] = useState([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/telehealth/departments", { headers: { "X-Tenant-Id": tenant } })
      .then((response) => response.json())
      .then((json) => { setDepartments(json.departments || []); setDoctors(json.data || []); });
  }, [tenant]);

  async function chooseDepartment(value) {
    setDepartment(value);
    const response = await fetch(`/api/telehealth/departments${value ? `?department=${encodeURIComponent(value)}` : ""}`, { headers: { "X-Tenant-Id": tenant } });
    const json = await response.json();
    setDoctors(json.data || []);
  }

  async function book(doctor) {
    const slots = doctor.availableSlots || [];
    if (!slots.length) { setNotice("No published slots for this specialist."); return; }
    const scheduledAt = slots[0];
    const response = await fetch("/api/telehealth/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Tenant-Id": tenant },
      body: JSON.stringify({ patientAccessId: accessId, doctorId: doctor._id, scheduledAt }),
    });
    const json = await response.json();
    setNotice(response.ok ? "Appointment booked successfully." : (json.error || "Booking failed."));
  }

  return (
    <section className="p-5 pb-24 lg:p-8">
      <h2 className="text-2xl font-bold">Find a specialist</h2>
      <p className="mt-1 text-sm text-slate-500">Browse specialists by department and clinic.</p>
      <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
        <button onClick={() => chooseDepartment("")} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${!department ? "bg-teal-700 text-white" : "bg-white"}`}>All departments</button>
        {departments.map((item) => <button key={item} onClick={() => chooseDepartment(item)} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${department === item ? "bg-teal-700 text-white" : "bg-white"}`}>{item}</button>)}
      </div>
      {notice && <div className="mt-4 rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-900">{notice}</div>}
      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {doctors.map((doctor) => (
          <article key={doctor._id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-start gap-3"><div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-teal-100 font-bold text-teal-800">{doctor.name?.[0]}</div><div><h3 className="font-bold">{doctor.name}</h3><p className="text-sm text-teal-700">{doctor.specialty}</p></div></div>
            <p className="mt-4 text-sm text-slate-500">{doctor.department} · {doctor.clinicName || "Clinic"}</p>
            <p className="mt-2 text-xs text-slate-400">{doctor.availableSlots?.length || 0} published slots</p>
            <button onClick={() => book(doctor)} className="mt-5 w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white">Book next slot</button>
          </article>
        ))}
        {!doctors.length && <EmptyState title="No specialists" text="No doctors are available for this department." />}
      </div>
    </section>
  );
}

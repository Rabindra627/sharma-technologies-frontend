"use client";

import { useCallback, useEffect, useState } from "react";

const tabs = ["Overview", "Patients", "Intake", "Specialists", "Consultations", "Consultation Room", "Prescriptions", "Audit"];

export default function TelehealthPage() {
  const [tenant, setTenant] = useState("default");
  const [tab, setTab] = useState("Overview");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [consultations, setConsultations] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [audit, setAudit] = useState([]);
  const [triageResult, setTriageResult] = useState(null);

  const headers = () => ({ "Content-Type": "application/json", "X-Tenant-Id": tenant });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const modules = ["patients", "doctors", "consultations", "prescriptions", "audit"];
      const responses = await Promise.all(modules.map((module) =>
        fetch(`/api/telehealth/${module}`, { headers: { "X-Tenant-Id": tenant } })
      ));
      const json = await Promise.all(responses.map((response) => response.json()));
      setPatients(json[0].data || []);
      setDoctors(json[1].data || []);
      setConsultations(json[2].data || []);
      setPrescriptions(json[3].data || []);
      setAudit(json[4].data || []);
    } catch {
      setMessage("Unable to load telehealth records.");
    } finally {
      setLoading(false);
    }
  }, [tenant]);

  useEffect(() => {
    // Loading is an external fetch synchronization triggered by the tenant selector.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function submitForm(event, module, onSuccess) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    if (module === "patients") {
      body.allergies = body.allergies ? body.allergies.split(",").map((value) => value.trim()).filter(Boolean) : [];
      body.activeMedications = body.activeMedications ? body.activeMedications.split(",").map((value) => value.trim()).filter(Boolean) : [];
      if (body.dateOfBirth) body.dateOfBirth = new Date(`${body.dateOfBirth}T00:00:00.000Z`).toISOString();
    }
    if (module === "doctors") {
      body.subSpecialties = body.subSpecialties ? body.subSpecialties.split(",").map((value) => value.trim()) : [];
      body.languages = body.languages ? body.languages.split(",").map((value) => value.trim()) : [];
      body.availableSlots = body.availableSlots ? body.availableSlots.split(",").map((value) => new Date(value.trim())).filter((date) => !Number.isNaN(date.getTime())) : [];
      body.verified = body.verified === "true";
    }
    if (module === "triage") {
      body.symptoms = body.symptoms ? body.symptoms.split(",").map((value) => value.trim()) : [];
      body.severity = Number(body.severity || 0);
    }
    if (module === "consultations") {
      body.scheduledAt = new Date(body.scheduledAt).toISOString();
      body.soapNote = { subjective: body.subjective || "", objective: body.objective || "", assessment: body.assessment || "", plan: body.plan || "" };
    }
    if (module === "prescriptions") {
      body.medications = [{
        name: body.medicationName,
        dose: body.dose,
        frequency: body.frequency,
        duration: body.duration,
        rxNormCode: body.rxNormCode,
      }];
    }
    try {
      const response = await fetch(`/api/telehealth/${module}`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Request failed.");
      setMessage(module === "triage" && json.recommendation?.emergency
        ? "Emergency red flags detected. Emergency care must be prioritized."
        : "Saved successfully.");
      if (module === "triage") setTriageResult(json);
      if (onSuccess) onSuccess(json);
      event.currentTarget.reset();
      load();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function sign(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    try {
      const response = await fetch("/api/telehealth/prescriptions", {
        method: "PATCH",
        headers: headers(),
        body: JSON.stringify({ ...body, action: "SIGN" }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Signing failed.");
      setMessage("Prescription signed successfully.");
      event.currentTarget.reset();
      load();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  const inputClass = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm";
  const cardClass = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm";

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-8">
        <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">Clinical workspace</p>
            <h1 className="text-3xl font-bold">Multi-Tenant Telehealth Platform</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">AI-assisted intake and drafting; licensed clinicians remain responsible for review and prescribing.</p>
          </div>
          <label className="text-sm font-medium">Tenant
            <input className={`${inputClass} mt-1 sm:w-56`} value={tenant} onChange={(event) => setTenant(event.target.value.trim().toLowerCase())} />
          </label>
        </header>

        <nav className="mb-6 flex gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2">
          {tabs.map((item) => (
            <button key={item} onClick={() => setTab(item)} className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${tab === item ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{item}</button>
          ))}
        </nav>
        {message && <div className="mb-5 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm">{message}</div>}

        {tab === "Overview" && (
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["Patients", patients.length],
              ["Specialists", doctors.length],
              ["Consultations", consultations.length],
              ["Prescriptions", prescriptions.length],
              ["Audit events", audit.length],
            ].map(([label, count]) => <div key={label} className={cardClass}><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-bold">{count}</p></div>)}
          </section>
        )}

        {tab === "Patients" && (
          <section className="grid gap-6 lg:grid-cols-[1fr_2fr]">
            <form className={cardClass} onSubmit={(event) => submitForm(event, "patients")}>
              <h2 className="mb-4 text-xl font-bold">Register patient</h2>
              <div className="space-y-3">
                <input className={inputClass} name="externalUserId" placeholder="External user ID" />
                <input className={inputClass} name="name" required placeholder="Patient name" />
                <input className={inputClass} name="dateOfBirth" type="date" />
                <input className={inputClass} name="sex" placeholder="Sex" />
                <input className={inputClass} name="phone" placeholder="Phone" />
                <input className={inputClass} name="allergies" placeholder="Allergies (comma separated)" />
                <input className={inputClass} name="activeMedications" placeholder="Active medications (comma separated)" />
                <button disabled={loading} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Save patient</button>
              </div>
            </form>
            <div className={cardClass}>
              <h2 className="mb-4 text-xl font-bold">Patients</h2>
              <div className="grid gap-3 md:grid-cols-2">
                {patients.map((patient) => <article key={patient._id} className="rounded-lg border p-4"><h3 className="font-bold">{patient.name}</h3><p className="text-sm text-slate-600">{patient.phone || "No phone"}</p><p className="mt-2 text-xs">{patient._id}</p></article>)}
                {!patients.length && <p className="text-sm text-slate-500">No patients in this tenant.</p>}
              </div>
            </div>
          </section>
        )}

        {tab === "Intake" && (
          <section className="grid gap-6 lg:grid-cols-2">
            <form className={cardClass} onSubmit={(event) => submitForm(event, "triage")}>
              <h2 className="mb-4 text-xl font-bold">Intake & deterministic triage</h2>
              <div className="space-y-3">
                <input className={inputClass} name="patientId" placeholder="Patient ID (optional)" />
                <input className={inputClass} name="symptoms" required placeholder="Symptoms (comma separated)" />
                <input className={inputClass} name="freeText" placeholder="Additional symptom narrative" />
                <input className={inputClass} name="onset" placeholder="Onset" />
                <input className={inputClass} name="duration" placeholder="Duration" />
                <input className={inputClass} name="severity" type="number" min="0" max="10" defaultValue="0" placeholder="Severity 0-10" />
                <button disabled={loading} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white">Run triage</button>
              </div>
            </form>
            <div className={cardClass}>
              <h2 className="mb-4 text-xl font-bold">Triage result & recommendation</h2>
              {triageResult ? (
                <div className="space-y-3 text-sm">
                  <p><strong>Urgency:</strong> {triageResult.data.urgency}</p>
                  <p><strong>Urgency score:</strong> {triageResult.data.urgencyScore}</p>
                  <p><strong>Red flags:</strong> {triageResult.data.redFlags?.join(", ") || "None detected"}</p>
                  <p><strong>Recommended specialty:</strong> {triageResult.recommendation.specialty}</p>
                  {triageResult.recommendation.emergency && <p className="rounded-lg bg-red-100 p-3 font-semibold text-red-800">Emergency indicators detected: bypass routine booking and direct the patient to local emergency services.</p>}
                  <ul className="space-y-2">{triageResult.recommendation.doctors.map((doctor) => <li key={doctor._id} className="rounded-lg bg-slate-100 p-3">{doctor.name} · {doctor.specialty}</li>)}</ul>
                </div>
              ) : <p className="text-sm text-slate-500">Submit intake to see structured triage output and specialist matches.</p>}
            </div>
          </section>
        )}

        {tab === "Specialists" && (
          <section className="grid gap-6 lg:grid-cols-[1fr_2fr]">
            <form className={cardClass} onSubmit={(event) => submitForm(event, "doctors")}>
              <h2 className="mb-4 text-xl font-bold">Register specialist</h2>
              <div className="space-y-3">
                <input className={inputClass} name="name" required placeholder="Doctor name" />
                <input className={inputClass} name="specialty" required placeholder="Specialty" />
                <input className={inputClass} name="subSpecialties" placeholder="Sub-specialties (comma separated)" />
                <input className={inputClass} name="languages" placeholder="Languages (comma separated)" />
                <input className={inputClass} name="feeTier" placeholder="standard / premium / low" defaultValue="standard" />
                <input className={inputClass} name="licenseId" required placeholder="License ID" />
                <select className={inputClass} name="verified" defaultValue="false"><option value="false">License not verified</option><option value="true">License verified</option></select>
                <input className={inputClass} name="availableSlots" placeholder="Slots (comma separated ISO dates)" />
                <button disabled={loading} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Save specialist</button>
              </div>
            </form>
            <div className={cardClass}>
              <h2 className="mb-4 text-xl font-bold">Available specialists</h2>
              <div className="grid gap-3 md:grid-cols-2">
                {doctors.map((doctor) => <article key={doctor._id} className="rounded-lg border p-4"><h3 className="font-bold">{doctor.name}</h3><p className="text-sm text-slate-600">{doctor.specialty}</p><p className="mt-2 text-xs">{doctor.verified ? "Verified license" : "License pending"}</p></article>)}
                {!doctors.length && <p className="text-sm text-slate-500">No specialists in this tenant.</p>}
              </div>
            </div>
          </section>
        )}

        {tab === "Consultations" && (
          <section className="grid gap-6 lg:grid-cols-[1fr_2fr]">
            <form className={cardClass} onSubmit={(event) => submitForm(event, "consultations")}>
              <h2 className="mb-4 text-xl font-bold">Schedule consultation & brief</h2>
              <div className="space-y-3">
                <input className={inputClass} name="patientId" required placeholder="Patient MongoDB ID" />
                <input className={inputClass} name="doctorId" required placeholder="Doctor MongoDB ID" />
                <input className={inputClass} name="triageId" placeholder="Triage MongoDB ID (optional)" />
                <input className={inputClass} name="scheduledAt" required type="datetime-local" />
                <textarea className={inputClass} name="clinicalBrief" placeholder="Record summary / clinical brief" />
                <textarea className={inputClass} name="subjective" placeholder="SOAP Subjective" />
                <textarea className={inputClass} name="objective" placeholder="SOAP Objective" />
                <textarea className={inputClass} name="assessment" placeholder="SOAP Assessment" />
                <textarea className={inputClass} name="plan" placeholder="SOAP Plan" />
                <button disabled={loading} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Schedule</button>
              </div>
            </form>
            <div className={cardClass}>
              <h2 className="mb-4 text-xl font-bold">Consultations</h2>
              <div className="space-y-3">{consultations.map((item) => <article key={item._id} className="rounded-lg border p-4"><p className="font-bold">{item.status}</p><p className="text-sm">{new Date(item.scheduledAt).toLocaleString()}</p><p className="mt-2 text-sm text-slate-600">{item.clinicalBrief || "No clinical brief"}</p></article>)}</div>
            </div>
          </section>
        )}

        {tab === "Consultation Room" && (
          <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-sm">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 text-white">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-300">Secure consultation</p>
                  <h2 className="mt-1 text-lg font-bold">Live care room</h2>
                </div>
                <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-300">Waiting to connect</span>
              </div>
              <div className="grid min-h-[430px] place-items-center bg-[radial-gradient(circle_at_center,_rgba(45,212,191,0.12),_transparent_55%)] p-6">
                <div className="text-center text-white">
                  <div className="mx-auto grid h-24 w-24 place-items-center rounded-full border border-white/15 bg-white/10 text-3xl">+</div>
                  <h3 className="mt-5 text-xl font-bold">Your consultation is ready</h3>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-300">Video and audio are integration-ready for LiveKit or Agora. Confirm device permissions before joining a production session.</p>
                  <button type="button" className="mt-6 rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-slate-950">Join consultation</button>
                </div>
              </div>
              <div className="flex justify-center gap-3 border-t border-white/10 p-4">
                {["Mute", "Video", "Share", "Leave"].map((action) => <button key={action} type="button" className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-white">{action}</button>)}
              </div>
            </div>
            <aside className="space-y-4">
              <div className={cardClass}>
                <p className="text-xs font-bold uppercase tracking-wider text-teal-700">Session</p>
                <h2 className="mt-2 text-xl font-bold">Consultation details</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-4"><dt className="text-slate-500">Tenant</dt><dd className="font-semibold">{tenant}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-slate-500">Status</dt><dd className="font-semibold">Not started</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-slate-500">Appointments</dt><dd className="font-semibold">{consultations.length}</dd></div>
                </dl>
              </div>
              <div className={cardClass}>
                <p className="text-xs font-bold uppercase tracking-wider text-teal-700">Ambient scribe</p>
                <h2 className="mt-2 text-lg font-bold">SOAP draft</h2>
                <div className="mt-4 space-y-3">
                  {["Subjective", "Objective", "Assessment", "Plan"].map((section) => (
                    <label key={section} className="block text-xs font-semibold text-slate-600">
                      {section}
                      <textarea className={`${inputClass} mt-1`} rows="2" placeholder={`Draft ${section.toLowerCase()}`} />
                    </label>
                  ))}
                </div>
              </div>
            </aside>
          </section>
        )}

        {tab === "Prescriptions" && (
          <section className="grid gap-6 lg:grid-cols-2">
            <form className={cardClass} onSubmit={(event) => submitForm(event, "prescriptions")}>
              <h2 className="mb-4 text-xl font-bold">Create prescription draft</h2>
              <p className="mb-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Draft only. Deterministic drug validation must be configured and final status requires clinician signature.</p>
              <div className="space-y-3">
                <input className={inputClass} name="consultationId" required placeholder="Consultation ID" />
                <input className={inputClass} name="patientId" required placeholder="Patient ID" />
                <input className={inputClass} name="doctorId" required placeholder="Doctor ID" />
                <input className={inputClass} name="medicationName" required placeholder="Medication" />
                <input className={inputClass} name="dose" placeholder="Dose" />
                <input className={inputClass} name="frequency" placeholder="Frequency" />
                <input className={inputClass} name="duration" placeholder="Duration" />
                <input className={inputClass} name="rxNormCode" placeholder="RxNorm code" />
                <input className={inputClass} name="safetyProvider" placeholder="Deterministic safety provider" />
                <button disabled={loading} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Create draft</button>
              </div>
            </form>
            <div className="space-y-6">
              <form className={cardClass} onSubmit={sign}>
                <h2 className="mb-4 text-xl font-bold">HITL sign draft</h2>
                <div className="space-y-3">
                  <input className={inputClass} name="id" required placeholder="Prescription ID" />
                  <input className={inputClass} name="doctorId" required placeholder="Verifying doctor ID" />
                  <input className={inputClass} name="signedByLicenseId" required placeholder="Verified license ID" />
                  <input className={inputClass} name="signature" required placeholder="Cryptographic signature / token" />
                  <button disabled={loading} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white">Sign</button>
                </div>
              </form>
              <div className={cardClass}>
                <h2 className="mb-4 text-xl font-bold">Drafts</h2>
                <div className="space-y-3">{prescriptions.map((item) => <article key={item._id} className="rounded-lg border p-3 text-sm"><p className="font-bold">{item.status} · {item._id}</p>{item.medications?.map((medication, index) => <p key={index}>{medication.name} {medication.dose}</p>)}</article>)}</div>
              </div>
            </div>
          </section>
        )}

        {tab === "Audit" && (
          <section className={cardClass}>
            <h2 className="mb-4 text-xl font-bold">Immutable audit trail</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead><tr className="border-b"><th className="py-2">Time</th><th>Action</th><th>Resource</th><th>Outcome</th></tr></thead>
                <tbody>{audit.map((item) => <tr key={item._id} className="border-b"><td className="py-2">{new Date(item.createdAt).toLocaleString()}</td><td>{item.action}</td><td>{item.resourceType} {item.resourceId}</td><td>{item.outcome}</td></tr>)}</tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

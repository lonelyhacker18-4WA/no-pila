import { useEffect, useState } from "react";
import { api } from "./api";
import AccountManagement from "./AccountManagement";

type Settings = { morning_start: string; morning_end: string; afternoon_start: string; afternoon_end: string; grace_minutes: number; working_days: number[] };
type Dashboard = { stats: Record<string, number>; settings: Settings };
type Event = { id: number; when: string; actor: string; action: string; subject_type: string; subject_id: number | null; details: Record<string, unknown> | null };
type History = { page: number; has_more: boolean; events: Event[]; tickets: { number: string; date: string; type: string; status: string; resident: string | null; document_type: string }[]; applications: { reference: string; resident: string; document_type: string; status: string; created_at: string }[] };

const input = "w-full rounded-xl border border-[#cbd8cf] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#126149]";
const button = "rounded-xl bg-[#126149] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50";
const days = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [7, "Sun"]] as const;

export default function AdminDashboard({ onBack }: { onBack: () => void }) {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [tab, setTab] = useState<"overview" | "residents" | "staff" | "history" | "settings">("overview");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [historyPage, setHistoryPage] = useState(1);

  async function refresh() {
    try {
      const [d, h] = await Promise.all([api<Dashboard>("/admin/dashboard"), api<History>(`/admin/history?page=${historyPage}`)]);
      setDashboard(d); setSettings(d.settings); setHistory(h);
    } catch (e) { setError((e as Error).message); }
  }
  useEffect(() => { refresh(); }, [historyPage]);

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault(); if (!settings) return;
    setBusy(true); setError(""); setNotice("");
    try { await api("/admin/settings", { method: "PATCH", body: JSON.stringify(settings) }); setNotice("Appointment schedule saved."); await refresh(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  const stats = dashboard?.stats;
  const matching = (value: string) => value.toLowerCase().includes(search.toLowerCase());
  return <div className="min-h-screen bg-[#edf1ed] px-4 py-6 text-[#17342a] md:px-8">
    <div className="mx-auto max-w-6xl">
      <button onClick={onBack} className="text-sm font-bold text-[#126149]">← Back to account</button>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b36f13]">Baranggay No-Pila</p><h1 className="font-display mt-1 text-3xl font-bold">Admin dashboard</h1><p className="mt-2 text-sm text-[#64756b]">Manage resident and staff accounts, appointments, and history.</p></div>
        <button onClick={refresh} className="rounded-xl border border-[#cbd8cf] bg-white px-4 py-2 text-sm font-bold">Refresh</button>
      </div>
      <nav className="mt-7 flex flex-wrap gap-2" aria-label="Admin sections">
        {(["overview", "residents", "staff", "history", "settings"] as const).map(section => <button key={section} onClick={() => setTab(section)} className={`rounded-xl px-4 py-2.5 text-sm font-bold capitalize ${tab === section ? "bg-[#126149] text-white" : "bg-white text-[#456055]"}`}>{section}</button>)}
      </nav>
      {error && <p role="alert" className="mt-5 rounded-xl bg-[#ffe9e4] p-4 text-sm text-[#943b2c]">{error}</p>}
      {notice && <p className="mt-5 rounded-xl bg-[#e7f4eb] p-4 text-sm text-[#126149]">{notice}</p>}

      {tab === "overview" && <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {[["Active residents", stats?.residents_active], ["Active staff", stats?.staff_active], ["Appointments today", stats?.appointments_today], ["Priority waiting", stats?.priority_waiting], ["Regular waiting", stats?.regular_waiting], ["Completed today", stats?.completed_today]].map(([label, value]) => <div key={label} className="rounded-2xl bg-white p-5 shadow-sm"><p className="text-xs font-bold uppercase text-[#738079]">{label}</p><p className="font-display mt-2 text-3xl font-bold">{value ?? "—"}</p></div>)}
        <div className="rounded-2xl bg-white p-5 shadow-sm sm:col-span-2 lg:col-span-6"><h2 className="font-display text-lg font-bold">Recent activity</h2>{history?.events.slice(0, 8).map(event => <p key={event.id} className="mt-3 border-t border-[#e4eae5] pt-3 text-sm"><strong>{event.action.replaceAll(".", " ")}</strong> · {event.actor} <span className="text-[#738079]">· {new Date(event.when).toLocaleString()}</span></p>)}</div>
      </div>}

      {tab === "residents" && <AccountManagement role="resident" />}
      {tab === "staff" && <AccountManagement role="staff" />}

      {tab === "settings" && settings && <form onSubmit={saveSettings} className="mt-6 max-w-2xl space-y-5 rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-display text-xl font-bold">Appointment schedule</h2><p className="text-sm text-[#64756b]">Two morning and two afternoon appointments are available on each selected working day. Check-in closes after the session end plus the grace period.</p>
        <div className="grid gap-4 sm:grid-cols-2">{(["morning_start", "morning_end", "afternoon_start", "afternoon_end"] as const).map(key => <label key={key} className="text-sm font-bold capitalize">{key.replace("_", " ")}<input className={`${input} mt-2`} type="time" value={settings[key]} onChange={e => setSettings({ ...settings, [key]: e.target.value })} required /></label>)}</div>
        <label className="block text-sm font-bold">Late arrival grace period (minutes)<input className={`${input} mt-2`} type="number" min={0} max={60} value={settings.grace_minutes} onChange={e => setSettings({ ...settings, grace_minutes: Number(e.target.value) })} required /></label>
        <div><p className="text-sm font-bold">Working days</p><div className="mt-2 flex flex-wrap gap-3">{days.map(([number, label]) => <label key={number} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.working_days.includes(number)} onChange={e => setSettings({ ...settings, working_days: e.target.checked ? [...settings.working_days, number].sort() : settings.working_days.filter(day => day !== number) })} />{label}</label>)}</div></div>
        <button disabled={busy} className={button}>Save schedule</button>
      </form>}

      {tab === "history" && <div className="mt-6 space-y-5"><label className="block max-w-md text-sm font-bold">Search this page<input className={`${input} mt-2`} value={search} onChange={e => setSearch(e.target.value)} placeholder="Ticket, reference, staff, or action" /></label>
        <section className="rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-display text-xl font-bold">Activity log</h2><div className="mt-3 max-h-96 overflow-auto">{history?.events.filter(event => matching(`${event.action} ${event.actor} ${JSON.stringify(event.details)}`)).map(event => <p key={event.id} className="border-t border-[#e4eae5] py-3 text-sm"><strong>{event.action}</strong> · {event.actor}<span className="block text-xs text-[#738079]">{new Date(event.when).toLocaleString()} · {event.subject_type} #{event.subject_id} · {JSON.stringify(event.details ?? {})}</span></p>)}</div></section>
        <section className="rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-display text-xl font-bold">Ticket history</h2><div className="mt-3 max-h-80 overflow-auto">{history?.tickets.filter(ticket => matching(`${ticket.number} ${ticket.resident} ${ticket.status} ${ticket.document_type}`)).map((ticket, index) => <p key={`${ticket.number}-${ticket.date}-${index}`} className="border-t border-[#e4eae5] py-3 text-sm"><strong>{ticket.number}</strong> · {ticket.resident || "Guest"} · {ticket.document_type}<span className="block text-xs text-[#738079]">{ticket.date} · {ticket.type} · {ticket.status}</span></p>)}</div></section>
        <section className="rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-display text-xl font-bold">Document application history</h2><div className="mt-3 max-h-80 overflow-auto">{history?.applications.filter(app => matching(`${app.reference} ${app.resident} ${app.status}`)).map(app => <p key={app.reference} className="border-t border-[#e4eae5] py-3 text-sm"><strong>{app.reference}</strong> · {app.resident} · {app.document_type}<span className="block text-xs text-[#738079]">{app.status} · {new Date(app.created_at).toLocaleString()}</span></p>)}</div></section>
        <div className="flex items-center gap-3"><button disabled={historyPage === 1} onClick={() => setHistoryPage(page => page - 1)} className="rounded-xl border border-[#cbd8cf] bg-white px-4 py-2 text-sm font-bold disabled:opacity-40">Previous</button><span className="text-sm">Page {historyPage}</span><button disabled={!history?.has_more} onClick={() => setHistoryPage(page => page + 1)} className="rounded-xl border border-[#cbd8cf] bg-white px-4 py-2 text-sm font-bold disabled:opacity-40">Next</button></div>
      </div>}
    </div>
  </div>;
}

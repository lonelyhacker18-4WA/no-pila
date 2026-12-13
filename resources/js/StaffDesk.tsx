import { useEffect, useState } from "react";
import { api, type Ticket, type TicketBoard } from "./api";

const documents = ["Barangay Clearance", "Certificate of Indigency", "Cedula"];
const input = "w-full rounded-xl border border-[#cbd8cf] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#126149]";
const button = "rounded-xl bg-[#126149] px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "rounded-xl border border-[#cbd8cf] bg-white px-3 py-2 text-sm font-bold text-[#126149] disabled:opacity-50";
type PendingApplication = { id: number; reference: string; full_name: string; document_type: string; contact_number: string; status: string };

export default function StaffDesk({ onBack }: { onBack: () => void }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [board, setBoard] = useState<TicketBoard | null>(null);
  const [applications, setApplications] = useState<PendingApplication[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [documentType, setDocumentType] = useState(documents[0]);
  const [guestName, setGuestName] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [priorityKind, setPriorityKind] = useState("");
  const [checkNumber, setCheckNumber] = useState("");
  const [checkDate, setCheckDate] = useState("");
  const [priorityChoices, setPriorityChoices] = useState<Record<number, string>>({});

  async function refresh() {
    try {
      const [list, display, appList] = await Promise.all([
        api<{ tickets: Ticket[] }>("/staff/tickets"),
        api<TicketBoard>("/tickets/board"),
        api<{ applications: PendingApplication[] }>("/staff/applications"),
      ]);
      setTickets(list.tickets); setBoard(display); setApplications(appList.applications.filter(app => app.status === "awaiting_purok"));
    } catch (e) { setError((e as Error).message); }
  }
  useEffect(() => { refresh(); const timer = window.setInterval(refresh, 10000); return () => window.clearInterval(timer); }, []);

  async function act(path: string, body: object, success: string) {
    setBusy(true); setError(""); setNotice("");
    try { await api(path, { method: "POST", body: JSON.stringify(body) }); setNotice(success); await refresh(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  async function issue(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const result = await api<{ ticket: Ticket }>("/staff/tickets/on-site", { method: "POST", body: JSON.stringify({ document_type: documentType, guest_name: guestName || null, account_email: accountEmail || null, priority_kind: priorityKind || null }) });
      setNotice(`Issued ${result.ticket.number} for ${result.ticket.date}. Give this number to the resident.`);
      setGuestName(""); setAccountEmail(""); setPriorityKind(""); await refresh();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  async function checkIn(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const result = await api<{ ticket: Ticket }>("/staff/tickets/check-in", { method: "POST", body: JSON.stringify({ number: checkNumber, date: checkDate }) });
      setNotice(`${result.ticket.number} checked in to the priority line.`); setCheckNumber(""); await refresh();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  const priority = tickets.filter(ticket => ticket.status === "waiting" && ticket.type !== "regular").sort((a, b) => (a.queue_order ?? 0) - (b.queue_order ?? 0));
  const regular = tickets.filter(ticket => ticket.status === "waiting" && ticket.type === "regular").sort((a, b) => (a.queue_order ?? 0) - (b.queue_order ?? 0));
  const booked = tickets.filter(ticket => ticket.status === "booked");
  const serving = tickets.find(ticket => ticket.status === "serving");
  const skipped = tickets.filter(ticket => ticket.status === "skipped");

  return <div className="min-h-screen bg-[#edf1ed] px-4 py-6 text-[#17342a] md:px-8"><div className="mx-auto max-w-6xl">
    <button onClick={onBack} className="text-sm font-bold text-[#126149]">← Back to account</button>
    <div className="mt-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-[#b36f13]">Baranggay No-Pila</p><h1 className="font-display mt-1 text-3xl font-bold">Staff queue desk</h1><p className="mt-2 text-sm text-[#64756b]">One service window. Checked-in priority tickets are called before regular tickets.</p></div><a className={secondary} href="/queue" target="_blank" rel="noreferrer">Open public board</a></div>
    {error && <p role="alert" className="mt-5 rounded-xl bg-[#ffe9e4] p-4 text-sm text-[#943b2c]">{error}</p>}
    {notice && <p className="mt-5 rounded-xl bg-[#e7f4eb] p-4 text-sm text-[#126149]">{notice}</p>}
    <div className="mt-6 grid gap-4 md:grid-cols-4">{[["Booked today", booked.length], ["Priority waiting", priority.length], ["Regular waiting", regular.length], ["Missed turns", skipped.length]].map(([label, number]) => <div key={label} className="rounded-2xl bg-white p-5 shadow-sm"><p className="text-xs font-bold uppercase text-[#738079]">{label}</p><p className="font-display mt-2 text-3xl font-bold">{number}</p></div>)}</div>

    <div className="mt-5 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
      <section className="rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-display text-xl font-bold">Window 1 · Service controls</h2>
        {serving ? <div className="mt-5 rounded-2xl border border-[#b8d4c4] bg-[#edf7f0] p-5"><p className="text-xs font-bold uppercase text-[#126149]">Now serving</p><p className="font-display mt-2 text-5xl font-bold">{serving.number}</p><p className="mt-2 text-sm">{serving.name || "Guest"} · {serving.document_type} · {serving.type === "regular" ? "Regular" : "Priority"}</p><div className="mt-5 flex flex-wrap gap-2"><button disabled={busy} onClick={() => act(`/staff/tickets/${serving.id}/action`, { action: "recall" }, `${serving.number} called again.`)} className={secondary}>Call again</button><button disabled={busy} onClick={() => act(`/staff/tickets/${serving.id}/action`, { action: "skip" }, `${serving.number} marked missed.`)} className={secondary}>Missed turn</button><button disabled={busy} onClick={() => act(`/staff/tickets/${serving.id}/action`, { action: "complete" }, `${serving.number} completed.`)} className={button}>Complete</button></div></div> : <div className="mt-5 rounded-2xl bg-[#f5f6f2] p-5"><p className="text-sm text-[#64756b]">No ticket is currently being served.</p><button disabled={busy || !board?.next} onClick={() => act("/staff/tickets/call-next", {}, "Next ticket called to Window 1.")} className={`${button} mt-4`}>Call next: {board?.next?.number || "—"}</button></div>}
        <p className="mt-4 text-xs text-[#738079]">The public board checks for updates. It never advances the line by itself.</p>
      </section>
      <section className="rounded-2xl bg-[#173f32] p-5 text-white shadow-sm"><p className="text-xs font-bold uppercase tracking-widest text-[#bdd5cb]">Public board preview</p><p className="font-display mt-4 text-5xl font-bold">{board?.serving?.number || "—"}</p><p className="mt-2 text-sm text-[#cfe0d9]">Window 1 · {board?.serving?.document_type || "No number called"}</p><p className="mt-6 border-t border-white/20 pt-4 text-sm">Next: <strong>{board?.next?.number || "—"}</strong></p></section>
    </div>

    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <form onSubmit={issue} className="space-y-4 rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-display text-xl font-bold">Issue on-site ticket</h2><p className="text-sm text-[#64756b]">Issue the number after the resident arrives. Confirm priority needs in person.</p>
        <label className="block text-sm font-bold">Document service<select className={`${input} mt-2`} value={documentType} onChange={e => setDocumentType(e.target.value)}>{documents.map(doc => <option key={doc}>{doc}</option>)}</select></label>
        <label className="block text-sm font-bold">Resident name (optional)<input className={`${input} mt-2`} value={guestName} onChange={e => setGuestName(e.target.value)} /></label>
        <label className="block text-sm font-bold">Account email (optional)<input className={`${input} mt-2`} type="email" value={accountEmail} onChange={e => setAccountEmail(e.target.value)} placeholder="Links the ticket to an account" /></label>
        <label className="block text-sm font-bold">Line<select className={`${input} mt-2`} value={priorityKind} onChange={e => setPriorityKind(e.target.value)}><option value="">Regular</option><option value="senior">Priority · Senior citizen</option><option value="pwd">Priority · Person with disability</option><option value="pregnant">Priority · Pregnant</option><option value="assistance">Priority · Needs assistance</option></select></label>
        <button disabled={busy} className={button}>Issue ticket</button>
      </form>
      <form onSubmit={checkIn} className="space-y-4 rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-display text-xl font-bold">Check in appointment</h2><p className="text-sm text-[#64756b]">Check the ticket number and booked date. The resident joins the priority line after check-in.</p>
        <label className="block text-sm font-bold">Appointment number<input className={`${input} mt-2`} value={checkNumber} onChange={e => setCheckNumber(e.target.value)} placeholder="A-001" required /></label>
        <label className="block text-sm font-bold">Appointment date<input className={`${input} mt-2`} type="date" value={checkDate} onChange={e => setCheckDate(e.target.value)} required /></label>
        <button disabled={busy} className={button}>Check in</button>
        <p className="text-xs text-[#738079]">Check-in is allowed during the booked session and its admin-set grace period.</p>
      </form>
    </div>

    <section className="mt-5 rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-display text-xl font-bold">Submitted document forms</h2><p className="mt-1 text-sm text-[#64756b]">When the resident brings the original Purok Clearance, issue a ticket from their saved form.</p>
      {applications.length === 0 && <p className="mt-4 text-sm text-[#738079]">No forms awaiting an in-person check.</p>}
      <div className="mt-3 grid gap-3 md:grid-cols-2">{applications.map(app => <div key={app.id} className="rounded-xl border border-[#e3e9e3] p-4 text-sm"><p className="font-bold">{app.reference} · {app.full_name}</p><p className="mt-1 text-[#64756b]">{app.document_type} · {app.contact_number}</p><button disabled={busy} onClick={() => act(`/staff/applications/${app.id}/issue-ticket`, {}, `Ticket issued for ${app.reference}.`)} className={`${secondary} mt-3`}>Purok received · Issue regular ticket</button></div>)}</div>
    </section>

    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <section className="rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-display text-xl font-bold">Priority line</h2><p className="mt-1 text-xs text-[#64756b]">Appointments and confirmed priority walk-ins, ordered by arrival.</p>{priority.length === 0 && <p className="mt-4 text-sm text-[#738079]">No priority tickets waiting.</p>}{priority.map(ticket => <TicketRow key={ticket.id} ticket={ticket} />)}</section>
      <section className="rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-display text-xl font-bold">Regular line</h2>{regular.length === 0 && <p className="mt-4 text-sm text-[#738079]">No regular tickets waiting.</p>}{regular.map(ticket => <div key={ticket.id} className="mt-4 border-t border-[#e3e9e3] pt-4"><TicketRow ticket={ticket} /><div className="mt-3 flex flex-wrap items-center gap-2"><select className="rounded-lg border border-[#cbd8cf] px-3 py-2 text-xs" value={priorityChoices[ticket.id] || "senior"} onChange={e => setPriorityChoices({ ...priorityChoices, [ticket.id]: e.target.value })}><option value="senior">Senior citizen</option><option value="pwd">Person with disability</option><option value="pregnant">Pregnant</option><option value="assistance">Needs assistance</option></select><button disabled={busy} onClick={() => act(`/staff/tickets/${ticket.id}/promote`, { priority_kind: priorityChoices[ticket.id] || "senior" }, `${ticket.number} moved to priority.`)} className={secondary}>Change to priority</button></div></div>)}</section>
    </div>

    {(booked.length > 0 || skipped.length > 0) && <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <section className="rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-display text-xl font-bold">Booked appointments today</h2>{booked.map(ticket => <TicketRow key={ticket.id} ticket={ticket} />)}</section>
      <section className="rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-display text-xl font-bold">Missed turns</h2>{skipped.map(ticket => <div key={ticket.id} className="mt-4 border-t border-[#e3e9e3] pt-4"><TicketRow ticket={ticket} /><button disabled={busy} onClick={() => act(`/staff/tickets/${ticket.id}/action`, { action: "return" }, `${ticket.number} returned to the line.`)} className={`${secondary} mt-2`}>Return to line</button></div>)}</section>
    </div>}
  </div></div>;
}

function TicketRow({ ticket }: { ticket: Ticket }) {
  return <div className="mt-4 border-t border-[#e3e9e3] pt-4 text-sm"><div className="flex items-start justify-between gap-2"><strong className="font-display text-xl">{ticket.number}</strong><span className="rounded-full bg-[#edf4ee] px-2 py-1 text-xs font-bold text-[#126149]">{ticket.status}</span></div><p className="mt-1 text-[#64756b]">{ticket.name || "Guest"} · {ticket.document_type}</p>{ticket.type === "appointment" && <p className="mt-1 text-xs text-[#738079]">Appointment · {ticket.date} · {ticket.session}</p>}{ticket.original_number && <p className="mt-1 text-xs text-[#738079]">Original number: {ticket.original_number}</p>}</div>;
}

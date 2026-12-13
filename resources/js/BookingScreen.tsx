import { useEffect, useState } from "react";
import { api, type Availability, type Ticket } from "./api";

const documents = ["Barangay Clearance", "Certificate of Indigency", "Cedula"];
const input = "w-full rounded-xl border border-[#d7dfd9] bg-white px-4 py-3 text-sm text-[#17342a] outline-none focus:border-[#126149]";

export default function BookingScreen({ onBack, onBooked, isFilipino }: { onBack: () => void; onBooked: () => void; isFilipino: boolean }) {
  const tr = (en: string, fil: string) => isFilipino ? fil : en;
  const [date, setDate] = useState("");
  const [session, setSession] = useState<"morning" | "afternoon">("morning");
  const [documentType, setDocumentType] = useState(documents[0]);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ticket, setTicket] = useState<Ticket | null>(null);

  useEffect(() => {
    if (!date) { setAvailability(null); return; }
    api<Availability>(`/appointments/availability?date=${encodeURIComponent(date)}`).then(setAvailability).catch(e => setError((e as Error).message));
  }, [date]);

  async function book(event: React.FormEvent) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const result = await api<{ ticket: Ticket }>("/appointments", { method: "POST", body: JSON.stringify({ date, session, document_type: documentType }) });
      setTicket(result.ticket);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  return <div className="mx-auto min-h-screen max-w-md bg-[#f5f6f2] px-5 py-7 text-[#17342a]">
    <button onClick={onBack} className="rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#126149]">← {tr("Home", "Simula")}</button>
    {ticket ? <div className="mt-8 rounded-3xl border border-[#b9d3c6] bg-white p-6 text-center shadow-sm">
      <p className="text-xs font-bold uppercase tracking-widest text-[#b36f13]">{tr("Appointment booked", "Naka-book ang appointment")}</p>
      <h1 className="font-display mt-3 text-4xl font-bold text-[#126149]">{ticket.number}</h1>
      <p className="mt-3 font-bold">{ticket.date} · {ticket.session === "morning" ? tr("Morning", "Umaga") : tr("Afternoon", "Hapon")}</p>
      <p className="mt-1 text-sm text-[#64756b]">{ticket.document_type}</p>
      <p className="mt-5 text-sm leading-6 text-[#64756b]">{tr("Bring this number and your appointment date to the hall. Staff will check you in before you enter the priority queue. Bring your original Purok Clearance for document processing.", "Dalhin ang numero at petsa ng appointment sa barangay hall. Iche-check in ka ng staff bago mapasama sa priority queue. Dalhin ang orihinal na Purok Clearance para sa pagproseso ng dokumento.")}</p>
      <button onClick={onBooked} className="mt-6 w-full rounded-xl bg-[#126149] px-4 py-3 font-bold text-white">{tr("View my ticket", "Tingnan ang aking ticket")}</button>
    </div> : <>
      <p className="mt-8 text-xs font-bold uppercase tracking-[0.2em] text-[#b36f13]">{tr("Online ticket", "Online ticket")}</p>
      <h1 className="font-display mt-2 text-3xl font-bold">{tr("Book an appointment", "Mag-book ng appointment")}</h1>
      <p className="mt-3 text-sm leading-6 text-[#64756b]">{tr("Choose a date and session. There are two morning and two afternoon places each working day.", "Pumili ng petsa at sesyon. May dalawang slot sa umaga at dalawang slot sa hapon sa bawat araw na bukas.")}</p>
      <form onSubmit={book} className="mt-7 space-y-5">
        <label className="block text-sm font-bold">{tr("Document service", "Serbisyo")}<select className={`${input} mt-2`} value={documentType} onChange={e => setDocumentType(e.target.value)}>{documents.map(doc => <option key={doc}>{doc}</option>)}</select></label>
        <label className="block text-sm font-bold">{tr("Appointment date", "Petsa ng appointment")}<input className={`${input} mt-2`} type="date" value={date} onChange={e => setDate(e.target.value)} required /></label>
        {availability && <div className="rounded-2xl border border-[#dce2dc] bg-white p-4 text-sm">
          {!availability.bookable && <p className="font-bold text-[#943b2c]">{tr("This date is not open for booking.", "Hindi bukas ang petsang ito para sa booking.")}</p>}
          {availability.bookable && <><p>{tr("Morning", "Umaga")}: {availability.hours.morning.join("–")} · {availability.morning_remaining} {tr("places left", "slot na natitira")}</p><p className="mt-2">{tr("Afternoon", "Hapon")}: {availability.hours.afternoon.join("–")} · {availability.afternoon_remaining} {tr("places left", "slot na natitira")}</p></>}
        </div>}
        <label className="block text-sm font-bold">{tr("Session", "Sesyon")}<select className={`${input} mt-2`} value={session} onChange={e => setSession(e.target.value as "morning" | "afternoon")}><option value="morning">{tr("Morning", "Umaga")}</option><option value="afternoon">{tr("Afternoon", "Hapon")}</option></select></label>
        {error && <p role="alert" className="rounded-xl bg-[#ffe9e4] p-4 text-sm text-[#943b2c]">{error}</p>}
        <button disabled={busy || !availability?.bookable || (session === "morning" ? availability.morning_remaining : availability.afternoon_remaining) === 0} className="w-full rounded-xl bg-[#126149] px-5 py-3.5 font-bold text-white disabled:opacity-50">{tr("Confirm appointment", "Kumpirmahin ang appointment")}</button>
      </form>
    </>}
  </div>;
}

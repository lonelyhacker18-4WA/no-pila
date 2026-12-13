import { useEffect, useState } from "react";
import { api, type TicketBoard } from "./api";

export default function QueueBoard({ priorityOnly = false }: { priorityOnly?: boolean }) {
  const [board, setBoard] = useState<TicketBoard | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const refresh = () => api<TicketBoard>("/tickets/board").then(setBoard).catch(e => setError((e as Error).message));
    refresh(); const timer = window.setInterval(refresh, 10000);
    return () => window.clearInterval(timer);
  }, []);
  const serving = priorityOnly && board?.serving?.type === "regular" ? null : board?.serving;
  const next = priorityOnly ? board?.priority[0] : board?.next;
  return <div className="min-h-screen bg-[#e6ebe6] px-4 py-6 text-[#17342a] md:px-8">
    <div className="mx-auto max-w-5xl">
      <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-[#b36f13]">Baranggay No-Pila</p><h1 className="font-display mt-1 text-3xl font-bold md:text-4xl">{priorityOnly ? "Priority queue" : "Live queue"}</h1><p className="mt-1 text-sm text-[#64756b]">Barangay Poblacion, Valencia City · {board?.date || "Today"}</p></div><a href="/" className="rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#126149]">Resident app</a></header>
      <nav className="mt-6 flex gap-2"><a href="/queue" className={`rounded-xl px-4 py-2.5 text-sm font-bold ${!priorityOnly ? "bg-[#126149] text-white" : "bg-white text-[#126149]"}`}>All tickets</a><a href="/queue/priority" className={`rounded-xl px-4 py-2.5 text-sm font-bold ${priorityOnly ? "bg-[#126149] text-white" : "bg-white text-[#126149]"}`}>Priority screen</a></nav>
      {error && <p role="alert" className="mt-5 rounded-xl bg-[#ffe9e4] p-4 text-sm text-[#943b2c]">{error}</p>}
      <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-3xl bg-[#173f32] p-7 text-center text-white shadow-xl"><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#bdd5cb]">Now serving · Window 1</p><p className="font-display mt-4 text-7xl font-bold md:text-8xl">{serving?.number || "—"}</p><p className="mt-3 text-lg text-[#cfe0d9]">{serving?.document_type || "Waiting for staff to call a number"}</p><p className="mt-2 text-sm text-[#cfe0d9]">{serving?.type === "regular" ? "Regular" : serving ? "Priority" : ""}</p></section>
        <section className="rounded-3xl bg-white p-6 shadow-sm"><p className="text-xs font-bold uppercase tracking-widest text-[#758179]">Next waiting</p><p className="font-display mt-3 text-5xl font-bold text-[#126149]">{next?.number || "—"}</p><p className="mt-2 text-sm text-[#64756b]">{next?.type === "regular" ? "Regular" : next ? "Priority" : "No one waiting"}</p><div className="mt-7 grid grid-cols-2 gap-3"><div className="rounded-xl bg-[#e9f4ed] p-4"><p className="text-xs font-bold text-[#547666]">Priority waiting</p><p className="font-display mt-1 text-3xl font-bold">{board?.priority.length ?? 0}</p></div><div className="rounded-xl bg-[#f5f6f2] p-4"><p className="text-xs font-bold text-[#738079]">Regular waiting</p><p className="font-display mt-1 text-3xl font-bold">{board?.regular.length ?? 0}</p></div></div></section>
      </div>
      <div className={`mt-5 grid gap-5 ${priorityOnly ? "" : "lg:grid-cols-2"}`}>
        <section className="rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-display text-xl font-bold">Priority line</h2><p className="mt-1 text-xs text-[#64756b]">Checked-in appointments and confirmed priority walk-ins</p><div className="mt-4 flex flex-wrap gap-2">{board?.priority.length ? board.priority.map(ticket => <span key={ticket.number} className="rounded-xl bg-[#e9f4ed] px-4 py-3 font-display text-xl font-bold text-[#126149]">{ticket.number}</span>) : <p className="text-sm text-[#738079]">No priority tickets waiting.</p>}</div></section>
        {!priorityOnly && <section className="rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-display text-xl font-bold">Regular line</h2><div className="mt-4 flex flex-wrap gap-2">{board?.regular.length ? board.regular.map(ticket => <span key={ticket.number} className="rounded-xl bg-[#f2f4f0] px-4 py-3 font-display text-xl font-bold">{ticket.number}</span>) : <p className="text-sm text-[#738079]">No regular tickets waiting.</p>}</div></section>}
      </div>
      <p className="mt-6 text-center text-xs text-[#738079]">The screen checks for staff updates every 10 seconds. Numbers change only after staff action.</p>
    </div>
  </div>;
}

import { useEffect, useState, type FormEvent } from "react";
import { api, type User } from "./api";

type AccountsResponse = { accounts: User[]; page: number; last_page: number; total: number };
type AccountForm = { name: string; email: string; birth_date: string; phone_number: string };

const input = "w-full rounded-xl border border-[#cbd8cf] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#126149]";
const button = "rounded-xl bg-[#126149] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50";
const blankForm = (): AccountForm => ({ name: "", email: "", birth_date: "", phone_number: "" });

export default function AccountManagement({ role }: { role: "resident" | "staff" }) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [results, setResults] = useState<AccountsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [createForm, setCreateForm] = useState<AccountForm>(blankForm());
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [editing, setEditing] = useState<User | null>(null);
  const [editForm, setEditForm] = useState<AccountForm>(blankForm());
  const [editPassword, setEditPassword] = useState("");
  const [editPasswordConfirmation, setEditPasswordConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => { setQuery(search.trim()); setPage(1); }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let current = true;
    setLoading(true);
    api<AccountsResponse>(`/admin/accounts?role=${role}&q=${encodeURIComponent(query)}&page=${page}`)
      .then(data => { if (current) { setResults(data); setError(""); } })
      .catch(e => { if (current) setError((e as Error).message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [role, query, page, refreshKey]);

  async function createAccount(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      if (password !== passwordConfirmation) throw new Error("Passwords do not match.");
      const endpoint = role === "staff" ? "/admin/staff" : "/admin/accounts";
      const response = await api<{ message: string }>(endpoint, { method: "POST", body: JSON.stringify({ ...createForm, password, password_confirmation: passwordConfirmation }) });
      setNotice(response.message); setCreateForm(blankForm()); setPassword(""); setPasswordConfirmation("");
      setRefreshKey(key => key + 1);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  function startEditing(account: User) {
    setEditing(account);
    setEditForm({ name: account.name, email: account.email, birth_date: account.birth_date ?? "", phone_number: account.phone_number ?? "" });
    setEditPassword(""); setEditPasswordConfirmation("");
    setError(""); setNotice("");
  }

  async function saveAccount(event: FormEvent) {
    event.preventDefault(); if (!editing) return;
    setBusy(true); setError(""); setNotice("");
    try {
      if (editPassword !== editPasswordConfirmation) throw new Error("Passwords do not match.");
      const changes = { ...editForm, birth_date: editForm.birth_date || null, phone_number: editForm.phone_number || null, ...(editPassword ? { password: editPassword, password_confirmation: editPasswordConfirmation } : {}) };
      await api(`/admin/accounts/${editing.id}`, { method: "PATCH", body: JSON.stringify(changes) });
      setNotice(`${editForm.name} updated.`); setEditing(null); setEditPassword(""); setEditPasswordConfirmation(""); setRefreshKey(key => key + 1);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  async function toggleActive(account: User) {
    setBusy(true); setError(""); setNotice("");
    try {
      await api(`/admin/accounts/${account.id}`, { method: "PATCH", body: JSON.stringify({ active: !account.active }) });
      setNotice(`${account.name} ${account.active ? "deactivated" : "reactivated"}.`);
      setRefreshKey(key => key + 1);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  const fields = (form: AccountForm, setForm: (form: AccountForm) => void, detailsRequired = true) => <div className="grid gap-3 sm:grid-cols-2">
    <label className="block text-sm font-bold">Full name<input className={`${input} mt-2`} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></label>
    <label className="block text-sm font-bold">Email<input className={`${input} mt-2`} type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required /></label>
    <label className="block text-sm font-bold">Date of birth<input className={`${input} mt-2`} type="date" value={form.birth_date} onChange={e => setForm({ ...form, birth_date: e.target.value })} required={detailsRequired} /></label>
    <label className="block text-sm font-bold">Phone number<input className={`${input} mt-2`} type="tel" value={form.phone_number} onChange={e => setForm({ ...form, phone_number: e.target.value })} placeholder="09XX XXX XXXX" required={detailsRequired} /></label>
  </div>;

  return <div className="mt-6 space-y-5">
    {error && <p role="alert" className="rounded-xl bg-[#ffe9e4] p-4 text-sm text-[#943b2c]">{error}</p>}
    {notice && <p className="rounded-xl bg-[#e7f4eb] p-4 text-sm text-[#126149]">{notice}</p>}

    <form onSubmit={createAccount} className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="font-display text-xl font-bold">Create {role} account</h2>
      <p className="text-sm text-[#64756b]">Set the password the account holder will use to sign in.</p>
      {fields(createForm, setCreateForm)}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-bold">Password<input className={`${input} mt-2`} type="password" autoComplete="new-password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required /><span className="mt-1 block text-xs font-normal text-[#64756b]">At least 8 characters</span></label>
        <label className="block text-sm font-bold">Confirm password<input className={`${input} mt-2`} type="password" autoComplete="new-password" minLength={8} value={passwordConfirmation} onChange={e => setPasswordConfirmation(e.target.value)} required /></label>
      </div>
      <button disabled={busy} className={button}>Create {role} account</button>
    </form>

    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="font-display text-xl font-bold">{role === "resident" ? "Resident accounts" : "Staff accounts"}</h2>
      <label className="mt-4 block max-w-xl text-sm font-bold">Search {role} accounts<input className={`${input} mt-2`} value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, age, phone number, or email" type="search" /></label>
      <p className="mt-2 text-xs text-[#738079]">{loading ? "Searching…" : `${results?.total ?? 0} account${results?.total === 1 ? "" : "s"} found`}</p>
      {!loading && results?.accounts.length === 0 && <p className="mt-4 text-sm text-[#64756b]">No matching accounts.</p>}
      {results?.accounts.map(account => <div key={account.id} className="mt-4 border-t border-[#e4eae5] pt-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="font-bold">{account.name}</p><p className="mt-1 text-sm text-[#64756b]">{account.email}</p><p className="mt-1 text-sm text-[#64756b]">{account.role === "staff" ? "Staff" : "Resident"} · {account.active ? "Active" : "Inactive"} · Age {account.age ?? "Not provided"}</p><p className="mt-1 text-sm text-[#64756b]">{account.phone_number ?? "Phone not provided"} · Born {account.birth_date ?? "Not provided"}</p></div>
          <div className="flex flex-wrap gap-2"><button type="button" onClick={() => startEditing(account)} className="rounded-xl border border-[#cbd8cf] px-3 py-2 text-sm font-bold text-[#126149]">Edit</button><button type="button" disabled={busy} onClick={() => toggleActive(account)} className="rounded-xl border border-[#cbd8cf] px-3 py-2 text-sm font-bold text-[#126149] disabled:opacity-50">{account.active ? "Deactivate" : "Reactivate"}</button></div>
        </div>
      </div>)}
      <div className="mt-5 flex items-center gap-3"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)} className="rounded-xl border border-[#cbd8cf] px-3 py-2 text-sm font-bold disabled:opacity-40">Previous</button><span className="text-sm">Page {results?.page ?? page} of {results?.last_page ?? 1}</span><button type="button" disabled={page >= (results?.last_page ?? 1) || loading} onClick={() => setPage(value => value + 1)} className="rounded-xl border border-[#cbd8cf] px-3 py-2 text-sm font-bold disabled:opacity-40">Next</button></div>
    </section>

    {editing && <form onSubmit={saveAccount} className="space-y-4 rounded-2xl border border-[#b9d3c6] bg-white p-5 shadow-sm">
      <h2 className="font-display text-xl font-bold">Edit {editing.role} account</h2>
      {fields(editForm, setEditForm, false)}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-bold">New password<input className={`${input} mt-2`} type="password" autoComplete="new-password" minLength={8} value={editPassword} onChange={e => setEditPassword(e.target.value)} /><span className="mt-1 block text-xs font-normal text-[#64756b]">Leave blank to keep the current password.</span></label>
        <label className="block text-sm font-bold">Confirm new password<input className={`${input} mt-2`} type="password" autoComplete="new-password" minLength={8} value={editPasswordConfirmation} onChange={e => setEditPasswordConfirmation(e.target.value)} required={Boolean(editPassword)} /></label>
      </div>
      <div className="flex gap-2"><button disabled={busy} className={button}>Save changes</button><button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-[#cbd8cf] px-4 py-2.5 text-sm font-bold">Cancel</button></div>
    </form>}
  </div>;
}

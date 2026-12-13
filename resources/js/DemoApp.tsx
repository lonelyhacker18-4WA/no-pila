import { useEffect, useState, type ReactNode } from "react";
import { api, type Application, type Ticket, type User } from "./api";
import StaffDesk from "./StaffDesk";
import AdminDashboard from "./AdminDashboard";
import BookingScreen from "./BookingScreen";

type IconName =
  | "arrow"
  | "bell"
  | "certificate"
  | "check"
  | "chevron"
  | "clock"
  | "document"
  | "home"
  | "info"
  | "location"
  | "menu"
  | "phone"
  | "queue"
  | "shield"
  | "users";

function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  const paths: Record<IconName, ReactNode> = {
    arrow: <path d="m9 18 6-6-6-6" />,
    bell: <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />,
    certificate: (
      <>
        <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <path d="M9 3h6v4H9zM8 12h8M8 16h5" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    chevron: <path d="m6 9 6 6 6-6" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    document: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6M8 13h8M8 17h6" />
      </>
    ),
    home: (
      <>
        <path d="m3 11 9-8 9 8" />
        <path d="M5 10v10h14V10M9 20v-6h6v6" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </>
    ),
    location: (
      <>
        <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.4 1.8.6 2.8.7a2 2 0 0 1 1.7 2.1Z" />,
    queue: (
      <>
        <path d="M8 6h13M8 12h13M8 18h13" />
        <circle cx="3" cy="6" r=".7" fill="currentColor" stroke="none" />
        <circle cx="3" cy="12" r=".7" fill="currentColor" stroke="none" />
        <circle cx="3" cy="18" r=".7" fill="currentColor" stroke="none" />
      </>
    ),
    shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />,
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
      </>
    ),
  };

  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

const services = [
  {
    title: "Barangay Clearance",
    titleFil: "Barangay Clearance",
    description: "For employment, business, and other legal purposes.",
    descriptionFil: "Para sa trabaho, negosyo, at iba pang legal na pangangailangan.",
    icon: "document" as IconName,
    wait: "25–35 min",
    people: 12,
    color: "bg-[#e6f3ee] text-[#126149]",
  },
  {
    title: "Certificate of Indigency",
    titleFil: "Katibayan ng Kahirapan",
    description: "For medical, educational, and financial assistance.",
    descriptionFil: "Para sa tulong medikal, pang-edukasyon, at pinansyal.",
    icon: "certificate" as IconName,
    wait: "15–25 min",
    people: 7,
    color: "bg-[#fef0d7] text-[#9a5a04]",
  },
  {
    title: "Cedula",
    titleFil: "Cedula",
    description: "Apply for a Community Tax Certificate.",
    descriptionFil: "Mag-apply para sa Community Tax Certificate.",
    icon: "users" as IconName,
    wait: "20–30 min",
    people: 9,
    color: "bg-[#e8edfa] text-[#334d9a]",
  },
];

type AuthMode = "login" | "register" | "forgot";
type AuthStep = "details" | "reset" | "success";

function ageFromBirthDate(value: string): number | null {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  const today = new Date();
  let age = today.getFullYear() - year;
  if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) age--;
  return age >= 0 ? age : null;
}

function AuthScreen({
  isFilipino,
  onBack,
  onLanguageChange,
  onAuthenticated,
}: {
  isFilipino: boolean;
  onBack: () => void;
  onLanguageChange: () => void;
  onAuthenticated: (user: User) => void;
}) {
  const tr = (english: string, filipino: string) => isFilipino ? filipino : english;
  const [mode, setMode] = useState<AuthMode>("login");
  const [step, setStep] = useState<AuthStep>("details");
  const [identifier, setIdentifier] = useState("");
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [notice, setNotice] = useState("");
  const resetToken = window.location.pathname.startsWith("/reset-password/") ? window.location.pathname.split("/")[2] : null;
  useEffect(() => {
    if (resetToken) {
      setMode("forgot");
      setStep("reset");
      setIdentifier(new URLSearchParams(window.location.search).get("email") || "");
    }
  }, [resetToken]);
  const inputClass = "w-full rounded-xl border border-[#d7dfd9] bg-white px-4 py-3.5 text-sm text-[#17342a] outline-none transition placeholder:text-[#9aa59f] focus:border-[#126149] focus:ring-4 focus:ring-[#126149]/10";

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setStep("details");
    setPassword("");
    setNewPassword("");
    setNotice("");
  }

  async function submitDetails(event: React.FormEvent) {
    event.preventDefault();
    setNotice("");
    if (!identifier.trim()) {
      setNotice(tr("Enter your email address.", "Ilagay ang iyong email address."));
      return;
    }
    try {
      if (mode === "login") {
        const result = await api<{ user: User }>("/login", { method: "POST", body: JSON.stringify({ email: identifier, password }) });
        onAuthenticated(result.user);
      } else if (mode === "register") {
        await api("/register", { method: "POST", body: JSON.stringify({ name, email: identifier, birth_date: birthDate, phone_number: phoneNumber, password, password_confirmation: confirmation }) });
        setMode("login");
        setPassword("");
        setConfirmation("");
        setNotice(tr("Account created. Please sign in to continue.", "Nagawa na ang account. Mag-sign in upang magpatuloy."));
      } else {
        await api("/forgot-password", { method: "POST", body: JSON.stringify({ email: identifier }) });
        setNotice(tr("If an account exists, a password reset link has been sent. Check your email.", "Kung may account, naipadala ang reset link. Tingnan ang iyong email."));
      }
    } catch (error) { setNotice((error as Error).message); }
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault();
    if (newPassword.length < 8) {
      setNotice(tr("Password must be at least 8 characters.", "Ang password ay dapat may hindi bababa sa 8 karakter."));
      return;
    }
    try {
      await api("/reset-password", { method: "POST", body: JSON.stringify({ token: resetToken, email: identifier, password: newPassword, password_confirmation: confirmation }) });
      window.history.replaceState({}, "", "/");
      setNotice("");
      setStep("success");
    } catch (error) { setNotice((error as Error).message); }
  }

  const title = mode === "login"
    ? tr("Welcome back", "Maligayang pagbabalik")
    : mode === "register"
      ? tr("Create your account", "Gumawa ng account")
      : tr("Reset your password", "Palitan ang iyong password");

  const description = mode === "login"
    ? tr("Sign in to view your ticket and applications.", "Mag-sign in upang makita ang iyong ticket at mga aplikasyon.")
    : mode === "register"
      ? tr("Register to save your ticket and applications in your account.", "Mag-register upang i-save ang iyong ticket at mga aplikasyon sa account mo.")
      : tr("We’ll email you a password reset link.", "Magpapadala kami ng reset link sa iyong email.");

  return (
    <div className="mx-auto min-h-screen max-w-md bg-[#f5f6f2] text-[#17342a] shadow-[0_0_60px_rgba(23,52,42,0.12)]">
      <header className="flex items-center justify-between border-b border-[#dce2db] bg-white px-4 py-3.5">
        <button onClick={onBack} className="grid size-10 place-items-center rounded-xl bg-[#eef2ee] text-[#274a3d]" aria-label={tr("Go back", "Bumalik")}>
          <Icon name="arrow" className="size-5 rotate-180" />
        </button>
        <p className="font-display font-bold">Baranggay No-Pila</p>
        <button onClick={onLanguageChange} className="rounded-lg bg-[#edf1ed] px-3 py-2 text-xs font-bold text-[#53635b]">
          {isFilipino ? "FIL" : "EN"}
        </button>
      </header>

      <main className="px-5 py-8">
        <div className="mb-7">
          <span className="grid size-12 place-items-center rounded-2xl bg-[#126149] text-white shadow-[0_8px_22px_rgba(18,97,73,0.18)]">
            <Icon name={mode === "forgot" ? "shield" : "users"} />
          </span>
          <h1 className="font-display mt-5 text-3xl font-bold tracking-tight">{step === "reset" ? tr("Create a new password", "Gumawa ng bagong password") : title}</h1>
          <p className="mt-2 text-sm leading-6 text-[#6b7972]">
            {step === "reset"
                ? tr("Choose a strong password you haven’t used before.", "Pumili ng matibay na password na hindi mo pa nagagamit.")
                : step === "success"
                  ? tr("Your account is ready to use.", "Handa nang gamitin ang iyong account.")
                  : description}
          </p>
        </div>

        {step === "details" && (
          <form onSubmit={submitDetails} className="space-y-4">
            {mode === "register" && <label className="block">
              <span className="mb-2 block text-sm font-bold">{tr("Full name", "Buong pangalan")}</span>
              <input value={name} onChange={(event) => setName(event.target.value)} className={inputClass} autoComplete="name" required />
            </label>}
            {mode === "register" && <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-sm font-bold">{tr("Date of birth", "Petsa ng kapanganakan")}</span>
                <input value={birthDate} onChange={(event) => setBirthDate(event.target.value)} className={inputClass} type="date" required />
                {ageFromBirthDate(birthDate) !== null && <span className="mt-1 block text-xs text-[#6b7972]">{tr("Age", "Edad")}: {ageFromBirthDate(birthDate)}</span>}
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-bold">{tr("Phone number", "Numero ng telepono")}</span>
                <input value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value)} className={inputClass} type="tel" inputMode="tel" autoComplete="tel" placeholder="09XX XXX XXXX" required />
              </label>
            </div>}
            <label className="block">
              <span className="mb-2 block text-sm font-bold">{tr("Email address", "Email address")}</span>
              <input value={identifier} onChange={(event) => setIdentifier(event.target.value)} className={inputClass} type="email" placeholder="name@email.com" autoComplete="email" required />
            </label>
            {mode !== "forgot" && (
              <label className="block">
                <span className="mb-2 block text-sm font-bold">{tr("Password", "Password")}</span>
                <input value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} type="password" placeholder={tr("Enter your password", "Ilagay ang iyong password")} autoComplete={mode === "register" ? "new-password" : "current-password"} />
                {mode === "register" && <span className="mt-2 block text-xs text-[#7b8781]">{tr("Use at least 8 characters.", "Gumamit ng hindi bababa sa 8 karakter.")}</span>}
              </label>
            )}
            {mode === "register" && <label className="block">
              <span className="mb-2 block text-sm font-bold">{tr("Confirm password", "Kumpirmahin ang password")}</span>
              <input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className={inputClass} type="password" autoComplete="new-password" required />
            </label>}
            {mode === "login" && (
              <button type="button" onClick={() => changeMode("forgot")} className="block text-sm font-bold text-[#126149]">
                {tr("Forgot password?", "Nakalimutan ang password?")}
              </button>
            )}
            {notice && <p className="rounded-xl bg-[#fff0df] px-4 py-3 text-sm font-medium text-[#8b5311]">{notice}</p>}
            <button type="submit" className="w-full rounded-xl bg-[#126149] px-5 py-3.5 font-bold text-white shadow-[0_8px_22px_rgba(18,97,73,0.18)] active:scale-[0.98]">
              {mode === "login" ? tr("Sign in", "Mag-sign in") : mode === "register" ? tr("Create account", "Gumawa ng account") : tr("Send reset link", "Ipadala ang reset link")}
            </button>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={savePassword} className="space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm font-bold">{tr("New password", "Bagong password")}</span>
              <input value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={inputClass} type="password" placeholder={tr("At least 8 characters", "Hindi bababa sa 8 karakter")} autoComplete="new-password" />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-bold">{tr("Confirm new password", "Kumpirmahin ang bagong password")}</span>
              <input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className={inputClass} type="password" autoComplete="new-password" required />
            </label>
            {notice && <p className="rounded-xl bg-[#fff0df] px-4 py-3 text-sm font-medium text-[#8b5311]">{notice}</p>}
            <button type="submit" className="w-full rounded-xl bg-[#126149] px-5 py-3.5 font-bold text-white active:scale-[0.98]">{tr("Save new password", "I-save ang bagong password")}</button>
          </form>
        )}

        {step === "success" && (
          <div className="rounded-2xl border border-[#b9d3c6] bg-[#eaf4ef] p-5">
            <span className="grid size-12 place-items-center rounded-full bg-[#126149] text-white"><Icon name="check" /></span>
            <h2 className="font-display mt-4 text-xl font-bold">{mode === "login" ? tr("Signed in successfully", "Matagumpay na naka-sign in") : mode === "register" ? tr("Account verified", "Kumpirmado na ang account") : tr("Password updated", "Napalitan na ang password")}</h2>
            <p className="mt-2 text-sm leading-6 text-[#5d7067]">{tr("You can now continue to Baranggay No-Pila.", "Maaari ka nang magpatuloy sa Baranggay No-Pila.")}</p>
            <button onClick={onBack} className="mt-5 w-full rounded-xl bg-[#126149] px-5 py-3.5 font-bold text-white">{tr("Continue to home", "Magpatuloy sa simula")}</button>
          </div>
        )}

        {step === "details" && (
          <div className="mt-7 border-t border-[#dfe4df] pt-6 text-center text-sm text-[#6d7973]">
            {mode === "login" ? tr("Don’t have an account?", "Wala pang account?") : tr("Already have an account?", "May account na?")}{" "}
            <button onClick={() => changeMode(mode === "login" ? "register" : "login")} className="font-bold text-[#126149]">
              {mode === "login" ? tr("Create account", "Gumawa ng account") : tr("Sign in", "Mag-sign in")}
            </button>
          </div>
        )}

        <div className="mt-8 flex items-center justify-center gap-2 text-xs text-[#7b8781]"><Icon name="shield" className="size-4" /> {tr("Your personal information is protected.", "Protektado ang iyong personal na impormasyon.")}</div>
      </main>
    </div>
  );
}

function ApplicationForm({
  initialDocument,
  isFilipino,
  onBack,
  onViewAccount,
}: {
  initialDocument: string;
  isFilipino: boolean;
  onBack: () => void;
  onViewAccount: () => void;
}) {
  const tr = (english: string, filipino: string) => isFilipino ? filipino : english;
  const [documentType, setDocumentType] = useState(initialDocument || "Barangay Clearance");
  const [fullName, setFullName] = useState("");
  const [address, setAddress] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [civilStatus, setCivilStatus] = useState("");
  const [purpose, setPurpose] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [signature, setSignature] = useState<File | null>(null);
  const [purokConfirmed, setPurokConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [reference, setReference] = useState("");
  const inputClass = "w-full rounded-xl border border-[#d7dfd9] bg-white px-4 py-3.5 text-sm text-[#17342a] outline-none transition placeholder:text-[#9aa59f] focus:border-[#126149] focus:ring-4 focus:ring-[#126149]/10";
  const applicationDate = new Intl.DateTimeFormat(isFilipino ? "fil-PH" : "en-PH", { dateStyle: "long" }).format(new Date());

  const age = birthDate
    ? Math.max(0, Math.floor((Date.now() - new Date(birthDate).getTime()) / 31557600000))
    : "";

  async function submitApplication(event: React.FormEvent) {
    event.preventDefault();
    if (!fullName || !address || !birthDate || !civilStatus || !purpose || !contactNumber) {
      setError(tr("Please complete all required fields.", "Kumpletuhin ang lahat ng kinakailangang detalye."));
      return;
    }
    if (!signature) {
      setError(tr("Please upload an image of your signature.", "Mag-upload ng larawan ng iyong pirma."));
      return;
    }
    if (!purokConfirmed) {
      setError(tr("You must confirm that you will personally submit your Purok Clearance.", "Kailangang kumpirmahin na personal mong isusumite ang iyong Purok Clearance."));
      return;
    }
    setError("");
    const data = new FormData();
    data.append("document_type", documentType === "Katibayan ng Kahirapan" ? "Certificate of Indigency" : documentType);
    data.append("full_name", fullName);
    data.append("address", address);
    data.append("birth_date", birthDate);
    data.append("civil_status", civilStatus);
    data.append("purpose", purpose);
    data.append("contact_number", contactNumber);
    data.append("signature", signature);
    data.append("purok_confirmed", "1");
    try {
      const result = await api<{ reference: string }>("/applications", { method: "POST", body: data });
      setReference(result.reference);
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) { setError((error as Error).message); }
  }

  if (submitted) {
    return (
      <div className="mx-auto min-h-screen max-w-md bg-[#f5f6f2] px-5 py-12 text-[#17342a] shadow-[0_0_60px_rgba(23,52,42,0.12)]">
        <div className="rounded-3xl border border-[#b9d3c6] bg-white p-6 text-center shadow-[0_18px_50px_rgba(37,73,58,0.10)]">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#126149] text-white"><Icon name="check" className="size-8" /></span>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-[#b36f13]">{tr("Application submitted", "Naisumite ang aplikasyon")}</p>
          <h1 className="font-display mt-2 text-2xl font-bold">{tr("Your form is ready for review", "Handa nang suriin ang iyong form")}</h1>
          <p className="mt-3 text-sm leading-6 text-[#68776f]">{tr("Your application is saved in your account. Bring your original Purok Clearance to the barangay hall.", "Naka-save ang iyong aplikasyon sa account mo. Dalhin ang orihinal na Purok Clearance sa barangay hall.")}</p>
          <div className="mt-6 rounded-2xl bg-[#173f32] px-5 py-6 text-white">
            <p className="text-xs font-bold uppercase tracking-widest text-[#bdd5cb]">{tr("Reference number", "Reference number")}</p>
            <p className="font-display mt-2 text-4xl font-bold">{reference}</p>
            <p className="mt-2 text-xs text-[#cfe0d9]">{documentType}</p>
          </div>
          <div className="mt-5 flex gap-3 rounded-xl bg-[#fff4df] p-4 text-left text-sm text-[#79511b]">
            <Icon name="info" className="mt-0.5 size-5 shrink-0" />
            <p><strong>{tr("Important:", "Mahalaga:")}</strong> {tr("Your application cannot be processed until the original Purok Clearance is submitted personally.", "Hindi mapoproseso ang aplikasyon hangga’t hindi personal na naisusumite ang orihinal na Purok Clearance.")}</p>
          </div>
          <button onClick={onViewAccount} className="mt-6 w-full rounded-xl bg-[#126149] px-5 py-3.5 font-bold text-white">{tr("View my account", "Tingnan ang account ko")}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-screen max-w-md bg-[#f5f6f2] text-[#17342a] shadow-[0_0_60px_rgba(23,52,42,0.12)]">
      <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-[#dce2db] bg-white/95 px-4 py-3.5 backdrop-blur">
        <button onClick={onBack} className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eef2ee] text-[#274a3d]" aria-label={tr("Go back", "Bumalik")}>
          <Icon name="arrow" className="size-5 rotate-180" />
        </button>
        <div>
          <p className="font-display font-bold">{tr("Document application", "Aplikasyon ng dokumento")}</p>
          <p className="text-xs text-[#748078]">Barangay Poblacion, Valencia City</p>
        </div>
      </header>

      <main className="px-5 py-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b36f13]">{tr("Application form", "Application form")}</p>
          <h1 className="font-display mt-2 text-3xl font-bold">{tr("Resident information", "Impormasyon ng residente")}</h1>
          <p className="mt-2 text-sm leading-6 text-[#6b7972]">{tr("Provide accurate information as it should appear on your document.", "Ilagay ang tamang impormasyon ayon sa dapat lumabas sa iyong dokumento.")}</p>
        </div>

        <div className="mt-6 flex gap-3 rounded-2xl border border-[#e4c88d] bg-[#fff7e7] p-4 text-sm leading-6 text-[#754e16]">
          <Icon name="info" className="mt-0.5 size-5 shrink-0" />
          <p><strong>{tr("Mandatory requirement:", "Mandatory requirement:")}</strong> {tr("An original Purok Clearance is required for every document. You must bring and submit it personally at the barangay hall.", "Kailangan ang orihinal na Purok Clearance para sa lahat ng dokumento. Dapat itong dalhin at personal na isumite sa barangay hall.")}</p>
        </div>

        <form onSubmit={submitApplication} className="mt-7 space-y-5">
          <label className="block">
            <span className="mb-2 block text-sm font-bold">{tr("Document requested", "Dokumentong kailangan")} *</span>
            <select value={documentType} onChange={(event) => setDocumentType(event.target.value)} className={inputClass}>
              <option>Barangay Clearance</option>
              <option value={isFilipino ? "Katibayan ng Kahirapan" : "Certificate of Indigency"}>{tr("Certificate of Indigency", "Katibayan ng Kahirapan")}</option>
              <option>Cedula</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-bold">{tr("Full name", "Buong pangalan")} *</span>
            <input value={fullName} onChange={(event) => setFullName(event.target.value)} className={inputClass} placeholder={tr("First name, middle name, last name", "Pangalan, gitnang pangalan, apelyido")} autoComplete="name" />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-bold">{tr("Complete address", "Kumpletong address")} *</span>
            <textarea value={address} onChange={(event) => setAddress(event.target.value)} className={`${inputClass} min-h-24 resize-none`} placeholder={tr("House no., street, purok, barangay", "Numero ng bahay, kalye, purok, barangay")} autoComplete="street-address" />
          </label>

          <div className="grid grid-cols-[1fr_5.5rem] gap-3">
            <label className="block">
              <span className="mb-2 block text-sm font-bold">{tr("Date of birth", "Petsa ng kapanganakan")} *</span>
              <input value={birthDate} onChange={(event) => setBirthDate(event.target.value)} className={inputClass} type="date" max={new Date().toISOString().split("T")[0]} />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-bold">{tr("Age", "Edad")}</span>
              <input value={age} className={`${inputClass} bg-[#edf1ed] text-center`} readOnly aria-label={tr("Calculated age", "Kalkuladong edad")} />
            </label>
          </div>

          <label className="block">
            <span className="mb-2 block text-sm font-bold">{tr("Civil status", "Katayuang sibil")} *</span>
            <select value={civilStatus} onChange={(event) => setCivilStatus(event.target.value)} className={inputClass}>
              <option value="">{tr("Select civil status", "Pumili ng katayuang sibil")}</option>
              <option value="Single">{tr("Single", "Walang asawa")}</option>
              <option value="Married">{tr("Married", "May asawa")}</option>
              <option value="Widowed">{tr("Widowed", "Balo")}</option>
              <option value="Separated">{tr("Separated", "Hiwalay")}</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-bold">{tr("Purpose", "Layunin")} *</span>
            <select value={purpose} onChange={(event) => setPurpose(event.target.value)} className={inputClass}>
              <option value="">{tr("Select purpose", "Pumili ng layunin")}</option>
              <option value="Employment">{tr("Employment", "Trabaho")}</option>
              <option value="School requirement">{tr("School requirement", "School requirement")}</option>
              <option value="Scholarship">{tr("Scholarship", "Scholarship")}</option>
              <option value="Valid ID">{tr("Valid ID", "Valid ID")}</option>
              <option value="Financial assistance">{tr("Financial assistance", "Tulong pinansyal")}</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-bold">{tr("Contact number", "Contact number")} *</span>
            <input value={contactNumber} onChange={(event) => setContactNumber(event.target.value)} className={inputClass} type="tel" inputMode="tel" placeholder="09XX XXX XXXX" autoComplete="tel" />
          </label>

          <div>
            <span className="mb-2 block text-sm font-bold">{tr("Signature image", "Larawan ng pirma")} *</span>
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-[#cbd6ce] bg-white p-4 transition hover:border-[#7fad99]">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#e8f3ee] text-[#126149]"><Icon name="document" /></span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-[#26483c]">{signature ? signature.name : tr("Upload your signature", "I-upload ang iyong pirma")}</span>
                <span className="mt-1 block text-xs text-[#7b8781]">{tr("JPG, JPEG, PNG, WEBP, or another image format", "JPG, JPEG, PNG, WEBP, o iba pang image format")}</span>
              </span>
              <input className="sr-only" type="file" accept="image/*,.jpg,.jpeg,.png,.webp" onChange={(event) => setSignature(event.target.files?.[0] ?? null)} />
            </label>
          </div>

          <label className="block">
            <span className="mb-2 block text-sm font-bold">{tr("Date of application", "Petsa ng aplikasyon")}</span>
            <input value={applicationDate} className={`${inputClass} bg-[#edf1ed]`} readOnly />
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#e1c17e] bg-[#fff8e9] p-4">
            <input checked={purokConfirmed} onChange={(event) => setPurokConfirmed(event.target.checked)} type="checkbox" className="mt-1 size-5 shrink-0 accent-[#126149]" />
            <span className="text-sm leading-6 text-[#6f4a16]">
              <strong className="block">{tr("Purok Clearance confirmation", "Kumpirmasyon ng Purok Clearance")} *</strong>
              {tr("I understand that I must bring and personally submit my original Purok Clearance before my document can be processed.", "Nauunawaan kong kailangan kong dalhin at personal na isumite ang orihinal na Purok Clearance bago maproseso ang aking dokumento.")}
            </span>
          </label>

          {error && <p className="rounded-xl bg-[#ffe9e4] px-4 py-3 text-sm font-medium text-[#943b2c]">{error}</p>}

          <button type="submit" className="w-full rounded-xl bg-[#126149] px-5 py-4 font-bold text-white shadow-[0_8px_22px_rgba(18,97,73,0.18)] active:scale-[0.98]">
            {tr("Submit application", "Isumite ang aplikasyon")}
          </button>
          <p className="text-center text-xs leading-5 text-[#7b8781]">{tr("By submitting, you confirm that the information provided is true and correct.", "Sa pagsusumite, pinatutunayan mong tama at totoo ang impormasyong ibinigay.")}</p>
        </form>
      </main>
    </div>
  );
}

function AccountScreen({ user, onBack, onLogout, onBook, onUserUpdated, isFilipino }: { user: User; onBack: () => void; onLogout: () => void; onBook: () => void; onUserUpdated: (user: User) => void; isFilipino: boolean }) {
  const tr = (en: string, fil: string) => isFilipino ? fil : en;
  const [items, setItems] = useState<Application[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [error, setError] = useState("");
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(user.name);
  const [profileBirthDate, setProfileBirthDate] = useState(user.birth_date ?? "");
  const [profilePhone, setProfilePhone] = useState(user.phone_number ?? "");
  const [profileError, setProfileError] = useState("");
  const [showStaffDesk, setShowStaffDesk] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  useEffect(() => { api<{ applications: Application[] }>("/my-applications").then(x => setItems(x.applications)).catch(() => {}); }, []);
  useEffect(() => { api<{ tickets: Ticket[] }>("/my-tickets").then(x => setTickets(x.tickets)).catch(() => {}); }, []);
  async function cancelTicket(ticket: Ticket) {
    setError("");
    try {
      await api(`/tickets/${ticket.id}/cancel`, { method: "POST" });
      const x = await api<{ tickets: Ticket[] }>("/my-tickets"); setTickets(x.tickets);
    } catch (e) { setError((e as Error).message); }
  }
  async function saveProfile(event: React.FormEvent) {
    event.preventDefault(); setProfileError("");
    try {
      const result = await api<{ user: User }>("/profile", { method: "PATCH", body: JSON.stringify({ name: profileName, birth_date: profileBirthDate, phone_number: profilePhone }) });
      onUserUpdated(result.user); setEditingProfile(false);
    } catch (e) { setProfileError((e as Error).message); }
  }
  const currentTicket = tickets.find(ticket => ["booked", "waiting", "serving", "skipped"].includes(ticket.status));
  if (showAdmin && user.role === "admin") return <AdminDashboard onBack={() => setShowAdmin(false)} />;
  if (showStaffDesk && user.is_staff) return <StaffDesk onBack={() => setShowStaffDesk(false)} />;
  return <div className="mx-auto min-h-screen max-w-md bg-[#f5f6f2] p-5 text-[#17342a]">
    <button onClick={onBack} className="mb-6 rounded-xl bg-white px-4 py-2 text-sm font-bold">← {tr("Home", "Simula")}</button>
    <h1 className="font-display text-3xl font-bold">{tr("Your account", "Iyong account")}</h1>
    <div className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3"><h2 className="font-display font-bold">{tr("My information", "Aking impormasyon")}</h2><button type="button" onClick={() => { setProfileName(user.name); setProfileBirthDate(user.birth_date ?? ""); setProfilePhone(user.phone_number ?? ""); setProfileError(""); setEditingProfile(value => !value); }} className="text-xs font-bold text-[#126149]">{editingProfile ? tr("Cancel", "Kanselahin") : tr("Edit", "Baguhin")}</button></div>
      {editingProfile ? <form onSubmit={saveProfile} className="mt-4 space-y-3">
        <label className="block text-sm font-bold">{tr("Name", "Pangalan")}<input className="mt-2 w-full rounded-xl border border-[#d7dfd9] px-4 py-3" value={profileName} onChange={e => setProfileName(e.target.value)} required /></label>
        <label className="block text-sm font-bold">{tr("Date of birth", "Petsa ng kapanganakan")}<input className="mt-2 w-full rounded-xl border border-[#d7dfd9] px-4 py-3" type="date" value={profileBirthDate} onChange={e => setProfileBirthDate(e.target.value)} required /></label>
        <label className="block text-sm font-bold">{tr("Phone number", "Numero ng telepono")}<input className="mt-2 w-full rounded-xl border border-[#d7dfd9] px-4 py-3" type="tel" value={profilePhone} onChange={e => setProfilePhone(e.target.value)} required /></label>
        {profileError && <p className="text-sm text-red-700">{profileError}</p>}
        <button className="rounded-xl bg-[#126149] px-4 py-3 text-sm font-bold text-white">{tr("Save profile", "I-save ang profile")}</button>
      </form> : <>
      <p className="mt-3 text-xs font-bold uppercase tracking-wider text-[#718078]">{tr("Name", "Pangalan")}</p>
      <p className="mt-1 font-semibold">{user.name}</p>
      <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[#718078]">{tr("Email", "Email")}</p>
      <p className="mt-1 break-all font-semibold">{user.email}</p>
      <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[#718078]">{tr("Date of birth", "Petsa ng kapanganakan")}</p>
      <p className="mt-1 font-semibold">{user.birth_date ?? tr("Not provided", "Hindi pa nailagay")}</p>
      <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[#718078]">{tr("Age", "Edad")}</p>
      <p className="mt-1 font-semibold">{user.age ?? tr("Not provided", "Hindi pa nailagay")}</p>
      <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[#718078]">{tr("Phone number", "Numero ng telepono")}</p>
      <p className="mt-1 font-semibold">{user.phone_number ?? tr("Not provided", "Hindi pa nailagay")}</p>
      </>}
    </div>
    {user.role === "admin" && <button onClick={() => setShowAdmin(true)} className="mt-6 w-full rounded-xl bg-[#173f32] px-4 py-4 text-left font-bold text-white">Open admin dashboard →<span className="mt-1 block text-xs font-normal text-[#cfe0d9]">Manage accounts, appointments, and history</span></button>}
    {(user.role === "staff" || user.role === "admin") && <button onClick={() => setShowStaffDesk(true)} className="mt-3 w-full rounded-xl bg-[#126149] px-4 py-4 text-left font-bold text-white">Open staff queue desk →<span className="mt-1 block text-xs font-normal text-[#cfe0d9]">Issue and call tickets at Window 1</span></button>}
    <div className="mt-7 rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="font-display font-bold">{tr("My ticket", "Aking ticket")}</h2>
      {currentTicket ? <div className="mt-3 rounded-xl border border-[#dce2dc] bg-[#fafbf9] p-4 text-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-[#718078]">{tr("Ticket number", "Numero ng ticket")}</p>
        <p className="font-display mt-1 text-2xl font-bold text-[#126149]">{currentTicket.number}</p>
        <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[#718078]">{tr("Appointment date", "Petsa ng appointment")}</p>
        <p className="mt-1 font-semibold">{currentTicket.session ? `${currentTicket.date} · ${currentTicket.session}` : tr("No appointment — on-site ticket", "Walang appointment — on-site ticket")}</p>
        {["booked", "waiting"].includes(currentTicket.status) && <button onClick={() => cancelTicket(currentTicket)} className="mt-4 text-xs font-bold text-[#943b2c]">{tr("Cancel ticket", "Kanselahin ang ticket")}</button>}
      </div> : <><p className="mt-3 text-sm text-[#6b7972]">{tr("You have no active ticket.", "Wala kang aktibong ticket.")}</p><button onClick={onBook} className="mt-3 text-sm font-bold text-[#126149]">{tr("Book an appointment", "Mag-book ng appointment")}</button></>}
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
    </div>
    <div className="mt-7 rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="font-display font-bold">{tr("My applications", "Aking mga aplikasyon")}</h2>
      {items.length === 0 && <p className="mt-3 text-sm text-[#6b7972]">{tr("No applications linked to this account yet.", "Wala pang aplikasyon sa account na ito.")}</p>}
      {items.map(item => <ApplicationCard key={item.reference} item={item} />)}
    </div>
    <button onClick={onLogout} className="mt-7 w-full rounded-xl border border-[#cfd8d1] bg-white px-4 py-3 font-bold text-[#126149]">{tr("Sign out", "Mag-sign out")}</button>
  </div>;
}

function ApplicationCard({ item }: { item: Application }) {
  const status: Record<string, string> = { awaiting_purok: "Awaiting original Purok Clearance", queued: "In queue", serving: "Now serving", completed: "Completed" };
  return <div className="mt-3 rounded-xl border border-[#dce2dc] bg-[#fafbf9] p-4 text-sm">
    <p className="font-semibold">{item.document_type}</p>
    <p className="mt-1 text-xs text-[#68776f]">{item.reference}</p>
    <p className="mt-2 font-semibold text-[#24483b]">{status[item.status] || item.status}{item.status === "serving" && item.service_window ? ` · Window ${item.service_window}` : ""}</p>
  </div>;
}

type PendingAction =
  | { kind: "application"; document: string }
  | { kind: "booking" }
  | { kind: "queue" }
  | { kind: "section"; id: "home" | "services" }
  | { kind: "account" };

function DemoApp() {
  const [language, setLanguage] = useState("EN");
  const [showAuth, setShowAuth] = useState(() => window.location.pathname.startsWith("/reset-password/"));
  const [showBooking, setShowBooking] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [showApplication, setShowApplication] = useState(false);
  const [applicationDocument, setApplicationDocument] = useState("Barangay Clearance");
  const isFilipino = language === "FIL";
  const tr = (english: string, filipino: string) => isFilipino ? filipino : english;

  useEffect(() => {
    document.documentElement.lang = isFilipino ? "fil" : "en";
  }, [isFilipino]);

  useEffect(() => {
    api<{ user: User | null }>("/me").then(x => setUser(x.user)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user || !pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    if (action.kind === "application") {
      setApplicationDocument(action.document);
      setShowAuth(false);
      setShowApplication(true);
    } else if (action.kind === "booking") {
      setShowAuth(false);
      setShowBooking(true);
    } else if (action.kind === "queue") {
      window.location.assign("/queue");
    } else if (action.kind === "section") {
      setShowAuth(false);
      window.setTimeout(() => document.getElementById(action.id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
    } else {
      setShowAuth(true);
    }
  }, [user, pendingAction]);

  if (showAuth) {
    if (user && !pendingAction && !window.location.pathname.startsWith("/reset-password/")) return <AccountScreen user={user} onBack={() => setShowAuth(false)} onBook={() => { setShowAuth(false); setShowBooking(true); }} onUserUpdated={setUser} onLogout={async () => { await api("/logout", { method: "POST" }); setUser(null); setShowAuth(false); }} isFilipino={isFilipino} />;
    return <AuthScreen isFilipino={isFilipino} onBack={() => { setShowAuth(false); setPendingAction(null); }} onAuthenticated={(next) => { setUser(next); if (!pendingAction) setShowAuth(false); }} onLanguageChange={() => setLanguage(language === "EN" ? "FIL" : "EN")} />;
  }

  if (showBooking) return <BookingScreen isFilipino={isFilipino} onBack={() => setShowBooking(false)} onBooked={() => { setShowBooking(false); setShowAuth(true); }} />;

  if (showApplication) {
    return <ApplicationForm initialDocument={applicationDocument} isFilipino={isFilipino} onBack={() => setShowApplication(false)} onViewAccount={() => { setShowApplication(false); setShowAuth(true); }} />;
  }

  function openApplication(document = "Barangay Clearance") {
    setApplicationDocument(document);
    if (user) setShowApplication(true);
    else { setPendingAction({ kind: "application", document }); setShowAuth(true); }
  }

  function startBooking() {
    if (user) setShowBooking(true);
    else { setPendingAction({ kind: "booking" }); setShowAuth(true); }
  }

  function openQueue() {
    if (user) window.location.assign("/queue");
    else { setPendingAction({ kind: "queue" }); setShowAuth(true); }
  }

  function openAccount() {
    if (!user) setPendingAction({ kind: "account" });
    setShowAuth(true);
  }

  function goToSection(id: "home" | "services") {
    if (user) document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    else { setPendingAction({ kind: "section", id }); setShowAuth(true); }
  }

  return (
    <div className="mx-auto min-h-screen max-w-md bg-[#f5f6f2] pb-20 text-[#17342a] shadow-[0_0_60px_rgba(23,52,42,0.12)]">
      <header className="sticky top-0 z-40 border-b border-[#dce2db] bg-[#fbfcf9]/95 backdrop-blur">
        <div className="flex items-center justify-between px-4 py-3.5">
          <button className="flex items-center gap-3 text-left" onClick={() => goToSection("home")} aria-label={tr("Go to homepage", "Pumunta sa pangunahing pahina")}>
            <span className="grid size-9 place-items-center rounded-xl bg-[#126149] text-white shadow-sm">
              <Icon name="home" />
            </span>
            <span>
              <span className="block font-display text-base font-bold leading-none text-[#17342a]">Baranggay No-Pila</span>
              <span className="mt-1 block text-[10px] font-medium text-[#6e7e76]">{tr("Fast service, for everyone.", "Serbisyong mabilis, para sa lahat.")}</span>
            </span>
          </button>
          <button onClick={() => setLanguage(language === "EN" ? "FIL" : "EN")} className="rounded-lg bg-[#edf1ed] px-3 py-2 text-xs font-bold text-[#53635b]" aria-label={tr("Switch to Filipino", "Lumipat sa English")}>
            {language}
          </button>
        </div>
      </header>

      <main id="home">
        <section className="relative overflow-hidden border-b border-[#dfe5df]">
          <div className="pointer-events-none absolute inset-0 opacity-50 [background-image:radial-gradient(#91aa9e_0.7px,transparent_0.7px)] [background-size:18px_18px]" />
          <div className="relative grid gap-8 px-5 py-9">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#c7ddd3] bg-[#e8f3ee] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#126149]">
                <span className="size-2 rounded-full bg-[#1c9a6b]" />
                {tr("Online applications available", "Bukas ang online application")}
              </div>
              <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-[#17342a]">
                {tr("No more long lines.", "Wala nang mahabang pila.")} <span className="text-[#d99021]">{tr("Your time matters.", "Mahalaga ang oras mo.")}</span>
              </h1>
              <p className="mt-4 text-base leading-7 text-[#5c6e65]">
                {tr(
                  "Select the document you need, complete the application form online, and monitor the queue before coming to the barangay hall.",
                  "Piliin ang dokumentong kailangan, kumpletuhin ang application form online, at subaybayan ang pila bago pumunta sa barangay hall."
                )}
              </p>
              <div className="mt-6 grid grid-cols-1 gap-3">
                <button onClick={() => openApplication()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#126149] px-6 py-3.5 font-bold text-white shadow-[0_8px_24px_rgba(18,97,73,0.2)] transition hover:-translate-y-0.5 hover:bg-[#0c4d39]">
                  {tr("Select Documents", "Pumili ng Dokumento")} <Icon name="arrow" className="size-4" />
                </button>
                <button onClick={startBooking} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#cfd8d1] bg-white px-6 py-3.5 font-bold text-[#244b3e] transition hover:bg-[#f1f5f2]"><Icon name="clock" className="size-4" /> {tr("Book an appointment", "Mag-book ng appointment")}</button>
                <button onClick={openQueue} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#cfd8d1] bg-white px-6 py-3.5 font-bold text-[#244b3e] transition hover:bg-[#f1f5f2]"><Icon name="queue" className="size-4" /> {tr("View live queue", "Tingnan ang kasalukuyang pila")}</button>
              </div>
            </div>

          </div>
        </section>

        <section id="services" className="scroll-mt-24 px-5 py-12">
          <div>
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b36f13]">{tr("Barangay services", "Mga serbisyo ng barangay")}</p>
              <h2 className="font-display mt-3 text-3xl font-bold tracking-tight text-[#17342a]">{tr("What do you need today?", "Ano ang kailangan mo ngayon?")}</h2>
              <p className="mt-3 text-[#68776f]">{tr("Choose a document to open its application form.", "Pumili ng dokumento upang buksan ang application form.")}</p>
              <div className="mt-5 flex gap-3 rounded-2xl border border-[#e4c88d] bg-[#fff7e7] p-4 text-sm leading-6 text-[#754e16]">
                <Icon name="info" className="mt-0.5 size-5 shrink-0" />
                <p><strong>{tr("Required for all documents:", "Kailangan sa lahat ng dokumento:")}</strong> {tr("Bring and personally submit your original Purok Clearance at the barangay hall.", "Dalhin at personal na isumite ang orihinal na Purok Clearance sa barangay hall.")}</p>
              </div>
            </div>

            <div className="mt-7 grid gap-3">
              {services.map((service) => (
                <button key={service.title} onClick={() => openApplication(isFilipino ? service.titleFil : service.title)} className="group rounded-2xl border border-[#dce2dc] bg-white p-4 text-left shadow-[0_3px_14px_rgba(37,73,58,0.04)] transition active:scale-[0.98]">
                  <div className="flex items-start gap-3.5">
                    <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${service.color}`}>
                      <Icon name={service.icon} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="font-display block font-bold text-[#1d3f33]">{isFilipino ? service.titleFil : service.title}</span>
                      <span className="mt-1 block text-xs leading-5 text-[#738079]">{isFilipino ? service.descriptionFil : service.description}</span>
                    </span>
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#eef3ef] text-[#126149]">
                      <Icon name="arrow" className="size-4" />
                    </span>
                  </div>
                </button>
              ))}
            </div>

          </div>
        </section>

        <section id="how-it-works" className="border-y border-[#e0e5e0] bg-white px-5 py-12">
          <div>
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b36f13]">{tr("Simple and convenient", "Simple at maginhawa")}</p>
              <h2 className="font-display mt-3 text-3xl font-bold tracking-tight">{tr("Your turn in three easy steps", "Tatlong madaling hakbang para sa iyong turn")}</h2>
            </div>
            <div className="relative mt-9 grid gap-5">
              {(isFilipino ? [
                ["01", "Pumili ng dokumento", "Piliin ang Barangay Clearance, Katibayan ng Kahirapan, o Cedula."],
                ["02", "Kumpletuhin ang form", "Ilagay ang iyong impormasyon at i-upload ang larawan ng iyong pirma."],
                ["03", "Dalhin ang Purok Clearance", "Personal itong isumite at subaybayan ang pila bago pumunta."],
              ] : [
                ["01", "Select a document", "Choose Barangay Clearance, Certificate of Indigency, or Cedula."],
                ["02", "Complete the form", "Provide your information and upload an image of your signature."],
                ["03", "Bring Purok Clearance", "Submit it personally and monitor the queue before coming."],
              ]).map(([number, title, copy]) => (
                <div key={number} className="relative flex items-start gap-4 rounded-2xl bg-[#f5f7f4] p-4 text-left">
                  <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-[#e0eee7] font-display text-xs font-bold text-[#126149]">{number}</span>
                  <div><h3 className="font-display font-bold">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-[#718078]">{copy}</p></div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-5 py-10">
          <div className="flex flex-col gap-5 rounded-3xl bg-[#173f32] p-6 text-white">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#bcd7cb]"><Icon name="info" className="size-4" /> {tr("Before you go", "Bago pumunta")}</div>
              <h2 className="font-display mt-3 text-2xl font-bold">{tr("Bring your original Purok Clearance and valid ID. If you booked, bring your ticket number and appointment date.", "Dalhin ang orihinal na Purok Clearance at valid ID. Kung nag-book ka, dalhin ang ticket number at petsa ng appointment.")}</h2>
              <p className="mt-2 text-sm leading-6 text-[#c8dad2]">{tr("Purok Clearance is mandatory for every document and must be submitted personally.", "Mandatory ang Purok Clearance sa lahat ng dokumento at dapat itong personal na isumite.")}</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#dce2dc] bg-[#eef1ed] px-5 py-8 lg:px-8">
        <div className="flex flex-col gap-5 text-sm text-[#68776f]">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-lg bg-[#126149] text-white"><Icon name="home" className="size-4" /></span>
            <div><p className="font-bold text-[#24483b]">Baranggay No-Pila</p><p>{tr("Serving every Filipino, one turn at a time.", "Naglilingkod sa bawat Pilipino, isang turn sa bawat pagkakataon.")}</p></div>
          </div>
          <div className="flex flex-wrap gap-5">
            <span className="flex items-center gap-1.5"><Icon name="location" className="size-4" /> Poblacion Barangay Hall, Valencia City</span>
            <span className="flex items-center gap-1.5"><Icon name="shield" className="size-4" /> {tr("Your data is protected", "Protektado ang iyong impormasyon")}</span>
          </div>
        </div>
      </footer>

      <nav className="fixed inset-x-0 bottom-0 z-50 mx-auto grid max-w-md grid-cols-4 border-t border-[#d9e0da] bg-white/95 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur" aria-label={tr("Mobile navigation", "Nabigasyon sa mobile")}>
        <button type="button" onClick={() => goToSection("home")} className="flex flex-col items-center gap-1 text-[10px] font-bold text-[#126149]"><Icon name="home" className="size-5" /> {tr("Home", "Simula")}</button>
        <button type="button" onClick={() => goToSection("services")} className="flex flex-col items-center gap-1 text-[10px] font-bold text-[#758179]"><Icon name="document" className="size-5" /> {tr("Services", "Serbisyo")}</button>
        <button type="button" onClick={openQueue} className="flex flex-col items-center gap-1 text-[10px] font-bold text-[#758179]"><Icon name="queue" className="size-5" /> {tr("Live queue", "Pila ngayon")}</button>
        <button onClick={openAccount} className="flex flex-col items-center gap-1 text-[10px] font-bold text-[#758179]"><Icon name="users" className="size-5" /> {tr("Account", "Account")}</button>
      </nav>
    </div>
  );
}

export default DemoApp;

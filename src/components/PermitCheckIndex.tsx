import { useMemo, useState, type ReactNode } from "react";
import { AccountControls } from "@/components/AccountControls";
import { SaveEntry } from "@/components/SaveEntry";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCopy,
  FileWarning,
  Info,
  ListChecks,
  Printer,
  RotateCcw,
  Scale,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  CheckInput,
  CheckResult,
  LegalRef,
  Nationality,
  Permit,
  Qualification,
  SECTOR_LABEL,
  SOURCES,
  Sector,
  Status,
  runCheck,
  validate,
} from "@/lib/permitEngine";

/* ------------------------------------------------------------------ */
/* Ausgangswerte und Musterfälle                                        */
/* ------------------------------------------------------------------ */

const isoIn = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const EMPTY: CheckInput = {
  nationality: "EU",
  country: "",
  permit: "keine",
  mode: "anstellung",
  residence: "schweiz",
  sector: "andere",
  startDate: isoIn(30),
  endDate: "",
  unbefristet: true,
  usedDays: 0,
  senderInEuEfta: false,
  euLabourMarket12m: false,
  borderZone: false,
  cantonChange: false,
  weeklyHours: 10,
  studySixMonths: true,
  vacancyListed: "unklar",
  swissDegree: false,
  qualification: "",
  inlandSearch: "unklar",
  wageOk: "unklar",
};

const CASES: { title: string; subtitle: string; input: Partial<CheckInput> }[] = [
  { title: "Pflegefachfrau aus Deutschland", subtitle: "unbefristet, Zuzug nach Zürich", input: { nationality: "EU", country: "DE", mode: "anstellung", residence: "schweiz", unbefristet: true } },
  { title: "Grenzgänger aus Frankreich", subtitle: "6 Monate, Wohnsitz in Frankreich", input: { nationality: "EU", country: "FR", residence: "ausland", unbefristet: false, startDate: isoIn(20), endDate: isoIn(20 + 182) } },
  { title: "Saisonnière aus Portugal", subtitle: "2 Monate Gastronomie", input: { nationality: "EU", country: "PT", sector: "gastro", unbefristet: false, startDate: isoIn(10), endDate: isoIn(10 + 60), vacancyListed: "ja" } },
  { title: "Software-Engineer aus Indien", subtitle: "unbefristet, Wohnsitz Schweiz", input: { nationality: "DRITT", mode: "anstellung", residence: "schweiz", unbefristet: true, startDate: isoIn(90) } },
  { title: "Monteur aus Österreich", subtitle: "Entsendung 3 Wochen, Baugewerbe", input: { nationality: "EU", country: "AT", mode: "entsendung", sector: "bau", unbefristet: false, startDate: isoIn(14), endDate: isoIn(14 + 18) } },
  { title: "Person mit Schutzstatus S", subtitle: "Festanstellung Logistik", input: { nationality: "DRITT", permit: "S", unbefristet: true } },
  { title: "Studentin aus den USA", subtitle: "Ausweis B Ausbildung, 20 Std./Woche", input: { nationality: "DRITT", permit: "B_STUDENT", weeklyHours: 20, unbefristet: true } },
];

const EU_COUNTRIES: [string, string][] = [
  ["", "– bitte wählen –"], ["BE", "Belgien"], ["BG", "Bulgarien"], ["DK", "Dänemark"], ["DE", "Deutschland"], ["EE", "Estland"], ["FI", "Finnland"], ["FR", "Frankreich"], ["GR", "Griechenland"], ["IE", "Irland"], ["IS", "Island"], ["IT", "Italien"], ["HR", "Kroatien"], ["LV", "Lettland"], ["LI", "Liechtenstein"], ["LT", "Litauen"], ["LU", "Luxemburg"], ["MT", "Malta"], ["NL", "Niederlande"], ["NO", "Norwegen"], ["AT", "Österreich"], ["PL", "Polen"], ["PT", "Portugal"], ["RO", "Rumänien"], ["SE", "Schweden"], ["SK", "Slowakei"], ["SI", "Slowenien"], ["ES", "Spanien"], ["CZ", "Tschechien"], ["HU", "Ungarn"], ["CY", "Zypern"],
];

const PERMITS_BY_NAT: Record<Nationality, [Permit, string][]> = {
  CH: [["keine", "Nicht relevant"]],
  EU: [
    ["keine", "Keine – Neuzuzug bzw. neue Anstellung"],
    ["C", "Ausweis C (Niederlassung)"],
    ["B_EU", "Ausweis B EU/EFTA"],
    ["L_EU", "Ausweis L EU/EFTA"],
    ["G_EU", "Ausweis G EU/EFTA (Grenzgänger:in)"],
  ],
  UK: [
    ["keine", "Keine – Neuzuzug bzw. neue Anstellung"],
    ["C", "Ausweis C (Niederlassung)"],
    ["B_DRITT", "Ausweis B (Erwerb oder Familiennachzug)"],
    ["B_STUDENT", "Ausweis B zur Ausbildung (Studium)"],
  ],
  DRITT: [
    ["keine", "Keine – Neuzuzug bzw. neue Anstellung"],
    ["C", "Ausweis C (Niederlassung)"],
    ["B_DRITT", "Ausweis B (Erwerb oder Familiennachzug)"],
    ["B_STUDENT", "Ausweis B zur Ausbildung (Studium)"],
    ["B_FL", "Ausweis B als anerkannte:r Flüchtling"],
    ["F", "Ausweis F (vorläufig aufgenommen)"],
    ["S", "Ausweis S (Schutzstatus)"],
    ["N", "Ausweis N (Asylsuchende:r)"],
  ],
};

const STATUS_STYLE: Record<Status, { bg: string; ring: string; text: string; label: string; Icon: typeof Check }> = {
  frei: { bg: "bg-emerald-50", ring: "ring-emerald-200", text: "text-emerald-800", label: "Keine Formalität", Icon: CheckCircle2 },
  meldung: { bg: "bg-sky-50", ring: "ring-sky-200", text: "text-sky-800", label: "Meldepflicht", Icon: Info },
  bewilligung: { bg: "bg-amber-50", ring: "ring-amber-200", text: "text-amber-900", label: "Bewilligungspflicht", Icon: FileWarning },
  unzulaessig: { bg: "bg-rose-50", ring: "ring-rose-200", text: "text-rose-800", label: "Nicht zulässig", Icon: XCircle },
};

/* ------------------------------------------------------------------ */
/* Kleine UI-Bausteine                                                  */
/* ------------------------------------------------------------------ */

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-800">{label}</span>
      {hint && <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>}
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20";

function Choice<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string, string?][] }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map(([v, label, sub]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`rounded-lg border px-3 py-2.5 text-left text-sm transition ${
            value === v ? "border-red-600 bg-red-50 text-red-900 ring-2 ring-red-600/20" : "border-slate-300 bg-white text-slate-800 hover:border-slate-400"
          }`}
        >
          <span className="font-medium">{label}</span>
          {sub && <span className="mt-0.5 block text-xs text-slate-500">{sub}</span>}
        </button>
      ))}
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-800">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-red-600" />
      <span>{label}</span>
    </label>
  );
}

function Refs({ refs }: { refs?: LegalRef[] }) {
  if (!refs?.length) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1.5">
      {refs.map((r, k) =>
        r.url ? (
          <a key={k} href={r.url} target="_blank" rel="noreferrer" className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700 underline-offset-2 hover:bg-slate-200 hover:underline">
            {r.label}
          </a>
        ) : (
          <span key={k} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700">
            {r.label}
          </span>
        ),
      )}
    </span>
  );
}

function Section({ icon: Icon, title, children }: { icon: typeof Check; title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm print:break-inside-avoid print:shadow-none">
      <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
        <Icon className="h-4 w-4 text-red-600" /> {title}
      </h3>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Seite                                                                */
/* ------------------------------------------------------------------ */

const STEPS = ["Person", "Einsatz", "Stelle", "Ergebnis"];

export default function Index() {
  const [input, setInput] = useState<CheckInput>(EMPTY);
  const [step, setStep] = useState(0);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [casesOpen, setCasesOpen] = useState(false);

  const set = <K extends keyof CheckInput>(k: K, v: CheckInput[K]) => setInput((p) => ({ ...p, [k]: v }));
  const errors = useMemo(() => validate(input), [input]);
  const result: CheckResult | null = useMemo(() => (step === 3 && errors.length === 0 ? runCheck(input) : null), [step, input, errors]);

  const showMode = input.nationality !== "CH" && input.permit === "keine";
  const isPosting = showMode && input.mode === "entsendung";
  const preview = useMemo(() => (step === 2 && errors.length === 0 ? runCheck(input) : null), [step, input, errors]);
  const showAmpelQuestions = !!preview?.ampel && preview.status === "bewilligung";

  const loadCase = (c: (typeof CASES)[number]) => {
    setInput({ ...EMPTY, ...c.input });
    setDone({});
    setCasesOpen(false);
    setStep(3);
  };
  const reset = () => {
    setInput(EMPTY);
    setDone({});
    setStep(0);
  };

  const copyProtocol = async () => {
    if (!result) return;
    const lines = [
      "PermitCheck CH – Prüfprotokoll",
      `Erstellt: ${new Date().toLocaleDateString("de-CH")}`,
      "",
      `Ergebnis: ${result.headline}`,
      `Bewilligung/Formalität: ${result.permitLabel}`,
      `Zeitraum: ${result.durationInfo}`,
      "",
      result.kurzGesagt,
      "",
      result.summary,
      "",
      ...(result.ampel
        ? [
            "Voraussetzungs-Ampel:",
            ...result.ampel.map((a) => `- [${a.tone.toUpperCase()}] ${a.label}: ${a.text} (${a.refs.map((r) => r.label).join("; ")})`),
            ...(result.ampelNotes ?? []),
            "Keine Erfolgsprognose: Auf eine Bewilligung besteht kein Anspruch; die Behörde entscheidet nach Ermessen (Art. 96 AIG).",
            "",
          ]
        : []),
      "Prüfpfad:",
      ...result.path.map((p, k) => `${k + 1}. ${p.question}: ${p.answer}\n   Was heisst das? ${p.laienText}\n   Rechtlich: ${p.consequence}${p.refs?.length ? " (" + p.refs.map((r) => r.label).join("; ") + ")" : ""}`),
      "",
      "Fristen:",
      ...(result.deadlines.length ? result.deadlines.map((d) => `- ${d.label}: ${d.date}${d.indicative ? " (Richtwert)" : ""} [${d.basis}]`) : ["- keine"]),
      "",
      "Aufgaben:",
      ...result.tasks.map((t) => `- [${done[t.id] ? "x" : " "}] (${t.who}) ${t.text}`),
      "",
      "Rechtsgrundlagen: " + result.refs.map((r) => r.label).join("; "),
      "",
      "Hinweis: Prototyp, keine Rechtsberatung. Kantonale Praxis vorbehalten.",
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* Zwischenablage nicht verfügbar */
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white print:border-none">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-red-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">PermitCheck CH</h1>
              <p className="text-xs text-slate-500">Bewilligungs- und Meldepflicht-Check für HR</p>
            </div>
          </div>
          <AccountControls />
          <button onClick={reset} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 print:hidden">
            <RotateCcw className="h-4 w-4" /> Neue Prüfung
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {/* Stepper */}
        <ol className="mb-6 flex items-center gap-2 text-sm print:hidden">
          {STEPS.map((s, k) => (
            <li key={s} className="flex flex-1 items-center gap-2">
              <button
                onClick={() => (k < 3 || errors.length === 0) && setStep(k)}
                className={`flex items-center gap-2 ${k === step ? "font-semibold text-red-700" : k < step ? "text-slate-700" : "text-slate-400"}`}
              >
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs ${k === step ? "bg-red-600 text-white" : k < step ? "bg-slate-800 text-white" : "bg-slate-200 text-slate-500"}`}>
                  {k < step ? <Check className="h-3.5 w-3.5" /> : k + 1}
                </span>
                <span className="hidden sm:inline">{s}</span>
              </button>
              {k < STEPS.length - 1 && <span className="h-px flex-1 bg-slate-200" />}
            </li>
          ))}
        </ol>

        {/* Schritt 1: Person */}
        {step === 0 && (
          <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
            <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-semibold">Wer soll in der Schweiz arbeiten?</h2>
              <Field label="Staatsangehörigkeit">
                <Choice<Nationality>
                  value={input.nationality}
                  onChange={(v) => setInput((p) => ({ ...p, nationality: v, permit: "keine", country: "" }))}
                  options={[
                    ["CH", "Schweiz"],
                    ["EU", "EU/EFTA", "inkl. Island, Liechtenstein, Norwegen"],
                    ["UK", "Vereinigtes Königreich"],
                    ["DRITT", "Drittstaat", "alle übrigen Staaten"],
                  ]}
                />
              </Field>
              {input.nationality === "EU" && (
                <Field label="Staat" hint="Für länderspezifische Hinweise (z. B. Kroatien)">
                  <select className={inputCls} value={input.country} onChange={(e) => set("country", e.target.value)}>
                    {EU_COUNTRIES.map(([c, n]) => (
                      <option key={c} value={c}>{n}</option>
                    ))}
                  </select>
                </Field>
              )}
              {input.nationality !== "CH" && (
                <Field label="Besitzt die Person bereits einen Schweizer Ausländerausweis?">
                  <select className={inputCls} value={input.permit} onChange={(e) => set("permit", e.target.value as Permit)}>
                    {PERMITS_BY_NAT[input.nationality].map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </Field>
              )}
            </div>

            <aside className="h-fit rounded-xl border border-slate-200 bg-white shadow-sm">
              <button
                type="button"
                onClick={() => setCasesOpen((o) => !o)}
                aria-expanded={casesOpen}
                className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-semibold text-slate-700"
              >
                Musterfälle für die Demo ({CASES.length})
                <ChevronDown className={`h-4 w-4 transition-transform ${casesOpen ? "rotate-180" : ""}`} />
              </button>
              {casesOpen && (
              <div className="space-y-2 border-t border-slate-200 p-3">
              <p className="text-xs text-slate-500">Oder Musterfall laden</p>
              {CASES.map((c) => (
                <button key={c.title} onClick={() => loadCase(c)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-left shadow-sm transition hover:border-red-300 hover:bg-red-50/40">
                  <span className="block text-sm font-medium">{c.title}</span>
                  <span className="block text-xs text-slate-500">{c.subtitle}</span>
                </button>
              ))}
              </div>
              )}
            </aside>
          </div>
        )}

        {/* Schritt 2: Einsatz */}
        {step === 1 && (
          <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Angaben zum Einsatz</h2>
            {showMode && (
              <Field label="Art des Einsatzes">
                <Choice
                  value={input.mode}
                  onChange={(v) => set("mode", v)}
                  options={[
                    ["anstellung", "Anstellung bei Schweizer Arbeitgeber", "Arbeitsvertrag mit Arbeitgeber in der Schweiz"],
                    ["entsendung", "Entsendung aus dem Ausland", "Ausländischer Arbeitgeber schickt die Person in die Schweiz"],
                  ]}
                />
              </Field>
            )}
            {!isPosting && (
              <Field label="Wohnsitz während der Tätigkeit">
                <Choice
                  value={input.residence}
                  onChange={(v) => set("residence", v)}
                  options={[
                    ["schweiz", "In der Schweiz"],
                    ["ausland", "Im Ausland", "Grenzgänger:in, wöchentliche Rückkehr"],
                  ]}
                />
              </Field>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Beginn der Tätigkeit">
                <input type="date" className={inputCls} value={input.startDate} onChange={(e) => set("startDate", e.target.value)} />
              </Field>
              <Field label="Ende der Tätigkeit">
                <input type="date" className={inputCls} value={input.endDate} disabled={input.unbefristet} onChange={(e) => set("endDate", e.target.value)} />
                <div className="mt-2">
                  <Toggle checked={input.unbefristet} onChange={(v) => setInput((p) => ({ ...p, unbefristet: v, endDate: v ? "" : p.endDate }))} label="Unbefristet" />
                </div>
              </Field>
            </div>
            {isPosting && (
              <div className="space-y-3 rounded-lg bg-slate-50 p-4">
                <Field label="Im laufenden Kalenderjahr bereits beanspruchte Einsatztage in der Schweiz">
                  <input type="number" min={0} max={366} className={inputCls} value={input.usedDays} onChange={(e) => set("usedDays", Number(e.target.value) || 0)} />
                </Field>
                {input.nationality !== "EU" && (
                  <>
                    <Toggle checked={input.senderInEuEfta} onChange={(v) => set("senderInEuEfta", v)} label="Der entsendende Betrieb hat seinen Sitz in einem EU/EFTA-Staat" />
                    {input.senderInEuEfta && (
                      <Toggle checked={input.euLabourMarket12m} onChange={(v) => set("euLabourMarket12m", v)} label="Die Person ist seit mindestens 12 Monaten regulär zum Arbeitsmarkt eines EU/EFTA-Staats zugelassen" />
                    )}
                  </>
                )}
              </div>
            )}

            {!isPosting && input.residence === "ausland" && input.permit === "keine" && (input.nationality === "DRITT" || input.nationality === "UK") && (
              <div className="rounded-lg bg-slate-50 p-4">
                <Toggle checked={input.borderZone} onChange={(v) => set("borderZone", v)} label="Dauerhaftes Aufenthaltsrecht in einem Nachbarstaat und seit mind. 6 Monaten Wohnsitz in der Grenzzone; Arbeitsort in der Grenzzone der Schweiz" />
              </div>
            )}

            {input.permit === "B_STUDENT" && (
              <div className="grid gap-4 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">
                <Field label="Pensum während des Semesters (Std./Woche)">
                  <input type="number" min={0} max={60} className={inputCls} value={input.weeklyHours} onChange={(e) => set("weeklyHours", Number(e.target.value) || 0)} />
                </Field>
                <div className="flex items-end pb-2">
                  <Toggle checked={input.studySixMonths} onChange={(v) => set("studySixMonths", v)} label="Studium hat vor mindestens 6 Monaten begonnen" />
                </div>
              </div>
            )}

            {input.permit === "B_DRITT" && (
              <div className="rounded-lg bg-slate-50 p-4">
                <Toggle checked={input.cantonChange} onChange={(v) => set("cantonChange", v)} label="Die Person verlegt für die neue Stelle ihren Wohnsitz in einen anderen Kanton" />
              </div>
            )}

            {errors.length > 0 && (
              <ul className="space-y-1 text-sm text-rose-700">
                {errors.map((e) => (
                  <li key={e} className="flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4" /> {e}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Schritt 3: Stelle */}
        {step === 2 && (
          <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Angaben zur Stelle</h2>
            <Field label="Branche" hint="Für einige Branchen gelten verschärfte Regeln (Entsendung, 8-Tage-Regel).">
              <select className={inputCls} value={input.sector} onChange={(e) => set("sector", e.target.value as Sector)}>
                {(Object.keys(SECTOR_LABEL) as Sector[]).map((s) => (
                  <option key={s} value={s}>{SECTOR_LABEL[s]}</option>
                ))}
              </select>
            </Field>
            {isPosting ? (
              <p className="text-sm text-slate-600">Bei einer Entsendung besetzt der Schweizer Auftraggeber keine Stelle. Die Stellenmeldepflicht ist deshalb nicht zu prüfen.</p>
            ) : (
              <Field label="Gehört die Berufsart zur Liste der meldepflichtigen Berufsarten?" hint="Stellenmeldepflicht nach Art. 21a AIG für Berufsarten mit einer Arbeitslosenquote von mindestens 5 %.">
                <Choice
                  value={input.vacancyListed}
                  onChange={(v) => set("vacancyListed", v)}
                  options={[
                    ["ja", "Ja"],
                    ["nein", "Nein"],
                    ["unklar", "Weiss nicht", "Hinweis zum Check-up anzeigen"],
                  ]}
                />
              </Field>
            )}
            {showAmpelQuestions && (
              <div className="space-y-5 rounded-lg bg-slate-50 p-4">
                <p className="text-sm font-medium text-slate-800">Zusatzfragen zu den Zulassungsvoraussetzungen</p>
                <Field label="Hat die Person einen Abschluss einer Schweizer Hochschule?">
                  <Choice<"ja" | "nein">
                    value={input.swissDegree ? "ja" : "nein"}
                    onChange={(v) => set("swissDegree", v === "ja")}
                    options={[["ja", "Ja"], ["nein", "Nein"]]}
                  />
                </Field>
                <Field label="Qualifikation?">
                  <Choice<Qualification>
                    value={input.qualification ?? ""}
                    onChange={(v) => set("qualification", v)}
                    options={[
                      ["kader", "Führungskraft"],
                      ["spezialist", "Spezialist:in", "oder Hochschulabschluss mit mehrjähriger Berufserfahrung"],
                      ["andere", "Andere"],
                    ]}
                  />
                </Field>
                <Field label="Wurde die Stelle in der Schweiz und im EU/EFTA-Raum ausgeschrieben, dem RAV gemeldet und keine geeignete Person gefunden?">
                  <Choice
                    value={input.inlandSearch ?? "unklar"}
                    onChange={(v) => set("inlandSearch", v)}
                    options={[["ja", "Ja"], ["nein", "Nein"], ["unklar", "Weiss nicht"]]}
                  />
                </Field>
                <Field label="Entsprechen Lohn und Arbeitsbedingungen den orts-, berufs- und branchenüblichen Bedingungen?">
                  <Choice
                    value={input.wageOk ?? "unklar"}
                    onChange={(v) => set("wageOk", v)}
                    options={[["ja", "Ja"], ["nein", "Nein"], ["unklar", "Weiss nicht"]]}
                  />
                </Field>
              </div>
            )}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <p className="font-medium">Zusammenfassung Ihrer Angaben</p>
              <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                <li>Staatsangehörigkeit: {input.nationality === "EU" ? "EU/EFTA" : input.nationality === "DRITT" ? "Drittstaat" : input.nationality === "UK" ? "Vereinigtes Königreich" : "Schweiz"}</li>
                <li>Ausweis: {PERMITS_BY_NAT[input.nationality].find(([v]) => v === input.permit)?.[1]}</li>
                {showMode && <li>Art: {input.mode === "anstellung" ? "Anstellung" : "Entsendung"}</li>}
                {!isPosting && <li>Wohnsitz: {input.residence === "schweiz" ? "Schweiz" : "Ausland"}</li>}
                <li>Beginn: {input.startDate ? new Date(input.startDate).toLocaleDateString("de-CH") : "–"}</li>
                <li>Ende: {input.unbefristet ? "unbefristet" : input.endDate ? new Date(input.endDate).toLocaleDateString("de-CH") : "–"}</li>
                <li>Branche: {SECTOR_LABEL[input.sector]}</li>
              </ul>
            </div>
          </div>
        )}

        {/* Schritt 4: Ergebnis */}
        {step === 3 && result && <><SaveEntry key={JSON.stringify(input)} input={input} result={result} done={done} /><ResultView result={result} done={done} setDone={setDone} onPrint={() => window.print()} onCopy={copyProtocol} copied={copied} /></>}
        {step === 3 && !result && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
            Bitte die Angaben vervollständigen: {errors.join(" ")}
            <button onClick={() => setStep(1)} className="ml-2 font-medium underline">Zu den Angaben</button>
          </div>
        )}

        {/* Navigation */}
        {step < 3 && (
          <div className="mt-6 flex justify-between print:hidden">
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" /> Zurück
            </button>
            <button
              onClick={() => setStep((s) => s + 1)}
              disabled={step === 1 && errors.length > 0}
              className="flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-40"
            >
              {step === 2 ? "Prüfung starten" : "Weiter"} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        <footer className="mt-10 border-t border-slate-200 pt-4 text-xs text-slate-500">
          Prototyp im Rahmen eines Leistungsnachweises Legal Tech. Keine Rechtsberatung. Rechtsstand November 2026; kantonale Praxis und Einzelfallumstände vorbehalten.
          Berechnungen erfolgen lokal im Browser. Beim Speichern werden Eingaben, Ergebnis und Checkliste Ihrem Konto zugeordnet in Lovable Cloud gespeichert; Admins können alle gespeicherten Einträge einsehen.
        </footer>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ergebnisansicht                                                      */
/* ------------------------------------------------------------------ */

export function ResultView({
  result,
  done,
  setDone,
  onPrint,
  onCopy,
  copied,
  readOnly = false,
}: {
  result: CheckResult;
  done: Record<string, boolean>;
  setDone: (f: (p: Record<string, boolean>) => Record<string, boolean>) => void;
  onPrint: () => void;
  onCopy: () => void;
  copied: boolean;
  readOnly?: boolean;
}) {
  const st = STATUS_STYLE[result.status];
  const doneCount = result.tasks.filter((t) => done[t.id]).length;

  return (
    <div className="space-y-5">
      <p className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-base font-medium text-slate-900 shadow-sm">{result.kurzGesagt}</p>
      {/* Ergebnis-Banner */}
      <div className={`rounded-xl p-5 ring-1 ${st.bg} ${st.ring}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <st.Icon className={`mt-0.5 h-7 w-7 shrink-0 ${st.text}`} />
            <div>
              <p className={`text-xs font-semibold uppercase tracking-wide ${st.text}`}>{st.label}</p>
              <h2 className="text-xl font-bold text-slate-900">{result.headline}</h2>
              <p className="mt-1 text-sm font-medium text-slate-700">{result.permitLabel}</p>
              <p className="mt-0.5 text-xs text-slate-500">{result.durationInfo}</p>
            </div>
          </div>
          <div className="flex gap-2 print:hidden">
            <button onClick={onCopy} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
              <ClipboardCopy className="h-4 w-4" /> {copied ? "Kopiert" : "Protokoll kopieren"}
            </button>
            <button onClick={onPrint} className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
              <Printer className="h-4 w-4" /> Drucken / PDF
            </button>
          </div>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-slate-800">{result.summary}</p>
        <div className="mt-3">
          <Refs refs={result.refs} />
        </div>
      </div>

      {result.ampel && (
        <Section icon={ShieldCheck} title="Voraussetzungs-Ampel">
          <ul className="space-y-3">
            {result.ampel.map((a) => (
              <li key={a.label} className="flex items-start gap-3">
                <span
                  aria-label={a.tone === "gruen" ? "grün" : a.tone}
                  className={`mt-1 h-3.5 w-3.5 shrink-0 rounded-full ${a.tone === "gruen" ? "bg-emerald-500" : a.tone === "gelb" ? "bg-amber-400" : "bg-rose-500"}`}
                />
                <div>
                  <p className="text-sm font-medium">{a.label}</p>
                  <p className="text-sm text-slate-600">{a.text}</p>
                  <Refs refs={a.refs} />
                </div>
              </li>
            ))}
          </ul>
          {result.ampelNotes?.map((n) => (
            <p key={n} className="mt-3 text-sm text-slate-700">{n}</p>
          ))}
          <p className="mt-4 text-sm font-bold text-slate-900">
            Keine Erfolgsprognose: Auf eine Bewilligung besteht kein Anspruch; die Behörde entscheidet nach Ermessen (Art. 96 AIG).
          </p>
        </Section>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Prüfpfad */}
        <Section icon={Scale} title="Prüfpfad">
          <ol className="relative space-y-4 border-l border-slate-200 pl-5">
            {result.path.map((p, k) => (
              <li key={k} className="relative">
                <span className="absolute -left-[27px] top-0.5 grid h-4 w-4 place-items-center rounded-full bg-slate-800 text-[10px] font-bold text-white">{k + 1}</span>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{p.question}</p>
                <p className="text-sm font-medium text-slate-900">{p.answer}</p>
                <p className="mt-2 text-xs font-semibold text-slate-700">Was heisst das?</p>
                <p className="text-sm text-slate-800">{p.laienText}</p>
                <details className="group mt-1.5">
                  <summary className="cursor-pointer text-xs font-medium text-red-700 hover:underline">Rechtsgrundlage anzeigen</summary>
                  <p className="mt-1 text-sm text-slate-600">→ {p.consequence}</p>
                  <Refs refs={p.refs} />
                </details>
              </li>
            ))}
          </ol>
        </Section>

        <div className="space-y-5">
          {/* Fristen */}
          <Section icon={CalendarClock} title="Fristen">
            {result.deadlines.length === 0 ? (
              <p className="text-sm text-slate-600">Keine ausländerrechtlichen Fristen.</p>
            ) : (
              <ul className="space-y-2">
                {result.deadlines.map((d) => (
                  <li key={d.label} className={`flex items-start justify-between gap-3 rounded-lg px-3 py-2 ${d.overdue ? "bg-rose-50" : "bg-slate-50"}`}>
                    <div>
                      <p className="text-sm font-medium">{d.label}</p>
                      <p className="text-xs text-slate-500">{d.basis}{d.indicative ? " · Richtwert" : ""}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-semibold ${d.overdue ? "text-rose-700" : "text-slate-900"}`}>{d.date}</p>
                      {d.overdue && <p className="text-xs font-medium text-rose-700">{d.indicative ? "knapp" : "verpasst"}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {/* Sanktionen */}
          {result.sanctions && (
            <Section icon={AlertTriangle} title="Folgen bei Verstössen">
              <p className="text-sm text-slate-700">{result.sanctions}</p>
              <Refs refs={result.sanctionRefs} />
            </Section>
          )}
        </div>
      </div>

      {/* Checkliste */}
      <Section icon={ListChecks} title={`Checkliste (${doneCount}/${result.tasks.length} erledigt)`}>
        <ul className="space-y-2">
          {result.tasks.map((t) => (
            <li key={t.id}>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-1.5 hover:bg-slate-50">
                <input type="checkbox" disabled={readOnly} className="mt-0.5 h-4 w-4 accent-red-600" checked={!!done[t.id]} onChange={(e) => setDone((p) => ({ ...p, [t.id]: e.target.checked }))} />
                <span className={`text-sm ${done[t.id] ? "text-slate-400 line-through" : "text-slate-800"}`}>
                  <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600">{t.who}</span>
                  {t.text}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </Section>

      {/* Hinweise */}
      {result.hints.length > 0 && (
        <Section icon={Info} title="Weitere Hinweise">
          <ul className="space-y-3">
            {result.hints.map((h) => (
              <li key={h.title} className="flex gap-3">
                {h.tone === "warn" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /> : <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />}
                <div>
                  <p className="text-sm font-medium">{h.title}</p>
                  <p className="text-sm text-slate-600">{h.text}</p>
                  <Refs refs={h.refs} />
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Quellen */}
      <Section icon={BookOpen} title="Rechtsquellen">
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {SOURCES.map((s) => (
            <li key={s.abbr}>
              {s.url ? (
                <a href={s.url} target="_blank" rel="noreferrer" className="text-slate-700 underline-offset-2 hover:underline">
                  <span className="font-medium">{s.abbr}</span> – {s.title} ({s.sr})
                </a>
              ) : (
                <span className="text-slate-700">
                  <span className="font-medium">{s.abbr}</span> – {s.title} ({s.sr})
                </span>
              )}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

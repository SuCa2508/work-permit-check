import { useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { LegalText } from "@/components/LegalText";
import { ProtocolExport } from "@/components/ProtocolExport";
import { evaluateCheck, stepErrors, type PresentedResult, type CheckInput } from "@/lib/checkFlow";
import { articleUrl, LEGAL_SOURCES, LEGAL_AS_OF, STELLENMELDEPFLICHT_JAHR } from "@/lib/legalSources";
import type { ProtocolMetadata } from "@/lib/protocolPdf";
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
  CheckResult,
  LegalRef,
  Nationality,
  Permit,
  Qualification,
  SECTOR_LABEL,
  Sector,
  Status,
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
  residenceCountry: "",
  staffing: "nein",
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
  frei: { bg: "bg-success-soft", ring: "ring-success", text: "text-success", label: "Keine Formalität", Icon: CheckCircle2 },
  meldung: { bg: "bg-info-soft", ring: "ring-info", text: "text-info", label: "Meldepflicht", Icon: Info },
  bewilligung: { bg: "bg-warning-soft", ring: "ring-warning", text: "text-warning", label: "Bewilligungspflicht", Icon: FileWarning },
  unzulaessig: { bg: "bg-danger-soft", ring: "ring-destructive", text: "text-destructive", label: "Nicht zulässig", Icon: XCircle },
};

/* ------------------------------------------------------------------ */
/* Kleine UI-Bausteine                                                  */
/* ------------------------------------------------------------------ */

function Field({ label, hint, children, error }: { label: string; hint?: string; children: ReactNode; error?: string }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-foreground">{label}</span>
      {hint && <span className="mt-0.5 block text-xs text-muted-foreground"><LegalText text={hint} /></span>}
      <div className={`mt-1.5 ${error ? "rounded-md ring-1 ring-destructive [&_input]:border-destructive [&_select]:border-destructive" : ""}`}>{children}</div>
      {error && <span role="alert" className="mt-1 block text-xs text-destructive">{error}</span>}
    </label>
  );
}

const inputCls =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

function Choice<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string, string?][] }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map(([v, label, sub]) => (
        <Button variant="ghost"
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`h-auto flex-col items-start justify-start gap-0 whitespace-normal rounded-lg border px-3 py-2.5 text-left text-sm transition ${
            value === v ? "border-primary bg-primary-soft text-primary ring-2 ring-primary/20" : "border-input bg-background text-foreground hover:border-muted-foreground"
          }`}
        >
          <span className="font-medium">{label}</span>
          {sub && <span className="mt-0.5 block text-xs text-muted-foreground">{sub}</span>}
        </Button>
      ))}
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2 text-sm text-foreground">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-primary" />
      <span>{label}</span>
    </label>
  );
}

function Refs({ refs }: { refs?: LegalRef[] }) {
  if (!refs?.length) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1.5">
      {refs.map((r, k) =>
        (articleUrl(r.label) ?? r.url) ? (
          <a key={k} href={articleUrl(r.label) ?? r.url} target="_blank" rel="noreferrer" className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground underline-offset-2 hover:bg-border hover:underline">
            {r.label}
          </a>
        ) : (
          <span key={k} className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground">
            {r.label}
          </span>
        ),
      )}
    </span>
  );
}

function Section({ icon: Icon, title, children }: { icon: typeof Check; title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-background p-5 shadow-sm print:break-inside-avoid print:shadow-none">
      <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-foreground">
        <Icon className="h-4 w-4 text-primary" /> {title}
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
  const [protocol, setProtocol] = useState<ProtocolMetadata | undefined>();
  const [caseTitle, setCaseTitle] = useState("");
  const [checkedAt, setCheckedAt] = useState<string | undefined>();
  const errorsByField = stepErrors(input, step);
  const errors = Object.values(errorsByField);
  const result = useMemo(() => step === 3 ? evaluateCheck(input) : null, [step, input]);
  const finish = () => {
    const date = new Date().toISOString();
    setCheckedAt(date);
    const bytes = crypto.getRandomValues(new Uint8Array(3));
    setProtocol({ id: `PC-${new Date(date).getFullYear()}-${Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("").toUpperCase()}`, checkedAt: date, legalAsOf: LEGAL_AS_OF });
    setStep(3);
  };

  const showMode = input.nationality !== "CH" && input.permit === "keine";
  const isPosting = showMode && input.mode === "entsendung";
  const preview = useMemo(() => step === 2 ? evaluateCheck(input) : null, [step, input]);
  const showAmpelQuestions = !!preview?.ampel && preview.status === "bewilligung";

  const loadCase = (c: (typeof CASES)[number]) => {
    setInput({ ...EMPTY, ...c.input, residenceCountry: c.input.residence === "ausland" ? c.input.country ?? "" : "" });
    setDone({});
    setCasesOpen(false);
    setCaseTitle(c.title);
    finish();
  };
  const reset = () => {
    setInput({ ...EMPTY, startDate: isoIn(30) });
    setDone({});
    setCaseTitle("");
    setProtocol(undefined);
    setStep(0);
  };

  const copyProtocol = async () => {
    if (!result) return;
    const lines = [
      "PermitCheck CH – Prüfprotokoll",
      `Erstellt: ${checkedAt ? new Date(checkedAt).toLocaleString("de-CH") : ""}`,
      `Rechtsstand: ${LEGAL_AS_OF}`,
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
    <div className="min-h-screen bg-muted text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-background print:border-none">
        <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-4 sm:flex sm:flex-wrap sm:justify-between">
          <Link to="/" onClick={reset} className="flex min-w-0 items-center gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold leading-tight">PermitCheck CH</h1>
              <p className="text-xs text-muted-foreground">Bewilligungs- und Meldepflicht-Check für HR</p>
            </div>
          </Link>
          <div className="col-span-2 min-w-0 sm:contents"><AccountControls /></div>
          <Button variant="ghost" onClick={reset} aria-label="Neue Prüfung" title="Neue Prüfung" className="col-start-2 row-start-1 flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted print:hidden">
            <RotateCcw className="h-4 w-4" /> <span className="hidden sm:inline">Neue Prüfung</span>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {/* Stepper */}
        <ol className="mb-6 flex items-center gap-2 text-sm print:hidden">
          {STEPS.map((s, k) => (
            <li key={s} className="flex flex-1 items-center gap-2">
              <Button variant="ghost"
                disabled={k > step}
                onClick={() => k <= step && setStep(k)}
                className={`flex items-center gap-2 ${k === step ? "font-semibold text-primary" : k < step ? "text-foreground" : "text-muted-foreground"}`}
              >
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs ${k === step ? "bg-primary text-primary-foreground" : k < step ? "bg-foreground text-primary-foreground" : "bg-border text-muted-foreground"}`}>
                  {k < step ? <Check className="h-3.5 w-3.5" /> : k + 1}
                </span>
                <span className="hidden sm:inline">{s}</span>
              </Button>
              {k < STEPS.length - 1 && <span className="h-px flex-1 bg-border" />}
            </li>
          ))}
        </ol>

        {/* Schritt 1: Person */}
        {step === 0 && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="space-y-5 rounded-xl border border-border bg-background p-5 shadow-sm">
              <h2 className="text-lg font-semibold">Wer soll in der Schweiz arbeiten?</h2>
              <Field label="Staatsangehörigkeit">
                <Choice<Nationality>
                  value={input.nationality}
                  onChange={(v) => { setInput((p) => ({ ...p, nationality: v, permit: "keine", country: "", vacancyListed: "nein" })); if (v === "CH") finish(); }}
                  options={[
                    ["CH", "Schweiz"],
                    ["EU", "EU/EFTA", "inkl. Island, Liechtenstein, Norwegen"],
                    ["UK", "Vereinigtes Königreich"],
                    ["DRITT", "Drittstaat", "alle übrigen Staaten"],
                  ]}
                />
              </Field>
              {input.nationality === "EU" && (
                <Field label="Staat" hint="EU/EFTA-Staat auswählen." error={errorsByField.country}>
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

            <aside className="h-fit rounded-xl border border-border bg-background shadow-sm">
              <Button variant="ghost"
                type="button"
                onClick={() => setCasesOpen((o) => !o)}
                aria-expanded={casesOpen}
                className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-semibold text-foreground"
              >
                Musterfälle für die Demo ({CASES.length})
                <ChevronDown className={`h-4 w-4 transition-transform ${casesOpen ? "rotate-180" : ""}`} />
              </Button>
              {casesOpen && (
              <div className="space-y-2 border-t border-border p-3">
              <p className="text-xs text-muted-foreground">Oder Musterfall laden</p>
              {CASES.map((c) => (
                <Button variant="ghost" key={c.title} onClick={() => loadCase(c)} className="h-auto w-full flex-col items-start whitespace-normal rounded-lg border border-border bg-background px-3 py-2 text-left shadow-sm transition hover:border-primary hover:bg-primary-soft/40">
                  <span className="block text-sm font-medium">{c.title}</span>
                  <span className="block text-xs text-muted-foreground">{c.subtitle}</span>
                </Button>
              ))}
              </div>
              )}
            </aside>
          </div>
        )}

        {/* Schritt 2: Einsatz */}
        {step === 1 && (
          <div className="space-y-5 rounded-xl border border-border bg-background p-5 shadow-sm">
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
            {!isPosting && input.nationality !== "CH" && (
              <Field label="Erfolgt der Einsatz über einen Personalverleiher?" hint="Temporärarbeit über eine Verleihfirma (Art. 12 AVG).">
                <Choice
                  value={input.staffing ?? "nein"}
                  onChange={(v) => set("staffing", v)}
                  options={[
                    ["nein", "Nein", "Direkte Anstellung beim Arbeitgeber"],
                    ["verleih_ch", "Ja, Verleiher in der Schweiz", "Verleihfirma mit Sitz in der Schweiz"],
                    ["verleih_ausland", "Ja, Verleiher im Ausland", "Verleihfirma mit Sitz im Ausland"],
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
            {!isPosting && input.residence === "ausland" && (
              <Field label="Wohnsitzstaat" hint="Für den Quellensteuerhinweis; unabhängig von der Staatsangehörigkeit.">
                <select aria-label="Wohnsitzstaat" className={inputCls} value={input.residenceCountry ?? ""} onChange={(e) => set("residenceCountry", e.target.value)}>
                  <option value="">Übriger Staat / nicht angegeben</option>
                  <option value="DE">Deutschland</option>
                  <option value="FR">Frankreich</option>
                  <option value="IT">Italien</option>
                  <option value="OTHER">Übriger Staat</option>
                </select>
              </Field>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Beginn der Tätigkeit" error={errorsByField.startDate}>
                <input type="date" required aria-invalid={!!errorsByField.startDate} className={inputCls} value={input.startDate} onChange={(e) => set("startDate", e.target.value)} />
              </Field>
              <Field label="Ende der Tätigkeit" error={errorsByField.endDate}>
                <input type="date" required={!input.unbefristet} aria-invalid={!!errorsByField.endDate} className={inputCls} value={input.endDate} disabled={input.unbefristet} onChange={(e) => set("endDate", e.target.value)} />
                <div className="mt-2">
                  <Toggle checked={input.unbefristet} onChange={(v) => setInput((p) => ({ ...p, unbefristet: v, endDate: v ? "" : p.endDate }))} label="Unbefristet" />
                </div>
              </Field>
            </div>
            {isPosting && (
              <div className="space-y-3 rounded-lg bg-muted p-4">
                <Field label="Im laufenden Kalenderjahr bereits beanspruchte Einsatztage in der Schweiz" error={errorsByField.usedDays}>
                  <input type="number" required aria-invalid={!!errorsByField.usedDays} min={0} max={366} className={inputCls} value={Number.isFinite(input.usedDays) ? input.usedDays : ""} onChange={(e) => set("usedDays", e.target.value === "" ? NaN : Number(e.target.value))} />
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
              <div className="rounded-lg bg-muted p-4">
                <Toggle checked={input.borderZone} onChange={(v) => set("borderZone", v)} label="Dauerhaftes Aufenthaltsrecht in einem Nachbarstaat und seit mind. 6 Monaten Wohnsitz in der Grenzzone; Arbeitsort in der Grenzzone der Schweiz" />
              </div>
            )}

            {input.permit === "B_STUDENT" && (
              <div className="grid gap-4 rounded-lg bg-muted p-4 sm:grid-cols-2">
                <Field label="Pensum während des Semesters (Std./Woche)" error={errorsByField.weeklyHours}>
                  <input type="number" min={0} max={60} className={inputCls} value={Number.isFinite(input.weeklyHours) ? input.weeklyHours : ""} onChange={(e) => set("weeklyHours", e.target.value === "" ? NaN : Number(e.target.value))} />
                </Field>
                <div className="flex items-end pb-2">
                  <Toggle checked={input.studySixMonths} onChange={(v) => set("studySixMonths", v)} label="Studium hat vor mindestens 6 Monaten begonnen" />
                </div>
              </div>
            )}

            {input.permit === "B_DRITT" && (
              <div className="rounded-lg bg-muted p-4">
                <Toggle checked={input.cantonChange} onChange={(v) => set("cantonChange", v)} label="Die Person verlegt für die neue Stelle ihren Wohnsitz in einen anderen Kanton" />
              </div>
            )}

            {errors.length > 0 && (
              <ul className="space-y-1 text-sm text-destructive">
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
          <div className="space-y-5 rounded-xl border border-border bg-background p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Angaben zur Stelle</h2>
            <Field label="Branche" hint="Für einige Branchen gelten verschärfte Regeln (Entsendung, 8-Tage-Regel).">
              <select className={inputCls} value={input.sector} onChange={(e) => set("sector", e.target.value as Sector)}>
                {(Object.keys(SECTOR_LABEL) as Sector[]).map((s) => (
                  <option key={s} value={s}>{SECTOR_LABEL[s]}</option>
                ))}
              </select>
            </Field>
            {isPosting ? (
              <p className="text-sm text-muted-foreground">Bei einer Entsendung besetzt der Schweizer Auftraggeber keine Stelle. Die Stellenmeldepflicht ist deshalb nicht zu prüfen.</p>
            ) : (
              <Field label="Gehört die Berufsart zur Liste der meldepflichtigen Berufsarten?" hint={`Stellenmeldepflicht ${STELLENMELDEPFLICHT_JAHR}: Art. 21a AIG und Art. 53a ff. AVV.`}>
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
            {!isPosting && <Button variant="outline" asChild className="h-auto whitespace-normal"><a href="https://www.arbeit.swiss" target="_blank" rel="noopener noreferrer">Beruf im Check-Up des SECO prüfen</a></Button>}
            {showAmpelQuestions && (
              <div className="space-y-5 rounded-lg bg-muted p-4">
                <p className="text-sm font-medium text-foreground">Zusatzfragen zu den Zulassungsvoraussetzungen</p>
                <Field label="Hat die Person einen Abschluss einer Schweizer Hochschule?">
                  <Choice<"ja" | "nein">
                    value={input.swissDegree ? "ja" : "nein"}
                    onChange={(v) => set("swissDegree", v === "ja")}
                    options={[["ja", "Ja"], ["nein", "Nein"]]}
                  />
                </Field>
                <Field label="Qualifikation?" error={errorsByField.qualification}>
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
            <div className="rounded-lg border border-border bg-muted p-4 text-sm text-foreground">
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
        {step === 3 && result && <><SaveEntry key={JSON.stringify(input)} input={input} result={{ ...result, protocol }} done={done} title={caseTitle} onTitleChange={setCaseTitle} /><ResultView result={result} input={input} title={caseTitle} metadata={protocol} checkedAt={checkedAt} done={done} setDone={setDone} onPrint={() => window.print()} onCopy={copyProtocol} copied={copied} /></>}
        {step === 3 && !result && (
          <div className="rounded-xl border border-destructive bg-danger-soft p-5 text-sm text-destructive">
            Bitte die Angaben vervollständigen: {errors.join(" ")}
            <Button variant="ghost" onClick={() => setStep(1)} className="ml-2 font-medium underline">Zu den Angaben</Button>
          </div>
        )}

        {/* Navigation */}
        {step === 3 && <Button variant="outline" onClick={() => setStep(input.nationality === "CH" ? 0 : 2)} className="mt-6 print:hidden"><ArrowLeft /> Zurück</Button>}
        {step < 3 && (
          <div className="mt-6 flex justify-between print:hidden">
            <Button variant="ghost"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="flex items-center gap-1.5 rounded-lg border border-input bg-background px-4 py-2 text-sm font-medium text-foreground disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" /> Zurück
            </Button>
            <Button variant="ghost"
              onClick={() => step === 2 ? finish() : setStep((s) => s + 1)}
              disabled={errors.length > 0}
              className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary disabled:opacity-40"
            >
              {step === 2 ? "Prüfung starten" : "Weiter"} <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        )}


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
  input, title, metadata, checkedAt,
}: {
  result: PresentedResult;
  done: Record<string, boolean>;
  setDone: (f: (p: Record<string, boolean>) => Record<string, boolean>) => void;
  onPrint: () => void;
  onCopy: () => void;
  copied: boolean;
  readOnly?: boolean;
  input?: CheckInput;
  title?: string;
  metadata?: ProtocolMetadata;
  checkedAt?: string;
}) {
  const st = result.needsClarification ? { ...STATUS_STYLE.bewilligung, label: "Individuelle Abklärung", Icon: Info } : STATUS_STYLE[result.status];
  const doneCount = result.tasks.filter((t) => done[t.id]).length;

  return (
    <div className="min-w-0 space-y-5">
      <p className="font-semibold text-primary">Rechtsstand: {result.legalAsOf ?? (readOnly ? "November 2026 (gespeicherter Originalstand)" : LEGAL_AS_OF)}</p>
      <p className="rounded-xl border border-border bg-background px-5 py-4 text-base font-medium text-foreground shadow-sm">{result.kurzGesagt}</p>
      {/* Ergebnis-Banner */}
      <div className={`rounded-xl p-5 ring-1 ${st.bg} ${st.ring}`}>
        <div className="grid min-w-0 gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <st.Icon className={`mt-0.5 h-7 w-7 shrink-0 ${st.text}`} />
            <div className="min-w-0 break-words">
              <p className={`text-xs font-semibold uppercase tracking-wide ${st.text}`}>{st.label}</p>
              <h2 className="text-xl font-bold text-foreground">{result.headline}</h2>
              <p className="mt-1 text-sm font-medium text-foreground">{result.permitLabel}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{result.durationInfo}</p>
            </div>
          </div>
          <div className="grid gap-2 sm:flex sm:flex-wrap print:hidden">
            {input && <ProtocolExport input={input} result={result} done={done} title={title} metadata={metadata} checkedAt={checkedAt} />}
            <Button variant="ghost" onClick={onCopy} className="flex items-center gap-1.5 rounded-lg border border-input bg-background px-3 py-1.5 text-sm text-foreground hover:bg-muted">
              <ClipboardCopy className="h-4 w-4" /> {copied ? "Kopiert" : "Protokoll kopieren"}
            </Button>
            <Button variant="ghost" onClick={onPrint} className="flex items-center gap-1.5 rounded-lg border border-input bg-background px-3 py-1.5 text-sm text-foreground hover:bg-muted">
              <Printer className="h-4 w-4" /> Drucken / PDF
            </Button>
          </div>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-foreground"><LegalText text={result.summary} /></p>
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
                  className={`mt-1 h-3.5 w-3.5 shrink-0 rounded-full ${a.tone === "gruen" ? "bg-success" : a.tone === "gelb" ? "bg-warning" : "bg-destructive"}`}
                />
                <div>
                  <p className="text-sm font-medium">{a.label}</p>
                  <p className="text-sm text-muted-foreground"><LegalText text={a.text} /></p>
                  <Refs refs={a.refs} />
                </div>
              </li>
            ))}
          </ul>
          {result.ampelNotes?.map((n) => (
            <p key={n} className="mt-3 text-sm text-foreground"><LegalText text={n} /></p>
          ))}
          <p className="mt-4 text-sm font-bold text-foreground">
            <LegalText text="Keine Erfolgsprognose: Auf eine Bewilligung besteht kein Anspruch; die Behörde entscheidet nach Ermessen (Art. 96 AIG)." />
          </p>
        </Section>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Prüfpfad */}
        <Section icon={Scale} title="Prüfpfad">
          <ol className="relative space-y-4 border-l border-border pl-5">
            {result.path.map((p, k) => (
              <li key={k} className="relative">
                <span className="absolute -left-[27px] top-0.5 grid h-4 w-4 place-items-center rounded-full bg-foreground text-[10px] font-bold text-primary-foreground">{k + 1}</span>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"><LegalText text={p.question} /></p>
                <p className="text-sm font-medium text-foreground"><LegalText text={p.answer} /></p>
                <p className="mt-2 text-xs font-semibold text-foreground">Was heisst das?</p>
                <p className="text-sm text-foreground"><LegalText text={p.laienText} /></p>
                <div className="mt-1.5">
                  <p className="text-xs font-semibold text-foreground">Rechtsgrundlage</p>
                  <p className="text-sm text-muted-foreground">→ <LegalText text={p.consequence} /></p>
                  <Refs refs={p.refs} />
                </div>
              </li>
            ))}
          </ol>
        </Section>

        <div className="space-y-5">
          {/* Fristen */}
          <Section icon={CalendarClock} title="Fristen">
            {result.deadlines.length === 0 ? (
              <p className="text-sm text-muted-foreground">Keine ausländerrechtlichen Fristen.</p>
            ) : (
              <ul className="space-y-2">
                {result.deadlines.map((d) => (
                  <li key={d.label} className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-lg px-3 py-2 ${d.overdue ? "bg-danger-soft" : "bg-muted"}`}>
                    <div>
                      <p className="text-sm font-medium">{d.label}</p>
                      <p className="text-xs text-muted-foreground"><LegalText text={d.basis} />{d.indicative ? " · Richtwert" : ""}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={`text-sm font-semibold ${d.overdue ? "text-destructive" : "text-foreground"}`}>{d.date}</p>
                      {d.overdue && <p className="text-xs font-medium text-destructive">{d.indicative ? "knapp" : "verpasst"}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {/* Sanktionen */}
          {result.sanctions && (
            <Section icon={AlertTriangle} title="Folgen bei Verstössen">
              <p className="text-sm text-foreground"><LegalText text={result.sanctions} /></p>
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
              <label className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-1.5 hover:bg-muted">
                <input type="checkbox" disabled={readOnly} className="mt-0.5 h-4 w-4 accent-primary" checked={!!done[t.id]} onChange={(e) => setDone((p) => ({ ...p, [t.id]: e.target.checked }))} />
                <span className={`text-sm ${done[t.id] ? "text-muted-foreground line-through" : "text-foreground"}`}>
                  <span className="mr-2 rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">{t.who}</span>
                  <LegalText text={t.text} />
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
                {h.tone === "warn" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" /> : <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />}
                <div>
                  <p className="text-sm font-medium">{h.title}</p>
                  <p className="text-sm text-muted-foreground"><LegalText text={h.text} /></p>
                  <Refs refs={h.refs} />
                  {h.title.startsWith("Stellenmeldepflicht") && <Button asChild variant="outline" className="mt-2 h-auto whitespace-normal"><a href="https://www.arbeit.swiss" target="_blank" rel="noopener noreferrer">Beruf im Check-Up des SECO prüfen</a></Button>}
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Quellen */}
      <Section icon={BookOpen} title="Rechtsquellen">
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {LEGAL_SOURCES.map((s) => (
            <li key={s.abbr}>
              {s.url ? (
                <a href={s.url} target="_blank" rel="noreferrer" className="text-foreground underline-offset-2 hover:underline">
                  <span className="font-medium">{s.abbr}</span> – {s.title} (SR {s.sr})
                </a>
              ) : (
                <span className="text-foreground">
                  <span className="font-medium">{s.abbr}</span> – {s.title} (SR {s.sr})
                </span>
              )}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

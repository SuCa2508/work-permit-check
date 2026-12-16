import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { LegalText } from "@/components/LegalText";
import { ProtocolExport } from "@/components/ProtocolExport";
import { EmployeeExport } from "@/components/EmployeeExport";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { countryOptions, flagOf, nationalityOf, searchCountries, NATIONALITY_INFO, type CountryOption } from "@/lib/countries";
import { GLOSSARY, type GlossaryKey } from "@/lib/glossary";
import { downloadIcs } from "@/lib/calendar";
import { evaluateCheck, stepErrors, type PresentedResult, type CheckInput, durationScenarios, type DurationScenario } from "@/lib/checkFlow";
import { articleUrl, LEGAL_SOURCES, LEGAL_AS_OF, LEGAL_CHECKED, LEGAL_SCOPE, STELLENMELDEPFLICHT_JAHR } from "@/lib/legalSources";
import type { ProtocolMetadata } from "@/lib/protocolPdf";
import { AccountControls } from "@/components/AccountControls";
import { SaveEntry } from "@/components/SaveEntry";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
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
  Lock,
  HelpCircle,
  Search,
  CalendarPlus,
  Pencil,
  Users,
  X,
  History,
  Sparkle,
  ChevronDown,
  Download,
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
  regulated: "unklar",
  swissDegree: false,
  qualification: "",
  inlandSearch: "unklar",
  wageOk: "unklar",
};

// Feste Daten nach dem Rechtsstand, damit die Musterfälle für die Bewertung gleich bleiben.
const CASES: { title: string; subtitle: string; input: Partial<CheckInput> }[] = [
  { title: "Pflegefachfrau aus Deutschland", subtitle: "unbefristet ab 1.5.2027, Zuzug nach Zürich", input: { nationality: "EU", country: "DE", mode: "anstellung", residence: "schweiz", sector: "pflege", regulated: "ja", unbefristet: true, startDate: "2027-05-03" } },
  { title: "Grenzgänger aus Frankreich", subtitle: "6 Monate ab Mai 2027, Wohnsitz in Frankreich", input: { nationality: "EU", country: "FR", residence: "ausland", unbefristet: false, startDate: "2027-05-03", endDate: "2027-11-02" } },
  { title: "Saisonnière aus Portugal", subtitle: "2 Monate Gastronomie, Sommer 2027", input: { nationality: "EU", country: "PT", sector: "gastro", unbefristet: false, startDate: "2027-06-01", endDate: "2027-07-31", vacancyListed: "ja" } },
  { title: "Software-Engineer aus Indien", subtitle: "unbefristet ab Juli 2027, Wohnsitz Schweiz", input: { nationality: "DRITT", country: "IN", mode: "anstellung", residence: "schweiz", sector: "it", unbefristet: true, startDate: "2027-07-01" } },
  { title: "Monteur aus Österreich", subtitle: "Entsendung 3 Wochen, Baugewerbe", input: { nationality: "EU", country: "AT", mode: "entsendung", sector: "bau", unbefristet: false, startDate: "2027-05-10", endDate: "2027-05-28" } },
  { title: "Person mit Schutzstatus S", subtitle: "Festanstellung Logistik ab Mai 2027", input: { nationality: "DRITT", country: "UA", permit: "S", sector: "logistik", unbefristet: true, startDate: "2027-05-03" } },
  { title: "Studentin aus den USA", subtitle: "Ausweis B Ausbildung, 20 Std./Woche", input: { nationality: "DRITT", country: "US", permit: "B_STUDENT", weeklyHours: 20, unbefristet: true, startDate: "2027-05-03" } },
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

type StatusStyle = { bg: string; ring: string; text: string; badge: string; label: string; Icon: typeof Check };
const STATUS_STYLE: Record<Status, StatusStyle> = {
  frei: { bg: "bg-success-soft", ring: "ring-success/40", text: "text-success", badge: "bg-success text-white", label: "Keine Formalität", Icon: CheckCircle2 },
  meldung: { bg: "bg-info-soft", ring: "ring-info/40", text: "text-info", badge: "bg-info text-white", label: "Meldepflicht", Icon: Info },
  bewilligung: { bg: "bg-warning-soft", ring: "ring-warning/40", text: "text-warning", badge: "bg-warning text-white", label: "Bewilligungspflicht", Icon: FileWarning },
  unzulaessig: { bg: "bg-danger-soft", ring: "ring-destructive/40", text: "text-destructive", badge: "bg-destructive text-white", label: "Nicht zulässig", Icon: XCircle },
};
const CLARIFY_STYLE: StatusStyle = { bg: "bg-muted", ring: "ring-border", text: "text-muted-foreground", badge: "bg-muted-foreground text-white", label: "Individuelle Abklärung", Icon: HelpCircle };
const DECLARATORY_STYLE: StatusStyle = { bg: "bg-info-soft", ring: "ring-info/40", text: "text-info", badge: "bg-info text-white", label: "Anmelden – Anspruch auf Ausweis", Icon: CheckCircle2 };
const styleFor = (r: PresentedResult) => (r.needsClarification ? CLARIFY_STYLE : r.declaratory ? DECLARATORY_STYLE : STATUS_STYLE[r.status]);

function Collapsible({ id, icon: Icon, title, subtitle, open, onToggle, children }: { id?: string; icon: typeof Check; title: string; subtitle?: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-2xl border border-border bg-background shadow-sm print:break-inside-avoid print:shadow-none">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center gap-3 px-5 py-4 text-left print:hidden">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary-soft"><Icon className="h-4 w-4 text-primary" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold text-foreground">{title}</span>
          {subtitle && <span className="block text-xs text-muted-foreground">{subtitle}</span>}
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-muted-foreground transition ${open ? "rotate-180" : ""}`} />
      </button>
      <h3 className="hidden px-5 pt-4 text-base font-semibold print:block">{title}</h3>
      <div className={`${open ? "block" : "hidden"} px-5 pb-5 print:block`}>{children}</div>
    </section>
  );
}

function StatusBadge({ result }: { result: PresentedResult }) {
  const st = styleFor(result);
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.badge}`}><st.Icon className="h-3 w-3" />{st.label}</span>;
}

const daysUntil = (ddmmyyyy: string) => {
  const [d, m, y] = ddmmyyyy.split(".").map(Number);
  if (!d || !m || !y) return null;
  const target = Date.UTC(y, m - 1, d);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400000);
};

/* ------------------------------------------------------------------ */
/* Kleine UI-Bausteine                                                  */
/* ------------------------------------------------------------------ */

function HelpTip({ k, label }: { k: GlossaryKey; label?: string }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" onClick={(e) => e.stopPropagation()} aria-label={`Erklärung${label ? " zu " + label : ""}`} className="ml-1 inline-grid h-5 w-5 translate-y-[3px] place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 print:hidden">
          <HelpCircle className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 text-sm leading-relaxed" side="top" align="start">{GLOSSARY[k]}</PopoverContent>
    </Popover>
  );
}

function Field({ label, hint, children, error, help }: { label: string; hint?: string; children: ReactNode; error?: string; help?: GlossaryKey }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-foreground">{label}{help && <HelpTip k={help} label={label} />}</span>
      {hint && <span className="mt-0.5 block text-xs text-muted-foreground"><LegalText text={hint} /></span>}
      <div className={`mt-1.5 ${error ? "rounded-md ring-1 ring-destructive [&_input]:border-destructive [&_select]:border-destructive" : ""}`}>{children}</div>
      {error && <span role="alert" className="mt-1 block text-xs text-destructive">{error}</span>}
    </label>
  );
}

const inputCls =
  "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

function Choice<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string, string?][] }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map(([v, label, sub]) => (
        <Button variant="ghost"
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`h-auto flex-col items-start justify-start gap-0 whitespace-normal rounded-lg border px-3 py-2.5 text-left text-sm transition ${
            value === v ? "border-primary bg-primary-soft text-primary ring-2 ring-primary/20" : "border-input bg-background text-foreground hover:border-primary/40 hover:bg-muted/60"
          }`}
        >
          <span className="font-medium">{label}</span>
          {sub && <span className="mt-0.5 block text-xs text-muted-foreground">{sub}</span>}
        </Button>
      ))}
    </div>
  );
}

function CountrySearch({ code, nationality, onSelect }: { code: string; nationality: Nationality; onSelect: (c: CountryOption) => void }) {
  const selected = useMemo(() => countryOptions().find((c) => c.code === code), [code]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(!selected);
  const [active, setActive] = useState(0);
  const results = useMemo(() => searchCountries(query), [query]);
  const choose = (c: CountryOption) => { onSelect(c); setQuery(""); setOpen(false); };
  if (!open && (selected || nationality !== "EU")) {
    const info = NATIONALITY_INFO[nationality];
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary-soft/60 px-4 py-3">
        <span className="text-2xl leading-none" aria-hidden>{selected?.flag ?? "🌐"}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">{selected?.name ?? info.label}</p>
          <p className="text-xs text-muted-foreground"><span className="font-semibold text-primary">{info.label}</span> · {info.text}</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)} className="rounded-lg"><Pencil className="h-3.5 w-3.5" /> Ändern</Button>
      </div>
    );
  }
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
      <input
        autoFocus={!!selected}
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls="country-list"
        aria-autocomplete="list"
        aria-label="Staatsangehörigkeit suchen"
        placeholder="Land eingeben, z. B. Portugal, Indien, Deutschland …"
        className={`${inputCls} pl-9`}
        value={query}
        onChange={(e) => { setQuery(e.target.value); setActive(0); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          else if (e.key === "Enter" && results[active]) { e.preventDefault(); choose(results[active]); }
          else if (e.key === "Escape" && selected) { setOpen(false); }
        }}
      />
      {selected && <button type="button" aria-label="Suche schliessen" onClick={() => setOpen(false)} className="absolute right-2 top-2 rounded-md p-1 text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>}
      {results.length > 0 && (
        <ul id="country-list" role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-border bg-background p-1 shadow-lg">
          {results.map((c, k) => (
            <li key={c.code} role="option" aria-selected={k === active}>
              <button type="button" onMouseEnter={() => setActive(k)} onClick={() => choose(c)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${k === active ? "bg-muted" : ""}`}>
                <span className="text-lg leading-none" aria-hidden>{c.flag}</span>
                <span className="flex-1 font-medium text-foreground">{c.name}</span>
                <span className="text-xs text-muted-foreground">{NATIONALITY_INFO[c.nationality].label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.trim() && results.length === 0 && <p className="mt-1.5 text-xs text-muted-foreground">Kein Staat gefunden. Prüfen Sie die Schreibweise oder wählen Sie die Kategorie direkt.</p>}
    </div>
  );
}

const PERMIT_INFO: Record<Permit, { letter: string; color: string; text: string }> = {
  keine: { letter: "–", color: "bg-muted text-muted-foreground", text: "Neuzuzug oder neue Anstellung ohne Schweizer Ausweis" },
  C: { letter: "C", color: "bg-emerald-600 text-white", text: "Niederlassung: darf ohne Bewilligung arbeiten" },
  B_EU: { letter: "B", color: "bg-sky-600 text-white", text: "Aufenthalt EU/EFTA, in der Regel 5 Jahre gültig" },
  L_EU: { letter: "L", color: "bg-violet-600 text-white", text: "Kurzaufenthalt EU/EFTA, bis 1 Jahr" },
  G_EU: { letter: "G", color: "bg-amber-600 text-white", text: "Grenzgänger:in, wohnt im Ausland" },
  B_DRITT: { letter: "B", color: "bg-sky-600 text-white", text: "Aufenthalt zur Erwerbstätigkeit oder im Familiennachzug" },
  B_STUDENT: { letter: "B", color: "bg-sky-600 text-white", text: "Aufenthalt zur Ausbildung, Nebenerwerb nur beschränkt" },
  B_FL: { letter: "B", color: "bg-sky-600 text-white", text: "Anerkannte:r Flüchtling" },
  F: { letter: "F", color: "bg-orange-600 text-white", text: "Vorläufig aufgenommen" },
  S: { letter: "S", color: "bg-rose-600 text-white", text: "Schutzstatus S" },
  N: { letter: "N", color: "bg-slate-600 text-white", text: "Asylsuchend, Verfahren läuft" },
};

function PermitCards({ nationality, value, unknown, acquired = false, onChange }: { nationality: Nationality; value: Permit; unknown: boolean; acquired?: boolean; onChange: (p: Permit, unknown: boolean, acquired?: boolean) => void }) {
  const options = PERMITS_BY_NAT[nationality];
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map(([v, label]) => {
        const info = PERMIT_INFO[v];
        const selected = value === v && !unknown && !acquired;
        return (
          <button key={v} type="button" aria-pressed={selected} onClick={() => onChange(v, false)} className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition ${selected ? "border-primary bg-primary-soft ring-2 ring-primary/20" : "border-input bg-background hover:border-primary/40 hover:bg-muted/60"}`}>
            <span className={`grid h-9 w-7 shrink-0 place-items-center rounded-md text-sm font-bold shadow-sm ${info.color}`}>{info.letter}</span>
            <span className="min-w-0">
              <span className={`block text-sm font-medium ${selected ? "text-primary" : "text-foreground"}`}>{v === "keine" ? "Kein Ausweis" : label}</span>
              <span className="block text-xs text-muted-foreground">{info.text}</span>
            </span>
          </button>
        );
      })}
      {nationality === "UK" && (
        <button type="button" aria-pressed={acquired} onClick={() => onChange("keine", false, true)} className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition ${acquired ? "border-primary bg-primary-soft ring-2 ring-primary/20" : "border-input bg-background hover:border-primary/40 hover:bg-muted/60"}`}>
          <span className="grid h-9 w-7 shrink-0 place-items-center rounded-md bg-indigo-600 text-sm font-bold text-white shadow-sm">UK</span>
          <span className="min-w-0">
            <span className={`block text-sm font-medium ${acquired ? "text-primary" : "text-foreground"}`}>Erworbene Rechte (vor 2021)</span>
            <span className="block text-xs text-muted-foreground">Wohnte oder arbeitete schon vor 2021 in der Schweiz (B, C, G, L)</span>
          </span>
        </button>
      )}
      <button type="button" aria-pressed={unknown} onClick={() => onChange("keine", true)} className={`flex items-start gap-3 rounded-xl border border-dashed px-3 py-2.5 text-left transition ${unknown ? "border-primary bg-primary-soft ring-2 ring-primary/20" : "border-input bg-background hover:border-primary/40 hover:bg-muted/60"}`}>
        <span className="grid h-9 w-7 shrink-0 place-items-center rounded-md bg-muted text-sm font-bold text-muted-foreground">?</span>
        <span className="min-w-0">
          <span className={`block text-sm font-medium ${unknown ? "text-primary" : "text-foreground"}`}>Weiss nicht</span>
          <span className="block text-xs text-muted-foreground">Das Tool rechnet vorsichtig mit «kein Ausweis»</span>
        </span>
      </button>
    </div>
  );
}

/** Nur die Erlasse, die im Ergebnis tatsächlich zitiert werden. */
function citedSources(result: PresentedResult) {
  const text = [
    ...result.refs.map((r) => r.label),
    ...result.path.flatMap((p) => [p.consequence, ...(p.refs ?? []).map((r) => r.label)]),
    ...result.hints.flatMap((h) => [h.text, ...(h.refs ?? []).map((r) => r.label)]),
    ...result.sanctionRefs.map((r) => r.label),
    ...result.deadlines.map((d) => d.basis),
    result.summary,
    ...(result.ampel ?? []).flatMap((a) => (a.refs ?? []).map((r) => r.label)),
  ].join(" ");
  const cited = LEGAL_SOURCES.filter((s) => new RegExp(`\\b${s.abbr}\\b`).test(text));
  return cited.length ? cited : LEGAL_SOURCES;
}

const STEP_OF_QUESTION = (q: string): number | null => {
  if (/Staatsangehörigkeit|Vorhandene|Ausweis|Bewilligung$/i.test(q)) return 0;
  if (/Tätigkeit|Dauer|Einsatz|Wohnsitz|Nebenerwerb|Personalverleih|Grenzzone|Kanton/i.test(q)) return 1;
  if (/Stellenmeldepflicht|Branche|Zulassung|Qualifikation|Inländervorrang|Lohn/i.test(q)) return 2;
  return null;
};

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
          <a key={k} href={articleUrl(r.label) ?? r.url} target="_blank" rel="noreferrer" className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground underline-offset-2 hover:border-primary/40 hover:text-primary hover:underline">
            {r.label}
          </a>
        ) : (
          <span key={k} className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground">
            {r.label}
          </span>
        ),
      )}
    </span>
  );
}

function Section({ icon: Icon, title, children }: { icon: typeof Check; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-background p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_4px_16px_rgba(16,24,40,0.04)] print:break-inside-avoid print:shadow-none">
      <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-foreground">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary-soft"><Icon className="h-4 w-4 text-primary" /></span> {title}
      </h3>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Seite                                                                */
/* ------------------------------------------------------------------ */

const STEPS = ["Person", "Einsatz", "Stelle", "Ergebnis"];

const DRAFT_KEY = "mbc-entwurf-v1";
function clearDraft() { try { window.localStorage.removeItem(DRAFT_KEY); } catch { /* ignorieren */ } }

export default function Index() {
  const [input, setInput] = useState<CheckInput>(EMPTY);
  const [step, setStep] = useState(0);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [pickCategory, setPickCategory] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);

  const set = <K extends keyof CheckInput>(k: K, v: CheckInput[K]) => setInput((p) => ({ ...p, [k]: v }));
  const [protocol, setProtocol] = useState<ProtocolMetadata | undefined>();
  const [caseTitle, setCaseTitle] = useState("");
  const [checkedAt, setCheckedAt] = useState<string | undefined>();
  const allStepErrors = stepErrors(input, step);
  const errors = Object.values(allStepErrors);
  const errorsByField = attempted ? allStepErrors : {};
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

  // Entwurf im eigenen Browser merken (nur Schritte 1–3, nichts verlässt das Gerät).
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw) as { input?: CheckInput; step?: number; savedAt?: number };
      if (!draft.input || typeof draft.step !== "number" || draft.step > 2 || Date.now() - (draft.savedAt ?? 0) > 30 * 86_400_000) { window.localStorage.removeItem(DRAFT_KEY); return; }
      setInput({ ...EMPTY, ...draft.input });
      setStep(draft.step);
      setDraftRestored(true);
    } catch { /* Speicher nicht verfügbar */ }
  }, []);
  useEffect(() => {
    try {
      if (step > 2 || JSON.stringify(input) === JSON.stringify(EMPTY)) { if (step > 2) window.localStorage.removeItem(DRAFT_KEY); return; }
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ input, step, savedAt: Date.now() }));
    } catch { /* Speicher nicht verfügbar */ }
  }, [input, step]);
  const scenarios = useMemo(() => (step === 3 ? durationScenarios(input) : []), [step, input]);
  const editStep = (target: number) => { setAttempted(false); setStep(target); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const casePreviews = useMemo(() => CASES.map((c) => evaluateCheck({ ...EMPTY, ...c.input, residenceCountry: c.input.residence === "ausland" ? c.input.country ?? "" : "" })), []);
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const next = () => {
    if (errors.length) { setAttempted(true); return; }
    setAttempted(false);
    if (step === 2) finish(); else setStep((s) => s + 1);
  };

  const loadCase = (c: (typeof CASES)[number]) => {
    clearDraft();
    setDraftRestored(false);
    setInput({ ...EMPTY, ...c.input, residenceCountry: c.input.residence === "ausland" ? c.input.country ?? "" : "" });
    setDone({});
    setCaseTitle(c.title);
    finish();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const reset = () => {
    setInput({ ...EMPTY, startDate: isoIn(30) });
    setDone({});
    setCaseTitle("");
    setProtocol(undefined);
    setAttempted(false);
    setDraftRestored(false);
    setPickCategory(false);
    clearDraft();
    setStep(0);
  };

  const copyProtocol = async () => {
    if (!result) return;
    const lines = [
      "Melde- und Bewilligungscheck – Prüfprotokoll",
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
    <div className="min-h-screen bg-muted/60 text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur print:static print:border-none">
        <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-4 sm:flex sm:flex-wrap sm:justify-between">
          <Link to="/" onClick={reset} className="flex min-w-0 items-center gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-[15px] font-bold leading-tight sm:text-lg">Melde- und Bewilligungscheck</h1>
              <p className="text-xs text-muted-foreground">Migrationsrecht für HR in der Schweiz</p>
            </div>
          </Link>
          <nav className="hidden items-center gap-1 text-sm md:flex print:hidden">
            <Button variant="ghost" onClick={() => { reset(); setTimeout(() => scrollTo("check"), 50); }} className="px-3 text-muted-foreground hover:text-foreground">Prüfen</Button>
            <Button variant="ghost" onClick={() => { reset(); setTimeout(() => scrollTo("cases"), 50); }} className="px-3 text-muted-foreground hover:text-foreground">Musterfälle</Button>
            <Button variant="ghost" asChild className="px-3 text-muted-foreground hover:text-foreground"><Link to="/rechtsstand">Rechtsstand</Link></Button>
          </nav>
          <div className="col-span-2 min-w-0 sm:contents"><AccountControls /></div>
          <nav aria-label="Hauptnavigation" className="col-span-2 -mx-1 flex gap-1 overflow-x-auto text-sm md:hidden print:hidden">
            <Button variant="ghost" size="sm" onClick={() => { reset(); setTimeout(() => scrollTo("check"), 50); }} className="px-2 text-muted-foreground">Prüfen</Button>
            <Button variant="ghost" size="sm" onClick={() => { reset(); setTimeout(() => scrollTo("cases"), 50); }} className="px-2 text-muted-foreground">Musterfälle</Button>
            <Button variant="ghost" size="sm" asChild className="px-2 text-muted-foreground"><Link to="/rechtsstand">Rechtsstand</Link></Button>
            <Button variant="ghost" size="sm" asChild className="px-2 text-muted-foreground"><Link to="/datenschutz">Datenschutz</Link></Button>
          </nav>
          <Button variant="ghost" onClick={reset} aria-label="Neue Prüfung" title="Neue Prüfung" className="col-start-2 row-start-1 flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted print:hidden">
            <RotateCcw className="h-4 w-4" /> <span className="hidden sm:inline">Neue Prüfung</span>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {/* Hero */}
        {step === 0 && (
          <section className="relative mb-8 overflow-hidden rounded-3xl border border-border bg-background px-6 py-10 shadow-sm sm:px-10 sm:py-12 print:hidden">
            <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
            <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-info/10 blur-3xl" />
            <div className="relative grid items-center gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)]">
            <div>
              <h2 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl">
                Meldung oder Bewilligung? <span className="text-primary">In 3 Minuten geklärt</span> – mit Rechtsgrundlage.
              </h2>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Die richtige Bewilligung. Die richtige Frist. Der richtige Artikel. Für die Anstellung ausländischer Mitarbeitender in der Schweiz.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button onClick={() => scrollTo("check")} className="h-11 rounded-xl px-5 text-base font-semibold shadow-sm">Jetzt prüfen <ArrowRight className="h-4 w-4" /></Button>
                <Button variant="outline" onClick={() => scrollTo("cases")} className="h-11 rounded-xl px-5 text-base">Musterfall ansehen</Button>
              </div>
            </div>
            {/* Vorschau eines Ergebnisses */}
            <button type="button" onClick={() => loadCase(CASES[2])} aria-label="Musterfall Saisonnière aus Portugal öffnen" className="group relative hidden rotate-1 rounded-2xl border border-border bg-background p-5 text-left shadow-xl transition hover:rotate-0 hover:shadow-2xl lg:block">
              <div className="flex items-center justify-between">
                <StatusBadge result={casePreviews[2]} />
                <span className="text-[11px] text-muted-foreground">Beispiel</span>
              </div>
              <p className="mt-3 text-base font-semibold text-foreground">{CASES[2].title}</p>
              <p className="text-xs text-muted-foreground">{CASES[2].subtitle}</p>
              <p className="mt-3 rounded-xl bg-info-soft px-3 py-2 text-sm text-foreground">{casePreviews[2].kurzGesagt.replace(/^Kurz gesagt:\s*/, "")}</p>
              {casePreviews[2].deadlines[0] && (
                <div className="mt-3 flex items-center justify-between rounded-xl border border-border px-3 py-2 text-sm">
                  <span className="flex items-center gap-1.5 text-muted-foreground"><CalendarClock className="h-4 w-4" /> {casePreviews[2].deadlines[0].label}</span>
                  <span className="font-semibold text-foreground">{casePreviews[2].deadlines[0].date}</span>
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {casePreviews[2].refs.slice(0, 3).map((r) => <span key={r.label} className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px]">{r.label}</span>)}
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-primary">Ganzes Ergebnis ansehen <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" /></span>
            </button>
            </div>
            <ul className="relative mt-10 grid gap-4 sm:grid-cols-3">
              {[
                { Icon: Scale, title: "Mit Rechtsgrundlage", text: "Jede Rechtsfolge mit Artikel und Link auf Fedlex." },
                { Icon: CalendarClock, title: "Fristen und Checkliste", text: "Was bis wann zu tun ist – für Arbeitgeber und Mitarbeitende." },
                { Icon: Lock, title: "Prüfung läuft lokal", text: "Erst beim Speichern werden Ihre Angaben an Ihr Konto in der Lovable Cloud übertragen." },
              ].map(({ Icon, title, text }) => (
                <li key={title} className="flex gap-3 rounded-2xl border border-border bg-muted/50 p-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-background shadow-sm"><Icon className="h-4.5 w-4.5 text-primary" /></span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="relative mt-6 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="font-medium">Geprüft nach</span>
              {["FZA", "AIG", "VZAE", "VFP", "AsylG", "EntsG", "AVG", "DBG"].map((l) => <span key={l} className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-foreground">{l}</span>)}
            </div>
          </section>
        )}

        {/* Stepper */}
        <div id="check" className="scroll-mt-24" />
        {draftRestored && step < 3 && (
          <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-info/30 bg-info-soft px-4 py-3 text-sm print:hidden">
            <History className="h-4 w-4 text-info" />
            <span className="flex-1 text-foreground">Ihre letzten Angaben wurden wiederhergestellt. Sie sind nur in diesem Browser gespeichert.</span>
            <Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={reset}>Verwerfen und neu beginnen</Button>
          </div>
        )}
        <div className="mb-6 sm:hidden print:hidden">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-foreground">Schritt {step + 1} von {STEPS.length}</span>
            <span className="text-muted-foreground">{STEPS[step]}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
        </div>
        <ol className="mb-6 hidden items-center gap-2 text-sm sm:flex print:hidden">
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
                <span>{s}</span>
              </Button>
              {k < STEPS.length - 1 && <span className="h-px flex-1 bg-border" />}
            </li>
          ))}
        </ol>

        {/* Schritt 1: Person */}
        {step === 0 && (
          <div>
            <div className="space-y-6 rounded-2xl border border-border bg-background p-6 shadow-sm sm:p-8">
              <h2 className="text-xl font-semibold tracking-tight">Wer soll in der Schweiz arbeiten?</h2>
              <Field label="Staatsangehörigkeit" help="staatsangehoerigkeit" error={errorsByField.country}>
                {pickCategory ? (
                  <div className="space-y-2">
                    <Choice<Nationality>
                      value={input.nationality}
                      onChange={(v) => { setInput((p) => ({ ...p, nationality: v, permit: "keine", permitUnknown: false, permitValidUntil: "", country: "", vacancyListed: "nein" })); if (v === "CH") finish(); }}
                      options={[
                        ["CH", "Schweiz"],
                        ["EU", "EU/EFTA", "inkl. Island, Liechtenstein, Norwegen"],
                        ["UK", "Vereinigtes Königreich"],
                        ["DRITT", "Drittstaat", "alle übrigen Staaten"],
                      ]}
                    />
                    {input.nationality === "EU" && (
                      <select aria-label="EU/EFTA-Staat" className={inputCls} value={input.country} onChange={(e) => set("country", e.target.value)}>
                        {EU_COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                      </select>
                    )}
                    <button type="button" onClick={() => setPickCategory(false)} className="text-xs font-medium text-primary hover:underline">Zurück zur Suche nach Land</button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <CountrySearch
                      key={`${input.nationality}-${input.country}`}
                      code={input.country}
                      nationality={input.nationality}
                      onSelect={(c) => {
                        const nat = nationalityOf(c.code);
                        setInput((p) => ({ ...p, nationality: nat, country: c.code, ...(p.nationality !== nat ? { permit: "keine" as Permit, permitUnknown: false, permitValidUntil: "", vacancyListed: "nein" as const } : {}) }));
                        if (nat === "CH") finish();
                      }}
                    />
                    <button type="button" onClick={() => setPickCategory(true)} className="text-xs font-medium text-primary hover:underline">Land unbekannt? Kategorie direkt wählen</button>
                  </div>
                )}
              </Field>
              {input.nationality !== "CH" && (
                <Field label="Welchen Schweizer Ausweis hat die Person heute?" help="ausweis">
                  <PermitCards
                    nationality={input.nationality}
                    value={input.permit}
                    unknown={!!input.permitUnknown}
                    acquired={!!input.ukAcquiredRights}
                    onChange={(permit, unknown, acquired) => setInput((p) => ({ ...p, permit, permitUnknown: unknown, ukAcquiredRights: !!acquired, permitValidUntil: permit === "keine" ? "" : p.permitValidUntil }))}
                  />
                </Field>
              )}
              {input.nationality !== "CH" && input.permit !== "keine" && (
                <Field label="Ausweis gültig bis (optional)" hint="Für eine Erinnerung an die Verlängerung und eine Warnung, falls der Ausweis während der Anstellung abläuft." help="gueltigBis">
                  <input type="date" className={inputCls} value={input.permitValidUntil ?? ""} onChange={(e) => set("permitValidUntil", e.target.value)} />
                </Field>
              )}
            </div>

          </div>
        )}

        {/* Schritt 2: Einsatz */}
        {step === 1 && (
          <div className="space-y-6 rounded-2xl border border-border bg-background p-6 shadow-sm sm:p-8">
            <h2 className="text-xl font-semibold tracking-tight">Angaben zum Einsatz</h2>
            {showMode && (
              <Field label="Art des Einsatzes" help="entsendung">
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
              <Field label="Erfolgt der Einsatz über einen Personalverleiher?" hint="Temporärarbeit über eine Verleihfirma (Art. 12 AVG)." help="personalverleih">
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
              <Field label="Wohnsitz während der Tätigkeit" help="wohnsitz">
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
                <Field label="Im laufenden Kalenderjahr bereits beanspruchte Einsatztage in der Schweiz" error={errorsByField.usedDays} help="einsatztage">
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
          <div className="space-y-6 rounded-2xl border border-border bg-background p-6 shadow-sm sm:p-8">
            <h2 className="text-xl font-semibold tracking-tight">Angaben zur Stelle</h2>
            <Field label="Branche" hint="Für einige Branchen gelten verschärfte Regeln (Entsendung, 8-Tage-Regel)." help="branche">
              <select className={inputCls} value={input.sector} onChange={(e) => set("sector", e.target.value as Sector)}>
                <optgroup label="Branchen mit besonderen Regeln (Entsendung, GAV)">
                  {(["bau", "garten", "gastro", "reinigung", "sicherheit", "reisende", "erotik"] as Sector[]).map((s) => <option key={s} value={s}>{SECTOR_LABEL[s]}</option>)}
                </optgroup>
                <optgroup label="Weitere Branchen">
                  {(["pflege", "it", "industrie", "handel", "logistik", "finanz", "bildung", "landwirtschaft", "verwaltung", "personalverleih", "andere"] as Sector[]).map((s) => <option key={s} value={s}>{SECTOR_LABEL[s]}</option>)}
                </optgroup>
              </select>
            </Field>
            <Field label="Ist der Beruf reglementiert?" hint="Zum Beispiel Pflege, Medizin, Lehrberufe, Elektroinstallation, Anwaltsberuf." help="reglementiert">
              <Choice<"ja" | "nein" | "unklar">
                value={input.regulated ?? "unklar"}
                onChange={(v) => set("regulated", v)}
                options={[["ja", "Ja"], ["nein", "Nein"], ["unklar", "Weiss nicht"]]}
              />
            </Field>
            {isPosting ? (
              <p className="text-sm text-muted-foreground">Bei einer Entsendung besetzt der Schweizer Auftraggeber keine Stelle. Die Stellenmeldepflicht ist deshalb nicht zu prüfen.</p>
            ) : (
              <Field help="stellenmeldepflicht" label="Gehört die Berufsart zur Liste der meldepflichtigen Berufsarten?" hint={`Stellenmeldepflicht ${STELLENMELDEPFLICHT_JAHR}: Art. 21a AIG und Art. 53a ff. AVV.`}>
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
                <Field label="Qualifikation?" error={errorsByField.qualification} help="qualifikation">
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
                <Field help="inlaendervorrang" label="Wurde die Stelle in der Schweiz und im EU/EFTA-Raum ausgeschrieben, dem RAV gemeldet und keine geeignete Person gefunden?">
                  <Choice
                    value={input.inlandSearch ?? "unklar"}
                    onChange={(v) => set("inlandSearch", v)}
                    options={[["ja", "Ja"], ["nein", "Nein"], ["unklar", "Weiss nicht"]]}
                  />
                </Field>
                <Field help="lohn" label="Entsprechen Lohn und Arbeitsbedingungen den orts-, berufs- und branchenüblichen Bedingungen?">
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
        {step === 3 && result && <><SaveEntry key={JSON.stringify(input)} input={input} result={{ ...result, protocol }} done={done} title={caseTitle} onTitleChange={setCaseTitle} /><ResultView result={result} input={input} onEdit={editStep} scenarios={scenarios} title={caseTitle} metadata={protocol} checkedAt={checkedAt} done={done} setDone={setDone} onPrint={() => window.print()} onCopy={copyProtocol} copied={copied} /></>}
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
              onClick={() => { setAttempted(false); setStep((s) => Math.max(0, s - 1)); }}
              disabled={step === 0}
              className="flex items-center gap-1.5 rounded-xl border border-input bg-background px-4 py-2.5 text-sm font-medium text-foreground disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" /> Zurück
            </Button>
            <Button variant="ghost"
              onClick={next}
              className="flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 hover:text-primary-foreground"
            >
              {step === 2 ? "Prüfung starten" : "Weiter"} <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Musterfälle */}
        {step === 0 && (
          <section id="cases" className="mt-12 scroll-mt-24 print:hidden">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">Musterfälle</h2>
                <p className="text-sm text-muted-foreground">Ein Klick lädt den Fall und zeigt das vollständige Ergebnis.</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {CASES.map((c, k) => (
                <button key={c.title} type="button" onClick={() => loadCase(c)} className="group flex h-full flex-col items-start gap-3 rounded-2xl border border-border bg-background p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
                  <StatusBadge result={casePreviews[k]} />
                  <span>
                    <span className="block text-sm font-semibold text-foreground">{c.title}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{c.subtitle}</span>
                  </span>
                  <span className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-primary">Ergebnis ansehen <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" /></span>
                </button>
              ))}
            </div>
            <h2 className="mt-12 text-xl font-semibold tracking-tight">So funktioniert es</h2>
            <ol className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                ["Angaben erfassen", "Staatsangehörigkeit, Ausweis, Einsatz und Stelle – in drei kurzen Schritten."],
                ["Ergebnis mit Prüfpfad", "Meldung, Bewilligung oder nicht zulässig – jeder Schritt mit Artikel begründet."],
                ["Protokoll und Fristen", "Checkliste abhaken, Fristen im Blick behalten, Prüfprotokoll als PDF ablegen."],
              ].map(([t, d], k) => (
                <li key={t} className="rounded-2xl border border-border bg-background p-5 shadow-sm">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{k + 1}</span>
                  <p className="mt-3 text-sm font-semibold text-foreground">{t}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{d}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6 rounded-2xl border border-border bg-background p-4 text-sm text-muted-foreground"><span className="font-semibold text-foreground">Warum feste Regeln statt KI?</span> Gleiche Eingaben führen immer zum gleichen, überprüfbaren Ergebnis – ohne erfundene Artikel.</p>
          </section>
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
  input, title, metadata, checkedAt, onEdit, scenarios = [],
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
  onEdit?: (step: number) => void;
  scenarios?: DurationScenario[];
}) {
  const st = styleFor(result);
  const doneCount = result.tasks.filter((t) => done[t.id]).length;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const toggle = (k: string) => setOpen((p) => ({ ...p, [k]: !p[k] }));
  const topRefs = result.refs.slice(0, 3);
  const moreRefs = new Set([...result.refs.slice(3), ...result.path.flatMap((p) => p.refs ?? [])].map((r) => r.label)).size;
  const warnHints = result.hints.filter((h) => h.tone === "warn");
  const infoHints = result.hints.filter((h) => h.tone !== "warn");
  const openPath = () => { setOpen((p) => ({ ...p, path: true })); setTimeout(() => document.getElementById("pruefpfad")?.scrollIntoView({ behavior: "smooth", block: "start" }), 30); };

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
          <BookOpen className="h-3.5 w-3.5" /> Rechtsstand: {result.legalAsOf ?? (readOnly ? "November 2026 (gespeicherter Originalstand)" : LEGAL_AS_OF)}{!readOnly && ` · ${LEGAL_SCOPE.replace(/\.$/, "")} · geprüft am ${LEGAL_CHECKED}`}
        </p>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="rounded-xl shadow-sm print:hidden"><Download className="h-4 w-4" /> Exportieren <ChevronDown className="h-4 w-4" /></Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 space-y-2 p-3">
            <p className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Für die Personalakte</p>
            <div className="grid gap-2 [&_button]:w-full [&_button]:justify-start">
              {input && <ProtocolExport input={input} result={result} done={done} title={title} metadata={metadata} checkedAt={checkedAt} />}
              <Button variant="outline" onClick={onCopy}><ClipboardCopy className="h-4 w-4" /> {copied ? "Kopiert" : "Protokoll als Text kopieren"}</Button>
              <Button variant="outline" onClick={onPrint}><Printer className="h-4 w-4" /> Seite drucken</Button>
            </div>
            {input && !readOnly && result.status !== "frei" && (
              <>
                <p className="px-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Für die Mitarbeiterin oder den Mitarbeiter</p>
                <div className="grid gap-2 [&_button]:w-full [&_button]:justify-start"><EmployeeExport input={input} result={result} title={title} /></div>
              </>
            )}
            {result.deadlines.some((d) => !d.overdue) && (
              <>
                <p className="px-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Kalender</p>
                <Button variant="outline" className="w-full justify-start" onClick={() => downloadIcs(result.deadlines.filter((d) => !d.overdue), title ?? "", "Fristen.ics")}><CalendarPlus className="h-4 w-4" /> Alle Fristen in den Kalender</Button>
              </>
            )}
          </PopoverContent>
        </Popover>
      </div>

      {/* 1. Ergebnis */}
      <div className={`rounded-2xl p-6 ring-1 sm:p-7 ${st.bg} ${st.ring}`}>
        <p className="text-lg font-semibold leading-snug text-foreground sm:text-xl">{result.kurzGesagt}</p>
        <div className="mt-5 flex min-w-0 items-start gap-3 border-t border-foreground/10 pt-5">
          <st.Icon className={`mt-0.5 h-7 w-7 shrink-0 ${st.text}`} />
          <div className="min-w-0 break-words">
            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${st.badge}`}>{st.label}</span>
            <h2 className="mt-2 hyphens-auto text-xl font-bold tracking-tight text-foreground sm:text-2xl">{result.headline}</h2>
            <p className="mt-1 text-sm font-medium text-foreground"><LegalText text={result.permitLabel} /></p>
            <p className="mt-0.5 text-xs text-muted-foreground">{result.durationInfo}</p>
          </div>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-foreground"><LegalText text={result.summary} /></p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Refs refs={topRefs} />
          {moreRefs > 0 && <button type="button" onClick={openPath} className="mt-1 text-xs font-medium text-primary hover:underline print:hidden">Begründung mit allen Artikeln ansehen</button>}
        </div>
      </div>

      {/* Wichtige Warnungen */}
      {warnHints.length > 0 && (
        <div className="space-y-2">
          {warnHints.map((h) => (
            <div key={h.title} role="note" className="flex gap-3 rounded-2xl border border-warning/40 bg-warning-soft p-4">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
              <div>
                <p className="text-sm font-semibold text-foreground">{h.title}</p>
                <p className="text-sm text-foreground"><LegalText text={h.text} /></p>
                <Refs refs={h.refs} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. Was ist zu tun? */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <Section icon={CalendarClock} title="Fristen">
          {result.deadlines.length === 0 ? (
            <p className="text-sm text-muted-foreground">Keine migrationsrechtlichen Fristen.</p>
          ) : (
            <ul className="space-y-2">
              {result.deadlines.map((d) => {
                const days = daysUntil(d.date);
                return (
                  <li key={d.label} className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-lg px-3 py-2 ${d.overdue ? "bg-danger-soft" : d.indicative ? "border border-dashed border-border" : "bg-muted"}`}>
                    <div>
                      <p className="text-sm font-medium">{d.indicative && <span className="mr-1.5 rounded bg-background px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">Empfehlung</span>}{d.label.replace(/^Empfohlen: /, "")}</p>
                      <p className="text-xs text-muted-foreground"><LegalText text={d.basis.replace(/ · Richtwert$/, "")} terms={false} /></p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={`text-sm font-semibold ${d.overdue ? "text-destructive" : "text-foreground"}`}>{d.date}</p>
                      <p className={`text-xs ${d.overdue ? "font-medium text-destructive" : "text-muted-foreground"}`}>{d.overdue ? (d.indicative ? "knapp" : "verpasst") : days === null ? "" : days === 0 ? "heute" : `in ${days} ${days === 1 ? "Tag" : "Tagen"}`}</p>
                      {!d.overdue && (
                        <button type="button" onClick={() => downloadIcs([d], title ?? "", "Frist.ics")} className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline print:hidden" aria-label={`${d.label} in den Kalender eintragen`}>
                          <CalendarPlus className="h-3 w-3" /> In Kalender
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        <Section icon={ListChecks} title={`Was ist zu tun? (${doneCount}/${result.tasks.length} erledigt)`}>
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
      </div>

      {result.ampel && (
        <Section icon={ShieldCheck} title="Was die Behörde prüft">
          <ul className="space-y-3">
            {result.ampel.map((a) => (
              <li key={a.label} className="flex items-start gap-3">
                <span aria-label={a.tone === "gruen" ? "grün" : a.tone} className={`mt-1 h-3.5 w-3.5 shrink-0 rounded-full ${a.tone === "gruen" ? "bg-success" : a.tone === "gelb" ? "bg-warning" : "bg-destructive"}`} />
                <div>
                  <p className="text-sm font-medium"><LegalText text={a.label} /></p>
                  <p className="text-sm text-muted-foreground"><LegalText text={a.text} /></p>
                  <Refs refs={a.refs} />
                </div>
              </li>
            ))}
          </ul>
          {result.ampelNotes?.map((n) => <p key={n} className="mt-3 text-sm text-foreground"><LegalText text={n} /></p>)}
          <p className="mt-4 text-sm font-bold text-foreground"><LegalText text="Keine Erfolgsprognose: Auf eine Bewilligung besteht kein Anspruch; die Behörde entscheidet nach Ermessen (Art. 96 AIG)." /></p>
        </Section>
      )}

      {/* 3. Details zum Aufklappen */}
      <div className="space-y-3">
        <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground print:hidden">Details</p>
        <Collapsible id="pruefpfad" icon={Scale} title="Begründung Schritt für Schritt" subtitle={`${result.path.length} Schritte mit Erklärung und Gesetzesartikeln`} open={!!open.path} onToggle={() => toggle("path")}>
          <ol className="relative ml-1 space-y-5 border-l-2 border-border pl-6">
            {result.path.map((p, k) => (
              <li key={k} className="relative">
                <span className="absolute -left-[31px] top-0 grid h-6 w-6 place-items-center rounded-full border-2 border-background bg-primary text-[11px] font-bold text-primary-foreground shadow-sm">{k + 1}</span>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"><LegalText text={p.question} terms={false} /></p>
                    <p className="text-sm font-medium text-foreground"><LegalText text={p.answer} /></p>
                  </div>
                  {onEdit && STEP_OF_QUESTION(p.question) !== null && (
                    <button type="button" onClick={() => onEdit(STEP_OF_QUESTION(p.question)!)} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs font-medium text-primary hover:border-primary/40 hover:bg-primary-soft print:hidden" aria-label={`Angabe «${p.question}» ändern`}>
                      <Pencil className="h-3 w-3" /> Ändern
                    </button>
                  )}
                </div>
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
        </Collapsible>

        {scenarios.length > 0 && (
          <Collapsible icon={Sparkle} title="Was wäre wenn die Anstellung kürzer oder länger dauert?" subtitle="Vergleich der Rechtsfolgen nach Dauer" open={!!open.whatif} onToggle={() => toggle("whatif")}>
            <div className="grid gap-3 sm:grid-cols-3">
              {scenarios.map((sc) => (
                <div key={sc.key} className={`rounded-xl border p-4 ${sc.current ? "border-primary ring-2 ring-primary/20" : "border-border"}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{sc.label}</p>
                    {sc.current && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">Ihre Angabe</span>}
                  </div>
                  <div className="mt-2"><StatusBadge result={sc.result} /></div>
                  <p className="mt-2 text-sm font-semibold text-foreground">{sc.result.headline}</p>
                  <p className="text-xs text-muted-foreground">{sc.result.permitLabel}</p>
                </div>
              ))}
            </div>
          </Collapsible>
        )}

        {result.sanctions && (
          <Collapsible icon={AlertTriangle} title="Folgen bei Verstössen" subtitle="Was droht, wenn Pflichten nicht eingehalten werden" open={!!open.sanctions} onToggle={() => toggle("sanctions")}>
            <p className="text-sm text-foreground"><LegalText text={result.sanctions} /></p>
            <Refs refs={result.sanctionRefs} />
          </Collapsible>
        )}

        {infoHints.length > 0 && (
          <Collapsible icon={Info} title="Weitere Hinweise" subtitle={infoHints.map((h) => h.title).join(" · ")} open={!!open.hints} onToggle={() => toggle("hints")}>
            <ul className="space-y-3">
              {infoHints.map((h) => (
                <li key={h.title} className="flex gap-3">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
                  <div>
                    <p className="text-sm font-medium">{h.title}</p>
                    <p className="text-sm text-muted-foreground"><LegalText text={h.text} /></p>
                    <Refs refs={h.refs} />
                    {h.title.startsWith("Stellenmeldepflicht") && <Button asChild variant="outline" className="mt-2 h-auto whitespace-normal"><a href="https://www.arbeit.swiss" target="_blank" rel="noopener noreferrer">Beruf im Check-Up des SECO prüfen</a></Button>}
                  </div>
                </li>
              ))}
            </ul>
          </Collapsible>
        )}

        <Collapsible icon={BookOpen} title="Rechtsquellen" subtitle={citedSources(result).map((x) => x.abbr).join(", ")} open={!!open.sources} onToggle={() => toggle("sources")}>
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {citedSources(result).map((src) => (
              <li key={src.abbr}>
                {src.url ? (
                  <a href={src.url} target="_blank" rel="noreferrer" className="text-foreground underline-offset-2 hover:underline"><span className="font-medium">{src.abbr}</span> – {src.title} (SR {src.sr})</a>
                ) : (
                  <span className="text-foreground"><span className="font-medium">{src.abbr}</span> – {src.title} (SR {src.sr})</span>
                )}
              </li>
            ))}
          </ul>
        </Collapsible>
      </div>
    </div>
  );
}

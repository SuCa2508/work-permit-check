/**
 * Melde- und Bewilligungscheck – Regel-Engine
 * Prüft, ob für die Erwerbstätigkeit einer Person in der Schweiz
 * keine Formalität, eine Meldung oder eine Bewilligung erforderlich ist.
 *
 * Die gesamte Logik läuft lokal im Browser (keine API, kein Server).
 * Rechtsstand: November 2026. Kantonale Praxis kann abweichen.
 */

export type Nationality = "CH" | "EU" | "UK" | "DRITT";
export type Permit =
  | "keine"
  | "C"
  | "B_EU"
  | "L_EU"
  | "G_EU"
  | "B_DRITT"
  | "B_STUDENT"
  | "B_FL"
  | "F"
  | "S"
  | "N";
export type Mode = "anstellung" | "entsendung";
export type Residence = "schweiz" | "ausland";
export type Sector =
  | "bau"
  | "garten"
  | "gastro"
  | "reinigung"
  | "sicherheit"
  | "reisende"
  | "erotik"
  | "pflege"
  | "logistik"
  | "it"
  | "industrie"
  | "handel"
  | "landwirtschaft"
  | "finanz"
  | "bildung"
  | "verwaltung"
  | "personalverleih"
  | "andere";
export type YesNoUnknown = "ja" | "nein" | "unklar";
export type Qualification = "" | "kader" | "spezialist" | "andere";

export interface CheckInput {
  nationality: Nationality;
  country: string; // ISO-Code des EU/EFTA-Staats (z. B. "HR"), optional
  permit: Permit;
  mode: Mode;
  residence: Residence;
  sector: Sector;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD oder "" bei unbefristet
  unbefristet: boolean;
  usedDays: number; // im Kalenderjahr bereits beanspruchte Einsatztage
  senderInEuEfta: boolean; // Entsendebetrieb mit Sitz in EU/EFTA
  euLabourMarket12m: boolean; // Drittstaatsangehörige: ≥ 12 Mt. regulär im EU/EFTA-Arbeitsmarkt
  borderZone: boolean; // Drittstaat-Grenzgänger: dauerhaftes Aufenthaltsrecht im Nachbarstaat + ≥ 6 Mt. Wohnsitz in Grenzzone
  cantonChange: boolean; // B Drittstaat: Wohnsitzwechsel in anderen Kanton
  weeklyHours: number; // Pensum in Std./Woche (für Studierende)
  studySixMonths: boolean; // Studium seit mind. 6 Monaten
  vacancyListed: YesNoUnknown; // Berufsart auf Liste der Stellenmeldepflicht
  swissDegree?: boolean; // Drittstaat: Abschluss einer Schweizer Hochschule
  qualification?: Qualification; // Drittstaat: Führungskraft / Spezialist:in / andere
  inlandSearch?: YesNoUnknown; // Drittstaat: Stelle ausgeschrieben, RAV gemeldet, niemand gefunden
  wageOk?: YesNoUnknown; // Drittstaat: orts-, berufs- und branchenübliche Bedingungen
  today?: string; // für Tests
}

export type Status = "frei" | "meldung" | "bewilligung" | "unzulaessig";

export interface LegalRef {
  label: string;
  url?: string;
}
export interface PathStep {
  question: string;
  answer: string;
  consequence: string;
  /** Höchstens zwei Sätze in Alltagssprache, ohne Fachbegriffe. */
  laienText: string;
  refs?: LegalRef[];
}
export interface AmpelRow {
  label: string;
  tone: "gruen" | "gelb" | "rot";
  text: string;
  refs: LegalRef[];
}
export interface Task {
  id: string;
  text: string;
  who: "Arbeitgeber" | "Arbeitnehmer:in" | "Entsendebetrieb";
}
export interface Deadline {
  label: string;
  date: string; // TT.MM.JJJJ
  iso: string;
  basis: string;
  overdue: boolean;
  indicative?: boolean;
}
export interface Hint {
  tone: "info" | "warn";
  title: string;
  text: string;
  refs?: LegalRef[];
}
export interface CheckResult {
  status: Status;
  headline: string;
  permitLabel: string;
  summary: string;
  refs: LegalRef[];
  path: PathStep[];
  tasks: Task[];
  deadlines: Deadline[];
  hints: Hint[];
  sanctions: string;
  sanctionRefs: LegalRef[];
  durationInfo: string;
  /** Ein Satz in Alltagssprache, beginnt mit «Kurz gesagt:». */
  kurzGesagt: string;
  /** Voraussetzungs-Ampel (nur Drittstaat/UK ohne Ausweis, Bewilligungspflicht). */
  ampel?: AmpelRow[];
  ampelNotes?: string[];
}

/* ------------------------------------------------------------------ */
/* Rechtsquellen                                                        */
/* ------------------------------------------------------------------ */

export const FEDLEX: Record<string, string> = {
  AIG: "https://www.fedlex.admin.ch/eli/cc/2007/758/de",
  VZAE: "https://www.fedlex.admin.ch/eli/cc/2007/759/de",
  AsylG: "https://www.fedlex.admin.ch/eli/cc/1999/358/de",
  FZA: "https://www.fedlex.admin.ch/eli/cc/2002/243/de",
  DBG: "https://www.fedlex.admin.ch/eli/cc/1991/1184_1184_1184/de",
};

/** Baut einen Verweis, z. B. ref("AIG", "21a", "Abs. 3") → «Art. 21a Abs. 3 AIG» mit Link. */
export function ref(law: string, art: string, detail = ""): LegalRef {
  const label = `Art. ${art}${detail ? " " + detail : ""} ${law}`;
  const base = FEDLEX[law];
  if (!base) return { label };
  const anchor = "#art_" + art.replace(/^(\d+)([a-z]+)$/, "$1_$2");
  return { label, url: base + anchor };
}
const anhangFZA = (art: string, detail = ""): LegalRef => ({
  label: `Art. ${art}${detail ? " " + detail : ""} Anhang I FZA`,
  url: FEDLEX.FZA,
});

export const SOURCES: { abbr: string; title: string; sr: string; url?: string }[] = [
  { abbr: "AIG", title: "Ausländer- und Integrationsgesetz", sr: "SR 142.20", url: FEDLEX.AIG },
  { abbr: "VZAE", title: "Verordnung über Zulassung, Aufenthalt und Erwerbstätigkeit", sr: "SR 142.201", url: FEDLEX.VZAE },
  { abbr: "FZA", title: "Freizügigkeitsabkommen Schweiz–EU", sr: "SR 0.142.112.681", url: FEDLEX.FZA },
  { abbr: "VFP", title: "Verordnung über den freien Personenverkehr", sr: "SR 142.203" },
  { abbr: "AsylG", title: "Asylgesetz", sr: "SR 142.31", url: FEDLEX.AsylG },
  { abbr: "EntsG", title: "Entsendegesetz", sr: "SR 823.20" },
  { abbr: "AVV", title: "Arbeitsvermittlungsverordnung", sr: "SR 823.111" },
  { abbr: "DBG", title: "Bundesgesetz über die direkte Bundessteuer", sr: "SR 642.11", url: FEDLEX.DBG },
];

/* ------------------------------------------------------------------ */
/* Datums-Hilfen (UTC, damit keine Zeitzonenfehler entstehen)          */
/* ------------------------------------------------------------------ */

const DAY = 86_400_000;
export const parseISO = (s: string) => new Date(s + "T00:00:00Z");
const toISO = (d: Date) => d.toISOString().slice(0, 10);
export const fmt = (d: Date) =>
  `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${d.getUTCFullYear()}`;
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
const addMonths = (d: Date, n: number) => {
  const r = new Date(d);
  r.setUTCMonth(r.getUTCMonth() + n);
  return r;
};
const calendarDays = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DAY) + 1;

/** Arbeitstage (Mo–Fr) je Kalenderjahr zwischen zwei Daten (inklusive). */
export function workdaysByYear(a: Date, b: Date): Record<number, number> {
  const out: Record<number, number> = {};
  for (let d = a; d <= b; d = addDays(d, 1)) {
    const wd = d.getUTCDay();
    const md = `${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
    // Gesamtschweizerische Feiertage (Neujahr, Bundesfeier, Weihnachten); kantonale Feiertage werden nicht abgezogen.
    const holiday = md === "1-1" || md === "8-1" || md === "12-25";
    if (wd !== 0 && wd !== 6 && !holiday) out[d.getUTCFullYear()] = (out[d.getUTCFullYear()] ?? 0) + 1;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Haupt-Engine                                                         */
/* ------------------------------------------------------------------ */

/** Drittstaat-Entsendungen: Bewilligung ab dem ersten Tag (Art. 14 Abs. 3 VZAE). */
const SECTOR_FROM_DAY_ONE: Sector[] = ["bau", "gastro", "reinigung", "sicherheit", "reisende", "erotik"];
/** EU/EFTA-Entsendungen und selbständige Dienstleistungserbringende: Meldepflicht ab dem ersten Tag (Art. 6 EntsV). */
const SECTOR_FROM_DAY_ONE_EU: Sector[] = ["bau", "garten", "gastro", "reinigung", "sicherheit", "reisende", "erotik"];
/** Hinweis auf allgemeinverbindlich erklärte GAV und Mindestlöhne (Art. 2 EntsG). */
const SECTOR_GAV: Sector[] = ["bau", "garten", "gastro", "reinigung", "sicherheit"];
export const SECTOR_LABEL: Record<Sector, string> = {
  bau: "Bauhaupt- und Baunebengewerbe",
  garten: "Garten- und Landschaftsbau",
  gastro: "Gastgewerbe (inkl. Hotellerie)",
  reinigung: "Reinigungsgewerbe in Betrieben und Haushalten",
  sicherheit: "Überwachungs- und Sicherheitsdienst",
  reisende: "Reisendengewerbe",
  erotik: "Erotikgewerbe",
  pflege: "Pflege und Gesundheitswesen",
  logistik: "Transport und Logistik",
  it: "Informatik und Telekommunikation",
  industrie: "Industrie und Produktion",
  handel: "Detailhandel und Verkauf",
  landwirtschaft: "Landwirtschaft",
  finanz: "Banken, Versicherungen und Beratung",
  bildung: "Bildung, Forschung und Wissenschaft",
  verwaltung: "Öffentliche Verwaltung",
  personalverleih: "Personalverleih (Temporärbranche)",
  andere: "Andere Branche",
};

export function validate(i: CheckInput): string[] {
  const errors: string[] = [];
  if (!i.startDate) errors.push("Bitte ein Startdatum erfassen.");
  if (!i.unbefristet && !i.endDate) errors.push("Bitte ein Enddatum erfassen oder «unbefristet» wählen.");
  if (i.startDate && i.endDate && !i.unbefristet && parseISO(i.endDate) < parseISO(i.startDate))
    errors.push("Das Enddatum liegt vor dem Startdatum.");
  if (i.usedDays < 0 || i.usedDays > 366) errors.push("Bereits beanspruchte Tage: Wert zwischen 0 und 366.");
  return errors;
}

export function runCheck(i: CheckInput): CheckResult {
  const today = i.today ? parseISO(i.today) : parseISO(toISO(new Date()));
  const start = parseISO(i.startDate);
  const end = i.unbefristet ? null : parseISO(i.endDate);

  // Dauer-Klassifikation (Monate inklusive Endtag)
  const atMost = (months: number) => !!end && end <= addDays(addMonths(start, months), -1);
  const upTo3M = atMost(3);
  const upTo4M = atMost(4);
  const under12M_EU = !!end && end < addDays(addMonths(start, 12), -1); // FZA: «weniger als ein Jahr»
  const upTo12M = atMost(12); // AIG: L «bis zu einem Jahr»

  const durationInfo = end
    ? `${fmt(start)} – ${fmt(end)} (${calendarDays(start, end)} Kalendertage)`
    : `ab ${fmt(start)}, unbefristet`;

  const path: PathStep[] = [];
  const tasks: Task[] = [];
  const deadlines: Deadline[] = [];
  const hints: Hint[] = [];
  let refs: LegalRef[] = [];
  let status: Status = "frei";
  let headline = "";
  let permitLabel = "";
  let summary = "";
  let sanctions = "";
  let sanctionRefs: LegalRef[] = [];
  let kurz = "";
  let ampel: AmpelRow[] | undefined;
  let ampelNotes: string[] | undefined;

  const addDeadline = (label: string, d: Date, basis: string, indicative = false) =>
    deadlines.push({ label, date: fmt(d), iso: toISO(d), basis, overdue: d < today, indicative });
  const task = (who: Task["who"], text: string) => tasks.push({ id: `t${tasks.length + 1}`, who, text });

  const sanctionsAIG = () => {
    sanctions =
      "Wer Ausländerinnen und Ausländer ohne Berechtigung beschäftigt, macht sich strafbar (Geldstrafe oder Freiheitsstrafe bis zu einem Jahr, in schweren Fällen bis zu drei Jahren). Verletzungen der An- und Meldepflichten werden mit Busse bestraft.";
    sanctionRefs = [ref("AIG", "117"), ref("AIG", "120"), ref("AIG", "122")];
  };
  const sanctionsMeldung = () => {
    sanctions =
      "Wer die Meldepflicht vorsätzlich oder fahrlässig verletzt, wird mit Busse bis CHF 5000 bestraft; Entsendebetrieben drohen zudem Verwaltungssanktionen.";
    sanctionRefs = [{ label: "Art. 32a VFP" }, { label: "Art. 9 EntsG" }];
  };

  /* ---------- 1. Schweizer Staatsangehörige ---------- */
  if (i.nationality === "CH") {
    path.push({
      question: "Staatsangehörigkeit",
      answer: "Schweiz",
      consequence: "Das Migrationsrecht ist nicht anwendbar.",
      laienText: "Schweizerinnen und Schweizer dürfen ohne Formalitäten arbeiten.",
      refs: [ref("AIG", "2", "Abs. 1")],
    });
    status = "frei";
    headline = "Keine migrationsrechtliche Formalität";
    permitLabel = "Keine Bewilligung nötig";
    summary = "Schweizer Staatsangehörige benötigen für eine Erwerbstätigkeit in der Schweiz weder eine Meldung noch eine Bewilligung.";
    refs = [ref("AIG", "2", "Abs. 1")];
    task("Arbeitgeber", "Ordentliche Anmeldung bei der AHV-Ausgleichskasse und den übrigen Sozialversicherungen.");
    if (i.residence === "ausland") {
      hints.push({
        tone: "info",
        title: "Wohnsitz im Ausland",
        text: "Personen ohne steuerrechtlichen Wohnsitz in der Schweiz unterliegen für ihr Erwerbseinkommen grundsätzlich der Quellensteuer; massgebend ist zudem das anwendbare Doppelbesteuerungsabkommen.",
        refs: [ref("DBG", "91")],
      });
    }
    addVacancyHint(i, hints, path);
    return finish();
  }

  path.push({
    question: "Staatsangehörigkeit",
    answer: i.nationality === "EU" ? "EU/EFTA" : i.nationality === "UK" ? "Vereinigtes Königreich" : "Drittstaat",
    consequence:
      i.nationality === "EU"
        ? "Das FZA geht vor; das AIG gilt nur subsidiär."
        : "Das AIG ist anwendbar (duales Zulassungssystem).",
    laienText:
      i.nationality === "EU"
        ? "Für Personen aus der EU/EFTA gilt ein Abkommen, das ihnen das Arbeiten in der Schweiz stark erleichtert."
        : "Für Personen aus diesem Land gelten die strengeren Schweizer Regeln für Länder ausserhalb der EU.",
    refs: i.nationality === "EU" ? [ref("AIG", "2", "Abs. 2"), { label: "FZA", url: FEDLEX.FZA }] : [ref("AIG", "2", "Abs. 1")],
  });

  /* ---------- 2. Vorhandene Bewilligung ---------- */
  if (i.permit !== "keine") {
    handleExistingPermit();
    addTaxHint();
    addVacancyHint(i, hints, path);
    addDutyOfCare();
    return finish();
  }

  path.push({ question: "Vorhandene Schweizer Bewilligung", answer: "Keine", consequence: "Erstzulassung ist zu prüfen.", laienText: "Die Person hat noch keinen Schweizer Ausweis. Deshalb wird geprüft, was sie für den Start braucht." });

  /* ---------- 3. EU/EFTA ---------- */
  if (i.nationality === "EU") {
    if (i.country === "HR") {
      hints.push({
        tone: "info",
        title: "Kroatien",
        text: "Die Ventilklausel wurde für 2026 nicht angerufen; es gelten keine Kontingente. Die Übergangsregelung endet am 31.12.2026, ab 1.1.2027 gilt die volle Personenfreizügigkeit.",
      });
    }
    if (i.mode === "entsendung") euPosting();
    else euEmployment();
  } else if (i.nationality === "UK") {
    /* ---------- 4. Vereinigtes Königreich ---------- */
    hints.push({
      tone: "info",
      title: "Vereinigtes Königreich",
      text: "Seit 1.1.2021 gilt das FZA nicht mehr für britische Staatsangehörige. Wer vor diesem Datum Rechte erworben hat, behält diese gestützt auf das Abkommen über die Rechte der Bürgerinnen und Bürger. Für neu Zuziehende gelten separate Höchstzahlen.",
    });
    if (i.mode === "entsendung") {
      hints.push({
        tone: "warn",
        title: "Dienstleistungsmobilität CH–UK",
        text: "Für Dienstleistungserbringende aus dem UK bestand ein separates Abkommen mit Meldeverfahren bis 90 Tage. Prüfen Sie beim SEM, ob es für den Einsatzzeitraum anwendbar ist. Der Prototyp wendet vorsichtshalber die Regeln für Drittstaaten an.",
      });
      thirdCountryPosting();
    } else thirdCountryEmployment(true);
  } else {
    /* ---------- 5. Drittstaat ---------- */
    if (i.mode === "entsendung") thirdCountryPosting();
    else thirdCountryEmployment(false);
  }

  addTaxHint();
  addVacancyHint(i, hints, path);
  addDutyOfCare();
  return finish();

  /* ================================================================ */
  /* Teilprüfungen                                                     */
  /* ================================================================ */

  function euEmployment() {
    path.push({ question: "Art der Tätigkeit", answer: "Stellenantritt bei Arbeitgeber in der Schweiz", consequence: "Arbeitnehmerfreizügigkeit nach Anhang I FZA.", laienText: "Als Bürger:in der EU/EFTA darf die Person grundsätzlich frei eine Stelle in der Schweiz annehmen." });

    if (upTo3M) {
      path.push({
        question: "Dauer",
        answer: "höchstens 3 Monate",
        consequence: "Keine Bewilligung, aber Meldepflicht im Online-Meldeverfahren.",
        laienText: "Für eine kurze Stelle bis drei Monate braucht es keinen Ausweis. Der Arbeitgeber muss den Start aber vorher online melden.",
        refs: [anhangFZA("6", "Abs. 2"), { label: "Art. 9 Abs. 1bis VFP" }],
      });
      status = "meldung";
      headline = "Meldepflicht (Meldeverfahren)";
      permitLabel = "Online-Meldung, keine Bewilligung";
      summary =
        "Eine Stelle von höchstens drei Monaten pro Kalenderjahr ist bewilligungsfrei. Der Arbeitgeber muss den Stellenantritt aber spätestens am Tag vor Arbeitsbeginn online melden.";
      refs = [anhangFZA("6", "Abs. 2"), { label: "Art. 9 Abs. 1bis VFP" }];
      task("Arbeitgeber", "Stellenantritt im Online-Meldeverfahren des SEM erfassen (Arbeitgeberpflicht).");
      task("Arbeitgeber", "Meldebestätigung im Personaldossier ablegen.");
      addDeadline("Online-Meldung Stellenantritt", addDays(start, -1), "Art. 9 Abs. 1bis VFP");
      hints.push({
        tone: "info",
        title: "Kontingent von 3 Monaten pro Kalenderjahr",
        text: "Das Meldeverfahren steht pro Kalenderjahr insgesamt für höchstens drei Monate bzw. 90 Tage zur Verfügung. Frühere Einsätze im gleichen Jahr werden angerechnet.",
      });
      sanctionsMeldung();
      return;
    }

    if (i.residence === "ausland") {
      path.push({
        question: "Wohnsitz",
        answer: "im Ausland (wöchentliche Rückkehr)",
        consequence: "Grenzgängerbewilligung EU/EFTA (Ausweis G).",
        laienText: "Wer im Ausland wohnt und jede Woche nach Hause zurückkehrt, bekommt einen speziellen Ausweis für Pendler:innen. Die Person hat Anrecht darauf.",
        refs: [anhangFZA("7")],
      });
      status = "bewilligung";
      headline = "Bewilligungspflicht: Grenzgängerbewilligung";
      permitLabel = under12M_EU ? "Ausweis G EU/EFTA (befristet auf Vertragsdauer)" : "Ausweis G EU/EFTA (5 Jahre)";
      summary =
        "Grenzgängerinnen und Grenzgänger mit Wohnsitz in einem EU/EFTA-Staat, die mindestens einmal wöchentlich an ihren Wohnort zurückkehren, benötigen für eine Tätigkeit von mehr als drei Monaten eine Grenzgängerbewilligung. Sie hat deklaratorische Wirkung; der Anspruch ergibt sich direkt aus dem FZA.";
      refs = [anhangFZA("7"), anhangFZA("6"), { label: "Art. 4 VFP" }];
      task("Arbeitgeber", "Gesuch um Grenzgängerbewilligung beim Migrationsamt des Arbeitsortkantons einreichen (Arbeitsvertrag, Ausweiskopie, Wohnsitznachweis).");
      task("Arbeitnehmer:in", "Wöchentliche Rückkehr an den ausländischen Wohnort sicherstellen und dokumentieren.");
      addDeadline("Gesuch Grenzgängerbewilligung einreichen", addDays(start, -1), "Art. 7 Anhang I FZA; Art. 4 VFP");
      hints.push({
        tone: "info",
        title: "Sozialversicherung",
        text: "Bei Tätigkeit in mehreren Staaten (z. B. Homeoffice im Wohnsitzstaat ab 25 %) die Unterstellung nach VO (EG) 883/2004 prüfen und gegebenenfalls eine A1-Bescheinigung beantragen.",
      });
      sanctionsAIG();
      return;
    }

    // Wohnsitz Schweiz, > 3 Monate
    status = "bewilligung";
    if (under12M_EU) {
      path.push({
        question: "Dauer",
        answer: "mehr als 3 Monate, weniger als 1 Jahr",
        consequence: "Kurzaufenthaltsbewilligung EU/EFTA (Ausweis L).",
        laienText: "Für eine befristete Stelle unter einem Jahr gibt es einen Ausweis für kurze Aufenthalte. Die Person hat Anrecht darauf.",
        refs: [anhangFZA("6", "Abs. 2")],
      });
      headline = "Bewilligungspflicht: Kurzaufenthaltsbewilligung";
      permitLabel = "Ausweis L EU/EFTA (Dauer des Arbeitsvertrags)";
      summary =
        "Bei einem befristeten Arbeitsvertrag von mehr als drei Monaten und weniger als einem Jahr wird eine Kurzaufenthaltsbewilligung L EU/EFTA für die Vertragsdauer erteilt. Die Person meldet sich bei der Wohngemeinde an; die Bewilligung ist deklaratorisch.";
      refs = [anhangFZA("6", "Abs. 2"), { label: "Art. 4 VFP" }, ref("AIG", "12")];
    } else {
      path.push({
        question: "Dauer",
        answer: "mindestens 1 Jahr oder unbefristet",
        consequence: "Aufenthaltsbewilligung EU/EFTA (Ausweis B), Gültigkeit 5 Jahre.",
        laienText: "Bei einer langen oder unbefristeten Stelle gibt es einen Ausweis für fünf Jahre. Die Person hat Anrecht darauf.",
        refs: [anhangFZA("6", "Abs. 1")],
      });
      headline = "Bewilligungspflicht: Aufenthaltsbewilligung";
      permitLabel = "Ausweis B EU/EFTA (5 Jahre)";
      summary =
        "Bei einem unbefristeten Arbeitsvertrag oder einem Vertrag von mindestens einem Jahr besteht ein Anspruch auf eine Aufenthaltsbewilligung B EU/EFTA mit einer Gültigkeit von fünf Jahren. Sie hat deklaratorische Wirkung; die Stelle kann nach der Anmeldung angetreten werden.";
      refs = [anhangFZA("6", "Abs. 1"), { label: "Art. 4 VFP" }, ref("AIG", "12")];
    }
    task("Arbeitnehmer:in", "Anmeldung bei der Wohngemeinde mit Pass/ID, Arbeitsvertrag und Passfoto.");
    task("Arbeitgeber", "Arbeitsvertrag bzw. Arbeitsbestätigung für die Anmeldung ausstellen.");
    task("Arbeitgeber", "Krankenversicherungspflicht innert 3 Monaten nach Zuzug ansprechen (Hinweis an Mitarbeitende).");
    addDeadline("Anmeldung bei der Wohngemeinde (vor Stellenantritt)", addDays(start, -1), "Art. 12 AIG; Art. 9 VFP");
    sanctionsAIG();
  }

  function euPosting() {
    path.push({ question: "Art der Tätigkeit", answer: "Entsendung durch Betrieb mit Sitz in EU/EFTA", consequence: "Dienstleistungsfreiheit (bis 90 Arbeitstage pro Kalenderjahr).", laienText: "Eine Firma aus der EU/EFTA darf Mitarbeitende für Aufträge in die Schweiz schicken, und Selbständige dürfen hier Aufträge ausführen – bis 90 Arbeitstage pro Jahr ohne Ausweis." });
    const byYear = workdaysByYear(start, end ?? addMonths(start, 12));
    const startYear = start.getUTCFullYear();
    if (i.unbefristet) {
      status = "bewilligung";
      headline = "Bewilligungspflicht: Dienstleistungserbringung über 90 Tage";
      permitLabel = "Bewilligung L/B für Dienstleistungserbringende";
      summary = "Ein unbefristeter Einsatz übersteigt die meldepflichtige Dauer von 90 Arbeitstagen pro Kalenderjahr und ist bewilligungspflichtig.";
      refs = [{ label: "Art. 5 FZA", url: FEDLEX.FZA }, anhangFZA("17"), anhangFZA("21")];
      task("Entsendebetrieb", "Bewilligungsgesuch bei der kantonalen Arbeitsmarktbehörde einreichen.");
      sanctionsAIG();
      return;
    }
    const totals = Object.entries(byYear).map(([y, n]) => ({ y: +y, n: n + (+y === startYear ? i.usedDays : 0) }));
    const maxTotal = Math.max(...totals.map((t) => t.n));
    const fromDayOne = SECTOR_FROM_DAY_ONE_EU.includes(i.sector);
    if (SECTOR_GAV.includes(i.sector)) addGavHint();

    path.push({
      question: "Einsatztage im Kalenderjahr (inkl. bereits beanspruchte)",
      answer: totals.map((t) => `${t.y}: ${t.n} Arbeitstage`).join(", "),
      consequence: maxTotal <= 90 ? "Innerhalb der 90-Tage-Grenze." : "90-Tage-Grenze überschritten.",
      laienText:
        maxTotal <= 90
          ? "Die Person bleibt unter der Grenze von 90 Arbeitstagen pro Jahr."
          : "Die Person wäre mehr als 90 Arbeitstage im Jahr hier. Dafür reicht eine Meldung nicht mehr.",
    });

    if (maxTotal > 90) {
      status = "bewilligung";
      headline = "Bewilligungspflicht: Dienstleistungserbringung über 90 Tage";
      permitLabel = maxTotal > 120 ? "Bewilligung (kontingentiert, > 120 Tage)" : "Bewilligung (91–120 Tage)";
      summary =
        "Einsätze von mehr als 90 Arbeitstagen pro Kalenderjahr sind bewilligungspflichtig. Die Zulassung liegt im Ermessen der Behörde und setzt ein gesamtwirtschaftliches Interesse voraus; ab 120 Tagen gelten die Höchstzahlen für Dienstleistungserbringende.";
      refs = [{ label: "Art. 5 FZA", url: FEDLEX.FZA }, anhangFZA("17"), anhangFZA("21"), ref("VZAE", "19")];
      task("Entsendebetrieb", "Bewilligungsgesuch bei der kantonalen Arbeitsmarktbehörde des Einsatzorts einreichen.");
      task("Entsendebetrieb", "Schweizer Mindestlohn- und Arbeitsbedingungen einhalten (EntsG).");
      sanctionsAIG();
      return;
    }

    path.push({
      question: "Branche / 8-Tage-Ausnahme",
      answer: `${SECTOR_LABEL[i.sector]}, ${maxTotal} Tage im Kalenderjahr`,
      consequence: fromDayOne
        ? "Branche nach Art. 6 EntsV: Meldepflicht ab dem ersten Tag, keine 8-Tage-Ausnahme."
        : maxTotal <= 8
          ? "Einsätze bis insgesamt 8 Tage pro Kalenderjahr sind meldefrei."
          : "Mehr als 8 Tage pro Kalenderjahr: Meldepflicht.",
      laienText: fromDayOne
        ? "In dieser Branche muss jeder Einsatz gemeldet werden, auch wenn er nur einen Tag dauert."
        : maxTotal <= 8
          ? "Kurze Einsätze von insgesamt höchstens acht Tagen im Jahr müssen in dieser Branche nicht gemeldet werden."
          : "Der Einsatz dauert insgesamt mehr als acht Tage im Jahr. Deshalb muss er gemeldet werden.",
      refs: [{ label: "Art. 6 EntsV" }],
    });

    if (!fromDayOne && maxTotal <= 8) {
      kurz = "Kurz gesagt: Der Einsatz dauert höchstens acht Tage im Jahr – es muss nichts gemeldet oder beantragt werden.";
      status = "frei";
      headline = "Keine Meldung erforderlich (8 meldefreie Tage)";
      permitLabel = "Weder Meldung noch Bewilligung";
      summary =
        "Ausserhalb der sensiblen Branchen sind Entsendungen von höchstens acht Tagen pro Kalenderjahr weder melde- noch bewilligungspflichtig. Die minimalen Lohn- und Arbeitsbedingungen gelten trotzdem.";
      refs = [{ label: "Art. 6 EntsV" }, { label: "Art. 2 EntsG" }];
      task("Entsendebetrieb", "Einsatztage im Kalenderjahr laufend erfassen (Kontrolle der 8-Tage-Grenze).");
      return;
    }

    status = "meldung";
    headline = "Meldepflicht (Entsendung)";
    permitLabel = "Online-Meldung, keine Bewilligung";
    summary = `Der Einsatz ist bewilligungsfrei, muss aber mindestens acht Tage vor Beginn online gemeldet werden${
      fromDayOne ? `. In der Branche «${SECTOR_LABEL[i.sector]}» gilt die Meldepflicht ab dem ersten Tag.` : "."
    }`;
    refs = [{ label: "Art. 6 EntsG" }, { label: "Art. 6 EntsV" }, anhangFZA("17")];
    task("Entsendebetrieb", "Einsatz im Online-Meldeverfahren des SEM erfassen.");
    task("Entsendebetrieb", "Schweizer Mindestlohn- und Arbeitsbedingungen einhalten (EntsG); Lohnnachweise bereithalten.");
    task("Entsendebetrieb", "A1-Bescheinigung im Entsendestaat beantragen (Sozialversicherung nach VO (EG) 883/2004).");
    addDeadline("Online-Meldung Entsendung", addDays(start, -8), "Art. 6 Abs. 3 EntsG");
    hints.push({
      tone: "info",
      title: "Besteuerung",
      text: "Entsandte bleiben in der Regel im Entsendestaat steuerpflichtig. Die 183-Tage-Regel des anwendbaren Doppelbesteuerungsabkommens prüfen.",
    });
    sanctionsMeldung();
  }

  function thirdCountryEmployment(isUK: boolean) {
    path.push({
      question: "Art der Tätigkeit",
      answer: "Stellenantritt bei Arbeitgeber in der Schweiz",
      consequence: "Erwerbstätigkeit ist immer bewilligungspflichtig, unabhängig von der Dauer.",
      laienText: "Wer nicht aus der EU/EFTA kommt, braucht für jede Arbeit eine Erlaubnis der Behörde – egal wie kurz.",
      refs: [ref("AIG", "11", "Abs. 1")],
    });

    if (i.residence === "ausland") {
      if (!i.borderZone) {
        status = "unzulaessig";
        headline = "Grenzgängerbewilligung nicht möglich";
        permitLabel = "Keine Zulassung als Grenzgänger:in";
        summary =
          "Drittstaatsangehörige können nur als Grenzgängerinnen und Grenzgänger zugelassen werden, wenn sie ein dauerhaftes Aufenthaltsrecht in einem Nachbarstaat besitzen, seit mindestens sechs Monaten in der benachbarten Grenzzone wohnen und in der Grenzzone der Schweiz arbeiten. Möglich bleibt nur eine Zulassung mit Wohnsitz in der Schweiz.";
        refs = [ref("AIG", "25")];
        path.push({ question: "Grenzgängervoraussetzungen", answer: "nicht erfüllt", consequence: "Keine Zulassung als Grenzgänger:in.", laienText: "Die Bedingungen, um im Ausland zu wohnen und hier zu arbeiten, sind nicht erfüllt.", refs: [ref("AIG", "25", "Abs. 1")] });
        task("Arbeitgeber", "Alternative prüfen: Zulassung mit Wohnsitz in der Schweiz (Kurzaufenthalt L oder Aufenthalt B).");
        sanctionsAIG();
        return;
      }
      status = "bewilligung";
      headline = "Bewilligungspflicht: Grenzgängerbewilligung (Drittstaat)";
      permitLabel = "Ausweis G (Drittstaat)";
      summary =
        "Die Voraussetzungen für eine Grenzgängerbewilligung sind erfüllt. Der Inländervorrang und die orts- und branchenüblichen Lohn- und Arbeitsbedingungen müssen eingehalten sein; die Höchstzahlen gelten nicht.";
      refs = [ref("AIG", "25"), ref("AIG", "21"), ref("AIG", "22")];
      path.push({ question: "Grenzgängervoraussetzungen", answer: "erfüllt", consequence: "Grenzgängerbewilligung möglich.", laienText: "Die Person darf grundsätzlich im Nachbarland wohnen und hier arbeiten, wenn die Behörde zustimmt.", refs: [ref("AIG", "25", "Abs. 1")] });
      task("Arbeitgeber", "Gesuch bei der kantonalen Arbeitsmarktbehörde einreichen (Arbeitsvertrag, Nachweis Aufenthaltsrecht im Nachbarstaat, Wohnsitznachweis; Zürich: Amt für Arbeit).");
      task("Arbeitgeber", "Nachweis der Suchbemühungen im Inland und in der EU/EFTA beilegen (Inländervorrang).");
      task("Arbeitnehmer:in", "Erwerbstätigkeit erst nach Erteilung der Bewilligung aufnehmen.");
      addDeadline("Gesuch einreichen (Richtwert)", addDays(start, -56), "Bearbeitungszeit Arbeitsmarktbehörde/SEM", true);
      addAmpel();
      sanctionsAIG();
      return;
    }

    status = "bewilligung";
    if (upTo4M) {
      headline = "Bewilligungspflicht: Kurzaufenthalt bis 4 Monate";
      permitLabel = "Kurzaufenthaltsbewilligung bis 4 Monate (kontingentfrei)";
      summary =
        "Für eine Tätigkeit von höchstens vier Monaten innerhalb von zwölf Monaten ist eine Bewilligung nötig. Sie wird nicht an die Höchstzahlen angerechnet; die übrigen Zulassungsvoraussetzungen (gesamtwirtschaftliches Interesse, Inländervorrang, Lohnbedingungen, Qualifikation) gelten.";
      refs = [ref("AIG", "32"), ref("VZAE", "19", "Abs. 4 lit. a"), ref("AIG", "18"), ref("AIG", "21"), ref("AIG", "22"), ref("AIG", "23")];
    } else if (upTo12M) {
      headline = "Bewilligungspflicht: Kurzaufenthaltsbewilligung";
      permitLabel = isUK ? "Ausweis L (Höchstzahlen UK)" : "Ausweis L (kontingentiert)";
      summary =
        "Für eine befristete Tätigkeit bis zu einem Jahr ist eine Kurzaufenthaltsbewilligung L erforderlich. Sie unterliegt den Höchstzahlen und allen Zulassungsvoraussetzungen nach Art. 18–24 AIG.";
      refs = [ref("AIG", "32"), ref("AIG", "20"), ref("AIG", "18"), ref("AIG", "21"), ref("AIG", "22"), ref("AIG", "23")];
    } else {
      headline = "Bewilligungspflicht: Aufenthaltsbewilligung";
      permitLabel = isUK ? "Ausweis B (Höchstzahlen UK)" : "Ausweis B (kontingentiert)";
      summary =
        "Für eine unbefristete Tätigkeit oder eine Tätigkeit über einem Jahr ist eine Aufenthaltsbewilligung B erforderlich. Sie unterliegt den Höchstzahlen und allen Zulassungsvoraussetzungen nach Art. 18–24 AIG.";
      refs = [ref("AIG", "33"), ref("AIG", "20"), ref("AIG", "18"), ref("AIG", "21"), ref("AIG", "22"), ref("AIG", "23"), ref("AIG", "24")];
    }
    path.push({
      question: "Dauer",
      answer: upTo4M ? "bis 4 Monate" : upTo12M ? "bis 1 Jahr" : "über 1 Jahr / unbefristet",
      consequence: permitLabel,
      laienText: "Je nach Dauer der Arbeit stellt die Behörde einen anderen Ausweis aus.",
    });
    path.push({
      question: "Zulassungsvoraussetzungen",
      answer: "Gesamtwirtschaftliches Interesse, Gesuch des Arbeitgebers, Höchstzahlen, Inländervorrang, Lohn- und Arbeitsbedingungen, Qualifikation, Wohnung",
      consequence: "Kumulativ zu erfüllen. Zugelassen werden nur Führungskräfte, Spezialistinnen und Spezialisten und andere qualifizierte Arbeitskräfte.",
      laienText: "Die Behörde erlaubt die Arbeit nur, wenn mehrere Bedingungen gleichzeitig erfüllt sind. Vor allem muss die Person gut ausgebildet sein, und es darf sich keine passende Person im Inland finden.",
      refs: [ref("AIG", "18"), ref("AIG", "20"), ref("AIG", "21"), ref("AIG", "22"), ref("AIG", "23"), ref("AIG", "24")],
    });
    task("Arbeitgeber", "Stelle in der Schweiz und der EU/EFTA ausschreiben und Suchbemühungen dokumentieren (Inländervorrang).");
    task("Arbeitgeber", "Gesuch durch den Arbeitgeber bei der kantonalen Arbeitsmarktbehörde einreichen (Zürich: Amt für Arbeit).");
    task("Arbeitgeber", "Orts-, berufs- und branchenüblichen Lohn nachweisen (Arbeitsvertrag, Lohnvergleich).");
    task("Arbeitnehmer:in", "Nach Zustimmung des SEM: Visum D bzw. Zusicherung der Bewilligung abwarten, dann einreisen.");
    if (!upTo4M) task("Arbeitnehmer:in", "Innert 14 Tagen nach Einreise bei der Wohngemeinde anmelden.");
    task("Arbeitnehmer:in", "Erwerbstätigkeit erst nach Erteilung der Bewilligung aufnehmen.");
    addDeadline("Gesuch einreichen (Richtwert)", addDays(start, -84), "Vorentscheid, SEM-Zustimmung und Visum dauern erfahrungsgemäss 8–12 Wochen", true);
    if (start.getUTCFullYear() !== today.getUTCFullYear()) {
      hints.push({
        tone: "info",
        title: "Höchstzahlen des Folgejahres",
        text: "Die Kontingente werden vom Bundesrat jährlich festgelegt und den Kantonen quartalsweise freigegeben. Für einen Stellenantritt im neuen Jahr gelten die Höchstzahlen dieses Jahres.",
        refs: [ref("AIG", "20")],
      });
    }
    hints.push({
      tone: "info",
      title: "Ausnahmen vom Inländervorrang",
      text: "Ausländische Absolventinnen und Absolventen einer Schweizer Hochschule können ohne Inländervorrang zugelassen werden, wenn ihre Tätigkeit von hohem wissenschaftlichem oder wirtschaftlichem Interesse ist.",
      refs: [ref("AIG", "21", "Abs. 3")],
    });
    addAmpel();
    sanctionsAIG();
  }

  function addAmpel() {
    const yn = (v: YesNoUnknown | undefined): AmpelRow["tone"] => (v === "ja" ? "gruen" : v === "nein" ? "rot" : "gelb");
    const rows: AmpelRow[] = [];
    if (i.swissDegree) {
      rows.push({
        label: "Inländervorrang",
        tone: "gruen",
        text: "Kein Inländervorrang, sofern die Tätigkeit von hohem wissenschaftlichem oder wirtschaftlichem Interesse ist (Art. 21 Abs. 3 AIG).",
        refs: [ref("AIG", "21", "Abs. 3")],
      });
    } else {
      const t = yn(i.inlandSearch);
      rows.push({
        label: "Inländervorrang",
        tone: t,
        text:
          t === "gruen"
            ? "Stelle in der Schweiz und im EU/EFTA-Raum ausgeschrieben, dem RAV gemeldet; keine geeignete Person gefunden."
            : t === "rot"
              ? "Ohne Ausschreibung in der Schweiz und im EU/EFTA-Raum und ohne RAV-Meldung ist der Inländervorrang nicht erfüllt."
              : "Suchbemühungen noch nicht geklärt; Ausschreibung, RAV-Meldung und Ergebnis dokumentieren.",
        refs: [ref("AIG", "21", "Abs. 1")],
      });
    }
    const w = yn(i.wageOk);
    rows.push({
      label: "Lohn- und Arbeitsbedingungen",
      tone: w,
      text:
        w === "gruen"
          ? "Lohn und Arbeitsbedingungen entsprechen den orts-, berufs- und branchenüblichen Bedingungen."
          : w === "rot"
            ? "Lohn bzw. Arbeitsbedingungen liegen unter dem orts-, berufs- und branchenüblichen Niveau."
            : "Noch nicht geklärt; Lohnvergleich (z. B. Lohnrechner, GAV) vornehmen.",
      refs: [ref("AIG", "22")],
    });
    const q = i.qualification ?? "";
    rows.push({
      label: "Persönliche Voraussetzungen",
      tone: q === "kader" || q === "spezialist" ? "gruen" : q === "andere" ? "rot" : "gelb",
      text:
        q === "kader"
          ? "Führungskraft: Qualifikationsanforderung erfüllt."
          : q === "spezialist"
            ? "Spezialist:in bzw. Hochschulabschluss mit mehrjähriger Berufserfahrung: Qualifikationsanforderung erfüllt."
            : q === "andere"
              ? "Zugelassen werden grundsätzlich nur Führungskräfte, Spezialist:innen und andere qualifizierte Arbeitskräfte; Ausnahmen nach Art. 23 Abs. 3 AIG prüfen."
              : "Qualifikation noch nicht angegeben.",
      refs: q === "andere" ? [ref("AIG", "23"), ref("AIG", "23", "Abs. 3")] : [ref("AIG", "23")],
    });
    rows.push({
      label: "Gesamtwirtschaftliches Interesse und Höchstzahlen",
      tone: "gelb",
      text: "Wird von der Behörde beurteilt; Kontingente sind beschränkt.",
      refs: [ref("AIG", "18"), ref("AIG", "20")],
    });
    ampel = rows;
    ampelNotes = i.swissDegree
      ? ["Nach dem Abschluss kann für sechs Monate eine Bewilligung zur Stellensuche erteilt werden (Art. 21 Abs. 3 AIG)."]
      : [];
    task("Arbeitgeber", "Nachweis der Suchbemühungen beilegen (Inserate, RAV-Meldung).");
    task("Arbeitgeber", "Arbeitsvertrag mit Lohnangabe beilegen.");
    task("Arbeitgeber", "Lebenslauf und Diplome der Person beilegen.");
  }

  function addGavHint() {
    hints.push({
      tone: "warn",
      title: "GAV und Mindestlöhne",
      text: "Allgemeinverbindlich erklärte GAV und Mindestlöhne beachten (Art. 2 EntsG).",
      refs: [{ label: "Art. 2 EntsG" }],
    });
  }

  function thirdCountryPosting() {
    path.push({ question: "Art der Tätigkeit", answer: "Entsendung durch ausländischen Arbeitgeber", consequence: "Grenzüberschreitende Dienstleistung.", laienText: "Eine ausländische Firma schickt die Person für einen Auftrag in die Schweiz." });
    const byYear = workdaysByYear(start, end ?? addMonths(start, 12));
    const startYear = start.getUTCFullYear();
    const totals = Object.entries(byYear).map(([y, n]) => ({ y: +y, n: n + (+y === startYear ? i.usedDays : 0) }));
    const maxTotal = i.unbefristet ? 999 : Math.max(...totals.map((t) => t.n));
    const fromDayOne = SECTOR_FROM_DAY_ONE.includes(i.sector);
    if (SECTOR_GAV.includes(i.sector)) addGavHint();

    if (i.senderInEuEfta && i.euLabourMarket12m && maxTotal <= 90) {
      path.push({
        question: "Entsendebetrieb / Arbeitsmarktzugang",
        answer: "Sitz in EU/EFTA, seit ≥ 12 Monaten regulär im EU/EFTA-Arbeitsmarkt",
        consequence: "Meldeverfahren wie für EU/EFTA-Staatsangehörige.",
        laienText: "Weil die Firma in der EU/EFTA sitzt und die Person dort schon länger arbeiten darf, genügt eine Online-Meldung.",
        refs: [{ label: "Art. 5 FZA", url: FEDLEX.FZA }, anhangFZA("17")],
      });
      status = "meldung";
      headline = "Meldepflicht (Entsendung aus EU/EFTA)";
      permitLabel = "Online-Meldung, keine Bewilligung";
      summary =
        "Drittstaatsangehörige, die von einem Betrieb mit Sitz in der EU/EFTA entsandt werden und dort seit mindestens zwölf Monaten regulär zum Arbeitsmarkt zugelassen sind, können bis 90 Arbeitstage pro Kalenderjahr im Meldeverfahren tätig sein.";
      refs = [{ label: "Art. 5 FZA", url: FEDLEX.FZA }, anhangFZA("17"), { label: "Art. 6 EntsG" }];
      task("Entsendebetrieb", "Einsatz mindestens 8 Tage vor Beginn im Online-Meldeverfahren erfassen.");
      task("Entsendebetrieb", "Nachweis des Aufenthaltstitels im EU/EFTA-Staat bereithalten.");
      task("Entsendebetrieb", "Schweizer Mindestlohn- und Arbeitsbedingungen einhalten (EntsG).");
      addDeadline("Online-Meldung Entsendung", addDays(start, -8), "Art. 6 Abs. 3 EntsG");
      sanctionsMeldung();
      return;
    }

    if (!fromDayOne && maxTotal <= 8) {
      path.push({
        question: "Einsatzdauer / Branche",
        answer: `${maxTotal} Tage im Kalenderjahr, ${SECTOR_LABEL[i.sector]}`,
        consequence: "8-Tage-Regel: bewilligungsfrei.",
        laienText: "Kurze Einsätze von höchstens acht Tagen im Jahr brauchen keine Erlaubnis.",
        refs: [ref("VZAE", "14", "Abs. 1")],
      });
      status = "frei";
      headline = "Bewilligungsfrei (8-Tage-Regel)";
      permitLabel = "Keine Bewilligung (Visumpflicht prüfen)";
      summary =
        "Grenzüberschreitende Dienstleistungen für einen ausländischen Arbeitgeber von höchstens acht Tagen pro Kalenderjahr sind bewilligungsfrei. Ein allfälliges Schengen-Visum bleibt vorbehalten.";
      refs = [ref("VZAE", "14", "Abs. 1")];
      task("Entsendebetrieb", "Einsatztage im Kalenderjahr laufend erfassen; vor Überschreiten von 8 Tagen Bewilligung beantragen.");
      task("Arbeitnehmer:in", "Visumpflicht für die Einreise abklären.");
      return;
    }

    path.push({
      question: "Einsatzdauer / Branche",
      answer: `${i.unbefristet ? "unbefristet" : maxTotal + " Tage im Kalenderjahr"}, ${SECTOR_LABEL[i.sector]}`,
      consequence: fromDayOne ? "Sensible Branche: Bewilligung ab dem ersten Tag." : "Mehr als 8 Tage: Bewilligung nötig.",
      laienText: fromDayOne
        ? "In dieser Branche braucht es schon ab dem ersten Tag eine Erlaubnis der Behörde."
        : "Der Einsatz dauert länger als acht Tage im Jahr. Dafür braucht es eine Erlaubnis der Behörde.",
      refs: [ref("VZAE", "14", fromDayOne ? "Abs. 3" : "Abs. 1")],
    });
    status = "bewilligung";
    headline = "Bewilligungspflicht (Entsendung aus Drittstaat)";
    permitLabel = !i.unbefristet && upTo4M ? "Bewilligung bis 4 Monate (kontingentfrei)" : "Bewilligung L/B (kontingentiert)";
    summary =
      "Entsandte aus Drittstaaten benötigen eine Bewilligung, wenn der Einsatz länger als acht Tage pro Kalenderjahr dauert oder in einer sensiblen Branche stattfindet. Es gelten die Zulassungsvoraussetzungen des AIG, insbesondere Qualifikation und Lohnbedingungen.";
    refs = [ref("VZAE", "14"), ref("AIG", "18"), ref("AIG", "22"), ref("AIG", "23")];
    task("Entsendebetrieb", "Bewilligungsgesuch bei der kantonalen Arbeitsmarktbehörde des Einsatzorts einreichen.");
    task("Entsendebetrieb", "Schweizer Mindestlohn- und Arbeitsbedingungen einhalten (EntsG).");
    task("Arbeitnehmer:in", "Einsatz erst nach Erteilung der Bewilligung beginnen; Visumpflicht abklären.");
    addDeadline("Gesuch einreichen (Richtwert)", addDays(start, -42), "Bearbeitungszeit Arbeitsmarktbehörde/SEM", true);
    sanctionsAIG();
  }

  function handleExistingPermit() {
    const P = i.permit;
    const label: Record<Permit, string> = {
      keine: "–",
      C: "Niederlassungsbewilligung C",
      B_EU: "Aufenthaltsbewilligung B EU/EFTA",
      L_EU: "Kurzaufenthaltsbewilligung L EU/EFTA",
      G_EU: "Grenzgängerbewilligung G EU/EFTA",
      B_DRITT: "Aufenthaltsbewilligung B (Erwerb oder Familiennachzug)",
      B_STUDENT: "Aufenthaltsbewilligung B zur Ausbildung",
      B_FL: "Aufenthaltsbewilligung B als anerkannte:r Flüchtling",
      F: "Vorläufige Aufnahme (Ausweis F)",
      S: "Schutzstatus S",
      N: "Asylsuchende:r (Ausweis N)",
    };
    path.push({ question: "Vorhandene Schweizer Bewilligung", answer: label[P], consequence: "Massgebend ist die bestehende Bewilligung.", laienText: "Die Person hat schon einen Schweizer Ausweis. Er bestimmt, welche Arbeit sie annehmen darf." });

    switch (P) {
      case "C":
        status = "frei";
        headline = "Freier Arbeitsmarktzugang";
        permitLabel = "Keine zusätzliche Bewilligung";
        summary = "Personen mit Niederlassungsbewilligung können jede selbständige oder unselbständige Erwerbstätigkeit ohne zusätzliche Bewilligung aufnehmen.";
        refs = [ref("AIG", "38", "Abs. 4")];
        task("Arbeitgeber", "Gültigkeit des Ausweises C prüfen und Kopie im Personaldossier ablegen.");
        break;

      case "B_EU":
        status = "frei";
        headline = "Freier Stellenwechsel";
        permitLabel = "Keine zusätzliche Bewilligung";
        summary = "Inhaberinnen und Inhaber einer Aufenthaltsbewilligung B EU/EFTA geniessen volle berufliche und geografische Mobilität; ein Stellenwechsel ist bewilligungsfrei.";
        refs = [anhangFZA("8"), anhangFZA("6")];
        task("Arbeitgeber", "Gültigkeit des Ausweises B prüfen und Kopie im Personaldossier ablegen.");
        break;

      case "L_EU":
        if (i.unbefristet || !under12M_EU) {
          status = "bewilligung";
          headline = "Anpassung erforderlich: Umwandlung in Ausweis B";
          permitLabel = "Ausweis B EU/EFTA (5 Jahre)";
          summary = "Mit dem neuen unbefristeten bzw. mindestens einjährigen Arbeitsvertrag besteht Anspruch auf eine Aufenthaltsbewilligung B EU/EFTA. Die Umwandlung ist bei der Wohngemeinde bzw. dem Migrationsamt zu beantragen.";
          refs = [anhangFZA("6", "Abs. 1")];
          task("Arbeitnehmer:in", "Neuen Arbeitsvertrag bei der Wohngemeinde einreichen und Umwandlung in Ausweis B beantragen.");
          addDeadline("Umwandlungsgesuch einreichen (vor Stellenantritt)", addDays(start, -1), "Art. 6 Abs. 1 Anhang I FZA");
          sanctionsAIG();
        } else {
          status = "frei";
          headline = "Stellenwechsel zulässig";
          permitLabel = "Keine zusätzliche Bewilligung";
          summary = "Ein Stellenwechsel ist mit Ausweis L EU/EFTA bewilligungsfrei. Reicht der neue Vertrag über die Gültigkeit des Ausweises hinaus, ist eine Verlängerung zu beantragen.";
          refs = [anhangFZA("6", "Abs. 2"), anhangFZA("8")];
          task("Arbeitgeber", "Ablaufdatum des Ausweises L mit Vertragsende abgleichen; gegebenenfalls Verlängerung veranlassen.");
        }
        break;

      case "G_EU":
        if (i.residence === "schweiz") {
          status = "bewilligung";
          headline = "Wohnsitzwechsel in die Schweiz";
          permitLabel = under12M_EU ? "Ausweis L EU/EFTA" : "Ausweis B EU/EFTA";
          summary = "Mit dem Zuzug in die Schweiz entfällt die Grenzgängereigenschaft. Die Person muss sich bei der Wohngemeinde anmelden und erhält eine Kurzaufenthalts- oder Aufenthaltsbewilligung.";
          refs = [anhangFZA("6"), ref("AIG", "12")];
          task("Arbeitnehmer:in", "Innert 14 Tagen nach Zuzug bei der Wohngemeinde anmelden.");
          sanctionsAIG();
        } else {
          status = "meldung";
          headline = "Stellenwechsel melden";
          permitLabel = "Anpassung der Grenzgängerbewilligung";
          summary = "Grenzgängerinnen und Grenzgänger EU/EFTA dürfen die Stelle wechseln. Der Wechsel ist der kantonalen Migrationsbehörde zu melden, die die Bewilligung anpasst (kantonale Praxis).";
          refs = [anhangFZA("7"), anhangFZA("8")];
          task("Arbeitgeber", "Stellenwechsel mit neuem Arbeitsvertrag beim Migrationsamt des Arbeitsortkantons melden.");
          addDeadline("Meldung Stellenwechsel (vor Stellenantritt)", addDays(start, -1), "kantonale Praxis");
          sanctionsMeldung();
        }
        break;

      case "B_DRITT":
        if (i.cantonChange) {
          status = "bewilligung";
          headline = "Bewilligung des neuen Kantons nötig";
          permitLabel = "Kantonswechsel-Gesuch";
          summary = "Der Stellenwechsel selbst ist bewilligungsfrei. Für die Verlegung des Wohnsitzes in einen anderen Kanton braucht es jedoch eine Bewilligung des neuen Kantons; ein Anspruch besteht, wenn die Person nicht arbeitslos ist und keine Widerrufsgründe vorliegen.";
          refs = [ref("AIG", "37", "Abs. 1–2"), ref("AIG", "38", "Abs. 2")];
          task("Arbeitnehmer:in", "Gesuch um Kantonswechsel bei der Migrationsbehörde des neuen Kantons vor dem Umzug einreichen.");
          addDeadline("Gesuch Kantonswechsel (vor Umzug)", addDays(start, -1), "Art. 37 Abs. 1 AIG", true);
          sanctionsAIG();
        } else {
          status = "frei";
          headline = "Stellenwechsel bewilligungsfrei";
          permitLabel = "Keine zusätzliche Bewilligung";
          summary = "Personen mit Aufenthaltsbewilligung zur Erwerbstätigkeit können in der ganzen Schweiz die Stelle wechseln, ohne eine weitere Bewilligung einzuholen. Ehegatten und Kinder im Familiennachzug sind ebenfalls ohne zusätzliche Bewilligung zur Erwerbstätigkeit berechtigt.";
          refs = [ref("AIG", "38", "Abs. 2"), ref("AIG", "46"), ref("VZAE", "27")];
          task("Arbeitgeber", "Zweck und Gültigkeit der Bewilligung B auf dem Ausweis prüfen.");
        }
        break;

      case "B_STUDENT": {
        const ok = i.studySixMonths && i.weeklyHours <= 15;
        path.push({
          question: "Nebenerwerb während Ausbildung",
          answer: `${i.weeklyHours} Std./Woche; Studium seit ≥ 6 Monaten: ${i.studySixMonths ? "ja" : "nein"}`,
          consequence: ok ? "Nebenerwerb bewilligungsfähig." : "Voraussetzungen nicht erfüllt.",
          laienText: ok
            ? "Studierende dürfen neben dem Studium etwas arbeiten, wenn die Behörde vorher zustimmt."
            : "Studierende dürfen in den ersten sechs Monaten nicht und danach höchstens 15 Stunden pro Woche arbeiten (ausser in den Ferien).",
          refs: [ref("VZAE", "38")],
        });
        if (ok) {
          status = "bewilligung";
          headline = "Bewilligungspflicht: Nebenerwerb Studierende";
          permitLabel = "Bewilligung für Nebenerwerb (max. 15 Std./Woche)";
          summary = "Drittstaatsangehörige in Ausbildung an einer Hochschule können frühestens sechs Monate nach Studienbeginn einen Nebenerwerb von höchstens 15 Stunden pro Woche ausüben, in den Semesterferien auch Vollzeit. Der Arbeitgeber muss vorgängig eine Bewilligung einholen; der Studienfortschritt darf nicht beeinträchtigt werden.";
          refs = [ref("VZAE", "38")];
          task("Arbeitgeber", "Gesuch um Bewilligung des Nebenerwerbs beim Migrationsamt einreichen (inkl. Immatrikulationsbestätigung).");
          task("Arbeitgeber", "Einsatzplanung auf max. 15 Std./Woche während des Semesters begrenzen.");
          addDeadline("Gesuch Nebenerwerb (vor Stellenantritt)", addDays(start, -1), "Art. 38 VZAE");
        } else {
          status = "unzulaessig";
          headline = "Nebenerwerb so nicht zulässig";
          permitLabel = "Keine Bewilligung möglich";
          summary = !i.studySixMonths
            ? "Ein Nebenerwerb ist frühestens sechs Monate nach Studienbeginn zulässig."
            : "Während des Semesters ist ein Nebenerwerb von höchstens 15 Stunden pro Woche zulässig; das gewählte Pensum übersteigt diese Grenze (Ausnahme: Semesterferien).";
          refs = [ref("VZAE", "38")];
          task("Arbeitgeber", "Pensum auf max. 15 Std./Woche reduzieren oder Einsatz auf die Semesterferien legen.");
        }
        hints.push({
          tone: "info",
          title: "Nach dem Abschluss",
          text: "Nach einem Schweizer Hochschulabschluss kann die Bewilligung für sechs Monate zur Stellensuche verlängert werden; für eine Anstellung entfällt dann unter Umständen der Inländervorrang.",
          refs: [ref("AIG", "21", "Abs. 3")],
        });
        sanctionsAIG();
        break;
      }

      case "B_FL":
      case "F":
        status = "meldung";
        headline = "Meldepflicht (Asylbereich)";
        permitLabel = "Meldung, keine Bewilligung";
        summary = "Für anerkannte Flüchtlinge und vorläufig aufgenommene Personen gilt anstelle der Bewilligungspflicht eine Meldepflicht. Der Arbeitgeber meldet die Erwerbstätigkeit vor Stellenantritt; die orts-, berufs- und branchenüblichen Lohn- und Arbeitsbedingungen müssen eingehalten werden. Ein Inländervorrang gilt nicht.";
        refs = P === "F" ? [ref("AIG", "85a"), ref("VZAE", "65")] : [ref("AsylG", "61"), ref("VZAE", "65")];
        task("Arbeitgeber", "Erwerbstätigkeit vor Stellenantritt melden (EasyGov.swiss bzw. kantonale Stelle des Arbeitsorts).");
        task("Arbeitgeber", "Orts-, berufs- und branchenübliche Lohn- und Arbeitsbedingungen einhalten; Meldebestätigung ablegen.");
        addDeadline("Meldung Erwerbstätigkeit (vor Stellenantritt)", addDays(start, -1), P === "F" ? "Art. 85a AIG" : "Art. 61 AsylG");
        sanctionsMeldung();
        sanctionRefs = [ref("AIG", "120")];
        sanctions = "Die Verletzung der Meldepflicht wird mit Busse bestraft.";
        break;

      case "S":
        status = "meldung";
        headline = "Meldepflicht (Schutzstatus S)";
        permitLabel = "Meldung, keine Bewilligung";
        summary = "Seit dem 1. Dezember 2025 gilt für die Erwerbstätigkeit von Personen mit Schutzstatus S eine Meldepflicht statt einer Bewilligungspflicht. Der Arbeitgeber meldet vor Stellenantritt; die Lohn- und Arbeitsbedingungen werden geprüft.";
        refs = [ref("AsylG", "75"), ref("VZAE", "53")];
        task("Arbeitgeber", "Erwerbstätigkeit vor Stellenantritt über EasyGov.swiss melden.");
        task("Arbeitgeber", "Orts-, berufs- und branchenübliche Lohn- und Arbeitsbedingungen einhalten.");
        addDeadline("Meldung Erwerbstätigkeit (vor Stellenantritt)", addDays(start, -1), "Art. 53 VZAE");
        hints.push({
          tone: "warn",
          title: "Zukunft des Status S",
          text: "Der Bundesrat prüft eine Neuregelung des Schutzstatus S ab März 2027. Aktuellen Stand beim SEM prüfen.",
        });
        sanctions = "Die Verletzung der Meldepflicht wird mit Busse bestraft.";
        sanctionRefs = [ref("AIG", "120")];
        break;

      case "N":
        status = "bewilligung";
        headline = "Bewilligungspflicht (Asylsuchende)";
        permitLabel = "Bewilligung zur vorübergehenden Erwerbstätigkeit";
        summary = "Asylsuchende dürfen während des Aufenthalts in einem Zentrum des Bundes nicht arbeiten. Nach der Zuweisung an einen Kanton kann eine vorübergehende unselbständige Erwerbstätigkeit bewilligt werden, wenn die Wirtschafts- und Arbeitsmarktlage es erlaubt, ein Gesuch des Arbeitgebers vorliegt und die Lohn- und Arbeitsbedingungen eingehalten sind. Nach Ablauf der Ausreisefrist eines negativen Entscheids erlischt die Bewilligung.";
        refs = [ref("AsylG", "43"), ref("VZAE", "52")];
        task("Arbeitgeber", "Gesuch um Bewilligung beim Migrationsamt des Wohnkantons einreichen.");
        task("Arbeitgeber", "Stellenantritt erst nach Erhalt der Bewilligung.");
        addDeadline("Gesuch einreichen (Richtwert)", addDays(start, -21), "kantonale Bearbeitungszeit", true);
        sanctionsAIG();
        break;
    }
  }

  function addTaxHint() {
    if (i.permit === "C" || status === "unzulaessig") return;
    if (i.mode === "entsendung" && i.permit === "keine") return; // separat behandelt
    hints.push({
      tone: "info",
      title: "Quellensteuer",
      text:
        i.residence === "ausland"
          ? "Arbeitnehmende ohne Wohnsitz in der Schweiz (Grenzgänger:innen) unterliegen der Quellensteuer; Sonderregeln der Doppelbesteuerungsabkommen beachten (z. B. Deutschland: 4,5 % mit Ansässigkeitsbescheinigung)."
          : "Ausländische Arbeitnehmende ohne Niederlassungsbewilligung mit Wohnsitz in der Schweiz unterliegen der Quellensteuer. Den Abzug ab dem ersten Lohn vornehmen und monatlich abrechnen.",
      refs: [ref("DBG", i.residence === "ausland" ? "91" : "83")],
    });
  }

  function addDutyOfCare() {
    tasks.unshift({
      id: "t0",
      who: "Arbeitgeber",
      text: "Sorgfaltspflicht: Vor Stellenantritt prüfen, ob die Person zur Erwerbstätigkeit berechtigt ist (Ausweis, Meldebestätigung oder Bewilligung).",
    });
    refs = [...refs, ref("AIG", "91", "Abs. 1")];
  }

  function finish(): CheckResult {
    const kurzGesagt =
      kurz ||
      {
        frei: "Kurz gesagt: Die Person darf arbeiten – es muss nichts gemeldet oder beantragt werden.",
        meldung: "Kurz gesagt: Es braucht keinen neuen Ausweis, aber die Arbeit muss vor Beginn bei der Behörde gemeldet werden.",
        bewilligung: "Kurz gesagt: Die Person darf erst arbeiten, wenn die Behörde es erlaubt hat – das Gesuch muss rechtzeitig vorher gestellt werden.",
        unzulaessig: "Kurz gesagt: So wie geplant darf die Person in der Schweiz nicht arbeiten.",
      }[status];
    return { status, headline, permitLabel, summary, refs, path, tasks, deadlines, hints, sanctions, sanctionRefs, durationInfo, kurzGesagt, ampel, ampelNotes };
  }
}

function addVacancyHint(i: CheckInput, hints: Hint[], path: PathStep[]) {
  if (i.mode === "entsendung" && i.nationality !== "CH" && i.permit === "keine") return;
  if (i.vacancyListed === "ja") {
    path.push({
      question: "Stellenmeldepflicht",
      answer: "Berufsart auf der Liste",
      consequence: "Stelle muss vor der Ausschreibung dem RAV gemeldet werden.",
      laienText: "Für diesen Beruf muss die Stelle zuerst beim Arbeitsamt (RAV) gemeldet werden, bevor sie öffentlich ausgeschrieben wird.",
      refs: [ref("AIG", "21a", "Abs. 3")],
    });
    hints.push({
      tone: "warn",
      title: "Stellenmeldepflicht",
      text: "Die Stelle ist dem RAV (Job-Room) zu melden und darf während fünf Arbeitstagen nicht anderweitig ausgeschrieben werden. Ausnahmen bestehen u. a. für interne Besetzungen, Anstellungen bis 14 Tage und beim RAV gemeldete Stellensuchende. Die Pflicht gilt unabhängig von der Staatsangehörigkeit der Bewerbenden. Verstösse: Busse bis CHF 40 000.",
      refs: [ref("AIG", "21a"), { label: "Art. 53a–53e AVV" }, ref("AIG", "117a")],
    });
  } else if (i.vacancyListed === "unklar") {
    hints.push({
      tone: "info",
      title: "Stellenmeldepflicht prüfen",
      text: "Ob die Berufsart der Stellenmeldepflicht untersteht, ergibt sich aus der jährlich aktualisierten Liste des WBF (Check-up auf arbeit.swiss). Die Liste für das Folgejahr erscheint jeweils im 4. Quartal.",
      refs: [ref("AIG", "21a"), { label: "Art. 53a AVV" }],
    });
  }
}

import { runCheck, validate, parseISO, fmt, type CheckInput as EngineInput, type CheckResult, type Deadline, type YesNoUnknown } from "./permitEngine";
import { SOCIAL_SECURITY_TELEWORK, HEALTH_OPTION_TASK, RAV_TASK_REPORT, RAV_TASK_WAIT, REGULATED_TEXT, REGULATED_TASK, UK_ACQUIRED_RIGHTS_TEXT, HOLIDAY_NOTE } from "./legalSources";
import { SECTOR_HINTS, STAFFING_FOREIGN_TEXT, STAFFING_DRITT_REASON, STAFFING_EU_HINT, CROATIA_TEXT, QUOTA_TEXT, STATUS_S_FUTURE, LEGAL_AS_OF, STELLENMELDEPFLICHT_JAHR, EU_PERMIT_KURZ_TEXT, DRITT_ANSTELLUNG_LAIEN_TEXT, DRITT_B_VALIDITY_TEXT, ANSTELLUNG_MELDUNG_SANCTIONS, CROSS_BORDER_TAX_TEXT, CROSS_BORDER_TAX_OTHER } from "./legalSources";

export type PresentedResult = CheckResult & { needsClarification?: boolean; legalAsOf?: string; declaratory?: boolean };
export type Staffing = "nein" | "verleih_ch" | "verleih_ausland";
export type CheckInput = EngineInput & { residenceCountry?: string; staffing?: Staffing; permitUnknown?: boolean; permitValidUntil?: string; regulated?: YesNoUnknown; ukAcquiredRights?: boolean };
export type FieldErrors = Partial<Record<keyof CheckInput, string>>;

export function fieldErrors(input: CheckInput, today = new Date()): FieldErrors {
  if (input.nationality === "CH") return {};
  const errors: FieldErrors = {};
  if (input.nationality === "EU" && !input.country) errors.country = "Bitte einen Staat auswählen.";
  const dateValid = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  if (!dateValid(input.startDate)) errors.startDate = "Bitte ein gültiges Startdatum erfassen.";
  else {
    const limit = new Date(today);
    limit.setUTCFullYear(limit.getUTCFullYear() + 2);
    if (input.startDate > limit.toISOString().slice(0, 10)) errors.startDate = "Der Beginn darf höchstens zwei Jahre in der Zukunft liegen.";
  }
  if (!input.unbefristet) {
    if (!dateValid(input.endDate)) errors.endDate = "Bitte ein Enddatum erfassen oder «Unbefristet» wählen.";
    else if (input.endDate < input.startDate) errors.endDate = "Das Enddatum liegt vor dem Startdatum.";
  }
  if (!Number.isFinite(input.usedDays) || input.usedDays < 0 || input.usedDays > 366) errors.usedDays = "Bitte zwischen 0 und 366 Einsatztage erfassen.";
  if (input.permit === "B_STUDENT" && (!Number.isFinite(input.weeklyHours) || input.weeklyHours < 0)) errors.weeklyHours = "Bitte ein gültiges Pensum erfassen.";
  if ((input.nationality === "DRITT" || input.nationality === "UK") && input.permit === "keine" && input.mode === "anstellung" && !input.qualification) errors.qualification = "Bitte eine Qualifikation auswählen.";
  return errors;
}

export function stepErrors(input: CheckInput, step: number, today = new Date()): FieldErrors {
  const all = fieldErrors(input, today);
  const fields: (keyof CheckInput)[] = step === 0 ? ["country"] : step === 1 ? ["startDate", "endDate", "usedDays", "weeklyHours"] : ["qualification"];
  return Object.fromEntries(Object.entries(all).filter(([key]) => fields.includes(key as keyof CheckInput)));
}

export function clarificationResult(reason: string): PresentedResult {
  return { status: "bewilligung", needsClarification: true, legalAsOf: LEGAL_AS_OF, headline: "Individuelle Abklärung nötig", permitLabel: "Keine automatische Einstufung möglich", summary: `${reason} Bitte kontaktieren Sie das kantonale Migrationsamt, bevor die Tätigkeit beginnt.`, kurzGesagt: "Kurz gesagt: Dieser Fall muss individuell mit dem kantonalen Migrationsamt geklärt werden.", durationInfo: "", refs: [], path: [{ question: "Abdeckung der Prüfung", answer: "Nicht vollständig abgedeckt", consequence: reason, laienText: "Die App kann diesen Teil des Falls nicht zuverlässig beurteilen." }], deadlines: [], hints: [], sanctions: "", sanctionRefs: [], tasks: [{ id: "clarify", who: "Arbeitgeber", text: "Sachverhalt und Ausweis dem kantonalen Migrationsamt zur individuellen Abklärung vorlegen." }] };
}

export function staffingForeignResult(): PresentedResult {
  return { status: "unzulaessig", legalAsOf: LEGAL_AS_OF, headline: "Personalverleih aus dem Ausland nicht zulässig", permitLabel: "Keine Bewilligung möglich", summary: STAFFING_FOREIGN_TEXT, kurzGesagt: "Kurz gesagt: So wie geplant darf die Person in der Schweiz nicht arbeiten.", durationInfo: "", refs: [{ label: "Art. 12 Abs. 2 AVG" }, { label: "Art. 91 Abs. 1 AIG" }], path: [{ question: "Personalverleih", answer: "Verleiher mit Sitz im Ausland", consequence: "Verleih ins Inland nur durch Verleiher mit Sitz in der Schweiz.", laienText: "Eine ausländische Personalvermittlungsfirma darf keine Arbeitskräfte an Betriebe in der Schweiz ausleihen.", refs: [{ label: "Art. 12 Abs. 2 AVG" }] }], deadlines: [], hints: [], sanctions: "Verstösse gegen die Vorschriften zum Personalverleih werden mit Busse bestraft.", sanctionRefs: [{ label: "Art. 39 AVG" }], tasks: [{ id: "staffing-ch", who: "Arbeitgeber", text: "Einsatz über einen Verleiher mit Sitz und Betriebsbewilligung in der Schweiz abwickeln oder die Person direkt anstellen." }] };
}

// Presentation only: decisions, exceptions, deadlines and tasks remain the engine's output.
export function presentResult(input: CheckInput, raw: CheckResult): PresentedResult {
  const result: PresentedResult = { ...raw, legalAsOf: LEGAL_AS_OF };
  if (input.nationality === "CH") result.durationInfo = "Schweizer Staatsangehörigkeit – keine weiteren migrationsrechtlichen Angaben nötig";
  // Declaratory EU/EFTA permits (B, L, G): the claim exists, only the registration is required.
  if (input.nationality === "EU" && /^Ausweis (B|L|G) EU\/EFTA/.test(raw.permitLabel)) { result.kurzGesagt = EU_PERMIT_KURZ_TEXT; result.declaratory = true; result.headline = raw.headline.replace(/^Bewilligungspflicht: /, "Anmeldung mit Anspruch auf "); }
  result.path = result.path.map(p => p.question === "Art der Tätigkeit" && p.laienText.startsWith("Wer nicht aus der EU/EFTA kommt") ? { ...p, laienText: DRITT_ANSTELLUNG_LAIEN_TEXT } : p);
  result.hints = result.hints.filter(h => h.title !== "Kroatien" && h.title !== "Höchstzahlen des Folgejahres").map(h => h.title === "Zukunft des Status S" ? { ...h, text: STATUS_S_FUTURE } : h);
  if (input.nationality === "EU" && input.country === "HR") result.hints.push({ tone: "info", title: "Kroatien", text: CROATIA_TEXT });
  // Do not overwrite quota exemptions (short stays and third-country cross-border permits).
  const quotaApplies = /unterliegt den Höchstzahlen|ab 120 Tagen gelten die Höchstzahlen/.test(raw.summary);
  if (quotaApplies) {
    result.summary = result.summary.replace("Sie unterliegt den Höchstzahlen und allen Zulassungsvoraussetzungen nach Art. 18–24 AIG.", `Es gelten die Zulassungsvoraussetzungen nach Art. 18–24 AIG. ${QUOTA_TEXT}`).replace("ab 120 Tagen gelten die Höchstzahlen für Dienstleistungserbringende.", `ab 120 Tagen gilt: ${QUOTA_TEXT}`);
  }
  result.hints = result.hints.map(h => h.title === "Vereinigtes Königreich" ? { ...h, text: h.text.replace("Für neu Zuziehende gelten separate Höchstzahlen.", QUOTA_TEXT) } : h);
  if (raw.ampel) result.ampel = raw.ampel.map(a => a.label.includes("Höchstzahlen") ? { ...a, text: /nicht an die Höchstzahlen|Höchstzahlen gelten nicht/.test(raw.summary) ? "Das gesamtwirtschaftliche Interesse wird von der Behörde beurteilt. Für diesen Fall gilt die im Ergebnis beschriebene Ausnahme von den Höchstzahlen." : `Das gesamtwirtschaftliche Interesse wird von der Behörde beurteilt. ${QUOTA_TEXT}` } : a);
  result.hints = result.hints.map(h => h.title.startsWith("Stellenmeldepflicht") ? { ...h, text: `Stellenmeldepflicht ${STELLENMELDEPFLICHT_JAHR}: ${h.text.includes("Die Stelle ist dem RAV") ? h.text : "Prüfen Sie die Berufsart im aktuellen Check-Up des SECO."}`, refs: [{ label: "Art. 21a AIG" }, { label: "Art. 53a ff. AVV" }, ...(h.refs?.filter(r => r.label.includes("117a")) ?? [])] } : h);
  if ((input.nationality === "DRITT" || input.nationality === "UK") && (/^Ausweis B \(/.test(raw.permitLabel) || input.permit === "B_DRITT")) {
    // The employment period is not the validity of the residence permit.
    result.durationInfo = `Einsatzzeitraum: ${raw.durationInfo}`;
    result.summary += ` Gültigkeit des Ausweises B: ${DRITT_B_VALIDITY_TEXT}.`;
    result.refs = [...result.refs, { label: "Art. 33 Abs. 3 AIG" }];
  }
  if (input.mode === "anstellung" && raw.status === "meldung" && raw.headline === "Meldepflicht (Meldeverfahren)") {
    result.sanctions = ANSTELLUNG_MELDUNG_SANCTIONS;
    result.sanctionRefs = [{ label: "Art. 32a VFP" }, { label: "Art. 120 AIG" }];
  }
  const residenceCountry = input.residenceCountry || input.country;
  if (input.residence === "ausland" && input.mode === "anstellung" && residenceCountry !== "DE") {
    result.hints = result.hints.map(h => h.title === "Quellensteuer" && residenceCountry !== "DE" ? { ...h, text: CROSS_BORDER_TAX_TEXT[residenceCountry] ?? CROSS_BORDER_TAX_OTHER } : h);
  }
  const sectorHint = SECTOR_HINTS[input.sector];
  if (sectorHint && input.nationality !== "CH" && !result.hints.some(h => h.title === sectorHint.title)) result.hints = [...result.hints, { tone: "info", title: sectorHint.title, text: sectorHint.text, refs: sectorHint.refs }];
  return result;
}

export function evaluateCheck(input: CheckInput): PresentedResult {
  try {
    if (input.nationality === "UK" && input.permit === "keine" && input.mode === "entsendung") return clarificationResult("Die Anwendbarkeit des separaten Abkommens zur Dienstleistungsmobilität Schweiz–UK für Ihren Einsatzzeitraum ist nicht durch die App abgedeckt.");
    const allowed: Record<string, string[]> = { CH: ["keine"], EU: ["keine", "C", "B_EU", "L_EU", "G_EU"], UK: ["keine", "C", "B_DRITT", "B_STUDENT"], DRITT: ["keine", "C", "B_DRITT", "B_STUDENT", "B_FL", "F", "S", "N"] };
    if (input.nationality === "UK" && input.ukAcquiredRights) return clarificationResult(`${UK_ACQUIRED_RIGHTS_TEXT} Welche Bewilligung im Einzelfall gilt, klärt das kantonale Migrationsamt.`);
    if (!allowed[input.nationality]?.includes(input.permit)) return clarificationResult("Die Kombination aus Staatsangehörigkeit und bestehendem Ausweis ist nicht abgedeckt.");
    if (input.nationality !== "CH" && validate(input).length) return clarificationResult("Die Angaben zum Einsatzzeitraum sind unvollständig oder widersprüchlich.");
    const staffing = input.nationality !== "CH" && input.mode === "anstellung" ? input.staffing ?? "nein" : "nein";
    if (staffing === "verleih_ausland") return staffingForeignResult();
    if (staffing === "verleih_ch" && (input.nationality === "DRITT" || input.nationality === "UK") && input.permit !== "C") return clarificationResult(STAFFING_DRITT_REASON);
    const result = runCheck(input);
    if (!result.headline || !result.summary || !result.path.length) return clarificationResult("Für diese Kombination der Angaben liegt kein vollständiger Prüfpfad vor.");
    const presented = presentResult(input, result);
    if (staffing === "verleih_ch") presented.hints = [...presented.hints, { tone: "info", title: "Personalverleih", text: STAFFING_EU_HINT, refs: [{ label: "Art. 12 AVG" }] }];
    return applyPracticeDetails(input, applyPermitDetails(input, presented));
  } catch {
    return clarificationResult("Die Angaben konnten nicht vollständig ausgewertet werden.");
  }
}

export const INPUT_LABELS: Record<keyof CheckInput, string> = { regulated: "Reglementierter Beruf", ukAcquiredRights: "Erworbene Rechte UK (vor 2021)", permitUnknown: "Ausweis unbekannt", permitValidUntil: "Ausweis gültig bis", nationality: "Staatsangehörigkeit", country: "Staat (ISO)", residenceCountry: "Wohnsitzstaat (ISO)", staffing: "Personalverleih", permit: "Bestehender Ausweis", mode: "Art des Einsatzes", residence: "Wohnsitz", sector: "Branche", startDate: "Beginn der Tätigkeit", endDate: "Ende der Tätigkeit", unbefristet: "Unbefristet", usedDays: "Bereits beanspruchte Einsatztage", senderInEuEfta: "Entsendebetrieb in EU/EFTA", euLabourMarket12m: "EU/EFTA-Arbeitsmarktzulassung seit 12 Monaten", borderZone: "Grenzzonenvoraussetzungen erfüllt", cantonChange: "Kantonswechsel", weeklyHours: "Wochenstunden", studySixMonths: "Studium seit mindestens 6 Monaten", vacancyListed: "Berufsart meldepflichtig", swissDegree: "Schweizer Hochschulabschluss", qualification: "Qualifikation", inlandSearch: "Suchbemühungen ohne geeignete Bewerbungen", wageOk: "Übliche Lohn- und Arbeitsbedingungen", today: "Bezugsdatum der Berechnung" };
export function inputRows(input: CheckInput): string[][] {
  const values: Record<string, string> = { CH: "Schweiz", EU: "EU/EFTA", UK: "Vereinigtes Königreich", DRITT: "Drittstaat", keine: "Kein Ausweis", schweiz: "Schweiz", ausland: "Ausland", anstellung: "Anstellung", entsendung: "Entsendung", unklar: "Weiss nicht", ja: "Ja", nein: "Nein", kader: "Führungskraft", verleih_ch: "Ja, Verleiher mit Sitz in der Schweiz", verleih_ausland: "Ja, Verleiher mit Sitz im Ausland", spezialist: "Spezialist:in", andere: "Andere" };
  return Object.entries(INPUT_LABELS).filter(([key]) => (key !== "today" || input.today) && (key !== "residenceCountry" || input.residenceCountry !== undefined) && (key !== "staffing" || input.staffing !== undefined) && (key !== "permitUnknown" || input.permitUnknown !== undefined) && (key !== "regulated" || input.regulated !== undefined) && (key !== "ukAcquiredRights" || input.ukAcquiredRights !== undefined) && (key !== "permitValidUntil" || !!input.permitValidUntil)).map(([key, label]) => {
    const value = input[key as keyof CheckInput];
    return [label, typeof value === "boolean" ? value ? "Ja" : "Nein" : value === undefined || value === "" ? "Nicht angegeben" : values[String(value)] ?? String(value)];
  });
}
const DAY = 86_400_000;
const isoOf = (d: Date) => d.toISOString().slice(0, 10);

/** Hinweise zum unbekannten Ausweis und zum Ablaufdatum eines vorhandenen Ausweises (Präsentation, ohne Einfluss auf die Rechtsfolge). */
export function applyPermitDetails(input: CheckInput, result: PresentedResult): PresentedResult {
  if (input.nationality === "CH") return result;
  const out: PresentedResult = { ...result, hints: [...result.hints], deadlines: [...result.deadlines] };
  if (input.permitUnknown && input.permit === "keine") {
    out.hints.unshift({ tone: "warn", title: "Ausweis unbekannt", text: "Das Ergebnis geht von einer Person ohne Schweizer Ausweis aus. Lassen Sie sich vor Arbeitsbeginn den Ausweis zeigen und prüfen Sie erneut, falls einer vorhanden ist.", refs: [{ label: "Art. 91 Abs. 1 AIG" }] });
  }
  if (input.permit !== "keine" && input.permitValidUntil && /^\d{4}-\d{2}-\d{2}$/.test(input.permitValidUntil)) {
    const today = parseISO(input.today ?? isoOf(new Date()));
    const until = parseISO(input.permitValidUntil);
    const renew = new Date(until.getTime() - 14 * DAY);
    const add = (label: string, d: Date, basis: string): Deadline => ({ label, date: fmt(d), iso: isoOf(d), basis, overdue: d < today });
    out.deadlines.push(add("Verlängerung des Ausweises beantragen (spätestens 2 Wochen vor Ablauf)", renew, "Kantonale Verfallsanzeige"), add("Ausweis läuft ab", until, "Ablaufdatum gemäss Ausweis"));
    out.deadlines.sort((a, b) => a.iso.localeCompare(b.iso));
    const start = parseISO(input.startDate);
    const end = input.unbefristet || !input.endDate ? null : parseISO(input.endDate);
    if (until < start) {
      out.hints.unshift({ tone: "warn", title: "Ausweis bei Arbeitsbeginn abgelaufen", text: `Der Ausweis läuft am ${fmt(until)} ab, also vor dem Arbeitsbeginn. Ohne gültige Bewilligung oder ein hängiges Verlängerungsgesuch darf die Person nicht beschäftigt werden.`, refs: [{ label: "Art. 91 Abs. 1 AIG" }] });
    } else if (!end || until < end) {
      out.hints.unshift({ tone: "warn", title: "Ausweis läuft während der Anstellung ab", text: `Der Ausweis läuft am ${fmt(until)} ab. Die Verlängerung muss rechtzeitig beantragt werden; prüfen Sie danach den neuen Ausweis (Sorgfaltspflicht).`, refs: [{ label: "Art. 91 Abs. 1 AIG" }] });
    }
  }
  return out;
}

export interface DurationScenario { key: string; label: string; result: PresentedResult; current: boolean }

/** «Was wäre wenn»: gleiche Angaben, nur mit anderer Dauer der Anstellung. */
export function durationScenarios(input: CheckInput): DurationScenario[] {
  if (input.nationality === "CH" || input.permit !== "keine" || input.mode !== "anstellung" || !/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) return [];
  const start = parseISO(input.startDate);
  const plus = (days: number) => isoOf(new Date(start.getTime() + days * DAY));
  const variants: { key: string; label: string; patch: Partial<CheckInput> }[] = [
    { key: "kurz", label: "bis 3 Monate", patch: { unbefristet: false, endDate: plus(59) } },
    { key: "mittel", label: "3 bis 12 Monate", patch: { unbefristet: false, endDate: plus(181) } },
    { key: "lang", label: "über 12 Monate oder unbefristet", patch: { unbefristet: true, endDate: "" } },
  ];
  const days = input.unbefristet || !input.endDate ? Infinity : (parseISO(input.endDate).getTime() - start.getTime()) / DAY + 1;
  const currentKey = days <= 90 ? "kurz" : days <= 365 ? "mittel" : "lang";
  const scenarios = variants.map((v) => ({ key: v.key, label: v.label, result: evaluateCheck({ ...input, ...v.patch }), current: v.key === currentKey }));
  const distinct = new Set(scenarios.map((s) => `${s.result.status}|${s.result.headline}|${s.result.permitLabel}`));
  return distinct.size > 1 ? scenarios : [];
}

const minusWorkdays = (d: Date, n: number) => {
  const out = new Date(d.getTime());
  let left = n;
  while (left > 0) { out.setUTCDate(out.getUTCDate() - 1); const wd = out.getUTCDay(); if (wd !== 0 && wd !== 6) left--; }
  return out;
};

/** Praxisnahe Ergänzungen aus dem Feedback: Aufgaben, Hinweise, Prüfpfad und Richtwerte. Die Rechtsfolge (Status, Überschrift) bleibt unverändert. */
export function applyPracticeDetails(input: CheckInput, result: PresentedResult): PresentedResult {
  if (input.nationality === "CH" || result.needsClarification) return result;
  const out: PresentedResult = { ...result, hints: [...result.hints], deadlines: [...result.deadlines], tasks: [...result.tasks], path: [...result.path] };
  const today = parseISO(input.today ?? isoOf(new Date()));
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(input.startDate);
  const start = valid ? parseISO(input.startDate) : null;
  const addTask = (id: string, who: "Arbeitgeber" | "Arbeitnehmer:in", text: string) => { if (!out.tasks.some((t) => t.text === text)) out.tasks.push({ id, who, text }); };
  const mkDeadline = (label: string, d: Date, basis: string, indicative: boolean): Deadline => ({ label, date: fmt(d), iso: isoOf(d), basis, overdue: d < today, indicative });

  // Stellenmeldepflicht: RAV-Meldung und Sperrfrist vor dem Stellenantritt.
  if (input.mode === "anstellung" && input.vacancyListed === "ja" && result.status !== "unzulaessig") {
    const first = out.tasks.findIndex((t) => t.text.startsWith("Sorgfaltspflicht"));
    out.tasks.splice(first + 1, 0, { id: "rav-melden", who: "Arbeitgeber", text: RAV_TASK_REPORT }, { id: "rav-sperrfrist", who: "Arbeitgeber", text: RAV_TASK_WAIT });
    if (start) out.deadlines.push(mkDeadline("Stelle dem RAV melden (spätester Richtwert, vor jeder Ausschreibung)", minusWorkdays(start, 10), "Art. 21a AIG; Art. 53b AVV", true));
  }

  // Reglementierte Berufe.
  const regulatedSector = input.sector === "pflege" || input.sector === "bildung";
  if (input.regulated === "ja" || (input.regulated !== "nein" && regulatedSector)) {
    if (!out.hints.some((h) => h.title === "Reglementierter Beruf")) out.hints.push({ tone: "warn", title: "Reglementierter Beruf", text: REGULATED_TEXT });
    else out.hints = out.hints.map((h) => (h.title === "Reglementierter Beruf" ? { ...h, tone: "warn" } : h));
    addTask("reglementiert", "Arbeitgeber", REGULATED_TASK);
  }

  // Grenzgänger:innen: Homeoffice und Krankenversicherung.
  if (input.residence === "ausland" && input.mode === "anstellung") {
    out.hints = out.hints.map((h) => (h.title === "Sozialversicherung" ? { ...h, text: SOCIAL_SECURITY_TELEWORK } : h));
    const residenceCountry = input.residenceCountry || input.country;
    if (["DE", "FR", "IT", "AT"].includes(residenceCountry)) addTask("kv-option", "Arbeitnehmer:in", HEALTH_OPTION_TASK);
    if (input.nationality === "EU" && /Grenzgänger/.test(result.headline) && !out.path.some((p) => p.question === "Dauer") && start) {
      const days = input.unbefristet || !input.endDate ? null : Math.round((parseISO(input.endDate).getTime() - start.getTime()) / DAY) + 1;
      out.path.push({ question: "Dauer", answer: days === null ? "unbefristet" : `${days} Kalendertage`, consequence: "Bei mehr als drei Monaten ist eine Grenzgängerbewilligung nötig; bis drei Monate genügt die Online-Meldung.", laienText: "Wer länger als drei Monate als Grenzgänger:in arbeitet, braucht den Ausweis G. Bei kürzeren Einsätzen genügt eine Meldung.", refs: [{ label: "Art. 7 Anhang I FZA" }, { label: "Art. 9 Abs. 1bis VFP" }] });
    }
  }

  // Vereinigtes Königreich: erworbene Rechte.
  if (input.nationality === "UK") out.hints.push({ tone: "info", title: "Erworbene Rechte (vor 2021)", text: `${UK_ACQUIRED_RIGHTS_TEXT} Wählen Sie in diesem Fall beim Ausweis «Erworbene Rechte (vor 2021)».` });

  // Schutzstatus S: Begründung der Meldepflicht im Prüfpfad.
  if (result.headline === "Meldepflicht (Schutzstatus S)" && !out.path.some((p) => p.question === "Meldepflicht")) {
    out.path.push({ question: "Meldepflicht", answer: "Meldung vor Stellenantritt", consequence: "Die Erwerbstätigkeit ist meldepflichtig, eine Bewilligung ist nicht nötig. Die Behörde prüft die Lohn- und Arbeitsbedingungen.", laienText: "Der Arbeitgeber meldet die Stelle vor Arbeitsbeginn bei der Behörde; danach darf die Person arbeiten.", refs: [{ label: "Art. 75 AsylG" }, { label: "Art. 53 VZAE" }] });
  }

  // Studierende: Formulierung.
  if (result.headline === "Nebenerwerb so nicht zulässig") out.permitLabel = "In dieser Form nicht bewilligungsfähig";

  // Meldeverfahren über den Jahreswechsel: Tage pro Kalenderjahr.
  if (result.headline === "Meldepflicht (Meldeverfahren)" && start && !input.unbefristet && input.endDate) {
    const end = parseISO(input.endDate);
    if (end.getUTCFullYear() !== start.getUTCFullYear()) {
      const yearEnd = Date.UTC(start.getUTCFullYear(), 11, 31);
      const first = Math.round((yearEnd - start.getTime()) / DAY) + 1;
      const second = Math.round((end.getTime() - yearEnd) / DAY);
      out.durationInfo = `${out.durationInfo} · davon ${start.getUTCFullYear()}: ${first} Tage, ${end.getUTCFullYear()}: ${second} Tage (Grenze je Kalenderjahr: 3 Monate bzw. 90 Tage)`;
    }
  }

  // Entsendung: Zählweise der Arbeitstage offenlegen.
  if (input.mode === "entsendung") out.hints.push({ tone: "info", title: "Zählung der Arbeitstage", text: HOLIDAY_NOTE });

  // Empfohlene Fristen: knappe gesetzliche Fristen (bis 7 Tage vor Beginn) erhalten einen Richtwert 4 Wochen vorher.
  if (start) {
    for (const d of out.deadlines.filter((x) => !x.indicative)) {
      const gap = (start.getTime() - parseISO(d.iso).getTime()) / DAY;
      const recommended = new Date(start.getTime() - 28 * DAY);
      if (gap >= 0 && gap <= 7 && recommended >= today && !out.deadlines.some((x) => x.label === `Empfohlen: ${d.label}`)) {
        out.deadlines.push(mkDeadline(`Empfohlen: ${d.label}`, recommended, `${d.basis} · Richtwert`, true));
      }
    }
  }
  out.deadlines.sort((a, b) => a.iso.localeCompare(b.iso));
  out.kurzGesagt = plainSummary(input, out);
  return out;
}

/** «Kurz gesagt» in Alltagssprache: ob und ab wann die Person arbeiten darf. */
export function plainSummary(input: CheckInput, r: PresentedResult): string {
  if (r.needsClarification) return r.kurzGesagt;
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(input.startDate);
  const ab = valid ? ` ab dem ${fmt(parseISO(input.startDate))}` : "";
  const legal = r.deadlines.find((d) => !d.indicative);
  const first = r.deadlines[0];
  if (r.kurzGesagt.includes("höchstens acht Tage")) return r.kurzGesagt;
  switch (r.status) {
    case "frei":
      return `Kurz gesagt: Die Person darf${ab} arbeiten. Es braucht keine Meldung und keine Bewilligung.`;
    case "meldung": {
      const what = input.mode === "entsendung" ? "der Einsatz online gemeldet ist" : input.permit === "S" || input.permit === "F" || input.permit === "B_FL" ? "der Arbeitgeber die Arbeit gemeldet hat" : "der Arbeitgeber den Stellenantritt online gemeldet hat";
      return `Kurz gesagt: Die Person darf${ab} arbeiten, sobald ${what}${legal ? ` – spätestens am ${legal.date}` : ""}. Eine Bewilligung braucht es nicht.`;
    }
    case "bewilligung":
      if (r.declaratory) return `Kurz gesagt: Die Person darf${ab} arbeiten. Sie hat Anspruch auf den Ausweis; vor Arbeitsbeginn muss sie angemeldet bzw. das Gesuch eingereicht sein${legal ? ` (spätestens am ${legal.date})` : ""}. Den Entscheid muss sie nicht abwarten.`;
      return `Kurz gesagt: Die Person darf erst arbeiten, wenn die Bewilligung erteilt ist.${first ? ` Reichen Sie das Gesuch bis am ${first.date} ein; das Verfahren dauert oft mehrere Wochen.` : " Reichen Sie das Gesuch frühzeitig ein."}`;
    case "unzulaessig":
      return r.kurzGesagt.startsWith("Kurz gesagt:") ? r.kurzGesagt : `Kurz gesagt: ${r.kurzGesagt}`;
  }
  return r.kurzGesagt;
}

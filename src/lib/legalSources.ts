import { FEDLEX as ENGINE_FEDLEX } from "./permitEngine";

export const LEGAL_AS_OF = "1. Januar 2027";
export const STELLENMELDEPFLICHT_JAHR = 2027;
export const FEDLEX: Record<string, string> = {
  ...ENGINE_FEDLEX,
  VFP: "https://www.fedlex.admin.ch/eli/cc/2002/261/de",
  EntsG: "https://www.fedlex.admin.ch/eli/cc/2003/231/de",
  EntsV: "https://www.fedlex.admin.ch/eli/cc/2003/232/de",
  AVG: "https://www.fedlex.admin.ch/eli/cc/1991/392_392_392/de",
  AVV: "https://www.fedlex.admin.ch/eli/cc/1991/408_408_408/de",
  DSG: "https://www.fedlex.admin.ch/eli/cc/2022/491/de",
};
export const LEGAL_SOURCES = [
  { abbr: "FZA", title: "Abkommen zwischen der Schweizerischen Eidgenossenschaft einerseits und der Europäischen Gemeinschaft und ihren Mitgliedstaaten andererseits über die Freizügigkeit", sr: "0.142.112.681" },
  { abbr: "AIG", title: "Bundesgesetz über die Ausländerinnen und Ausländer und über die Integration", sr: "142.20" },
  { abbr: "VZAE", title: "Verordnung über Zulassung, Aufenthalt und Erwerbstätigkeit", sr: "142.201" },
  { abbr: "VFP", title: "Verordnung über den freien Personenverkehr zwischen der Schweiz und der Europäischen Union und deren Mitgliedstaaten, zwischen der Schweiz und dem Vereinigten Königreich sowie unter den Mitgliedstaaten der Europäischen Freihandelsassoziation", sr: "142.203" },
  { abbr: "AsylG", title: "Asylgesetz", sr: "142.31" },
  { abbr: "EntsG", title: "Bundesgesetz über die flankierenden Massnahmen bei entsandten Arbeitnehmerinnen und Arbeitnehmern und über die Kontrolle der in Normalarbeitsverträgen vorgesehenen Mindestlöhne", sr: "823.20" },
  { abbr: "EntsV", title: "Verordnung über die in die Schweiz entsandten Arbeitnehmerinnen und Arbeitnehmer", sr: "823.201" },
  { abbr: "AVG", title: "Bundesgesetz über die Arbeitsvermittlung und den Personalverleih", sr: "823.11" },
  { abbr: "AVV", title: "Verordnung über die Arbeitsvermittlung und den Personalverleih", sr: "823.111" },
  { abbr: "DBG", title: "Bundesgesetz über die direkte Bundessteuer", sr: "642.11" },
  { abbr: "DSG", title: "Bundesgesetz über den Datenschutz", sr: "235.1" },
].map(source => ({ ...source, url: FEDLEX[source.abbr] ?? "" }));

export function articleUrl(label: string): string | undefined {
  const law = label.match(/\b(FZA|AIG|VZAE|VFP|AsylG|EntsG|EntsV|AVG|AVV|DBG|DSG)\b/)?.[1];
  const art = label.match(/Art\.\s*(\d+)\s*([a-z]+)?\b/);
  if (!law || !FEDLEX[law]) return undefined;
  return FEDLEX[law] + (art ? `#art_${art[1]}${art[2] ? `_${art[2]}` : ""}` : "");
}

export const CROATIA_TEXT = "Für kroatische Staatsangehörige gilt die volle Personenfreizügigkeit. Die Übergangsregelung des Kroatien-Protokolls zum FZA ist am 31. Dezember 2026 abgelaufen; Kontingente können nicht mehr eingeführt werden. Es gelten dieselben Regeln wie für die übrigen EU/EFTA-Staaten.";
export const QUOTA_TEXT = "Die Bewilligung wird an die Höchstzahlen nach Anhang 1–4 VZAE angerechnet. Die Zahlen legt der Bundesrat jährlich fest.";
export const STATUS_S_FUTURE = "Der Bundesrat hat entschieden, den Schutzstatus S nicht vor dem 4. März 2028 aufzuheben. Aktuellen Stand beim SEM prüfen.";
export const EU_PERMIT_KURZ_TEXT = "Die Person hat Anspruch auf den Ausweis. Sie muss angemeldet werden, darf die Stelle aber nach der Anmeldung antreten.";
export const DRITT_ANSTELLUNG_LAIEN_TEXT = "Wer nicht aus der EU/EFTA kommt, braucht für eine Anstellung in der Schweiz eine Bewilligung der Behörde, auch für kurze Einsätze.";
export const DRITT_B_VALIDITY_TEXT = "Befristet, in der Regel zunächst für ein Jahr; Verlängerung möglich (Art. 33 Abs. 3 AIG)";
export const ANSTELLUNG_MELDUNG_SANCTIONS = "Wer die Meldepflicht verletzt, wird mit Busse bestraft.";
export const CROSS_BORDER_TAX_TEXT: Record<string, string> = {
  FR: "Je nach Arbeitskanton gilt das Grenzgängerabkommen von 1983 (Besteuerung in Frankreich) oder die Quellensteuer in der Schweiz. Im Kanton Zürich wird die Quellensteuer erhoben.",
  IT: "Es gilt das Grenzgängerabkommen Schweiz–Italien; die Regeln unterscheiden zwischen neuen und bisherigen Grenzgänger:innen. Kantonale Steuerverwaltung prüfen.",
};
export const STAFFING_FOREIGN_TEXT = "Der Personalverleih aus dem Ausland in die Schweiz ist nicht erlaubt. Verleiher brauchen einen Sitz und eine Betriebsbewilligung in der Schweiz.";
export const STAFFING_DRITT_REASON = "Der Einsatz von Drittstaatsangehörigen über einen Personalverleiher ist nur eingeschränkt möglich und hängt vom Einzelfall ab.";
export const STAFFING_EU_HINT = "Der Verleiher braucht eine Betriebsbewilligung (Art. 12 AVG). Er ist Arbeitgeber und übernimmt die Meldung bzw. das Bewilligungsgesuch.";
export const SECTOR_HINTS: Record<string, { title: string; text: string; refs: { label: string }[] }> = {
  pflege: { title: "Reglementierter Beruf", text: "Gesundheitsberufe sind reglementiert. Ausländische Diplome müssen anerkannt sein, in der Pflege durch das Schweizerische Rote Kreuz (SRK), bei universitären Medizinalberufen durch die MEBEKO. Kurze Einsätze von EU/EFTA-Dienstleistungserbringenden sind vorgängig zu melden (BGMD).", refs: [] },
  bildung: { title: "Reglementierter Beruf", text: "Lehrberufe sind reglementiert. Ausländische Lehrdiplome müssen in der Regel von der EDK anerkannt sein.", refs: [] },
  landwirtschaft: { title: "Landwirtschaft", text: "Für Arbeitskräfte in der Landwirtschaft gelten kantonale Normalarbeitsverträge mit Mindestlöhnen und Arbeitszeiten. Diese sind bei Lohn- und Arbeitsbedingungen zu berücksichtigen (Art. 22 AIG).", refs: [{ label: "Art. 22 AIG" }] },
  personalverleih: { title: "Personalverleih", text: "Verleiher brauchen eine Betriebsbewilligung und müssen den GAV Personalverleih einhalten (Art. 12 und 20 AVG).", refs: [{ label: "Art. 12 AVG" }, { label: "Art. 20 AVG" }] },
};
export const CROSS_BORDER_TAX_OTHER = "Quellensteuer nach Art. 91 DBG; Regeln des Doppelbesteuerungsabkommens prüfen.";
export const CHANGELOG = [
  { date: "02.12.2026", change: "Quellenführung und Rechtsstand eingeführt", rule: "Alle Rechtsquellen und Prüfprotokolle" },
  { date: "02.12.2026", change: "Volle Personenfreizügigkeit für Kroatien erläutert", rule: "Kroatien / EU-EFTA" },
  { date: "02.12.2026", change: "Schutzstatus S: Herbst 2025 und Hinweis zum Wegfall ergänzt", rule: "Erwerbstätigkeit mit Schutzstatus S" },
  { date: "02.12.2026", change: "Stellenmeldepflicht auf 2027 und SECO-Check-Up verwiesen", rule: "Art. 21a AIG / Art. 53a ff. AVV" },
  { date: "02.12.2026", change: "Höchstzahlen ohne feste Zahlen mit jährlicher Festlegung erläutert", rule: "Anhang 1–4 VZAE; bestehende Ausnahmen unverändert" },
  { date: "15.12.2026", change: "Kurz gesagt für EU/EFTA-Ausweise B, L und G neu gefasst", rule: "Ergebnis EU/EFTA-Anstellung (Ausweis B/L/G EU/EFTA)" },
  { date: "15.12.2026", change: "Schutzstatus S: Datum auf 1. Dezember 2025 und Entscheid des Bundesrats zur Aufhebung", rule: "Erwerbstätigkeit mit Schutzstatus S" },
  { date: "15.12.2026", change: "Erklärung «Was heisst das?» für Anstellungen von Drittstaatsangehörigen präzisiert", rule: "Drittstaat / Stellenantritt" },
  { date: "15.12.2026", change: "Ausweis B Drittstaat: Gültigkeit befristet, Verlängerung möglich", rule: "Art. 33 Abs. 3 AIG" },
  { date: "15.12.2026", change: "Sanktionen im Meldeverfahren von Entsendung getrennt", rule: "Art. 32a VFP; Art. 120 AIG; Art. 9 EntsG" },
  { date: "15.12.2026", change: "Quellensteuer bei Grenzgänger:innen nach Wohnsitzstaat", rule: "Art. 83 und 91 DBG" },
  { date: "15.12.2026", change: "Ergebnis «Individuelle Abklärung nötig» und Plausibilitätsprüfung der Daten", rule: "Alle Fälle" },
  { date: "15.12.2026", change: "Personalverleih: Verleih aus dem Ausland nicht zulässig, Drittstaat zur Abklärung", rule: "Art. 12 AVG" },
  { date: "15.12.2026", change: "Rechtsgrundlagen im Prüfpfad direkt sichtbar", rule: "Alle Ergebnisse" }
];
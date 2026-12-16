import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { PresentedResult } from "./checkFlow";
import type { CheckInput } from "./permitEngine";
import { HEALTH_OPTION_TASK } from "./legalSources";

/** Englische Fassungen der Aufgaben für Arbeitnehmende (deutscher Text bleibt massgebend). */
const TASK_EN: Record<string, string> = {
  [HEALTH_OPTION_TASK]: "Clarify your health insurance option: cross-border commuters from Germany, France, Italy and Austria can choose to be insured in Switzerland or in their country of residence (usually within 3 months of starting work).",
  "Wöchentliche Rückkehr an den ausländischen Wohnort sicherstellen und dokumentieren.": "Make sure you return to your place of residence abroad at least once a week, and keep proof of it.",
  "Anmeldung bei der Wohngemeinde mit Pass/ID, Arbeitsvertrag und Passfoto.": "Register with your municipality of residence. Bring your passport or ID card, your employment contract and a passport photo.",
  "Erwerbstätigkeit erst nach Erteilung der Bewilligung aufnehmen.": "Do not start working until the permit has been granted.",
  "Nach Zustimmung des SEM: Visum D bzw. Zusicherung der Bewilligung abwarten, dann einreisen.": "After approval by the State Secretariat for Migration (SEM), wait for your D visa or the assurance of the permit before entering Switzerland.",
  "Innert 14 Tagen nach Einreise bei der Wohngemeinde anmelden.": "Register with your municipality of residence within 14 days of arrival.",
  "Visumpflicht für die Einreise abklären.": "Check whether you need a visa to enter Switzerland.",
  "Einsatz erst nach Erteilung der Bewilligung beginnen; Visumpflicht abklären.": "Do not start the assignment until the permit has been granted. Check whether you need a visa.",
  "Neuen Arbeitsvertrag bei der Wohngemeinde einreichen und Umwandlung in Ausweis B beantragen.": "Submit your new employment contract to your municipality and apply to convert your permit into a B permit.",
  "Innert 14 Tagen nach Zuzug bei der Wohngemeinde anmelden.": "Register with your new municipality within 14 days of moving.",
  "Gesuch um Kantonswechsel bei der Migrationsbehörde des neuen Kantons vor dem Umzug einreichen.": "Apply to the migration office of the new canton for a change of canton before you move.",
};

const STATUS_EN: Record<string, string> = {
  frei: "No immigration formalities required",
  meldung: "Notification required (no permit)",
  bewilligung: "Permit required",
  unzulaessig: "Not permitted as planned",
};
const STATUS_DE: Record<string, string> = { frei: "Keine Formalität", meldung: "Meldepflicht", bewilligung: "Bewilligungspflicht", unzulaessig: "Nicht zulässig" };

const printable = (t: string) => t.replace(/→/g, "->").replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/–/g, "-").replace(/ /g, " ");

export interface EmployeeSheetRow { de: string; en: string }

/** Aufgaben für Mitarbeitende, zweisprachig (auch ohne PDF nutzbar, z. B. für Tests oder «Text kopieren»). */
export function employeeRows(input: CheckInput, result: PresentedResult): EmployeeSheetRow[] {
  const rows: EmployeeSheetRow[] = result.tasks
    .filter((t) => t.who === "Arbeitnehmer:in")
    .map((t) => ({ de: t.text, en: TASK_EN[t.text] ?? "(See German text.)" }));
  rows.unshift({ de: "Pass oder Identitätskarte und – falls vorhanden – den Schweizer Ausländerausweis dem Arbeitgeber vor Arbeitsbeginn zeigen.", en: "Show your passport or ID card and, if you have one, your Swiss residence permit to your employer before you start work." });
  if (input.residence === "schweiz" && input.mode === "anstellung" && input.nationality !== "CH") {
    rows.push({ de: "Krankenversicherung innert 3 Monaten nach Zuzug in der Schweiz abschliessen.", en: "Take out Swiss health insurance within 3 months of moving to Switzerland." });
  }
  return rows;
}

export function employeeText(input: CheckInput, result: PresentedResult): string {
  const status = result.needsClarification ? "Individuelle Abklärung / Individual clarification needed" : `${STATUS_DE[result.status]} / ${STATUS_EN[result.status]}`;
  const lines = ["Informationen für Mitarbeitende / Information for employees", "", `Ergebnis / Result: ${status}`, `${result.permitLabel}`, "", "Ihre Aufgaben / Your tasks:"];
  employeeRows(input, result).forEach((r) => lines.push(`- ${r.de}`, `  ${r.en}`));
  if (result.deadlines.length) {
    lines.push("", "Fristen / Deadlines:");
    result.deadlines.forEach((d) => lines.push(`- ${d.date}: ${d.label}`));
  }
  lines.push("", "Bei Fragen wenden Sie sich an Ihren Arbeitgeber. / If you have questions, please contact your employer.");
  return lines.join("\n");
}

export function buildEmployeeSheet(input: CheckInput, result: PresentedResult, caseTitle = ""): Blob {
  const doc = new jsPDF({ format: "a4", unit: "mm" });
  let y = 22;
  doc.setFont("helvetica", "bold"); doc.setFontSize(16);
  doc.text("Informationen für Mitarbeitende", 16, y); y += 7;
  doc.setFont("helvetica", "normal"); doc.setFontSize(12); doc.setTextColor(90);
  doc.text("Information for employees", 16, y); y += 6;
  if (caseTitle.trim()) { doc.setFontSize(10); doc.text(printable(caseTitle.trim()), 16, y); y += 5; }
  doc.setTextColor(0); y += 4;

  const status = result.needsClarification ? ["Individuelle Abklärung", "Individual clarification needed"] : [STATUS_DE[result.status], STATUS_EN[result.status]];
  autoTable(doc, {
    startY: y, theme: "plain", margin: { left: 16, right: 16 },
    styles: { font: "helvetica", fontSize: 10, cellPadding: 3 },
    body: [[`${status[0]}\n${printable(result.permitLabel)}`, `${status[1]}`]],
    columnStyles: { 0: { fontStyle: "bold" } },
    tableLineColor: 200, tableLineWidth: 0.3,
  });
  y = ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 8;

  doc.setFont("helvetica", "bold"); doc.setFontSize(12);
  doc.text("Ihre Aufgaben / Your tasks", 16, y); y += 3;
  autoTable(doc, {
    startY: y, theme: "striped", margin: { left: 16, right: 16 },
    head: [["", "Deutsch", "English"]],
    body: employeeRows(input, result).map((r) => ["", printable(r.de), printable(r.en)]),
    styles: { font: "helvetica", fontSize: 9, cellPadding: 2.5, valign: "top" },
    headStyles: { fillColor: [220, 38, 38] },
    columnStyles: { 0: { cellWidth: 8 } },
    didDrawCell: (data) => { if (data.section === "body" && data.column.index === 0) doc.rect(data.cell.x + 2.5, data.cell.y + 3, 3, 3); },
  });
  y = ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 8;

  if (result.deadlines.length) {
    doc.setFont("helvetica", "bold"); doc.setFontSize(12);
    doc.text("Fristen / Deadlines", 16, y); y += 3;
    autoTable(doc, {
      startY: y, theme: "plain", margin: { left: 16, right: 16 },
      body: result.deadlines.map((d) => [d.date, printable(d.label)]),
      styles: { font: "helvetica", fontSize: 9, cellPadding: 2 }, columnStyles: { 0: { cellWidth: 28, fontStyle: "bold" } },
    });
    y = ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 8;
  }

  doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(110);
  const note = doc.splitTextToSize("Bei Fragen wenden Sie sich an Ihren Arbeitgeber. Massgebend ist der deutsche Text; dieses Blatt ist keine behördliche Auskunft. / If you have questions, please contact your employer. The German text prevails; this sheet is not an official statement by the authorities.", 178);
  doc.text(note, 16, Math.min(Math.max(y, 250), 280));
  return doc.output("blob");
}

export function employeeFilename(caseTitle: string) {
  const safe = caseTitle.trim().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 60);
  return `Checkliste_Mitarbeitende${safe ? "_" + safe : ""}.pdf`;
}

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { inputRows, type PresentedResult } from "./checkFlow";
import type { CheckInput } from "./permitEngine";
import { LEGAL_AS_OF } from "./legalSources";

export const PROTOCOL_DISCLAIMER = "Dieses Protokoll dokumentiert die Abklärung des Arbeitgebers im Sinne der Sorgfaltspflicht nach Art. 91 AIG. Es ersetzt keine Rechtsberatung und keine behördliche Auskunft. Kantonale Praxis vorbehalten.";
export interface ProtocolMetadata { id: string; checkedAt: string; legalAsOf: string }
export function protocolMetadata(checkedAt = new Date().toISOString()): ProtocolMetadata {
  const bytes = crypto.getRandomValues(new Uint8Array(3));
  return { id: `PC-${new Date(checkedAt).getFullYear()}-${Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("").toUpperCase()}`, checkedAt, legalAsOf: LEGAL_AS_OF };
}
export function protocolFilename(title: string, metadata: ProtocolMetadata) {
  const safe = (title.trim() || metadata.id).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 100) || metadata.id;
  return `Pruefprotokoll_${safe}_${metadata.checkedAt.slice(0, 10)}.pdf`;
}
const printable = (text: string) => text.replace(/→/g, "Folge:").replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/\u202f/g, " ");

export function buildProtocol(input: CheckInput, result: PresentedResult, done: Record<string, boolean>, metadata: ProtocolMetadata, reviewedBy: string, title: string): Blob {
  const doc = new jsPDF({ format: "a4", unit: "mm" });
  let y = 30;
  function table(heading: string, rows: string[][], headers: string[] = ["Angabe", "Inhalt"], checklist = false) {
    const first = rows[0] ?? [];
    const firstRowLines = Math.max(...first.map((cell, index) => doc.splitTextToSize(printable(cell), index === 0 ? 54 : 112).length), 1);
    if (y + 20 + firstRowLines * 4 > 262) { doc.addPage(); y = 30; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(12);
    doc.text(heading, 16, y); y += 5;
    autoTable(doc, { startY: y, head: [headers], body: rows.map(row => row.map(printable)), theme: "plain", margin: { top: 30, bottom: 35, left: 16, right: 16 }, styles: { font: "helvetica", fontSize: 9, cellPadding: 2.5, overflow: "linebreak" }, headStyles: { fontStyle: "bold" }, columnStyles: { 0: { cellWidth: checklist ? 10 : 60 } }, rowPageBreak: "avoid", didParseCell: data => { if (checklist && data.column.index === 0) data.cell.text = []; }, didDrawCell: data => {
      if (checklist && data.section === "body" && data.column.index === 0) {
        doc.rect(data.cell.x + 2, data.cell.y + 3, 3, 3);
        if (data.cell.raw === "x") { doc.setFontSize(9); doc.text("x", data.cell.x + 2.7, data.cell.y + 5.6); }
      }
    } });
    const final = doc as jsPDF & { lastAutoTable?: { finalY: number } };
    y = (final.lastAutoTable?.finalY ?? y + 10) + 10;
  }
  doc.setFont("helvetica", "bold"); doc.setFontSize(17);
  doc.text("Prüfprotokoll", 16, y); y += 7;
  doc.setFontSize(13); doc.text("Bewilligungs- und Meldepflicht", 16, y); y += 10;
  table("Protokollangaben", [["Protokoll-ID", metadata.id], ["Datum und Uhrzeit der Prüfung", new Date(metadata.checkedAt).toLocaleString("de-CH")], ["Rechtsstand", metadata.legalAsOf], ["Geprüft von", reviewedBy.trim() || "Nicht angegeben"], ["Fallbezeichnung", title.trim() || metadata.id]]);
  table("Sachverhalt – erfasste Eingaben", inputRows(input));
  table("Ergebnis", [["Status", result.needsClarification ? "Individuelle Abklärung nötig" : ({ frei: "Keine Formalität", meldung: "Meldepflicht", bewilligung: "Bewilligungspflicht", unzulaessig: "Nicht zulässig" })[result.status]], ["Headline", result.headline], ["Bewilligungsart", result.permitLabel], ["Zeitraum", result.durationInfo], ["Zusammenfassung", result.summary], ["Rechtsgrundlagen", result.refs.map(r => r.label).join("; ")]]);
  table("Prüfpfad", result.path.map((p, i) => [`${i + 1}. ${p.question}`, `Antwort: ${p.answer}\n${p.laienText}\nFolge: ${p.consequence}\nRechtsgrundlage: ${p.refs?.map(r => r.label).join("; ") || "Keine eigene Artikelangabe"}`]));
  if (result.ampel) {
    table("Zulassungsvoraussetzungen", result.ampel.map(a => [a.label, `${a.tone}: ${a.text}\n${a.refs.map(r => r.label).join("; ")}`]));
    table("Behördliche Entscheidung", [
      ["Keine Erfolgsprognose", "Auf eine Bewilligung besteht kein Anspruch; die Behörde entscheidet nach Ermessen (Art. 96 AIG)."],
      ...(result.ampelNotes ?? []).map(note => ["Zusätzlicher Hinweis", note]),
    ]);
  }
  table("Fristen", result.deadlines.length ? result.deadlines.map(d => [d.label, `${d.date}${d.indicative ? " (Richtwert)" : ""}\n${d.basis}`]) : [["Fristen", "Keine migrationsrechtlichen Fristen."]]);
  for (const who of ["Arbeitgeber", "Arbeitnehmer:in", "Entsendebetrieb"] as const) {
    const tasks = result.tasks.filter(t => t.who === who);
    if (tasks.length) table(`Checkliste ${who}`, tasks.map(t => [done[t.id] ? "x" : "", t.text]), ["", "Aufgabe"], true);
    else if (who !== "Entsendebetrieb") table(`Checkliste ${who}`, [["", "Keine gesonderten Aufgaben in diesem Prüfresultat."]], ["", "Aufgabe"], true);
  }
  table("Sanktionen bei Verstössen", [["Folgen", result.sanctions || "Keine gesonderten Sanktionen im Prüfresultat."], ["Rechtsgrundlagen", result.sanctionRefs.map(r => r.label).join("; ") || "Keine gesonderte Artikelangabe"]]);
  if (result.hints.length) table("Weitere Hinweise", result.hints.map(h => [h.title, `${h.text}\n${h.refs?.map(r => r.label).join("; ") ?? ""}`]));
  const count = doc.getNumberOfPages();
  for (let page = 1; page <= count; page++) {
    doc.setPage(page); doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text("Melde- und Bewilligungscheck", 16, 15);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.text(metadata.id, 194, 15, { align: "right" });
    doc.line(16, 20, 194, 20); doc.line(16, 265, 194, 265);
    doc.setFontSize(8); doc.text(doc.splitTextToSize(PROTOCOL_DISCLAIMER, 178), 16, 271);
    doc.text(`Seite ${page} von ${count}`, 194, 289, { align: "right" });
  }
  return doc.output("blob");
}

export async function deliverFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; }
    catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename;
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
import type { Deadline } from "./permitEngine";

const pad = (n: number) => String(n).padStart(2, "0");
const escape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Faltet Zeilen nach RFC 5545 auf höchstens 75 Zeichen. */
function fold(line: string): string {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 74) { out.push(rest.slice(0, 74)); rest = " " + rest.slice(74); }
  out.push(rest);
  return out.join("\r\n");
}

function dateValue(iso: string) { return iso.replace(/-/g, ""); }
function nextDay(iso: string) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
}

/** Erstellt eine iCalendar-Datei mit Ganztagesterminen und einer Erinnerung 3 Tage vorher. */
export function buildIcs(deadlines: Deadline[], caseTitle = ""): string {
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Melde- und Bewilligungscheck//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  deadlines.forEach((d, k) => {
    const summary = caseTitle ? `${d.label} – ${caseTitle}` : d.label;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${dateValue(d.iso)}-${k}-${Math.random().toString(36).slice(2, 10)}@melde-bewilligungscheck`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dateValue(d.iso)}`,
      `DTEND;VALUE=DATE:${nextDay(d.iso)}`,
      fold(`SUMMARY:${escape(summary)}`),
      fold(`DESCRIPTION:${escape(`Rechtsgrundlage: ${d.basis}${d.indicative ? " (Richtwert)" : ""}. Erstellt mit dem Melde- und Bewilligungscheck; keine Rechtsberatung.`)}`),
      "BEGIN:VALARM", "ACTION:DISPLAY", fold(`DESCRIPTION:${escape(summary)}`), "TRIGGER:-P3D", "END:VALARM",
      "END:VEVENT",
    );
  });
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

export function downloadIcs(deadlines: Deadline[], caseTitle = "", filename = "Fristen.ics") {
  const blob = new Blob([buildIcs(deadlines, caseTitle)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

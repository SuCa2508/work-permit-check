import { describe, expect, it } from "vitest";
import { nationalityOf, searchCountries } from "@/lib/countries";
import { applyPermitDetails, durationScenarios, evaluateCheck, type CheckInput } from "@/lib/checkFlow";
import { buildIcs } from "@/lib/calendar";
import { employeeRows } from "@/lib/employeePdf";

const base: CheckInput = { nationality: "EU", country: "PT", permit: "keine", mode: "anstellung", residence: "schweiz", sector: "andere", startDate: "2027-03-01", endDate: "", unbefristet: true, usedDays: 0, senderInEuEfta: false, euLabourMarket12m: false, borderZone: false, cantonChange: false, weeklyHours: 10, studySixMonths: true, vacancyListed: "nein", today: "2027-01-10" };

describe("Land-Suche", () => {
  it("ordnet Staaten der richtigen Kategorie zu", () => {
    expect(nationalityOf("PT")).toBe("EU");
    expect(nationalityOf("NO")).toBe("EU");
    expect(nationalityOf("LI")).toBe("EU");
    expect(nationalityOf("GB")).toBe("UK");
    expect(nationalityOf("CH")).toBe("CH");
    expect(nationalityOf("IN")).toBe("DRITT");
  });
  it("findet Staaten nach deutschem Namen und Alias", () => {
    expect(searchCountries("Portu")[0]?.code).toBe("PT");
    expect(searchCountries("england")[0]?.code).toBe("GB");
    expect(searchCountries("österreich")[0]?.code).toBe("AT");
    expect(searchCountries("usa")[0]?.code).toBe("US");
  });
  it("ändert die Rechtsfolge nicht, wenn ein Drittstaat angegeben ist", () => {
    const withoutCountry = evaluateCheck({ ...base, nationality: "DRITT", country: "", qualification: "spezialist" });
    const withCountry = evaluateCheck({ ...base, nationality: "DRITT", country: "IN", qualification: "spezialist" });
    expect(withCountry.status).toBe(withoutCountry.status);
    expect(withCountry.headline).toBe(withoutCountry.headline);
  });
});

describe("Ausweis", () => {
  it("warnt bei unbekanntem Ausweis ohne die Rechtsfolge zu ändern", () => {
    const plain = evaluateCheck(base);
    const unknown = evaluateCheck({ ...base, permitUnknown: true });
    expect(unknown.status).toBe(plain.status);
    expect(unknown.hints[0]?.title).toBe("Ausweis unbekannt");
  });
  it("setzt Fristen und warnt, wenn der Ausweis während der Anstellung abläuft", () => {
    const r = evaluateCheck({ ...base, permit: "B_EU", permitValidUntil: "2027-06-30" });
    expect(r.deadlines.map((d) => d.iso)).toEqual(expect.arrayContaining(["2027-06-16", "2027-06-30"]));
    expect(r.hints.some((h) => h.title === "Ausweis läuft während der Anstellung ab")).toBe(true);
  });
  it("warnt, wenn der Ausweis vor Arbeitsbeginn abgelaufen ist", () => {
    const r = applyPermitDetails({ ...base, permit: "C", permitValidUntil: "2027-02-01" }, evaluateCheck({ ...base, permit: "C" }));
    expect(r.hints[0]?.title).toBe("Ausweis bei Arbeitsbeginn abgelaufen");
  });
});

describe("Was wäre wenn", () => {
  it("zeigt für EU/EFTA Meldung, L und B je nach Dauer", () => {
    const sc = durationScenarios({ ...base, unbefristet: false, endDate: "2027-04-29" });
    expect(sc.map((s) => s.key)).toEqual(["kurz", "mittel", "lang"]);
    expect(sc[0].result.status).toBe("meldung");
    expect(sc[0].current).toBe(true);
    expect(sc[1].result.permitLabel).toMatch(/L EU\/EFTA/);
    expect(sc[2].result.permitLabel).toMatch(/B EU\/EFTA/);
  });
  it("entfällt bei vorhandenem Ausweis", () => {
    expect(durationScenarios({ ...base, permit: "C" })).toEqual([]);
  });
});

describe("Kalender und Checkliste", () => {
  it("erzeugt eine gültige iCalendar-Datei mit Ganztagestermin", () => {
    const r = evaluateCheck({ ...base, unbefristet: false, endDate: "2027-04-29" });
    const ics = buildIcs(r.deadlines, "Test");
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART;VALUE=DATE:");
    expect(ics).toContain("TRIGGER:-P3D");
    expect(ics.split("\r\n").every((l) => l.length <= 75)).toBe(true);
  });
  it("übersetzt die Aufgaben für Mitarbeitende", () => {
    const rows = employeeRows(base, evaluateCheck(base));
    expect(rows.length).toBeGreaterThan(1);
    expect(rows.every((r) => r.en && !r.en.startsWith("(See"))).toBe(true);
  });
});

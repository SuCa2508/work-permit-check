import { describe, expect, it } from "vitest";
import { evaluateCheck, type CheckInput } from "@/lib/checkFlow";
import { articleUrl, RAV_TASK_REPORT, REGULATED_TASK, HEALTH_OPTION_TASK } from "@/lib/legalSources";
import { workdaysByYear, parseISO } from "@/lib/permitEngine";

const base: CheckInput = { nationality: "EU", country: "PT", permit: "keine", mode: "anstellung", residence: "schweiz", sector: "andere", startDate: "2027-06-01", endDate: "", unbefristet: true, usedDays: 0, senderInEuEfta: false, euLabourMarket12m: false, borderZone: false, cantonChange: false, weeklyHours: 10, studySixMonths: true, vacancyListed: "nein", today: "2027-01-10" };

describe("Feedback-Runde 16.12.2026", () => {
  it("ergänzt RAV-Meldung und Sperrfrist bei Stellenmeldepflicht, ohne das Ergebnis zu ändern", () => {
    const plain = evaluateCheck(base);
    const r = evaluateCheck({ ...base, vacancyListed: "ja" });
    expect(r.status).toBe(plain.status);
    expect(r.tasks.some((t) => t.text === RAV_TASK_REPORT)).toBe(true);
    const rav = r.deadlines.find((d) => d.label.startsWith("Stelle dem RAV melden"));
    expect(rav?.indicative).toBe(true);
    expect(rav!.iso < base.startDate).toBe(true);
  });
  it("verlinkt Artikel aus Anhang I FZA nicht auf den gleich nummerierten Artikel des Abkommens", () => {
    expect(articleUrl("Art. 6 Abs. 2 Anhang I FZA")).not.toContain("#art_6");
    expect(articleUrl("Art. 9 Abs. 1bis VFP")).toContain("#art_9");
  });
  it("zählt Neujahr, 1. August und Weihnachten nicht als Arbeitstage", () => {
    expect(workdaysByYear(parseISO("2027-01-01"), parseISO("2027-01-08"))[2027]).toBe(5);
  });
  it("zeigt bei reglementierten Berufen Hinweis und Aufgabe", () => {
    const r = evaluateCheck({ ...base, regulated: "ja" });
    expect(r.hints.some((h) => h.title === "Reglementierter Beruf")).toBe(true);
    expect(r.tasks.some((t) => t.text === REGULATED_TASK)).toBe(true);
  });
  it("Grenzgänger: Dauer im Prüfpfad, Homeoffice-Regel und Optionsrecht", () => {
    const r = evaluateCheck({ ...base, country: "FR", residence: "ausland", residenceCountry: "FR", unbefristet: false, startDate: "2027-05-03", endDate: "2027-11-02" });
    expect(r.path.some((p) => p.question === "Dauer")).toBe(true);
    expect(r.hints.find((h) => h.title === "Sozialversicherung")?.text).toContain("weniger als 50 %");
    expect(r.tasks.some((t) => t.text === HEALTH_OPTION_TASK)).toBe(true);
    expect(r.deadlines.some((d) => d.label.startsWith("Empfohlen:") && d.indicative)).toBe(true);
  });
  it("Status S: Meldepflicht mit Art. 53 VZAE im Prüfpfad", () => {
    const r = evaluateCheck({ ...base, nationality: "DRITT", country: "UA", permit: "S" });
    const step = r.path.find((p) => p.question === "Meldepflicht");
    expect(step?.refs?.some((x) => x.label === "Art. 53 VZAE")).toBe(true);
  });
  it("UK mit erworbenen Rechten führt zur individuellen Abklärung", () => {
    expect(evaluateCheck({ ...base, nationality: "UK", country: "GB", ukAcquiredRights: true }).needsClarification).toBe(true);
    expect(evaluateCheck({ ...base, nationality: "UK", country: "GB", qualification: "spezialist" }).hints.some((h) => h.title.startsWith("Erworbene Rechte"))).toBe(true);
  });
  it("Studierende über 15 Std.: «In dieser Form nicht bewilligungsfähig»", () => {
    const r = evaluateCheck({ ...base, nationality: "DRITT", country: "US", permit: "B_STUDENT", weeklyHours: 20 });
    expect(r.status).toBe("unzulaessig");
    expect(r.permitLabel).toBe("In dieser Form nicht bewilligungsfähig");
  });
  it("Meldeverfahren über den Jahreswechsel zeigt die Tage pro Kalenderjahr", () => {
    const r = evaluateCheck({ ...base, unbefristet: false, startDate: "2027-12-20", endDate: "2028-01-31" });
    expect(r.status).toBe("meldung");
    expect(r.durationInfo).toContain("2027: 12 Tage, 2028: 31 Tage");
  });
});

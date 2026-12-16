import { describe, expect, it } from "vitest";
import { evaluateCheck, fieldErrors, stepErrors, presentResult } from "@/lib/checkFlow";
import { runCheck, type CheckInput } from "@/lib/permitEngine";
import { articleUrl, FEDLEX, LEGAL_AS_OF, LEGAL_SOURCES, STELLENMELDEPFLICHT_JAHR } from "@/lib/legalSources";
import { protocolFilename } from "@/lib/protocolPdf";

const input: CheckInput = { nationality: "EU", country: "DE", permit: "keine", mode: "anstellung", residence: "schweiz", sector: "andere", startDate: "2027-02-01", endDate: "", unbefristet: true, usedDays: 0, senderInEuEfta: false, euLabourMarket12m: false, borderZone: false, cantonChange: false, weeklyHours: 10, studySixMonths: true, vacancyListed: "nein", qualification: "spezialist", today: "2026-12-02" };
const today = new Date("2026-12-02T00:00:00Z");
describe("Wizard safeguards", () => {
  it("requires the EU state before leaving Person", () => { expect(stepErrors({ ...input, country: "" }, 0, today).country).toBeDefined(); expect(stepErrors(input, 0, today)).toEqual({}); });
  it("requires a start date", () => { expect(stepErrors({ ...input, startDate: "" }, 1, today).startDate).toBeDefined(); });
  it("requires an end date only for a fixed-term assignment", () => { expect(fieldErrors({ ...input, unbefristet: false }, today).endDate).toBeDefined(); expect(fieldErrors(input, today).endDate).toBeUndefined(); });
  it("rejects an end date before the start date", () => { expect(fieldErrors({ ...input, unbefristet: false, endDate: "2027-01-31" }, today).endDate).toBeDefined(); });
  it("allows exactly two years but not more", () => { expect(fieldErrors({ ...input, startDate: "2028-12-02" }, today).startDate).toBeUndefined(); expect(fieldErrors({ ...input, startDate: "2028-12-03" }, today).startDate).toBeDefined(); });
  it("allows 0 through 366 days and rejects negative or larger days", () => { for (const usedDays of [-1, 367]) expect(fieldErrors({ ...input, usedDays }, today).usedDays).toBeDefined(); for (const usedDays of [0, 366]) expect(fieldErrors({ ...input, usedDays }, today).usedDays).toBeUndefined(); });
  it("rejects cleared numeric fields instead of interpreting them as zero", () => { expect(fieldErrors({ ...input, usedDays: NaN }, today).usedDays).toBeDefined(); });
  it("requires the applicable qualification in the final step", () => { expect(stepErrors({ ...input, nationality: "DRITT", qualification: "" }, 2, today).qualification).toBeDefined(); });
  it("Swiss nationals reach a free result without more required fields and retain AHV tasks", () => { const swiss = { ...input, nationality: "CH" as const, startDate: "", endDate: "", unbefristet: false }; expect(fieldErrors(swiss, today)).toEqual({}); const result = evaluateCheck(swiss); expect(result.status).toBe("frei"); expect(result.tasks.some(t => t.who === "Arbeitgeber")).toBe(true); });
  it("uncovered UK posting does not receive the engine's third-country fallback", () => { const result = evaluateCheck({ ...input, nationality: "UK", mode: "entsendung" }); expect(result.needsClarification).toBe(true); expect(result.deadlines).toEqual([]); });
  it("incompatible permits are explicitly marked for clarification", () => { expect(evaluateCheck({ ...input, permit: "N" }).needsClarification).toBe(true); });
});
describe("Legal source presentation", () => {
  it("declares the requested legal date and vacancy-list year", () => { expect(LEGAL_AS_OF).toBe("1. Januar 2027"); expect(STELLENMELDEPFLICHT_JAHR).toBe(2027); });
  it("contains all eleven SR identifiers with Fedlex links", () => { expect(LEGAL_SOURCES.map(s => s.sr)).toEqual(["0.142.112.681", "142.20", "142.201", "142.203", "142.31", "823.20", "823.201", "823.11", "823.111", "642.11", "235.1"]); expect(LEGAL_SOURCES.every(s => s.url.startsWith("https://www.fedlex.admin.ch/eli/cc/"))).toBe(true); });
  it("links numbered articles", () => { expect(articleUrl("Art. 21 Abs. 3 AIG")).toBe(FEDLEX['AIG'] + "#art_21"); });
  it("links lettered articles and completes previously missing laws", () => { expect(articleUrl("Art. 53a ff. AVV")).toBe(FEDLEX['AVV'] + "#art_53_a"); expect(articleUrl("Art. 21a AIG")).toBe(FEDLEX['AIG'] + "#art_21_a"); expect(articleUrl("Art. 32a VFP")).toBe(FEDLEX['VFP'] + "#art_32_a"); });
  it("links articles with multi-letter suffixes", () => { expect(articleUrl("Art. 9bis VFP")).toBe(FEDLEX['VFP'] + "#art_9_bis"); });
  it("Croatia has the same decision, permit, deadlines and tasks as any other EU state", () => { const croatia = evaluateCheck({ ...input, country: "HR" }); const germany = evaluateCheck(input); for (const key of ["status", "permitLabel", "path", "tasks", "deadlines"] as const) expect(croatia[key]).toEqual(germany[key]); });
  it("explanatory updates never mutate the raw result", () => { const s = { ...input, nationality: "DRITT" as const, permit: "S" as const }; const raw = runCheck(s); const before = JSON.stringify(raw); const result = presentResult(s, raw); expect(JSON.stringify(raw)).toBe(before); expect(result.status).toBe(raw.status); expect(result.tasks).toEqual(raw.tasks); expect(result.deadlines).toEqual(raw.deadlines); });
  it("retains the engine's short-stay quota exemption", () => { const i = { ...input, nationality: "DRITT" as const, unbefristet: false, endDate: "2027-03-01" }; const raw = runCheck(i); const result = evaluateCheck(i); expect(result.summary).toEqual(raw.summary); expect(result.permitLabel).toEqual(raw.permitLabel); });
  it("uses a safe filename and the original examination date", () => { expect(protocolFilename("Fall Müller / Test", { id: "PC-2027-AB12CD", checkedAt: "2027-01-02T12:30:00Z", legalAsOf: LEGAL_AS_OF })).toBe("Pruefprotokoll_Fall_Muller_Test_2027-01-02.pdf"); expect(protocolFilename("", { id: "PC-2027-AB12CD", checkedAt: "2027-01-02T12:30:00Z", legalAsOf: LEGAL_AS_OF })).toBe("Pruefprotokoll_PC-2027-AB12CD_2027-01-02.pdf"); });
});
describe("Corrected wording", () => {
  const claim = "Die Person hat Anspruch auf den Ausweis. Sie muss angemeldet werden, darf die Stelle aber nach der Anmeldung antreten.";
  it("uses the claim sentence for EU/EFTA permits B, L and G", () => {
    const b = evaluateCheck(input);
    expect(b.permitLabel).toBe("Ausweis B EU/EFTA (5 Jahre)");
    expect(b.kurzGesagt).toMatch(/^Kurz gesagt: Die Person darf .*arbeiten\. Sie hat Anspruch auf den Ausweis/);
    expect(b.declaratory).toBe(true);
    const l = evaluateCheck({ ...input, unbefristet: false, endDate: "2027-06-30" });
    expect(l.permitLabel).toBe("Ausweis L EU/EFTA (Dauer des Arbeitsvertrags)");
    expect(l.kurzGesagt).toMatch(/^Kurz gesagt: Die Person darf .*arbeiten\. Sie hat Anspruch auf den Ausweis/);
    expect(l.declaratory).toBe(true);
    const g = evaluateCheck({ ...input, residence: "ausland" as const });
    expect(g.permitLabel).toContain("Ausweis G EU/EFTA");
    expect(g.kurzGesagt).toMatch(/^Kurz gesagt: Die Person darf .*arbeiten\. Sie hat Anspruch auf den Ausweis/);
    expect(g.declaratory).toBe(true);
  });
  it("keeps the previous sentence for third-country permits", () => {
    const d = evaluateCheck({ ...input, nationality: "DRITT" as const });
    expect(d.status).toBe("bewilligung");
    expect(d.kurzGesagt).toMatch(/^Kurz gesagt: Die Person darf erst arbeiten, wenn die Bewilligung erteilt ist\./);
  });
  it("shows the corrected Status S date and the Federal Council decision", () => {
    const s = evaluateCheck({ ...input, nationality: "DRITT" as const, permit: "S" as const });
    expect(s.summary).toContain("Seit dem 1. Dezember 2025");
    expect(s.summary).not.toContain("Herbst 2025");
    expect(s.hints.find(h => h.title === "Zukunft des Status S")?.text).toBe("Der Bundesrat hat entschieden, den Schutzstatus S nicht vor dem 4. März 2028 aufzuheben. Aktuellen Stand beim SEM prüfen.");
  });
  it("explains the third-country employment permit requirement in everyday language", () => {
    const d = evaluateCheck({ ...input, nationality: "DRITT" as const });
    expect(d.path.find(p => p.question === "Art der Tätigkeit")?.laienText).toBe("Wer nicht aus der EU/EFTA kommt, braucht für eine Anstellung in der Schweiz eine Bewilligung der Behörde, auch für kurze Einsätze.");
  });
});
describe("Scoped permit and tax corrections", () => {
  it.each(["DRITT", "UK"] as const)("shows the one-year B validity for %s without changing employment dates or decisions", nationality => {
    for (const permit of ["keine", "B_DRITT"] as const) {
      const i = { ...input, nationality, permit };
      const raw = runCheck(i);
      const result = evaluateCheck(i);
      expect(result.summary).toContain("Befristet, in der Regel zunächst für ein Jahr; Verlängerung möglich (Art. 33 Abs. 3 AIG)");
      expect(result.refs).toContainEqual({ label: "Art. 33 Abs. 3 AIG" });
      expect(result.durationInfo).toBe(`Einsatzzeitraum: ${raw.durationInfo}`);
      for (const key of ["status", "permitLabel", "tasks", "deadlines"] as const) expect(result[key]).toEqual(raw[key]);
    }
  });
  it("keeps L validity and the UK approval sentence unchanged", () => {
    const i = { ...input, nationality: "UK" as const, unbefristet: false, endDate: "2027-06-30" };
    const result = evaluateCheck(i);
    expect(result.summary).not.toContain("Gültigkeit des Ausweises B");
    expect(result.durationInfo).toBe(runCheck(i).durationInfo);
    expect(result.kurzGesagt).toMatch(/^Kurz gesagt: Die Person darf erst arbeiten, wenn die Bewilligung erteilt ist\./);
  });
  it("uses employment-reporting sanctions without posting sanctions", () => {
    const result = evaluateCheck({ ...input, unbefristet: false, endDate: "2027-03-01" });
    expect(result.headline).toBe("Meldepflicht (Meldeverfahren)");
    expect(result.sanctions).toBe("Wer die Meldepflicht verletzt, wird mit Busse bestraft.");
    expect(result.sanctionRefs).toEqual([{ label: "Art. 32a VFP" }, { label: "Art. 120 AIG" }]);
  });
  it("preserves the posting sanctions and Art. 9 EntsG", () => {
    const i = { ...input, mode: "entsendung" as const, sector: "bau" as const, unbefristet: false, endDate: "2027-02-20" };
    const raw = runCheck(i);
    const result = evaluateCheck(i);
    expect(result.status).toBe("meldung");
    expect(result.sanctions).toBe(raw.sanctions);
    expect(result.sanctionRefs).toEqual(raw.sanctionRefs);
    expect(result.sanctionRefs).toContainEqual({ label: "Art. 9 EntsG" });
  });
  it.each([
    ["FR", "Je nach Arbeitskanton gilt das Grenzgängerabkommen von 1983 (Besteuerung in Frankreich) oder die Quellensteuer in der Schweiz. Im Kanton Zürich wird die Quellensteuer erhoben."],
    ["IT", "Es gilt das Grenzgängerabkommen Schweiz–Italien; die Regeln unterscheiden zwischen neuen und bisherigen Grenzgänger:innen. Kantonale Steuerverwaltung prüfen."],
    ["AT", "Quellensteuer nach Art. 91 DBG; Regeln des Doppelbesteuerungsabkommens prüfen."],
  ])("selects the residence-country tax wording for %s", (country, text) => {
    const result = evaluateCheck({ ...input, country, residence: "ausland" });
    expect(result.hints.find(h => h.title === "Quellensteuer")?.text).toBe(text);
  });
  it("preserves the German and Swiss-residence tax wording", () => {
    for (const residence of ["ausland", "schweiz"] as const) {
      const i = { ...input, residence };
      const result = evaluateCheck(i);
      expect(result.hints.find(h => h.title === "Quellensteuer")).toEqual(runCheck(i).hints.find(h => h.title === "Quellensteuer"));
      if (residence === "ausland") expect(result.hints.find(h => h.title === "Quellensteuer")?.text).toContain("4,5 % mit Ansässigkeitsbescheinigung");
    }
  });
});
describe("Personalverleih", () => {
  const base: CheckInput = { ...runCheckBase() };
  function runCheckBase(): CheckInput {
    return { nationality: "EU", country: "PT", permit: "keine", mode: "anstellung", residence: "schweiz", sector: "andere", startDate: "2027-03-01", endDate: "", unbefristet: true, usedDays: 0, senderInEuEfta: false, euLabourMarket12m: false, borderZone: false, cantonChange: false, weeklyHours: 10, studySixMonths: true, vacancyListed: "unklar" };
  }
  it("rejects staffing by a foreign agency", () => {
    const result = evaluateCheck({ ...base, staffing: "verleih_ausland" });
    expect(result.status).toBe("unzulaessig");
    expect(result.refs).toContainEqual({ label: "Art. 12 Abs. 2 AVG" });
  });
  it("needs individual clarification for third-country nationals via a Swiss agency", () => {
    const result = evaluateCheck({ ...base, nationality: "DRITT", country: "", qualification: "spezialist", staffing: "verleih_ch" });
    expect(result.needsClarification).toBe(true);
  });
  it("keeps the EU result and adds the agency hint", () => {
    const plain = evaluateCheck(base);
    const result = evaluateCheck({ ...base, staffing: "verleih_ch" });
    expect(result.status).toBe(plain.status);
    expect(result.headline).toBe(plain.headline);
    expect(result.hints.some(h => h.title === "Personalverleih")).toBe(true);
  });
  it("is unchanged without staffing", () => {
    expect(evaluateCheck({ ...base, staffing: "nein" })).toEqual(evaluateCheck(base));
  });
});

describe("Branchen", () => {
  it("adds the recognition hint for healthcare without changing the decision", () => {
    const base = evaluateCheck(input);
    const result = evaluateCheck({ ...input, sector: "pflege" });
    expect(result.status).toBe(base.status);
    expect(result.headline).toBe(base.headline);
    expect(result.hints.some(h => h.title === "Reglementierter Beruf")).toBe(true);
  });
  it("treats new sectors like other sectors in the rules", () => {
    for (const sector of ["industrie", "handel", "finanz", "verwaltung"] as const) {
      const i = { ...input, mode: "entsendung" as const, sector, unbefristet: false, endDate: "2027-02-05" };
      expect(runCheck(i).status).toBe(runCheck({ ...i, sector: "andere" }).status);
    }
  });
});

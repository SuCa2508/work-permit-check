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
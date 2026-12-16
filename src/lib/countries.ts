import type { Nationality } from "./permitEngine";

/** EU- und EFTA-Staaten ohne die Schweiz (Freizügigkeitsabkommen bzw. EFTA-Übereinkommen). */
export const EU_EFTA_CODES = ["BE", "BG", "DK", "DE", "EE", "FI", "FR", "GR", "IE", "IS", "IT", "HR", "LV", "LI", "LT", "LU", "MT", "NL", "NO", "AT", "PL", "PT", "RO", "SE", "SK", "SI", "ES", "CZ", "HU", "CY"] as const;

/** Staaten (ISO 3166-1 alpha-2) für die Suche nach der Staatsangehörigkeit. */
const ALL_CODES = [
  "AF", "AL", "DZ", "AD", "AO", "AG", "AR", "AM", "AU", "AZ", "BS", "BH", "BD", "BB", "BY", "BZ", "BJ", "BT", "BO", "BA", "BW", "BR", "BN", "BF", "BI", "CV", "KH", "CM", "CA", "CF", "TD", "CL", "CN", "CO", "KM", "CG", "CD", "CR", "CI", "CU", "DJ", "DM", "DO", "EC", "EG", "SV", "GQ", "ER", "SZ", "ET", "FJ", "GA", "GM", "GE", "GH", "GD", "GT", "GN", "GW", "GY", "HT", "HN", "HK", "IN", "ID", "IR", "IQ", "IL", "JM", "JP", "JO", "KZ", "KE", "KI", "XK", "KW", "KG", "LA", "LB", "LS", "LR", "LY", "MG", "MW", "MY", "MV", "ML", "MH", "MR", "MU", "MX", "FM", "MD", "MC", "MN", "ME", "MA", "MZ", "MM", "NA", "NR", "NP", "NZ", "NI", "NE", "NG", "KP", "MK", "OM", "PK", "PW", "PS", "PA", "PG", "PY", "PE", "PH", "QA", "RU", "RW", "KN", "LC", "VC", "WS", "SM", "ST", "SA", "SN", "RS", "SC", "SL", "SG", "SB", "SO", "ZA", "KR", "SS", "LK", "SD", "SR", "SY", "TW", "TJ", "TZ", "TH", "TL", "TG", "TO", "TT", "TN", "TR", "TM", "TV", "UG", "UA", "AE", "US", "UY", "UZ", "VU", "VA", "VE", "VN", "YE", "ZM", "ZW",
  ...EU_EFTA_CODES, "GB", "CH",
];

let displayNames: Intl.DisplayNames | null = null;
function nameOf(code: string): string {
  try {
    displayNames ??= new Intl.DisplayNames(["de-CH", "de"], { type: "region" });
    return displayNames.of(code) ?? code;
  } catch {
    return code;
  }
}

export interface CountryOption { code: string; name: string; flag: string; nationality: Nationality }

export function flagOf(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return "";
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function nationalityOf(code: string): Nationality {
  if (code === "CH") return "CH";
  if (code === "GB") return "UK";
  return (EU_EFTA_CODES as readonly string[]).includes(code) ? "EU" : "DRITT";
}

let cache: CountryOption[] | null = null;
export function countryOptions(): CountryOption[] {
  cache ??= ALL_CODES.map((code) => ({ code, name: nameOf(code), flag: flagOf(code), nationality: nationalityOf(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
  return cache;
}

const fold = (s: string) => s.toLocaleLowerCase("de").normalize("NFKD").replace(/[̀-ͯ]/g, "");

/** Suchbegriffe, unter denen Laien einen Staat oft suchen. */
const ALIASES: Record<string, string[]> = {
  GB: ["england", "grossbritannien", "uk", "schottland", "wales", "nordirland", "britannien"],
  US: ["usa", "amerika", "vereinigte staaten"],
  NL: ["holland"],
  CZ: ["tschechien"],
  KR: ["sudkorea", "korea"],
  KP: ["nordkorea"],
  RU: ["russland"],
  CH: ["schweiz", "suisse", "svizzera"],
};

export function searchCountries(query: string, limit = 8): CountryOption[] {
  const q = fold(query.trim());
  if (!q) return [];
  const all = countryOptions();
  const scored = all
    .map((c) => {
      const n = fold(c.name);
      const aliases = ALIASES[c.code] ?? [];
      const score = n.startsWith(q) ? 0 : aliases.some((a) => a.startsWith(q)) ? 1 : n.includes(q) ? 2 : c.code.toLowerCase() === q ? 3 : 99;
      return { c, score };
    })
    .filter((x) => x.score < 99)
    .sort((a, b) => a.score - b.score || a.c.name.localeCompare(b.c.name, "de"));
  return scored.slice(0, limit).map((x) => x.c);
}

export const NATIONALITY_INFO: Record<Nationality, { label: string; text: string }> = {
  CH: { label: "Schweiz", text: "Keine migrationsrechtlichen Formalitäten." },
  EU: { label: "EU/EFTA", text: "Personenfreizügigkeit nach dem FZA bzw. EFTA-Übereinkommen: Anspruch auf Meldung oder Bewilligung." },
  UK: { label: "Vereinigtes Königreich", text: "Seit 2021 gelten grundsätzlich die Regeln für Drittstaaten, mit eigenen Höchstzahlen." },
  DRITT: { label: "Drittstaat", text: "Zulassung nur unter den Voraussetzungen des AIG (Art. 18 ff. AIG), ohne Anspruch." },
};

/** Kurze Erklärungen zu Fachbegriffen, die im Prüfablauf vorkommen. */
export const GLOSSARY = {
  staatsangehoerigkeit: "Massgebend ist der Pass. Bei Doppelbürger:innen mit einem EU/EFTA-Pass gilt die günstigere EU/EFTA-Regel.",
  ausweis: "Der Schweizer Ausländerausweis ist eine Karte im Kreditkartenformat. Der Buchstabe (B, C, G, L …) steht vorne auf der Karte.",
  entsendung: "Eine Firma mit Sitz im Ausland schickt eigene Mitarbeitende für einen Auftrag in die Schweiz. Arbeitgeber bleibt die ausländische Firma.",
  wohnsitz: "Wer im Ausland wohnt und mindestens einmal pro Woche dorthin zurückkehrt, gilt als Grenzgänger:in (Ausweis G).",
  personalverleih: "Eine Verleihfirma stellt die Person an und überlässt sie einem Einsatzbetrieb (Temporärarbeit). Arbeitgeber ist die Verleihfirma.",
  einsatztage: "Für EU/EFTA-Kurzeinsätze und Entsendungen gilt eine Obergrenze von 3 Monaten bzw. 90 Arbeitstagen pro Kalenderjahr. Frühere Einsätze im gleichen Jahr zählen mit.",
  branche: "In einigen Branchen gelten strengere Meldepflichten bei Entsendungen und allgemeinverbindliche Gesamtarbeitsverträge mit Mindestlöhnen.",
  stellenmeldepflicht: "Für Berufe mit hoher Arbeitslosigkeit muss die Stelle zuerst dem RAV gemeldet werden; erst nach 5 Arbeitstagen darf sie öffentlich ausgeschrieben werden. Gilt für alle Bewerbenden.",
  inlaendervorrang: "Drittstaatsangehörige dürfen nur angestellt werden, wenn in der Schweiz und im EU/EFTA-Raum keine geeignete Person gefunden wurde. Der Arbeitgeber muss die Suche belegen.",
  lohn: "Lohn und Arbeitsbedingungen müssen den orts-, berufs- und branchenüblichen Bedingungen entsprechen, damit keine Lohnunterbietung entsteht.",
  qualifikation: "Drittstaatsangehörige werden grundsätzlich nur als Führungskräfte, Spezialist:innen oder andere qualifizierte Arbeitskräfte zugelassen.",
  reglementiert: "Für reglementierte Berufe braucht es zusätzlich zur migrationsrechtlichen Bewilligung oft eine Anerkennung des Diploms und eine kantonale Berufsausübungsbewilligung.",
  gueltigBis: "Das Ablaufdatum steht auf der Vorderseite des Ausweises. Die Verlängerung muss rechtzeitig vor Ablauf beantragt werden.",
} as const;
export type GlossaryKey = keyof typeof GLOSSARY;

/** Fachbegriffe in Ergebnistexten, die per Klick in einem Satz erklärt werden. */
export const TERMS: { pattern: RegExp; text: string }[] = [
  { pattern: /deklaratorische[rn]? Wirkung|deklaratorisch/, text: "Die Bewilligung bestätigt nur ein Recht, das schon besteht. Die Person darf deshalb nach der Anmeldung arbeiten, ohne den Entscheid abzuwarten." },
  { pattern: /kontingentfrei/, text: "Die Bewilligung zählt nicht zu den jährlichen Höchstzahlen des Bundes." },
  { pattern: /kontingentiert/, text: "Der Bund vergibt jedes Jahr nur eine begrenzte Zahl solcher Bewilligungen (Höchstzahlen)." },
  { pattern: /Höchstzahlen/, text: "Begrenzte Zahl von Bewilligungen, die der Bundesrat jedes Jahr für Personen aus Drittstaaten und dem Vereinigten Königreich festlegt." },
  { pattern: /subsidiär/, text: "Das Ausländergesetz gilt nur dort, wo das Freizügigkeitsabkommen nichts regelt oder es günstiger ist." },
  { pattern: /duales Zulassungssystem|duale[ns]? Zulassungssystem/, text: "Die Schweiz unterscheidet zwei Gruppen: Personen aus der EU/EFTA haben einen Anspruch, alle anderen werden nur eingeschränkt zugelassen." },
  { pattern: /Inländervorrang/, text: "Eine Person aus einem Drittstaat darf nur angestellt werden, wenn in der Schweiz und in der EU/EFTA niemand Geeignetes gefunden wurde." },
  { pattern: /Vorentscheid/, text: "Zuerst prüft das kantonale Arbeitsamt die Anstellung; danach muss das SEM noch zustimmen." },
  { pattern: /Meldeverfahren/, text: "Online-Meldung beim Kanton für kurze Einsätze; eine Bewilligung braucht es dafür nicht." },
  { pattern: /Quellensteuer/, text: "Die Steuer wird direkt vom Lohn abgezogen und vom Arbeitgeber an die Steuerverwaltung überwiesen." },
  { pattern: /Sorgfaltspflicht/, text: "Der Arbeitgeber muss vor Arbeitsbeginn prüfen, ob die Person in der Schweiz arbeiten darf." },
];

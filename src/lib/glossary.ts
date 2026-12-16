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
  reglementiert: "Für reglementierte Berufe braucht es zusätzlich zur ausländerrechtlichen Bewilligung oft eine Anerkennung des Diploms und eine kantonale Berufsausübungsbewilligung.",
  gueltigBis: "Das Ablaufdatum steht auf der Vorderseite des Ausweises. Die Verlängerung muss rechtzeitig vor Ablauf beantragt werden.",
} as const;
export type GlossaryKey = keyof typeof GLOSSARY;

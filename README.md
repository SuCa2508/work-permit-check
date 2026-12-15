# Work Permit Check

# PermitCheck CH – so kommt der Code in Lovable




## Schritt 1: Projekt anlegen

Neues Projekt in Lovable, diesen Prompt einfügen:




> Erstelle eine leere React-App (Vite, TypeScript, Tailwind, lucide-react) mit dem Titel

> «PermitCheck CH – Bewilligungs- und Meldepflicht-Check für HR». Die Startseite ist

> src/pages/Index.tsx. Füge noch keine Inhalte hinzu, ich liefere den Code selbst.




## Schritt 2: Dateien einfügen

Variante A (Code-Editor): Im Lovable-Editor oben auf «Code» wechseln.

1. Neue Datei `src/lib/permitEngine.ts` anlegen → Inhalt aus dieser ZIP einfügen.

2. `src/pages/Index.tsx` öffnen → gesamten Inhalt ersetzen.




Variante B (per Chat, falls kein Code-Editor verfügbar):

> Erstelle die Datei src/lib/permitEngine.ts mit exakt folgendem Inhalt, ohne Änderungen: [Code einfügen]




danach separat:

> Ersetze src/pages/Index.tsx vollständig durch exakt folgenden Code, ohne Änderungen: [Code einfügen]




Wichtig: Lovable darf die Regel-Engine nicht «verbessern». Juristische Änderungen nur selbst in permitEngine.ts.




## Schritt 3: Testen

- Alle 7 Musterfälle anklicken (Startseite rechts).

- Einen Fall manuell durchspielen, «Protokoll kopieren» und «Drucken / PDF» testen.

- Auf dem Handy öffnen.




## Schritt 4: Veröffentlichen

Oben rechts «Publish» → Link kopieren → in Moodle hochladen und dem Dozenten schicken.

Link in einem privaten Browserfenster testen (funktioniert er ohne Login?).




## Vor der Abgabe prüfen

- Fedlex-Links stichprobenweise anklicken (AIG, VZAE, FZA, AsylG, DBG).

- Neue Liste der stellenmeldepflichtigen Berufsarten 2027 und Höchstzahlen 2027 (Bundesrat, Ende 2026) beachten.

- Status S: Neuregelung ab März 2027 verfolgen.




## Ideen für Weiterentwicklung per Lovable-Prompt (optional)

- «Füge ein Dark-Mode-Toggle hinzu, ohne permitEngine.ts zu verändern.»

- «Füge auf der Ergebnisseite ein Diagramm des Entscheidungsbaums hinzu.»

- «Übersetze die Oberfläche zusätzlich auf Französisch (Sprachumschalter).»

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://work-permit-check.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/0f8ed264-cbaa-4d92-8d47-c4aa8680b970).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

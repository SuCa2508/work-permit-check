import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/datenschutz")({
  head: () => ({ meta: [{ title: "Datenschutz – Melde- und Bewilligungscheck" }, { name: "description", content: "Welche Daten der Melde- und Bewilligungscheck bearbeitet, wo sie gespeichert werden und welche Rechte Sie haben." }] }),
  component: PrivacyPage,
});

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      <div className="space-y-2 text-sm leading-relaxed text-foreground">{children}</div>
    </section>
  );
}

function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-6 text-foreground">
      <header className="mb-8 flex items-center gap-2 border-b border-border pb-4 font-bold">
        <ShieldCheck className="size-5 shrink-0 text-destructive" /> Melde- und Bewilligungscheck
      </header>
      <Button variant="link" asChild className="mb-4 px-0"><Link to="/"><ArrowLeft /> Zurück</Link></Button>
      <h1 className="text-2xl font-bold">Datenschutz</h1>
      <p className="mt-3 text-muted-foreground">Diese Erklärung informiert nach Art. 19 des Datenschutzgesetzes (DSG), welche Personendaten der Prototyp bearbeitet. Der Melde- und Bewilligungscheck ist ein Prototyp im Rahmen eines Leistungsnachweises im Modul Legal Tech.</p>

      <Block title="Verantwortliche">
        <p>Suad Cabdulle und Bukurije Ramadani, Studienprojekt Legal Tech. Anfragen zum Datenschutz richten Sie an die Verantwortlichen.</p>
      </Block>

      <Block title="Prüfung ohne Speichern">
        <p>Die Prüfung läuft vollständig in Ihrem Browser. Ihre Angaben zur Person, zum Einsatz und zur Stelle werden dafür nicht an einen Server übertragen. Auch das PDF-Prüfprotokoll, die Checkliste für Mitarbeitende und die Kalenderdateien entstehen in Ihrem Browser.</p>
        <p>Damit Angaben bei einem versehentlichen Neuladen nicht verloren gehen, speichert der Browser einen Entwurf lokal auf Ihrem Gerät (Local Storage). Der Entwurf wird mit «Neue Prüfung» oder nach 30 Tagen gelöscht und verlässt das Gerät nicht.</p>
      </Block>

      <Block title="Prüfung speichern (nur mit Konto)">
        <p>Wenn Sie sich anmelden und eine Prüfung bewusst speichern, werden folgende Daten an Lovable Cloud (technisch Supabase) übertragen und Ihrem Konto zugeordnet: E-Mail-Adresse des Kontos, Ihre Eingaben, das Ergebnis, der Stand der Checkliste sowie Datum und Protokoll-ID.</p>
        <p>Administrator:innen des Prototyps können gespeicherte Einträge einsehen. Erfassen Sie deshalb keine Namen; verwenden Sie bei der Fallbezeichnung ein Kürzel.</p>
        <p>Die Server von Lovable und Supabase können sich im Ausland befinden, auch ausserhalb der Schweiz und der EU. Das ist eine Bekanntgabe ins Ausland im Sinne von Art. 16 DSG.</p>
      </Block>

      <Block title="Hosting">
        <p>Die Website wird von Lovable bereitgestellt. Beim Aufruf verarbeitet der Hosting-Anbieter technisch notwendige Daten wie die IP-Adresse. Schriften werden von dieser Website selbst geladen, nicht von Drittanbietern.</p>
      </Block>

      <Block title="Aufbewahrung und Ihre Rechte">
        <p>Gespeicherte Einträge bleiben bis zur Löschung bestehen und werden nach Abschluss des Studienprojekts gelöscht. Sie haben das Recht auf Auskunft (Art. 25 DSG) sowie auf Berichtigung und Löschung Ihrer Daten (Art. 32 DSG).</p>
      </Block>

      <p className="mt-10 text-xs text-muted-foreground">Stand: 16. Dezember 2026</p>
    </main>
  );
}

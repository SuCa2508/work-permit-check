import { Link } from "@tanstack/react-router";
import { Lock, ShieldCheck } from "lucide-react";
import { LEGAL_AS_OF, LEGAL_CHECKED, LEGAL_SCOPE } from "@/lib/legalSources";

export function LegalFooter() {
  return <footer className="mt-12 border-t border-border pt-6 text-xs text-muted-foreground print:mt-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary text-primary-foreground"><ShieldCheck className="h-4 w-4" /></span>
        <span className="text-sm font-semibold text-foreground">Melde- und Bewilligungscheck</span>
      </div>
      <nav className="flex flex-wrap gap-4">
        <span>Rechtsstand: {LEGAL_AS_OF} · zuletzt geprüft am {LEGAL_CHECKED}</span>
        <Link to="/rechtsstand" className="underline underline-offset-2 hover:text-foreground">Rechtsstand und Quellen</Link>
        <Link to="/datenschutz" className="underline underline-offset-2 hover:text-foreground">Datenschutz</Link>
      </nav>
    </div>
    <p className="mt-4 flex items-start gap-1.5"><Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Die Prüfung läuft lokal im Browser. Erst wenn Sie eine Prüfung speichern, werden Eingaben, Ergebnis und Checkliste an Ihr Konto in der Lovable Cloud übertragen; Administrator:innen können gespeicherte Einträge einsehen. <Link to="/datenschutz" className="underline underline-offset-2 hover:text-foreground">Mehr zum Datenschutz</Link></p>
    <p className="mt-2">{LEGAL_SCOPE} Prototyp im Rahmen eines Leistungsnachweises Legal Tech. Keine Rechtsberatung. Kantonale Praxis und Einzelfall vorbehalten.</p>
  </footer>;
}

import { Link } from "@tanstack/react-router";
import { LEGAL_AS_OF } from "@/lib/legalSources";

export function LegalFooter() {
  return <footer className="mt-10 space-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
    <p className="font-semibold">Rechtsstand: {LEGAL_AS_OF} · <Link to="/rechtsstand" className="underline underline-offset-2">Rechtsstand und Quellen</Link></p>
    <p>Prototyp im Rahmen eines Leistungsnachweises Legal Tech. Keine Rechtsberatung. Kantonale Praxis und Einzelfall vorbehalten.</p>
    <p>Berechnungen erfolgen lokal im Browser. Beim Speichern werden Eingaben, Ergebnis und Checkliste Ihrem Konto zugeordnet in Lovable Cloud gespeichert; Admins können alle gespeicherten Einträge einsehen.</p>
  </footer>;
}
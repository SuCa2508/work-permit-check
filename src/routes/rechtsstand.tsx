import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, ShieldCheck, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LEGAL_AS_OF, LEGAL_SOURCES, CHANGELOG, LEGAL_CHECKED, LEGAL_SCOPE } from "@/lib/legalSources";

export const Route = createFileRoute("/rechtsstand")({
  head: () => ({ meta: [{ title: "Rechtsstand und Quellen – Melde- und Bewilligungscheck" }, { name: "description", content: "Rechtsstand, Fedlex-Quellen und Änderungsprotokoll der Bewilligungs- und Meldepflicht-Ersteinschätzung." }, { property: "og:title", content: "Rechtsstand und Quellen – Melde- und Bewilligungscheck" }, { property: "og:description", content: "Verwendete Erlasse, SR-Nummern und dokumentierte Änderungen." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: LegalPage,
});
function LegalPage() {
  return <main className="mx-auto max-w-5xl px-4 py-6 text-foreground">
    <header className="mb-8 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border pb-4 sm:flex sm:justify-between"><Link to="/" className="flex min-w-0 items-center gap-2 font-bold"><ShieldCheck className="size-5 shrink-0 text-destructive" /><span className="truncate">Melde- und Bewilligungscheck</span></Link><Button variant="outline" asChild><Link to="/"><Plus /> Neue Prüfung</Link></Button></header>
    <Button variant="link" asChild className="mb-4 px-0"><Link to="/"><ArrowLeft /> Zurück</Link></Button>
    <h1 className="text-2xl font-bold">Rechtsstand und Quellen</h1>
    <p className="mt-3 font-semibold">Rechtsstand: {LEGAL_AS_OF}</p>
    <p className="mt-1 text-sm">{LEGAL_SCOPE} Zuletzt geprüft am {LEGAL_CHECKED}.</p>
    <p className="mt-1 text-muted-foreground">Kantonale Praxis und Einzelfall vorbehalten</p>
    <section className="mt-8"><h2 className="mb-3 text-lg font-semibold">Verwendete Erlasse</h2>
      <table className="w-full table-fixed border-collapse text-left text-sm"><thead><tr className="border-b border-border"><th className="w-16 py-3">Erlass</th><th className="py-3">Titel / SR-Nummer</th><th className="w-14 py-3"><span className="sr-only">Fedlex</span></th></tr></thead><tbody>{LEGAL_SOURCES.map(s => <tr key={s.abbr} className="border-b border-border"><th scope="row" className="align-top py-3">{s.abbr}</th><td className="break-words py-3 pr-2">{s.title}<span className="mt-1 block text-muted-foreground">SR {s.sr}</span></td><td className="align-top py-3"><Button variant="ghost" size="icon" asChild><a href={s.url} target="_blank" rel="noopener noreferrer" aria-label={`${s.abbr} auf Fedlex`} title={`${s.abbr} auf Fedlex`}><ExternalLink /></a></Button></td></tr>)}</tbody></table>
    </section>
    <section className="mt-8"><h2 className="mb-3 text-lg font-semibold">Änderungsprotokoll</h2><ul className="divide-y divide-border">{CHANGELOG.map(c => <li key={c.change} className="py-3"><p className="font-medium">{c.date} – {c.change}</p><p className="mt-1 text-sm text-muted-foreground">Betroffene Regel: {c.rule}</p></li>)}</ul></section>
  </main>;
}
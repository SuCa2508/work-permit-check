import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccountControls } from "@/components/AccountControls";
import { listEntries } from "@/lib/entries.functions";

export const Route = createFileRoute("/_authenticated/checks")({
  head: () => ({ meta: [{ title: "Gespeicherte Einträge – Melde- und Bewilligungscheck" }, { name: "description", content: "Ihre gespeicherten Bewilligungs- und Meldepflicht-Prüfungen." }, { property: "og:title", content: "Einträge – Melde- und Bewilligungscheck" }, { property: "og:description", content: "Persönliche Prüfungen und Prüfprotokolle." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: EntriesPage,
});
function EntriesPage() {
  const [page, setPage] = useState(0);
  const fetchEntries = useServerFn(listEntries);
  const entries = useQuery({ queryKey: ["entries", page], queryFn: () => fetchEntries({ data: { page } }) });
  return <main className="mx-auto max-w-5xl px-4 py-6 text-foreground">
    <header className="mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex sm:justify-between border-b border-border pb-4"><Link to="/" className="min-w-0 truncate text-lg font-bold">Melde- und Bewilligungscheck</Link><AccountControls /></header>
    <Button asChild variant="link" className="mb-4 px-0"><Link to="/"><ArrowLeft /> Zurück</Link></Button>
    <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex sm:justify-between"><h1 className="min-w-0 break-words text-2xl font-semibold">{entries.data?.admin ? "Alle Einträge · Admin" : "Meine Einträge"}</h1><Button asChild><Link to="/"><Plus /> Neue Prüfung</Link></Button></div>
    {entries.isPending ? <p role="status">Einträge werden geladen …</p> : entries.isError ? <div role="alert"><p>Einträge konnten nicht geladen werden.</p><Button variant="outline" onClick={() => entries.refetch()}>Erneut versuchen</Button></div> : <>
      {!entries.data.rows.length && <p className="py-8 text-muted-foreground">Keine gespeicherten Einträge.</p>}
      <ul className="divide-y divide-border">{entries.data.rows.map(row => <li key={row.id}><Link to="/checks/$id" params={{ id: row.id }} className="flex items-center justify-between gap-4 py-4 hover:bg-muted"><div className="min-w-0"><h2 className="break-words font-medium">{row.title}</h2><p className="mt-1 text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString("de-CH")}</p>{entries.data.admin && <p className="mt-1 break-all text-xs text-muted-foreground">Konto: {row.user_id}</p>}</div><ArrowRight className="size-4 shrink-0" /></Link></li>)}</ul>
      <div className="mt-6 flex items-center justify-between"><Button variant="outline" disabled={page === 0} onClick={() => setPage(p => p - 1)}><ArrowLeft /> Zurück</Button><span className="text-sm">Seite {page + 1}</span><Button variant="outline" disabled={entries.data.rows.length < 20} onClick={() => setPage(p => p + 1)}>Weiter <ArrowRight /></Button></div>
    </>}
  </main>;
}
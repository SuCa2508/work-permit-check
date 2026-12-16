import type { PresentedResult } from "@/lib/checkFlow";
import type { ProtocolMetadata } from "@/lib/protocolPdf";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { AccountControls } from "@/components/AccountControls";
import { useAccount } from "@/components/AuthProvider";
import { ResultView } from "@/components/PermitCheckIndex";
import type { CheckResult, CheckInput } from "@/lib/permitEngine";
import { getEntry } from "@/lib/entries.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/checks_/$id")({
  head: () => ({ meta: [{ title: "Gespeicherte Prüfung – Melde- und Bewilligungscheck" }, { name: "description", content: "Gespeichertes Prüfresultat mit Prüfpfad und Checkliste." }, { property: "og:title", content: "Gespeicherte Prüfung – Melde- und Bewilligungscheck" }, { property: "og:description", content: "Prüfresultat und Rechtsgrundlagen." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: EntryPage,
});
function EntryPage() {
  const { id } = Route.useParams();
  const fetchEntry = useServerFn(getEntry);
  const entry = useQuery({ queryKey: ["entries", id], queryFn: () => fetchEntry({ data: { id } }) });
  const { user } = useAccount();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  async function remove() {
    if (!window.confirm("Diesen Eintrag endgültig löschen?")) return;
    setBusy(true);
    const { error } = await supabase.from("permit_entries").delete().eq("id", id);
    if (error) { setMessage("Löschen fehlgeschlagen."); setBusy(false); return; }
    await queryClient.invalidateQueries({ queryKey: ["entries"] });
    await navigate({ to: "/checks", replace: true });
  }
  async function copy() {
    if (!entry.data) return;
    const result = entry.data.result as unknown as CheckResult;
    try { await navigator.clipboard.writeText([entry.data.title, result.headline, result.kurzGesagt, result.summary, ...result.path.map(p => `${p.question}: ${p.answer}\n${p.laienText}\n${p.consequence}`), ...result.tasks.map(t => `${t.who}: ${t.text}`)].join("\n\n")); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setMessage("Kopieren nicht verfügbar."); }
  }
  return <main className="mx-auto max-w-5xl px-4 py-6 text-foreground"><Link to="/" className="mb-4 block font-bold print:hidden">Melde- und Bewilligungscheck</Link><Button variant="outline" asChild className="mb-4 print:hidden"><Link to="/">Neue Prüfung</Link></Button><header className="mb-6 grid min-w-0 gap-3 sm:flex sm:flex-wrap sm:justify-between print:hidden"><Button variant="outline" asChild><Link to="/checks">Zurück zu den Einträgen</Link></Button><AccountControls /></header>
    {entry.isPending ? <p role="status">Prüfung wird geladen …</p> : entry.isError ? <p role="alert">Eintrag nicht gefunden oder kein Zugriff.</p> : <><div className="mb-6 grid min-w-0 gap-3 sm:flex sm:flex-wrap sm:justify-between"><h1 className="break-words text-xl font-semibold">{entry.data.title}</h1>{entry.data.user_id === user?.id && <Button variant="destructive" disabled={busy} onClick={remove} className="print:hidden">Eintrag löschen</Button>}</div><ResultView result={entry.data.result as unknown as PresentedResult} input={entry.data.input as unknown as CheckInput} title={entry.data.title} metadata={(entry.data.result as unknown as { protocol?: ProtocolMetadata }).protocol} checkedAt={entry.data.created_at} done={entry.data.checklist as Record<string, boolean>} setDone={() => {}} readOnly onPrint={() => window.print()} onCopy={copy} copied={copied} /></>}
    {message && <p role="alert" className="mt-4 text-sm text-destructive">{message}</p>}
  </main>;
}
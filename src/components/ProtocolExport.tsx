import { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { CheckInput } from "@/lib/permitEngine";
import type { PresentedResult } from "@/lib/checkFlow";
import type { ProtocolMetadata } from "@/lib/protocolPdf";

export function ProtocolExport({ input, result, done, title = "", checkedAt, metadata: suppliedMetadata }: { input: CheckInput; result: PresentedResult; done: Record<string, boolean>; title?: string; checkedAt?: string; metadata?: ProtocolMetadata }) {
  const [open, setOpen] = useState(false);
  const [reviewedBy, setReviewedBy] = useState("");
  const [caseTitle, setCaseTitle] = useState(title);
  const [metadata, setMetadata] = useState<ProtocolMetadata | null>(suppliedMetadata ?? null);
  const [ready, setReady] = useState<{ blob: Blob; filename: string; deliver: (blob: Blob, filename: string) => Promise<void> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { setCaseTitle(title); setReady(null); }, [title]);
  useEffect(() => {
    let active = true;
    if (suppliedMetadata) { setMetadata(suppliedMetadata); return; }
    void import("@/lib/protocolPdf").then(module => { if (active) setMetadata({ ...module.protocolMetadata(checkedAt), legalAsOf: result.legalAsOf ?? "November 2026 (gespeicherter Originalstand)" }); });
    return () => { active = false; };
  }, [checkedAt, suppliedMetadata, result.legalAsOf]);
  async function prepare() {
    if (!metadata) return;
    setBusy(true); setError("");
    try {
      const module = await import("@/lib/protocolPdf");
      setReady({ blob: module.buildProtocol(input, result, done, metadata, reviewedBy, caseTitle), filename: module.protocolFilename(caseTitle, metadata), deliver: module.deliverFile });
    } catch { setError("Das PDF konnte nicht erstellt werden. Bitte erneut versuchen."); }
    finally { setBusy(false); }
  }
  function download() {
    if (!ready) return;
    // Generation and imports have finished; preserve the download click's user activation.
    void ready.deliver(ready.blob, ready.filename).catch(() => setError("Das PDF konnte nicht heruntergeladen werden."));
  }
  return <>
    <Button variant="outline" onClick={() => { setReady(null); setOpen(true); }}><FileText /> Prüfprotokoll als PDF</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Prüfprotokoll als PDF</DialogTitle></DialogHeader>
      <label className="block text-sm font-medium">Geprüft von (optional)<input maxLength={200} value={reviewedBy} onChange={e => { setReviewedBy(e.target.value); setReady(null); }} className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2" /></label>
      <label className="block text-sm font-medium">Fallbezeichnung (optional)<input maxLength={200} value={caseTitle} onChange={e => { setCaseTitle(e.target.value); setReady(null); }} className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2" /></label>
      {metadata && <p className="break-words text-xs text-muted-foreground">{metadata.id} · Rechtsstand: {metadata.legalAsOf}</p>}
      {ready ? <Button onClick={download}><Download /> PDF herunterladen</Button> : <Button disabled={busy || !metadata} onClick={prepare}><FileText /> {busy ? "PDF wird erstellt …" : "PDF erstellen"}</Button>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </DialogContent></Dialog>
  </>;
}
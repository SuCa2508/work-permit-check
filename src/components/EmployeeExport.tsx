import { useEffect, useState } from "react";
import { ClipboardCopy, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CheckInput, PresentedResult } from "@/lib/checkFlow";

/** Zweisprachige Checkliste (DE/EN) für die Arbeitnehmerin bzw. den Arbeitnehmer. Das PDF wird vor dem Klick vorbereitet (mobile Downloads). */
export function EmployeeExport({ input, result, title = "" }: { input: CheckInput; result: PresentedResult; title?: string }) {
  const [ready, setReady] = useState<{ blob: Blob; filename: string; text: string; deliver: (b: Blob, f: string) => Promise<void> } | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setReady(null);
    void Promise.all([import("@/lib/employeePdf"), import("@/lib/protocolPdf")])
      .then(([sheet, protocol]) => {
        if (!active) return;
        setReady({ blob: sheet.buildEmployeeSheet(input, result, title), filename: sheet.employeeFilename(title), text: sheet.employeeText(input, result), deliver: protocol.deliverFile });
      })
      .catch(() => active && setError("Die Checkliste konnte nicht erstellt werden."));
    return () => { active = false; };
  }, [input, result, title]);
  return (
    <>
      <Button variant="outline" disabled={!ready} onClick={() => ready && void ready.deliver(ready.blob, ready.filename).catch(() => setError("Download fehlgeschlagen."))} className="rounded-xl shadow-sm">
        <Users className="h-4 w-4" /> Checkliste für Mitarbeitende (DE/EN)
      </Button>
      <Button
        variant="ghost"
        disabled={!ready}
        onClick={async () => { if (!ready) return; try { await navigator.clipboard.writeText(ready.text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setError("Kopieren nicht möglich."); } }}
        className="rounded-xl border border-input bg-background px-3 text-sm shadow-sm hover:bg-muted"
      >
        <ClipboardCopy className="h-4 w-4" /> {copied ? "Kopiert" : "Text für E-Mail"}
      </Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </>
  );
}

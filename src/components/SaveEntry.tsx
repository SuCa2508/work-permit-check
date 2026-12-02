import type { ProtocolMetadata } from "@/lib/protocolPdf";
import type { PresentedResult } from "@/lib/checkFlow";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Save } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useAccount } from "./AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { CheckInput } from "@/lib/permitEngine";

export function SaveEntry({ input, result, done, title, onTitleChange }: { input: CheckInput; result: PresentedResult & { protocol?: ProtocolMetadata }; done: Record<string, boolean>; title: string; onTitleChange: (title: string) => void }) {
  const { user } = useAccount();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function save() {
    if (!user || busy) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.from("permit_entries").insert({ user_id: user.id, title: title.trim() || result.headline.slice(0, 200), input: JSON.parse(JSON.stringify(input)) as NonNullable<Json>, result: JSON.parse(JSON.stringify(result)) as NonNullable<Json>, checklist: done });
    setMessage(error ? "Speichern fehlgeschlagen. Bitte erneut versuchen." : "Eintrag gespeichert.");
    if (!error) void queryClient.invalidateQueries({ queryKey: ["entries"] });
    setBusy(false);
  }
  return <section className="mb-5 flex flex-wrap items-end gap-3 border-b border-border pb-4 print:hidden">
    {user ? <><label className="min-w-0 flex-1 text-sm font-medium">Bezeichnung<input className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-foreground" maxLength={200} value={title} placeholder={result.headline} onChange={e => onTitleChange(e.target.value)} /></label><Button disabled={busy} onClick={save}><Save /> {busy ? "Speichert …" : "Eintrag speichern"}</Button></> : <Button variant="outline" asChild><Link to="/auth">Anmelden zum Speichern</Link></Button>}
    {message && <p role="status" className="w-full text-sm text-muted-foreground">{message}</p>}
  </section>;
}
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/components/AuthProvider";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Passwort zurücksetzen – Melde- und Bewilligungscheck" }, { name: "description", content: "Setzen Sie Ihr PermitCheck-Passwort mit einem sicheren Wiederherstellungslink zurück." }, { property: "og:title", content: "Passwort zurücksetzen – Melde- und Bewilligungscheck" }, { property: "og:description", content: "Neues Passwort für Ihr PermitCheck-Konto." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ResetPassword,
});
function ResetPassword() {
  const [recovery, setRecovery] = useState(false);
  const { recovery: recoverySession } = useAccount();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    setRecovery(hash.get("type") === "recovery");
  }, []);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!(recovery || recoverySession) || password !== confirm) { setMessage("Die Passwörter stimmen nicht überein."); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { setMessage("Der Link ist ungültig oder abgelaufen. Bitte einen neuen Link anfordern."); setBusy(false); return; }
    await navigate({ to: "/checks", replace: true });
  }
  return <main className="mx-auto max-w-md px-4 py-12 text-foreground"><Link to="/" className="mb-6 block text-lg font-bold">Melde- und Bewilligungscheck</Link><Button variant="outline" asChild className="mb-4"><Link to="/">Neue Prüfung</Link></Button><h1 className="mb-6 text-2xl font-semibold">Passwort zurücksetzen</h1>
    {recovery || recoverySession ? <form onSubmit={submit} className="space-y-4"><label className="block text-sm">Neues Passwort<input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2" /></label><label className="block text-sm">Passwort bestätigen<input type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2" /></label><Button disabled={busy} type="submit">Passwort speichern</Button></form> : <p className="text-sm">Bitte öffnen Sie den Wiederherstellungslink aus Ihrer E-Mail.</p>}
    {message && <p role="alert" className="mt-4 text-sm text-destructive">{message}</p>}<Button asChild variant="link" className="mt-4"><Link to="/auth">Zur Anmeldung</Link></Button>
  </main>;
}
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/AuthProvider";
import { AccountControls } from "@/components/AccountControls";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Anmelden – Melde- und Bewilligungscheck" }, { name: "description", content: "Anmeldung und Registrierung für Ihre persönlichen PermitCheck-Prüfungen." }, { property: "og:title", content: "Anmelden – Melde- und Bewilligungscheck" }, { property: "og:description", content: "Sicherer Zugang zu Ihren Prüfungen." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AuthPage,
});
function AuthPage() {
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const { user } = useAccount();
  const navigate = useNavigate();
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setMessage("Falls ein Konto existiert, erhalten Sie eine E-Mail zum Zurücksetzen des Passworts.");
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        if (data.session) await navigate({ to: "/checks" });
        else setMessage("Bitte bestätigen Sie Ihre E-Mail-Adresse über den Link in Ihrem Postfach.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await navigate({ to: "/checks" });
      }
    } catch {
      setMessage(mode === "login" ? "Anmeldung fehlgeschlagen. Prüfen Sie E-Mail, Passwort und E-Mail-Bestätigung." : "Anfrage fehlgeschlagen. Bitte erneut versuchen.");
    } finally { setBusy(false); }
  }
  function changeMode(next: typeof mode) { setMode(next); setMessage(""); setPassword(""); }
  return <main className="min-h-screen bg-muted px-4 py-12 text-foreground">
    <div className="mx-auto max-w-md">
      <Link to="/" className="mb-8 flex items-center gap-2 text-xl font-bold"><ShieldCheck className="text-destructive" /> Melde- und Bewilligungscheck</Link>
      <Button variant="outline" asChild className="mb-4"><Link to="/">Zurück · Neue Prüfung</Link></Button>
      {user ? <><h1 className="mb-5 text-2xl font-semibold">Angemeldet</h1><AccountControls /><Button asChild className="mt-6"><Link to="/checks">Zu den Einträgen</Link></Button></> : <>
        <h1 className="mb-6 text-2xl font-semibold">{mode === "signup" ? "Konto erstellen" : mode === "forgot" ? "Passwort vergessen" : "Anmelden"}</h1>
        <form onSubmit={submit} className="space-y-5">
          <label className="block text-sm font-medium">E-Mail<input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="mt-2 block w-full rounded-md border border-input bg-background px-3 py-2" /></label>
          {mode !== "forgot" && <label className="block text-sm font-medium">Passwort<input required type="password" minLength={mode === "signup" ? 8 : 1} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} className="mt-2 block w-full rounded-md border border-input bg-background px-3 py-2" /></label>}
          <Button type="submit" disabled={busy} className="w-full">{busy ? "Bitte warten …" : mode === "signup" ? "Registrieren" : mode === "forgot" ? "Link senden" : "Anmelden"}</Button>
          {message && <p role="status" className="text-sm text-foreground">{message}</p>}
        </form>
        <div className="mt-4 flex flex-wrap justify-between gap-2">
          <Button variant="link" onClick={() => changeMode(mode === "signup" ? "login" : "signup")}>{mode === "signup" ? "Zur Anmeldung" : "Konto erstellen"}</Button>
          <Button variant="link" onClick={() => changeMode(mode === "forgot" ? "login" : "forgot")}>{mode === "forgot" ? "Zur Anmeldung" : "Passwort vergessen?"}</Button>
        </div>
      </>}
    </div>
  </main>;
}
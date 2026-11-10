import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogIn, LogOut, FolderOpen } from "lucide-react";
import { useState } from "react";
import { useAccount } from "./AuthProvider";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function AccountControls() {
  const { user, loading } = useAccount();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function signOut() {
    setBusy(true);
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) { setError("Abmelden fehlgeschlagen. Bitte erneut versuchen."); setBusy(false); return; }
    await navigate({ to: "/auth", replace: true });
    setBusy(false);
  }
  if (loading) return null;
  return <div className="flex flex-wrap items-center gap-2 print:hidden">
    {user ? <><span className="max-w-48 truncate text-xs text-muted-foreground" title={user.email}>{user.email}</span><Button asChild variant="outline" size="sm"><Link to="/checks"><FolderOpen /> Einträge</Link></Button><Button variant="ghost" size="sm" disabled={busy} onClick={signOut}><LogOut /> Abmelden</Button></> : <Button asChild variant="outline" size="sm"><Link to="/auth"><LogIn /> Anmelden</Link></Button>}
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
  </div>;
}
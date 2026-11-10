import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listEntries = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((input: { page: number }) => z.object({ page: z.number().int().min(0) }).parse(input))
  .handler(async ({ context, data }) => {
    const { data: rows, error } = await context.supabase.from("permit_entries").select("id,title,user_id,created_at", { count: "exact" }).order("created_at", { ascending: false }).range(data.page * 20, data.page * 20 + 19);
    if (error) throw new Error("Einträge konnten nicht geladen werden.");
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError) throw new Error("Rolle konnte nicht geprüft werden.");
    return { rows: rows ?? [], admin: !!admin };
  });
export const getEntry = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { data: row, error } = await context.supabase.from("permit_entries").select("*").eq("id", data.id).single();
    if (error || !row) throw new Error("Eintrag nicht gefunden oder kein Zugriff.");
    return row;
  });
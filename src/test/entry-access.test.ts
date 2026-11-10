import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("drizzle/migrations/0000_private_permit_entries.sql", "utf8");
const readPolicy = sql.match(/CREATE POLICY read_own_or_admin[^;]+;/)?.[0];
describe("Saved entry access policies", () => {
  it("restricts non-admin entry reads to the authenticated owner", () => {
    expect(readPolicy).toContain("FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))");
    expect(sql).toContain("ALTER TABLE public.permit_entries ENABLE ROW LEVEL SECURITY");
    expect(sql).not.toMatch(/GRANT SELECT[^;]+permit_entries TO anon/);
  });
  it("allows the Admin role to read entries across owners", () => {
    expect(readPolicy).toContain("OR public.has_role(auth.uid(), 'admin')");
    expect(sql).toContain("WHERE user_id = _user_id AND role = _role");
  });
  it("does not permit users to assign themselves Admin", () => {
    expect(sql).toContain("GRANT SELECT ON public.user_roles TO authenticated");
    expect(sql).not.toMatch(/GRANT[^;]*(INSERT|UPDATE|ALL)[^;]*user_roles TO authenticated/);
    expect(sql).not.toMatch(/CREATE POLICY[^;]+user_roles FOR (INSERT|UPDATE|ALL)/);
  });
});
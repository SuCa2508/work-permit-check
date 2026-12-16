import { createFileRoute } from "@tanstack/react-router";
import Index from "@/components/PermitCheckIndex";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Melde- und Bewilligungscheck – Migrationsrecht für HR in der Schweiz" },
      { name: "description", content: "Melde- und Bewilligungscheck für HR in der Schweiz (AIG, VZAE, FZA, AsylG, DBG)." },
      { property: "og:title", content: "Melde- und Bewilligungscheck – Migrationsrecht für HR in der Schweiz" },
      { property: "og:description", content: "Melde- und Bewilligungscheck für HR in der Schweiz." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

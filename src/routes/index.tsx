import { createFileRoute } from "@tanstack/react-router";
import Index from "@/components/PermitCheckIndex";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PermitCheck CH – Bewilligungs- und Meldepflicht-Check für HR" },
      { name: "description", content: "Bewilligungs- und Meldepflicht-Check für HR in der Schweiz (AIG, VZAE, FZA, AsylG, DBG)." },
      { property: "og:title", content: "PermitCheck CH – Bewilligungs- und Meldepflicht-Check für HR" },
      { property: "og:description", content: "Bewilligungs- und Meldepflicht-Check für HR in der Schweiz." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

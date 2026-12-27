import { TeamTracker } from "@/components/team-tracker"
import { pageMetadata } from "@/lib/page-metadata"

export const metadata = pageMetadata({
  path: "/valorant",
  title: "Valorant VCT EMEA | Team Heretics",
  description: "Resultados y próximos partidos de Team Heretics en Valorant (VCT EMEA).",
})

export default function ValorantPage() { return <TeamTracker team="valorant" /> }
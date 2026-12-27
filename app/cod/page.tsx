import { TeamTracker } from "@/components/team-tracker"
import { pageMetadata } from "@/lib/page-metadata"

export const metadata = pageMetadata({
  path: "/cod",
  title: "Call of Duty CDL + EWC | Team Heretics",
  description: "Resultados y próximos partidos de Miami Heretics (Team Heretics) en Call of Duty (CDL + EWC).",
})

export default function CodPage() { return <TeamTracker team="cod" /> }
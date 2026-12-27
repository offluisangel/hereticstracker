import { TeamTracker } from "@/components/team-tracker"
import { pageMetadata } from "@/lib/page-metadata"

export const metadata = pageMetadata({
  path: "/brawlstars",
  title: "Brawl Stars BSL + BSC | Team Heretics",
  description: "Resultados y próximos partidos de Team Heretics en Brawl Stars (BSL + BSC).",
})

export default function BrawlStarsPage() { return <TeamTracker team="brawlstars" /> }
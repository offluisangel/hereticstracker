import { TeamTracker } from "@/components/team-tracker"
import { pageMetadata } from "@/lib/page-metadata"

export const metadata = pageMetadata({
  path: "/r6s",
  title: "Rainbow Six Siege | Team Heretics",
  description: "Resultados y próximos partidos de Team Heretics en Rainbow Six Siege.",
})

export default function R6SPage() { return <TeamTracker team="r6s" /> }
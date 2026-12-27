import { TeamTracker } from "@/components/team-tracker"
import { pageMetadata } from "@/lib/page-metadata"

export const metadata = pageMetadata({
  path: "/rocketleague",
  title: "Rocket League | Team Heretics",
  description: "Resultados y próximos partidos de Team Heretics en Rocket League.",
})

export default function RocketLeaguePage() { return <TeamTracker team="rocketleague" /> }

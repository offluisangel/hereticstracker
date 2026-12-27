import { TeamTracker } from "@/components/team-tracker"
import { pageMetadata } from "@/lib/page-metadata"

export const metadata = pageMetadata({
  path: "/lol/lec",
  title: "LEC | Team Heretics",
  description: "Resultados y próximos partidos de Team Heretics en la LEC (League of Legends EMEA).",
})

export default function LecPage() { return <TeamTracker team="lec" /> }
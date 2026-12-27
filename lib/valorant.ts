export interface ValorantMatch {
  tournament_name: string
  team1: {
    name: string
    logo?: string
  }
  team2: {
    name: string
    logo?: string
  }
  match_datetime: string
  score?: {
    team: number
    opponent: number
  }
}

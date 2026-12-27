export interface MatchScore {
  team: number
  opponent: number
}

export interface Match {
  id: string
  team: string
  opponent: string
  opponentLogoUrl?: string
  tournament: string
  startTime: string
  score?: MatchScore
}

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
  score?: MatchScore
}

export const MAX_UPCOMING_MATCHES = 3
export const MAX_RECENT_MATCHES = 10

interface DatedMatch {
  startTime: string
}

export function selectMatchWindow<T extends DatedMatch>(
  matches: T[],
  now = Date.now(),
  { pastInclusive = false }: { pastInclusive?: boolean } = {},
): T[] {
  const isPast = (match: T) => {
    const time = Date.parse(match.startTime)
    return pastInclusive ? time <= now : time < now
  }
  const chronological = (a: T, b: T) => Date.parse(a.startTime) - Date.parse(b.startTime)
  const past = matches.filter(isPast).sort(chronological)
  const upcoming = matches.filter((match) => !isPast(match)).sort(chronological)
  return [...past.slice(-MAX_RECENT_MATCHES), ...upcoming.slice(0, MAX_UPCOMING_MATCHES)]
}

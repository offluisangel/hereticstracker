import type { HTMLElement } from "node-html-parser"
import { resolveLogoUrl } from "@/lib/logos"

export interface RocketLeagueMatch {
  id: string
  team: string
  opponent: string
  tournament: string
  startTime: string
  score?: {
    team: number
    opponent: number
  }
}

const TEAM_SLUG = "Team_Heretics"

export function extractRocketLeagueMatches(...roots: HTMLElement[]): RocketLeagueMatch[] {
  const matchesById = new Map<string, RocketLeagueMatch>()

  for (const card of roots.flatMap((root) => root.querySelectorAll(".match-ticker-card"))) {
    const timestamp = card.querySelector(".timer-object[data-timestamp], [data-match-timestamp], [data-timestamp]")
    const rawTimestamp =
      timestamp?.getAttribute("data-timestamp") ||
      timestamp?.getAttribute("data-match-timestamp") ||
      card.getAttribute("data-match-timestamp")
    if (!rawTimestamp || rawTimestamp === "error") continue

    const numericTimestamp = /^\d+$/.test(rawTimestamp) ? Number(rawTimestamp) : Number.NaN
    const date = Number.isFinite(numericTimestamp)
      ? new Date(numericTimestamp < 10_000_000_000 ? numericTimestamp * 1000 : numericTimestamp)
      : new Date(rawTimestamp)
    if (Number.isNaN(date.getTime())) continue

    const opponent = card
      .querySelectorAll(".match-ticker-card__opponent")
      .flatMap((entry) => entry.querySelectorAll("a[href^='/rocketleague/']"))
      .map((anchor) => anchor.getAttribute("title")?.trim() || anchor.text.trim())
      .find((name) => name.length > 0 && !/heretics/i.test(name))
    if (!opponent) continue

    const tournament =
      card.querySelector(".match-ticker-card-tournament-name a")?.text.trim() ||
      card.querySelector(".match-ticker-card-tournament-name")?.text.trim() ||
      ""
    if (!tournament) continue

    const id = `${TEAM_SLUG}-${date.getTime()}-${opponent}`
    if (matchesById.has(id)) continue
    const opponentLogoUrl = resolveLogoUrl("rocketleague", opponent)
    matchesById.set(id, {
      id,
      team: "Team Heretics",
      opponent,
      tournament,
      startTime: date.toISOString(),
      ...(opponentLogoUrl ? { opponentLogoUrl } : {}),
    })
  }

  for (const row of roots.flatMap((root) => root.querySelectorAll("tr"))) {
    const cells = row.querySelectorAll("td")
    if (cells.length < 6) continue

    const time = row.querySelector(".timer-object, [data-timestamp], [data-sort-value], [datetime]")
    const rawTimestamp =
      time?.getAttribute("data-timestamp") ||
      time?.getAttribute("data-timestamp-ms") ||
      time?.getAttribute("data-sort-value") ||
      time?.getAttribute("datetime")
    if (!rawTimestamp || rawTimestamp === "error") continue

    const numericTimestamp = /^\d+$/.test(rawTimestamp) ? Number(rawTimestamp) : Number.NaN
    const date = Number.isFinite(numericTimestamp)
      ? new Date(numericTimestamp < 10_000_000_000 ? numericTimestamp * 1000 : numericTimestamp)
      : new Date(rawTimestamp)
    if (Number.isNaN(date.getTime())) continue

    const opponentCell = cells[cells.length - 1]
    const opponentAnchor = opponentCell
      .querySelectorAll("a[href^='/rocketleague/']")
      .filter((anchor) => {
        const href = anchor.getAttribute("href") || ""
        const name = anchor.getAttribute("title")?.trim() || anchor.text.trim()
        return !href.includes("index.php") && !anchor.classList.contains("new") && name.length > 0 && !/heretics/i.test(name)
      })
      .pop()
    const tableOpponent = opponentAnchor?.getAttribute("title")?.trim() || opponentAnchor?.text.trim()
    if (!tableOpponent) continue

    const tournament = cells[3]?.querySelector("a")?.text.trim() || cells[3]?.text.trim() || ""
    if (!tournament) continue

    const scoreText = (cells[5]?.text || "").replace(/\u00a0/g, " ").trim()
    const scoreParts = scoreText.split(":").map((part) => part.trim())
    const score =
      scoreParts.length === 2 && scoreParts.every((part) => /^\d+$/.test(part))
        ? { team: Number(scoreParts[0]), opponent: Number(scoreParts[1]) }
        : undefined
    const id = `${TEAM_SLUG}-${date.getTime()}-${tableOpponent}`
    const existing = matchesById.get(id)
    if (existing && (!score || existing.score)) continue

    const opponentLogoUrl = resolveLogoUrl("rocketleague", tableOpponent)
    matchesById.set(id, {
      id,
      team: "Team Heretics",
      opponent: tableOpponent,
      tournament,
      startTime: date.toISOString(),
      ...(score ? { score } : {}),
      ...(opponentLogoUrl ? { opponentLogoUrl } : {}),
    })
  }

  const matches = [...matchesById.values()]
  const now = Date.now()
  const past = matches.filter((match) => Date.parse(match.startTime) <= now).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))
  const upcoming = matches.filter((match) => Date.parse(match.startTime) > now).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))
  return [...past.slice(-10), ...upcoming.slice(0, 3)]
}


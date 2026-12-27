import { NextResponse } from "next/server"
import { parse } from "node-html-parser"
import { cachedByKey } from "@/lib/api-cache"
import { enforceRateLimit } from "@/lib/rate-limit"
import { resolveDisplayName, resolveLogoUrl, type LeagueKey } from "@/lib/logos"

export const runtime = "nodejs"

interface LolMatch {
  id: string
  team: string
  opponent: string
  opponentLogoUrl?: string
  tournament: string
  startTime: string // ISO string
  score?: {
    team: number
    opponent: number
  }
}

// Liquipedia publica el historial en filas y el calendario en tarjetas.
const SELECTORS = {
  rows: "tr",
  cards: ".match-info",
  timer: ".timer-object",
  teamLink: "a[href^='/leagueoflegends/']",
  cardOpponentRow: ".match-info-opponent-row",
  cardTournament: ".match-info-tournament-name",
  cardScore: ".match-info-opponent-score",
}

const LIQUIPEDIA_BASE = "https://liquipedia.net/leagueoflegends"

const normalizeName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "")

const extractTeamFromHref = (href: string) => {
  const base = href.split("#")[0].split("?")[0]
  const segment = base.split("/").filter(Boolean).pop() || ""
  return segment.replace(/_/g, " ")
}

const linkDepth = (href: string) => href.split("/").filter(Boolean).length

const isSameTeam = (candidate: string, teamName: string, teamSlug: string) => {
  const n = normalizeName(candidate)
  const slugNorm = normalizeName(teamSlug)
  const slugSpaced = normalizeName(teamSlug.replace(/_/g, " "))
  const nameNorm = normalizeName(teamName)
  const initials = normalizeName(teamName.split(/\s+/).map((w) => w[0]).join(""))
  const variants = new Set([
    nameNorm,
    slugNorm,
    slugSpaced,
    initials,
    "th",
    "teamheretics",
    "lh",
    "losheretics",
    "heretics",
    "hrts",
  ])
  return variants.has(n) || n.includes("heretics")
}

const fetchTeamPage = async (teamSlug: string) => {
  const userAgent =
    process.env.LIQUIPEDIA_UA ||
    "HereticsTrackerBot/1.0 (configura LIQUIPEDIA_UA en el entorno)"
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  const url = `${LIQUIPEDIA_BASE}/api.php?action=parse&page=${encodeURIComponent(teamSlug)}&prop=text&format=json&origin=*&redirects=1`
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": userAgent,
        "Api-User-Agent": userAgent,
        Accept: "application/json,text/html;q=0.9,*/*;q=0.8",
        "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
        Referer: `${LIQUIPEDIA_BASE}/${teamSlug}`,
      },
      cache: "no-store",
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const json = (await response.json()) as { parse?: { text?: { "*"?: string } } } | null
    const html = json?.parse?.text?.["*"]
    if (typeof html !== "string" || !html.trim()) {
      throw new Error("Liquipedia response is missing page HTML")
    }
    return html
  } finally {
    clearTimeout(timeout)
  }
}

async function scrapeTeamMatches(
  teamSlug: string,
  teamName: string,
  league: LeagueKey
): Promise<LolMatch[]> {
  try {
    const root = parse(await fetchTeamPage(teamSlug))
    const matches: LolMatch[] = []
    const seen = new Set<string>()

    const maybeAdd = (entry: LolMatch) => {
      if (seen.has(entry.id)) return
      seen.add(entry.id)
      matches.push(entry)
    }

    const rows = root.querySelectorAll(SELECTORS.rows)

    for (const row of rows) {
      try {
        const timer = row.querySelector(SELECTORS.timer)
        const ts = timer?.getAttribute("data-timestamp")
        if (!ts) continue

        const start = new Date(Number(ts) * 1000)
        if (Number.isNaN(start.getTime())) continue

        const anchored = row.querySelectorAll(SELECTORS.teamLink).map((a) => ({
          text: a.text.trim(),
          href: a.getAttribute("href") || "",
        }))

        const tournamentAnchor = anchored.find(
          (a) => a.text && linkDepth(a.href) > 2
        )
        const tournamentFromLink = tournamentAnchor?.text || ""

        const teamLike = anchored.filter(
          (a) =>
            a.text &&
            linkDepth(a.href) === 2 &&
            a.text !== "View match details" &&
            !a.href.includes(":") &&
            !/_tournaments$/i.test(a.href) &&
            !/tier$/i.test(a.text)
        )

        const opponentByLink = teamLike
          .filter(
            (a) =>
              !isSameTeam(a.text, teamName, teamSlug) &&
              !isSameTeam(extractTeamFromHref(a.href), teamName, teamSlug)
          )
          .pop()

        const rawOpponent = opponentByLink?.text.trim() ?? ""
        const opponent = rawOpponent ? resolveDisplayName(league, rawOpponent) : ""
        if (!opponent || isSameTeam(opponent, teamName, teamSlug)) continue
        const opponentLogoUrl = resolveLogoUrl(league, rawOpponent)

        const cells = row.querySelectorAll("td")
        const scoreValues = (cells[5]?.text || "")
          .trim()
          .split(":")
          .map((value) => Number(value.trim()))
        const score = scoreValues.length === 2 && scoreValues.every((value) => Number.isInteger(value))
          ? { team: scoreValues[0], opponent: scoreValues[1] }
          : undefined
        const tournament =
          tournamentFromLink ||
          cells[3]?.text?.trim() ||
          cells[2]?.text?.trim() ||
          ""

        if (!tournament) continue

        maybeAdd({
          id: `${teamSlug}-${ts}-${opponent}`,
          team: teamName,
          opponent: opponent || extractTeamFromHref(opponentByLink?.href || "TBD"),
          ...(opponentLogoUrl ? { opponentLogoUrl } : {}),
          tournament,
          startTime: start.toISOString(),
          ...(score ? { score } : {}),
        })
      } catch {
        continue
      }
    }

    for (const card of root.querySelectorAll(SELECTORS.cards)) {
      try {
        const ts = card.querySelector(SELECTORS.timer)?.getAttribute("data-timestamp")
        if (!ts) continue

        const start = new Date(Number(ts) * 1000)
        if (Number.isNaN(start.getTime())) continue

        const rowNames = card
          .querySelectorAll(SELECTORS.cardOpponentRow)
          .map((row) => {
            const anchor = row.querySelector(SELECTORS.teamLink) || row.querySelector(".name")
            return anchor?.getAttribute("title")?.trim() || anchor?.text.trim() || ""
          })
          .filter(Boolean)

        let rawOpponent = rowNames.filter((n) => !isSameTeam(n, teamName, teamSlug)).pop()

        // Fallback
        if (!rawOpponent) {
          rawOpponent = card
            .querySelectorAll(SELECTORS.teamLink)
            .map((a) => ({
              text: a.getAttribute("title")?.trim() || a.text.trim(),
              href: a.getAttribute("href") || "",
            }))
            .filter((l) => l.text && linkDepth(l.href) === 2)
            .map((l) => l.text)
            .filter((n) => !isSameTeam(n, teamName, teamSlug))
            .pop()
        }
        if (!rawOpponent) continue

        const opponent = resolveDisplayName(league, rawOpponent)
        if (!opponent || isSameTeam(opponent, teamName, teamSlug)) continue
        const opponentLogoUrl = resolveLogoUrl(league, rawOpponent)

        const tournament =
          card.querySelector(SELECTORS.cardTournament)?.text.trim() ||
          card
            .querySelectorAll(SELECTORS.teamLink)
            .find((a) => linkDepth(a.getAttribute("href") || "") > 2)
            ?.getAttribute("title")
            ?.trim() ||
          ""

        const scoreCells = card.querySelectorAll(SELECTORS.cardScore).map((el) => el.text.trim())
        const score =
          scoreCells.length === 2 && scoreCells.every((value) => /^\d+$/.test(value))
            ? { team: Number(scoreCells[0]), opponent: Number(scoreCells[1]) }
            : undefined

        maybeAdd({
          id: `${teamSlug}-${ts}-${opponent}`,
          team: teamName,
          opponent,
          ...(opponentLogoUrl ? { opponentLogoUrl } : {}),
          tournament,
          startTime: start.toISOString(),
          ...(score ? { score } : {}),
        })
      } catch {
        continue
      }
    }

    for (const card of root.querySelectorAll(".match-ticker-card[data-match-timestamp]")) {
      const ts = card.getAttribute("data-match-timestamp") ?? ""
      if (!/^\d+$/.test(ts)) continue
      const start = new Date(Number(ts) * 1000)
      if (Number.isNaN(start.getTime())) continue

      const tournamentNode = card.querySelector(".match-ticker-card-tournament-name")
      const tournamentLinks = new Set(tournamentNode?.querySelectorAll(SELECTORS.teamLink))
      const opponents = new Map<string, string>()
      let hasTrackedTeam = false
      for (const anchor of card.querySelectorAll(SELECTORS.teamLink)) {
        const href = anchor.getAttribute("href") || ""
        if (tournamentLinks.has(anchor) || linkDepth(href) !== 2 || /[:?#]/.test(href)) continue
        const slug = extractTeamFromHref(href)
        const name = anchor.getAttribute("title")?.trim() || anchor.text.trim() || slug
        if (isSameTeam(slug, teamName, teamSlug) || isSameTeam(name, teamName, teamSlug)) {
          hasTrackedTeam = true
        } else {
          opponents.set(slug, name)
        }
      }
      if (!hasTrackedTeam || opponents.size !== 1) continue
      const [rawOpponent] = opponents.values()
      const tournament = tournamentNode?.text.trim()
      if (!rawOpponent || !tournament) continue

      const opponent = resolveDisplayName(league, rawOpponent)
      const opponentLogoUrl = resolveLogoUrl(league, rawOpponent)
      // The history row is parsed first, so an upcoming card cannot overwrite a score.
      maybeAdd({
        id: `${teamSlug}-${ts}-${opponent}`,
        team: teamName,
        opponent,
        ...(opponentLogoUrl ? { opponentLogoUrl } : {}),
        tournament,
        startTime: start.toISOString(),
      })
    }

    const now = Date.now()
    const past = matches
      .filter((m) => new Date(m.startTime).getTime() < now)
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
    const upcoming = matches
      .filter((m) => new Date(m.startTime).getTime() >= now)
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
      .slice(0, 3)
    const sorted = [...past.slice(-10), ...upcoming]

    console.log(`[LoL API] ${sorted.length} partidos normalizados para ${teamSlug}`)
    return sorted
  } catch (error) {
    console.error(`[LoL API] Error scraping ${teamSlug}:`, error)
    throw error
  }
}

const CACHE_TTL_MS = 300_000

export async function GET(request: Request) {
  const blocked = await enforceRateLimit(request, "lol")
  if (blocked) return blocked

  // Bound source requests even during failures, without caching an outage as successful data.
  const lec = await cachedByKey("lol:matches", CACHE_TTL_MS, () =>
    scrapeTeamMatches("Team_Heretics", "Team Heretics", "lec").catch(() => null),
  )
  return NextResponse.json({ lec: lec ?? [] }, {
    status: lec === null ? 502 : 200,
    headers: { "Cache-Control": "no-store" },
  })
}

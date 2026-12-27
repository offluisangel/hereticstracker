import { NextResponse } from "next/server"
import { parse, type HTMLElement } from "node-html-parser"
import { cachedByKey } from "@/lib/api-cache"
import { enforceRateLimit } from "@/lib/rate-limit"
import { resolveLogoUrl } from "@/lib/logos"

export const runtime = "nodejs"

interface ValorantMatch {
  tournament_name: string
  team1: { name: string; logo?: string }
  team2: { name: string; logo?: string }
  match_datetime: string
  score?: {
    team: number
    opponent: number
  }
}

const VLR_BASE = "https://www.vlr.gg"
const TEAM_NAME = "Team Heretics"
const OVERVIEW_PATH = "/team/1001/team-heretics"
const HISTORY_PATH = "/team/matches/1001/team-heretics/"
const USER_AGENT =
  process.env.VLR_USER_AGENT ||
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"

const MATCH_CARD = "a.wf-card.fc-flex.m-item"
const MAX_UPCOMING_MATCHES = 3
const MAX_RECENT_MATCHES = 10
const MAX_DETAIL_CONCURRENCY = 4
const CACHE_TTL_MS = 60_000
const COMPLETED_TIME_TTL_MS = 3_600_000

async function fetchPage(path: string, signal: AbortSignal) {
  const response = await fetch(`${VLR_BASE}${path}`, {
    headers: { "User-Agent": USER_AGENT },
    cache: "no-store",
    signal,
  })
  if (!response.ok) throw new Error(`HTTP ${response.status} en ${path}`)
  return parse(await response.text())
}

function overviewCards(root: HTMLElement) {
  const summary = root.querySelector(".team-summary-container-1")
  if (!summary || root.querySelector("h1.wf-title")?.text.trim() !== TEAM_NAME) {
    throw new Error("VLR no devolvió el resumen de Team Heretics")
  }

  const upcoming: HTMLElement[] = []
  const recent: HTMLElement[] = []
  let section: HTMLElement[] | undefined
  for (const element of summary.querySelectorAll(`h2.wf-label, ${MATCH_CARD}`)) {
    if (element.tagName === "H2") {
      const title = element.text.trim().toLowerCase()
      section = title === "upcoming matches" ? upcoming : title === "recent results" ? recent : undefined
    } else {
      if (!section) throw new Error("VLR devolvió un partido fuera de las secciones esperadas")
      section.push(element)
    }
  }
  return { upcoming, recent }
}

function historyCards(root: HTMLElement) {
  // The default team matches page is the Completed view, not the schedule.
  if (root.querySelector("h1.wf-title")?.text.trim() !== TEAM_NAME ||
      !root.querySelector(`.mod-filter a[href="${HISTORY_PATH}?group=completed"]`)) {
    throw new Error("VLR no devolvió el historial de Team Heretics")
  }
  return root.querySelectorAll(MATCH_CARD)
}

function selectCards(cards: HTMLElement[], limit: number, seen: Set<string>) {
  const selected: { card: HTMLElement; path: string; id: string }[] = []
  for (const card of cards) {
    const path = card.getAttribute("href") ?? ""
    const id = path.match(/^\/(\d+)(?:\/|$)/)?.[1]
    if (!id) throw new Error(`VLR devolvió un enlace de partido inválido: ${path}`)
    if (seen.has(id)) continue
    seen.add(id)
    selected.push({ card, path, id })
    if (selected.length === limit) break
  }
  return selected
}

async function readUtcTime(path: string, signal: AbortSignal) {
  const detail = await fetchPage(path, signal)
  const raw = detail.querySelector(".match-header-date [data-utc-ts]")?.getAttribute("data-utc-ts")?.trim() ?? ""
  const start = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)
    ? new Date(`${raw.replace(" ", "T")}Z`)
    : null
  if (!start || Number.isNaN(start.getTime())) throw new Error(`VLR no devolvió la hora UTC para ${path}`)
  return start.toISOString()
}

function readListingTime(card: HTMLElement) {
  const value = card.querySelector(".m-item-date")?.text.trim() ?? ""
  const parts = value.match(/^(\d{4})\/(\d{2})\/(\d{2})\s*(\d{1,2}):(\d{2})\s*(am|pm)$/i)
  if (!parts) return null
  const [, year, month, day, hours, minutes, period] = parts
  if (Number(hours) < 1 || Number(hours) > 12) return null
  const hour = Number(hours) % 12 + (period.toLowerCase() === "pm" ? 12 : 0)
  const calendarDate = `${year}-${month}-${day}`
  // VLR's card has no offset. Keep its displayed clock time as a best-effort historical date only.
  const start = new Date(`${calendarDate}T${String(hour).padStart(2, "0")}:${minutes}:00Z`)
  if (Number.isNaN(start.getTime())) return null
  const iso = start.toISOString()
  return iso.startsWith(`${calendarDate}T`) ? iso : null
}

async function readMatch(
  { card, path, id }: ReturnType<typeof selectCards>[number],
  completed: boolean,
  signal: AbortSignal,
): Promise<ValorantMatch> {
  const tournament = card.querySelector(".m-item-event div")?.text.trim()
  const teams = card.querySelectorAll(".m-item-team-name").map((team) => team.text.trim())
  const teamIndex = teams.indexOf(TEAM_NAME)
  if (!tournament || teams.length !== 2 || teamIndex === -1) {
    throw new Error(`VLR devolvió datos incompletos para ${path}`)
  }
  const opponent = teams[1 - teamIndex] || "TBA"
  const logo = resolveLogoUrl("vct", opponent)

  let score: ValorantMatch["score"]
  if (completed) {
    const values = card.querySelectorAll(".m-item-result span").map((span) => span.text.trim())
    if (values.length !== 2 || values.some((value) => !/^\d+$/.test(value))) {
      throw new Error(`VLR no devolvió un resultado para ${path}`)
    }
    score = { team: Number(values[teamIndex]), opponent: Number(values[1 - teamIndex]) }
  }

  const start = completed
    ? await cachedByKey(`valorant:completed-time:${id}`, COMPLETED_TIME_TTL_MS, async () => {
      try {
        return await readUtcTime(path, signal)
      } catch (error) {
        const listingTime = readListingTime(card)
        if (!listingTime) throw error
        return listingTime
      }
    })
    : await readUtcTime(path, signal)

  return {
    tournament_name: tournament,
    team1: { name: TEAM_NAME },
    team2: { name: opponent, ...(logo ? { logo } : {}) },
    match_datetime: start,
    ...(score ? { score } : {}),
  }
}

async function scrapeMatches() {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10_000)
  try {
    // Leave time for exact upcoming detail requests even if the optional history view stalls.
    const historySignal = AbortSignal.any([controller.signal, AbortSignal.timeout(4_000)])
    const [overview, history] = await Promise.all([
      fetchPage(OVERVIEW_PATH, controller.signal).then(overviewCards),
      fetchPage(HISTORY_PATH, historySignal).then(historyCards).catch((error) => {
        console.error("[Valorant API] Error obteniendo el historial de VLR:", error)
        return null
      }),
    ])

    // Both views list recent results newest-first. A completed card wins over a scheduled duplicate.
    const seen = new Set<string>()
    const recent = selectCards([...overview.recent, ...(history ?? [])], MAX_RECENT_MATCHES, seen)
    const upcoming = selectCards(overview.upcoming, MAX_UPCOMING_MATCHES, seen)
    const selected = [...upcoming, ...recent]
    if (!history && !selected.length) throw new Error("VLR no devolvió partidos y el historial no está disponible")

    const matches: ValorantMatch[] = []
    for (let i = 0; i < selected.length; i += MAX_DETAIL_CONCURRENCY) {
      const batch = await Promise.allSettled(selected.slice(i, i + MAX_DETAIL_CONCURRENCY).map(
        (match, index) => readMatch(match, i + index >= upcoming.length, controller.signal),
      ))
      for (const result of batch) {
        if (result.status === "fulfilled") matches.push(result.value)
        else console.error("[Valorant API] Partido no disponible:", result.reason)
      }
    }
    if (selected.length && !matches.length) throw new Error("VLR no devolvió fichas válidas")
    return matches.sort((a, b) => a.match_datetime.localeCompare(b.match_datetime))
  } finally {
    clearTimeout(timeout)
    controller.abort()
  }
}

export async function GET(request: Request) {
  const blocked = await enforceRateLimit(request, "valorant")
  if (blocked) return blocked

  const headers = { "Cache-Control": "no-store" }
  try {
    const matches = await cachedByKey("valorant:matches", CACHE_TTL_MS, scrapeMatches)
    return NextResponse.json(matches, { headers })
  } catch (error) {
    console.error("[Valorant API] Error en GET handler:", error)
    return NextResponse.json([], { status: 502, headers })
  }
}

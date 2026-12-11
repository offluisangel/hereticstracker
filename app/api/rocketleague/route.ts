import { NextResponse } from "next/server"
import { parse } from "node-html-parser"
import { extractRocketLeagueMatches } from "./match-parser"
import { cachedByKey } from "@/lib/api-cache"
import { enforceRateLimit } from "@/lib/rate-limit"

export const runtime = "nodejs"
export const revalidate = 300

const LIQUIPEDIA_BASE = "https://liquipedia.net/rocketleague"
const TEAM_SLUG = "Team_Heretics"
const CACHE_TTL_MS = 300_000
const MATCH_PAGES = [TEAM_SLUG, `${TEAM_SLUG}/Played_Matches`] as const

async function fetchMatchPage(page: (typeof MATCH_PAGES)[number]) {
  const userAgent = process.env.LIQUIPEDIA_UA || "HereticsTrackerBot/1.0"
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10000)

  try {
    const response = await fetch(
      `${LIQUIPEDIA_BASE}/api.php?action=parse&page=${encodeURIComponent(page)}&prop=text&format=json&origin=*&redirects=1`,
      {
        headers: {
          "User-Agent": userAgent,
          "Api-User-Agent": userAgent,
          Accept: "application/json,text/html;q=0.9,*/*;q=0.8",
          Referer: `${LIQUIPEDIA_BASE}/${page}`,
        },
        next: { revalidate: 300 },
        signal: controller.signal,
      },
    )
    if (!response.ok) throw new Error(`HTTP ${response.status}`)

    const json = (await response.json()) as { parse?: { text?: { "*"?: string } } }
    const html = json.parse?.text?.["*"]
    if (typeof html !== "string") throw new Error("Liquipedia response is missing page HTML")
    return parse(html)
  } finally {
    clearTimeout(timeout)
  }
}

export async function GET(request: Request) {
  const blocked = await enforceRateLimit(request, "rocketleague")
  if (blocked) return blocked

  try {
    const roots = []
    for (const page of MATCH_PAGES) {
      try {
        const root = await cachedByKey(`rocketleague:page:${page}`, CACHE_TTL_MS, () => fetchMatchPage(page))
        roots.push(root)
      } catch (error) {
        console.error(`[Rocket League API] Liquipedia ${page}:`, error)
      }
    }

    return NextResponse.json(extractRocketLeagueMatches(...roots), {
      headers: {
        "Cache-Control": roots.length === MATCH_PAGES.length
          ? "public, max-age=120, s-maxage=300, stale-while-revalidate=600"
          : "no-store",
      },
    })
  } catch (error) {
    console.error("[Rocket League API] Error:", error)
    return NextResponse.json([], { status: 200 })
  }
}

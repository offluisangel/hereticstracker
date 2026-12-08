import { NextResponse } from "next/server"
import { parse } from "node-html-parser"
import { extractRocketLeagueMatches, type RocketLeagueMatch } from "./match-parser"
import { cachedByKey } from "@/lib/api-cache"
import { enforceRateLimit } from "@/lib/rate-limit"

export const runtime = "nodejs"
export const revalidate = 300

const LIQUIPEDIA_BASE = "https://liquipedia.net/rocketleague"
const TEAM_SLUG = "Team_Heretics"
const CACHE_TTL_MS = 300_000

async function scrapeMatches(): Promise<RocketLeagueMatch[]> {
  const userAgent = process.env.LIQUIPEDIA_UA || "HereticsTrackerBot/1.0"
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10000)

  try {
    const response = await fetch(
      `${LIQUIPEDIA_BASE}/api.php?action=parse&page=${TEAM_SLUG}&prop=text&format=json&origin=*&redirects=1`,
      {
        headers: {
          "User-Agent": userAgent,
          "Api-User-Agent": userAgent,
          Accept: "application/json,text/html;q=0.9,*/*;q=0.8",
          Referer: `${LIQUIPEDIA_BASE}/${TEAM_SLUG}`,
        },
        next: { revalidate: 300 },
        signal: controller.signal,
      },
    )
    if (!response.ok) throw new Error(`HTTP ${response.status}`)

    const json = (await response.json()) as { parse?: { text?: { "*"?: string } } }
    const html = json.parse?.text?.["*"]
    if (!html) return []

    const root = parse(html)
    return extractRocketLeagueMatches(root)
  } finally {
    clearTimeout(timeout)
  }
}

export async function GET(request: Request) {
  const blocked = await enforceRateLimit(request, "rocketleague")
  if (blocked) return blocked

  try {
    const matches = await cachedByKey("rocketleague:matches", CACHE_TTL_MS, scrapeMatches)
    return NextResponse.json(matches, {
      headers: { "Cache-Control": "public, max-age=120, s-maxage=300, stale-while-revalidate=600" },
    })
  } catch (error) {
    console.error("[Rocket League API] Error:", error)
    return NextResponse.json([], { status: 200 })
  }
}

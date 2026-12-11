import assert from "node:assert/strict"
import { test } from "node:test"
import { GET } from "./route"
import { parse } from "node-html-parser"
import { extractRocketLeagueMatches } from "./match-parser"
import { resolveLogoUrl, resolveDisplayName } from "@/lib/logos"

const html = `
  <div class="match-ticker-card" data-match-timestamp="1796832000">
    <div class="match-ticker-card__opponents">
      <div class="match-ticker-card__opponent"><a href="/rocketleague/Team_Heretics" title="Team Heretics">TH</a></div>
      <div class="match-ticker-card__opponent"><a href="/rocketleague/PWR" title="PWR">PWR</a></div>
    </div>
    <div class="match-ticker-card-tournament-name"><a>RLCS 2027 - Kick-Off</a></div>
  </div>`

const tournament = "RLCS 2027 - Kick-Off"

function playedRow(timestamp: number, opponent: string, slug: string, teamScore: number, opponentScore: number) {
  return `<tr>
    <td data-sort-value="${timestamp}"><span class="timer-object" data-timestamp="${timestamp}"></span></td>
    <td>S-Tier</td><td></td><td><a>${tournament}</a></td>
    <td><div class="generic-label" data-label-type="result-win"></div></td>
    <td><span>${teamScore}</span>&#160;&#58;&#160;<span>${opponentScore}</span></td>
    <td><a href="/rocketleague/${slug}" title="${opponent}">${opponent}</a></td>
  </tr>`
}

function tickerCard(timestamp: number, name: string, slug: string) {
  return `<div class="match-ticker-card" data-match-timestamp="${timestamp}">
    <div class="match-ticker-card__opponent"><a href="/rocketleague/Team_Heretics" title="Team Heretics">TH</a></div>
    <div class="match-ticker-card__opponent"><a href="/rocketleague/${slug}" title="${name}">${name}</a></div>
    <div class="match-ticker-card-tournament-name"><a>${tournament}</a></div>
  </div>`
}

function match(timestamp: number, opponent: string, score?: { team: number; opponent: number }) {
  const opponentLogoUrl = resolveLogoUrl("rocketleague", opponent)
  return {
    id: `Team_Heretics-${timestamp * 1000}-${opponent}`,
    team: "Team Heretics",
    opponent,
    tournament,
    startTime: new Date(timestamp * 1000).toISOString(),
    ...(score ? { score } : {}),
    ...(opponentLogoUrl ? { opponentLogoUrl } : {}),
  }
}

test("the overview ticker retains its match data and configured opponent logo", () => {
  assert.deepEqual(extractRocketLeagueMatches(parse(html)), [match(1796832000, "PWR")])
  assert.ok(resolveLogoUrl("rocketleague", "PWR"))
  assert.equal(resolveDisplayName("rocketleague", "PWR"), "PWR")
  assert.equal(resolveLogoUrl("rocketleague", "Karmine Corp"), resolveLogoUrl("lec", "Karmine Corp"))
})

test("GET serves played scores and retains upcoming matches from the overview", async (t) => {
  t.mock.method(Date, "now", () => Date.parse("2026-12-10T23:00:00Z"))
  const pages: Record<string, string> = {
    Team_Heretics: tickerCard(1797001200, "NRG", "NRG") + tickerCard(1796927400, "Spacestation Gaming", "Spacestation_Gaming"),
    "Team_Heretics/Played_Matches": `<table class="table2__table"><tbody>
      ${playedRow(1796938800, "M80", "M80", 3, 2)}
      ${playedRow(1796927400, "Spacestation Gaming", "Spacestation_Gaming", 3, 0)}
    </tbody></table>`,
  }
  const sources: string[] = []
  const fetchUpstream = t.mock.method(globalThis, "fetch", async (input: string) => {
    const url = new URL(input)
    assert.equal(url.origin + url.pathname, "https://liquipedia.net/rocketleague/api.php")
    const page = url.searchParams.get("page") ?? ""
    sources.push(page)
    assert.ok(Object.hasOwn(pages, page), `Unexpected Liquipedia page: ${page}`)
    return Response.json({ parse: { text: { "*": pages[page] } } })
  })

  const response = await GET(new Request("http://localhost/api/rocketleague"))
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), [
    match(1796927400, "Spacestation Gaming", { team: 3, opponent: 0 }),
    match(1796938800, "M80", { team: 3, opponent: 2 }),
    match(1797001200, "NRG"),
  ])
  assert.equal(fetchUpstream.mock.callCount(), 2)
  assert.deepEqual(sources.sort(), ["Team_Heretics", "Team_Heretics/Played_Matches"])
})

import assert from "node:assert/strict"
import { test } from "node:test"
import { GET } from "./route"
import { resolveLogoUrl } from "@/lib/logos"

const request = () => new Request("http://localhost/api/lol")

function mediaWikiPage(html: string) {
  return Response.json({ parse: { text: { "*": html } } })
}

function playedRow(timestamp: number, score: string) {
  return `<table><tr>
    <td><span class="timer-object" data-timestamp="${timestamp}"></span></td>
    <td>S-Tier</td><td></td><td><a href="/leagueoflegends/LEC/2027/Winter">LEC Winter</a></td>
    <td></td><td>${score}</td>
    <td><a href="/leagueoflegends/G2_Esports">G2 Esports</a></td>
  </tr></table>`
}

function tickerCard(timestamp: number) {
  return `<div class="match-ticker-card" data-match-timestamp="${timestamp}" data-match-timezone-offset="3600">
    <a href="/leagueoflegends/Team_Heretics" title="Team Heretics">TH</a>
    <a href="/leagueoflegends/G2_Esports" title="G2 Esports">G2</a>
    <div class="match-ticker-card-tournament-name"><a href="/leagueoflegends/LEC/2027/Winter">LEC Winter</a></div>
  </div>`
}

function expectedMatch(timestamp: number) {
  return {
    id: `Team_Heretics-${timestamp}-G2`,
    team: "Team Heretics",
    opponent: "G2",
    opponentLogoUrl: resolveLogoUrl("lec", "G2 Esports"),
    tournament: "LEC Winter",
    startTime: new Date(timestamp * 1000).toISOString(),
  }
}

test("GET reports upstream failures without turning them into cached empty schedules", async (t) => {
  t.mock.method(console, "error", () => {})
  let now = Date.parse("2026-12-10T23:00:00Z")
  t.mock.method(Date, "now", () => now)
  let unavailable = true
  const fetchUpstream = t.mock.method(globalThis, "fetch", async () =>
    unavailable ? Response.json({ error: { code: "ratelimited" } }) : mediaWikiPage("<p>No matches scheduled.</p>"),
  )

  const failure = await GET(request())
  assert.equal(failure.status, 502)
  assert.equal(failure.headers.get("cache-control"), "no-store")
  assert.deepEqual(await failure.json(), { lec: [] })

  unavailable = false
  assert.equal(fetchUpstream.mock.callCount(), 1)
  now += 299_999
  const throttledFailure = await GET(request())
  assert.equal(throttledFailure.status, 502)
  assert.equal(throttledFailure.headers.get("cache-control"), "no-store")
  assert.deepEqual(await throttledFailure.json(), { lec: [] })
  assert.equal(fetchUpstream.mock.callCount(), 1)
  now += 1
  const recovered = await GET(request())
  assert.equal(recovered.status, 200)
  assert.deepEqual(await recovered.json(), { lec: [] })
  assert.equal(fetchUpstream.mock.callCount(), 2)
})

test("GET serves the current Liquipedia ticker next to the existing scored history", async (t) => {
  const upcoming = 1800123300
  const past = upcoming - 86_400
  t.mock.method(Date, "now", () => (upcoming - 3600) * 1000)
  const fetchUpstream = t.mock.method(globalThis, "fetch", async (input: string) => {
    const url = new URL(input)
    assert.equal(url.origin + url.pathname, "https://liquipedia.net/leagueoflegends/api.php")
    assert.equal(url.searchParams.get("page"), "Team_Heretics")
    return mediaWikiPage(tickerCard(upcoming) + playedRow(past, "2 : 1"))
  })

  const response = await GET(request())
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { lec: [
    { ...expectedMatch(past), score: { team: 2, opponent: 1 } },
    expectedMatch(upcoming),
  ] })
  assert.equal(fetchUpstream.mock.callCount(), 1)
})

test("GET refreshes a match at the cache boundary, preserving its ID and JSON shape", async (t) => {
  const start = Date.parse("2027-02-15T19:00:00Z")
  let now = start - 60_000
  t.mock.method(Date, "now", () => now)
  let sheet = tickerCard(start / 1000)
  const cacheOptions: Array<{ cache?: RequestCache; next?: unknown }> = []
  const fetchUpstream = t.mock.method(globalThis, "fetch", async (_input: string, options?: RequestInit) => {
    cacheOptions.push(options ?? {})
    return mediaWikiPage(sheet)
  })
  const match = expectedMatch(start / 1000)

  const scheduled = await GET(request())
  assert.equal(scheduled.status, 200)
  assert.deepEqual(await scheduled.json(), { lec: [match] })
  assert.equal(fetchUpstream.mock.callCount(), 1)

  sheet = tickerCard(start / 1000) + playedRow(start / 1000, "1 : 2")
  now += 299_999
  assert.deepEqual(await (await GET(request())).json(), { lec: [match] })
  assert.equal(fetchUpstream.mock.callCount(), 1)

  now += 1
  const played = await GET(request())
  assert.equal(played.status, 200)
  assert.deepEqual(await played.json(), { lec: [{ ...match, score: { team: 1, opponent: 2 } }] })
  assert.equal(fetchUpstream.mock.callCount(), 2)
  assert.equal(played.headers.get("cache-control"), "no-store")
  assert.ok(cacheOptions.every(({ cache, next }) => cache === "no-store" && next === undefined))
})

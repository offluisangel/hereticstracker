import assert from "node:assert/strict"
import { test } from "node:test"
import { GET } from "./route"
import { resolveLogoUrl } from "@/lib/logos"

const base = "https://www.vlr.gg"
const overview = "/team/1001/team-heretics"
const history = "/team/matches/1001/team-heretics/"
const barca = "/801907/team-heretics-vs-bar-a-esports-vct-2027-emea-kickoff-ur1"
const teamName = "Team Heretics"
const kickoff = "VCT 27: EMEA Kickoff"
const stage = "VCT 26: EMEA Stage 2"
const request = () => new Request("http://localhost/api/valorant")

type Score = [team: number, opponent: number]

function card({ href, opponent, tournament, score, reversed = false, date = "2026/08/14", time = "10:00 am" }: {
  href: string; opponent: string; tournament: string; score?: Score; reversed?: boolean; date?: string; time?: string
}) {
  const teams = reversed ? [opponent, teamName] : [teamName, opponent]
  const scores = reversed ? score?.slice().reverse() : score
  return `<div><a href="${href}" class="wf-card fc-flex m-item">
    <div class="m-item-event text-of"><div class="text-of">${tournament}</div> UR1</div>
    <span class="m-item-team-name">${teams[0]}</span>
    <div class="m-item-result fc-flex ${score ? (score[0] > score[1] ? "mod-win" : "mod-loss") : "mod-tbd"}">
      ${scores ? `<span>${scores[0]}</span><div>:</div><span>${scores[1]}</span>` : '<span class="rm-item-score-eta">2w 5d</span>'}
    </div>
    <span class="m-item-team-name">${teams[1]}</span>
    <div class="m-item-date"><div>${date}</div>${time}</div>
  </a></div>`
}

function overviewHtml(upcoming: string[], recent: string[]) {
  return `<h1 class="wf-title">${teamName}</h1><div class="team-summary-container"><div class="team-summary-container-1">
    <h2 class="wf-label mod-large">Upcoming matches</h2>${upcoming.join("")}
    <h2 class="wf-label mod-large">Recent Results</h2>${recent.join("")}
  </div></div>`
}

function historyHtml(recent: string[]) {
  return `<h1 class="wf-title">${teamName}</h1><span class="btn mod-filter js-dropdown">
    Completed <span class="wf-dropdown mod-all"><a href="${history}?group=upcoming">Upcoming</a>
    <a href="${history}?group=completed">Completed</a></span></span>${recent.join("")}`
}

function detailHtml(utc: string) {
  return `<div data-utc-ts="2027-01-01 00:00:00"></div><div class="match-header-date">
    <div class="moment-tz-convert" data-utc-ts="${utc}">Local time</div>
  </div>`
}

function match(tournament: string, opponent: string, utc: string, score?: Score) {
  const logo = resolveLogoUrl("vct", opponent)
  return {
    tournament_name: tournament,
    team1: { name: teamName },
    team2: { name: opponent, ...(logo ? { logo } : {}) },
    match_datetime: `${utc.replace(" ", "T")}.000Z`,
    ...(score ? { score: { team: score[0], opponent: score[1] } } : {}),
  }
}

async function assertUncachedFailure(response: Response) {
  assert.equal(response.status, 502)
  assert.equal(response.headers.get("Cache-Control"), "no-store")
  assert.deepEqual(await response.json(), [])
}

test("GET does not serve or cache an upstream outage as an empty success", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }))
  t.mock.method(console, "error", () => {})

  await assertUncachedFailure(await GET(request()))
  const calls = upstream.mock.callCount()
  await assertUncachedFailure(await GET(request()))
  assert.equal(upstream.mock.callCount(), calls * 2)
})

test("GET rejects an HTTP 200 block page instead of publishing empty matches", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("<html><title>Access denied</title></html>"))
  t.mock.method(console, "error", () => {})
  await assertUncachedFailure(await GET(request()))
})

test("GET does not substitute a list's local time for an upcoming match without exact UTC", async (t) => {
  const scheduled = card({ href: barca, opponent: "Barça eSports", tournament: kickoff })
  t.mock.method(globalThis, "fetch", async (input: string) => {
    const path = new URL(input).pathname
    if (path === overview) return new Response(overviewHtml([scheduled], []))
    if (path === history) return new Response(historyHtml([]))
    return new Response('<div class="match-header-date">10:00 am</div>')
  })
  t.mock.method(console, "error", () => {})
  await assertUncachedFailure(await GET(request()))
})

test("GET keeps completed scores after a detail 404 and reuses completed times across refreshes", async (t) => {
  let now = Date.parse("2026-12-27T00:00:00Z")
  t.mock.method(Date, "now", () => now)
  const historic = "/729678/eintracht-frankfurt-vs-team-heretics-vct-2026-emea-stage-2-lr2"
  const played = card({ href: historic, opponent: "Eintracht Frankfurt", tournament: stage, score: [0, 2] })
  const scheduled = card({ href: barca, opponent: "Barça eSports", tournament: kickoff,
    date: "2027/01/15", time: "10:00 am" })
  const paths: string[] = []
  t.mock.method(globalThis, "fetch", async (input: string) => {
    const path = new URL(input).pathname
    paths.push(path)
    if (path === overview) return new Response(overviewHtml([scheduled], []))
    if (path === history) return new Response(historyHtml([played]))
    if (path === barca) return new Response(detailHtml("2027-01-15 11:00:00"))
    assert.equal(path, historic)
    return new Response(null, { status: 404 })
  })

  for (const calls of [[overview, history, historic, barca], [overview, history, barca]]) {
    const response = await GET(request())
    assert.equal(response.status, 200)
    assert.equal(response.headers.get("Cache-Control"), "no-store")
    assert.deepEqual(await response.json(), [
      match(stage, "Eintracht Frankfurt", "2026-08-14 10:00:00", [0, 2]),
      match(kickoff, "Barça eSports", "2027-01-15 11:00:00"),
    ])
    assert.deepEqual(paths.splice(0).sort(), calls.sort())
    now += 61_000
  }
})

test("GET serves overview fixtures and scores when only match history is down", async (t) => {
  t.mock.method(Date, "now", () => Date.parse("2026-12-29T00:00:00Z"))
  t.mock.method(console, "error", () => {})
  const historic = "/729675/team-heretics-vs-natus-vincere-vct-2026-emea-stage-2-lr1"
  const played = card({ href: historic, opponent: "Natus Vincere", tournament: stage, score: [2, 0] })
  const scheduled = card({ href: barca, opponent: "Barça eSports", tournament: kickoff })
  const paths: string[] = []
  t.mock.method(globalThis, "fetch", async (input: string) => {
    const path = new URL(input).pathname
    paths.push(path)
    if (path === overview) return new Response(overviewHtml([scheduled], [played]))
    if (path === history) return new Response(null, { status: 503 })
    if (path === barca) return new Response(detailHtml("2027-01-15 11:00:00"))
    assert.equal(path, historic)
    return new Response(detailHtml("2026-08-12 12:00:00"))
  })

  const response = await GET(request())
  assert.equal(response.status, 200)
  assert.equal(response.headers.get("Cache-Control"), "no-store")
  assert.deepEqual(await response.json(), [
    match(stage, "Natus Vincere", "2026-08-12 12:00:00", [2, 0]),
    match(kickoff, "Barça eSports", "2027-01-15 11:00:00"),
  ])
  assert.deepEqual(paths.sort(), [overview, history, historic, barca].sort())
})

test("GET finds overview fixtures, preserves the results window, and refreshes a finished series", async (t) => {
  let now = Date.parse("2027-01-15T10:59:59Z")
  t.mock.method(Date, "now", () => now)
  const previous = Array.from({ length: 11 }, (_, index) => ({
    href: `/${729678 - index}/vct-stage-2`,
    opponent: index === 0 ? "Natus Vincere" : `Opponent ${index}`,
    utc: `2026-08-${14 - index < 10 ? "0" : ""}${14 - index} 11:00:00`,
    score: [0, 2] as Score,
  }))
  const upcoming = Array.from({ length: 4 }, (_, index) => ({
    href: index === 0 ? barca : `/${801907 + index}/vct-kickoff`,
    opponent: index === 0 ? "Barça eSports" : `Next opponent ${index}`,
    utc: `2027-01-${15 + index} 11:00:00`,
  }))
  const played = { ...upcoming[0], score: [2, 1] as Score }
  const historyCards = previous.map((entry) => card({ ...entry, tournament: stage, reversed: true }))
  const details = new Map([...previous, ...upcoming].map(({ href, utc }) => [href, utc]))
  const paths: string[] = []
  const cacheModes: Array<RequestCache | undefined> = []
  let finished = false
  let activeDetails = 0
  let peakDetails = 0
  t.mock.method(globalThis, "fetch", async (input: string, init?: RequestInit) => {
    const url = new URL(input)
    assert.equal(url.origin, base)
    paths.push(url.pathname)
    cacheModes.push(init?.cache)
    if (url.pathname === history) return new Response(historyHtml(historyCards))
    if (url.pathname === overview) {
      return new Response(overviewHtml(
        upcoming.slice(finished ? 1 : 0).map((entry) => card({ ...entry, tournament: kickoff })),
        [...(finished ? [card({ ...played, tournament: kickoff })] : []), ...historyCards.slice(0, 5)],
      ))
    }
    const utc = details.get(url.pathname)
    assert.ok(utc, `Unexpected VLR match detail: ${url.pathname}`)
    activeDetails++
    peakDetails = Math.max(peakDetails, activeDetails)
    await new Promise<void>((resolve) => setImmediate(resolve))
    activeDetails--
    return new Response(detailHtml(utc))
  })

  const response = await GET(request())
  assert.equal(response.status, 200)
  const scheduled = [
    ...previous.slice(0, 10).reverse().map(({ opponent, utc, score }) => match(stage, opponent, utc, score)),
    ...upcoming.slice(0, 3).map(({ opponent, utc }) => match(kickoff, opponent, utc)),
  ]
  assert.deepEqual(await response.json(), scheduled)
  assert.equal(response.headers.get("Cache-Control"), "no-store")
  assert.deepEqual(paths.splice(0).sort(), [overview, history, ...previous.slice(0, 10).map(({ href }) => href),
    ...upcoming.slice(0, 3).map(({ href }) => href)].sort())
  assert.ok(peakDetails > 1 && peakDetails <= 4, `VLR detail concurrency was ${peakDetails}`)
  assert.ok(cacheModes.every((mode) => mode === "no-store"))

  now += 1_000 // Kickoff has passed but the series does not have a result yet.
  assert.deepEqual(await (await GET(request())).json(), scheduled)
  assert.equal(paths.length, 0)

  now += 60_000
  finished = true
  const refreshed = await GET(request())
  assert.equal(refreshed.status, 200)
  assert.deepEqual(await refreshed.json(), [
    ...scheduled.slice(1, 10),
    match(kickoff, played.opponent, played.utc, played.score),
    ...upcoming.slice(1).map(({ opponent, utc }) => match(kickoff, opponent, utc)),
  ])
  assert.deepEqual(paths.sort(), [overview, history, played.href, ...upcoming.slice(1).map(({ href }) => href)].sort())
})

test("GET preserves published scores when one upcoming detail is unavailable", async (t) => {
  t.mock.method(Date, "now", () => Date.parse("2027-02-01T00:00:00Z"))
  t.mock.method(console, "error", () => {})
  const upcoming = "/810001/team-heretics-vs-barca"
  const completed = "/810002/team-heretics-vs-natus-vincere"
  const played = card({ href: completed, opponent: "Natus Vincere", tournament: stage, score: [2, 1] })
  const scheduled = card({ href: upcoming, opponent: "Barça eSports", tournament: kickoff })
  t.mock.method(globalThis, "fetch", async (input: string) => {
    const path = new URL(input).pathname
    if (path === overview) return new Response(overviewHtml([scheduled], [played]))
    if (path === history) return new Response(historyHtml([played]))
    if (path === upcoming) return new Response(null, { status: 503 })
    assert.equal(path, completed)
    return new Response(detailHtml("2027-01-30 11:00:00"))
  })
  const response = await GET(request())
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), [match(stage, "Natus Vincere", "2027-01-30 11:00:00", [2, 1])])
})

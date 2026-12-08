import assert from "node:assert/strict"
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

assert.deepEqual(extractRocketLeagueMatches(parse(html)), [
  {
    id: "Team_Heretics-1796832000000-PWR",
    team: "Team Heretics",
    opponent: "PWR",
    tournament: "RLCS 2027 - Kick-Off",
    startTime: "2026-12-09T16:00:00.000Z",
  },
])

assert.equal(resolveLogoUrl("rocketleague", "PWR"), undefined)
assert.equal(resolveDisplayName("rocketleague", "PWR"), "PWR")
assert.equal(resolveLogoUrl("rocketleague", "Karmine Corp"), resolveLogoUrl("lec", "Karmine Corp"))

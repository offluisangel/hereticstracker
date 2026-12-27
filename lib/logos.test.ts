import assert from "node:assert/strict"
import test from "node:test"
import { resolveDisplayName, resolveLogoUrl } from "./logos"

test("reuse an existing crest for the same full team name in another game", () => {
  const logo = resolveLogoUrl("r6s", "Twisted Minds")
  assert.ok(logo)
  assert.equal(resolveLogoUrl("rocketleague", "Twisted Minds"), logo)
  assert.equal(resolveLogoUrl("brawl", "TWISTED MINDS"), logo)
  assert.equal(resolveLogoUrl("brawl", "Twisted Minds Academy"), undefined)
  assert.equal(resolveLogoUrl("rocketleague", "M80"), undefined)
})

test("league-specific aliases and display names take precedence", () => {
  assert.equal(resolveLogoUrl("lec", "G2"), resolveLogoUrl("lec", "G2 Esports"))
  assert.notEqual(resolveLogoUrl("cdl", "G2"), resolveLogoUrl("lec", "G2"))
  assert.equal(resolveDisplayName("rocketleague", "twistedminds"), "Twisted Minds")
})

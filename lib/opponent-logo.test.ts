import assert from "node:assert/strict"
import { test } from "node:test"
import { createOpponentLogoLookup, opponentSetKey, selectOpponentLogo } from "./opponent-logo"

const opponent = "Team Vitality"
const commons = "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Vitality.svg/120px-Vitality.svg.png"
const configured = "https://cdn.example.org/Vitality.svg"

test("uses Commons when present, preserving the configured logo while loading or on a miss", () => {
  assert.deepEqual(selectOpponentLogo(opponent, undefined, configured), { src: configured })
  assert.deepEqual(selectOpponentLogo(opponent, commons, configured), { src: commons })
  assert.deepEqual(selectOpponentLogo(opponent, commons, undefined), { src: commons })
  assert.deepEqual(selectOpponentLogo(opponent, undefined, "/logos/vitality.svg"), { src: "/logos/vitality.svg" })
})

test("falls back to configured after a broken Commons image, then to initials without retrying a broken URL", () => {
  assert.deepEqual(selectOpponentLogo(opponent, commons, configured, new Set([commons])), { src: configured })
  assert.deepEqual(selectOpponentLogo(opponent, commons, configured, new Set([commons, configured])), { initials: "TV" })
  assert.deepEqual(selectOpponentLogo(opponent, commons, commons, new Set([commons])), { initials: "TV" })
  assert.deepEqual(selectOpponentLogo(opponent, undefined, configured, new Set([configured])), { initials: "TV" })
  assert.deepEqual(selectOpponentLogo(opponent, commons, configured, new Set([configured])), { src: commons })
})

test("uses a verified official club domain after Commons and configured logos fail", () => {
  const club = "https://a.favicon.im/fcbarcelona.com?larger=true&throw-error-on-404=true"
  assert.deepEqual(selectOpponentLogo("Barça eSports", undefined, undefined), { src: club })
  assert.deepEqual(selectOpponentLogo("barca esports", undefined, configured), { src: configured })
  assert.deepEqual(selectOpponentLogo("Barça eSports", commons, undefined, new Set([commons])), { src: club })
  assert.deepEqual(selectOpponentLogo("Barça eSports", commons, configured, new Set([commons, configured, club])), { initials: "BE" })
  assert.deepEqual(selectOpponentLogo("Unknown Esports", undefined, undefined), { initials: "UE" })
  assert.deepEqual(selectOpponentLogo("NRG", undefined, undefined), { src: "https://a.favicon.im/nrg.gg?larger=true&throw-error-on-404=true" })
})

test("renders concise initials when there is no image", () => {
  assert.deepEqual(selectOpponentLogo("  Équipe   Røkkr Pro  ", undefined, ""), { initials: "ÉR" })
  assert.deepEqual(selectOpponentLogo("Fnatic", undefined, undefined), { initials: "FN" })
  assert.deepEqual(selectOpponentLogo(" ", undefined, undefined), { initials: "?" })
})

test("never selects a Liquipedia image and only accepts HTTPS Commons raster URLs as automatic logos", () => {
  for (const url of [
    "https://liquipedia.net/commons/image.png",
    "//cdn.liquipedia.net/image.png",
    "https://CDN.LIQUIPEDIA.NET./image.png",
  ]) {
    assert.deepEqual(selectOpponentLogo(opponent, url, url), { initials: "TV" })
  }
  for (const url of [
    "http://upload.wikimedia.org/logo.png",
    "https://upload.wikimedia.org/logo.svg",
    "https://upload.wikimedia.org.example.org/logo.png",
  ]) {
    assert.deepEqual(selectOpponentLogo(opponent, url, configured), { src: configured })
  }
})

const settle = () => new Promise<void>((done) => setImmediate(done))

test("resolves each non-empty visible set once across reordered, duplicate and returning rows; discards stale results", async () => {
  const requests: { names: string[]; complete: (logos: Map<string, string>) => void }[] = []
  const lookup = createOpponentLogoLookup((names) => new Promise((complete) => requests.push({ names, complete })))
  const seen: Map<string, string>[] = []
  const publish = (logos: Map<string, string>) => seen.push(logos)
  const oldKey = opponentSetKey([opponent, "G2", opponent, " "])
  const cancel = lookup(oldKey, publish)
  lookup(opponentSetKey([]), publish)
  await settle()
  assert.deepEqual(requests.map(({ names }) => names), [["G2", opponent]])
  assert.deepEqual(seen, [])

  cancel?.()
  const currentKey = opponentSetKey([" G2", "G2"])
  const unsubscribe = lookup(currentKey, publish)
  await settle()
  assert.deepEqual(requests.map(({ names }) => names), [["G2", opponent], [" G2", "G2"]])
  const latest = new Map([[" G2", commons]])
  requests[1].complete(latest)
  const previous = new Map([[opponent, commons]])
  requests[0].complete(previous)
  await settle()
  assert.deepEqual(seen, [latest])

  unsubscribe?.()
  const reorderedKey = opponentSetKey(["G2", opponent])
  assert.equal(reorderedKey, oldKey)
  lookup(reorderedKey, publish)
  await settle()
  assert.equal(requests.length, 2)
  assert.deepEqual(seen, [latest, previous])
})

test("a rejected lookup preserves configured fallback and is not repeated on refresh", async () => {
  let calls = 0
  const lookup = createOpponentLogoLookup(async () => {
    calls += 1
    throw new Error("offline")
  })
  const seen: ReturnType<typeof selectOpponentLogo>[] = []
  const publish = (logos: Map<string, string>) => seen.push(selectOpponentLogo(opponent, logos.get(opponent), configured))
  const stop = lookup(opponentSetKey([opponent]), publish)
  await settle()
  stop?.()
  lookup(opponentSetKey([opponent, opponent]), publish)
  await settle()
  assert.equal(calls, 1)
  assert.deepEqual(seen, [{ src: configured }, { src: configured }])
})

test("an unchanged opponent set can recover after the provider failure backoff", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 })
  let online = false
  const lookup = createOpponentLogoLookup(async () => online ? new Map([[opponent, commons]]) : new Map())
  const seen: (string | undefined)[] = []
  const publish = (logos: Map<string, string>) => seen.push(logos.get(opponent))
  const key = opponentSetKey([opponent])
  const stop = lookup(key, publish)
  await settle()
  stop?.()
  online = true
  t.mock.timers.tick(300_001)
  lookup(key, publish)
  await settle()
  assert.deepEqual(seen, [undefined, commons])
})

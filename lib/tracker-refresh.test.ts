import assert from "node:assert/strict"
import { test } from "node:test"
import { fetchApiJson } from "@/lib/http-client"
import { fetchTrackerJson, splitTrackerMatches, startTrackerRefresh } from "./tracker-refresh"

function refreshFixture(visibilityState: DocumentVisibilityState = "visible") {
  const settled: unknown[] = []
  const requests: { fresh: boolean; resolve: (data: string[]) => void; reject: (error: Error) => void }[] = []
  const visibility = Object.assign(new EventTarget(), { visibilityState })
  const focus = new EventTarget()
  const refresh = startTrackerRefresh({
    visibility,
    focus,
    load: (fresh) => new Promise<string[]>((resolve, reject) => { requests.push({ fresh, resolve, reject }) }),
    onState: (state) => settled.push(state),
  })
  const setVisibility = (state: DocumentVisibilityState) => {
    visibility.visibilityState = state
    visibility.dispatchEvent(new Event("visibilitychange"))
  }
  const fail = async (index: number) => { requests[index].reject(new Error("offline")); await Promise.resolve() }
  const complete = async (index: number, data: string[]) => { requests[index].resolve(data); await Promise.resolve() }
  const refocus = () => focus.dispatchEvent(new Event("focus"))
  return { refresh, settled, requests, setVisibility, fail, complete, refocus }
}

test("refreshes at 60 seconds while visible, pauses when hidden and refreshes on return", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] })
  const f = refreshFixture()
  t.after(f.refresh.stop)
  await f.complete(0, ["scheduled"])
  assert.deepEqual(f.requests.map((request) => request.fresh), [false])
  t.mock.timers.tick(59_999)
  assert.equal(f.requests.length, 1)
  t.mock.timers.tick(1)
  assert.deepEqual(f.requests.map((request) => request.fresh), [false, true])
  await f.complete(1, ["played"])

  f.setVisibility("hidden")
  f.refocus()
  t.mock.timers.tick(180_000)
  assert.equal(f.requests.length, 2)
  f.setVisibility("visible")
  assert.equal(f.requests.length, 3)
  await f.complete(2, ["latest"])
  f.refocus()
  assert.equal(f.requests.length, 4)
  await f.complete(3, ["newest"])
  assert.deepEqual(f.settled, [
    { status: "loading" }, { status: "ready", data: ["scheduled"] },
    { status: "ready", data: ["played"] }, { status: "ready", data: ["latest"] },
    { status: "ready", data: ["newest"] },
  ])
})

test("coalesces retry, timer and return while a request is pending, and ignores late responses after stop", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] })
  const f = refreshFixture()
  t.after(f.refresh.stop)
  f.refresh.retry()
  t.mock.timers.tick(120_000)
  f.setVisibility("hidden")
  f.setVisibility("visible")
  f.refocus()
  assert.equal(f.requests.length, 1)
  await f.complete(0, ["current"])
  t.mock.timers.tick(60_000)
  assert.equal(f.requests.length, 2)
  f.refresh.stop()
  await f.complete(1, ["late"])
  f.setVisibility("visible")
  f.refocus()
  f.refresh.retry()
  t.mock.timers.tick(120_000)
  assert.equal(f.requests.length, 2)
  assert.deepEqual(f.settled, [{ status: "loading" }, { status: "ready", data: ["current"] }])
})

test("keeps the last good response through a transient failure and accepts a later successful empty response", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] })
  const f = refreshFixture()
  t.after(f.refresh.stop)
  await f.complete(0, ["current"])
  f.refocus()
  assert.equal(f.requests.length, 2)
  await f.fail(1)
  assert.deepEqual(f.settled, [{ status: "loading" }, { status: "ready", data: ["current"] }])
  f.refocus()
  await f.complete(2, [])
  assert.deepEqual(f.settled.at(-1), { status: "ready", data: [] })
})

test("keeps initial loading and error states and allows manual retry", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] })
  const f = refreshFixture()
  t.after(f.refresh.stop)
  await f.fail(0)
  f.refresh.retry()
  await f.complete(1, [])
  assert.deepEqual(f.requests.map((request) => request.fresh), [false, true])
  assert.deepEqual(f.settled, [
    { status: "loading" }, { status: "error" }, { status: "loading" }, { status: "ready", data: [] },
  ])
})

test("uses a prefetched response for initial load but bypasses the client and browser caches on refresh", async (t) => {
  const url = "/api/tracker-refresh-test"
  const requests: { url: string; cache: RequestCache | undefined }[] = []
  t.mock.method(globalThis, "fetch", async (input: string, init?: RequestInit) => {
    requests.push({ url: input, cache: init?.cache })
    return Response.json(requests.length)
  })
  await fetchApiJson(url)
  assert.equal(await fetchTrackerJson(url, false), 1)
  assert.equal(await fetchTrackerJson(url, true), 2)
  assert.equal(await fetchTrackerJson(url, true), 3)
  assert.deepEqual(requests, [
    { url, cache: undefined }, { url: `${url}?tracker=refresh`, cache: "no-store" },
    { url: `${url}?tracker=refresh`, cache: "no-store" },
  ])
})

test("elapsed time leaves an unscored match pending until its result arrives, preserving list order", () => {
  const now = Date.parse("2026-06-10T12:00:00Z")
  const match = (id: string, offset: number, result: "W" | "L" | "-" = "-") => ({
    id, date: new Date(now + offset).toISOString(), result,
  })
  const earlier = match("earlier", -3)
  const starting = match("starting", 0)
  const next = match("next", 1)
  const later = match("later", 2)
  const win = match("win", -1, "W")
  const loss = match("loss", -2, "L")
  assert.deepEqual(splitTrackerMatches([earlier, later, loss, starting, win, next], now), {
    scheduled: [next, later], pending: [starting, earlier], recent: [win, loss],
  })
  const finished = { ...starting, result: "L" as const }
  assert.deepEqual(splitTrackerMatches([earlier, later, loss, finished, win, next], now), {
    scheduled: [next, later], pending: [earlier], recent: [finished, win, loss],
  })
})

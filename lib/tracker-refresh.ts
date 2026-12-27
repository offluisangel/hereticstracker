import { fetchApiJson } from "@/lib/http-client"

const REFRESH_INTERVAL_MS = 60_000

export type TrackerRefreshState<T> = { status: "loading" } | { status: "error" } | { status: "ready"; data: T }

type RefreshEvents = Pick<EventTarget, "addEventListener" | "removeEventListener">

type RefreshOptions<T> = {
  visibility: RefreshEvents & Pick<Document, "visibilityState">
  focus: RefreshEvents
  load: (fresh: boolean) => Promise<T>
  onState: (state: TrackerRefreshState<T>) => void
}

export function fetchTrackerJson<T>(url: string, fresh: boolean) {
  // Keep the initial hover prefetch, but do not let it satisfy later refreshes.
  return fresh
    ? fetchApiJson<T>(`${url}?tracker=refresh`, { cache: "no-store", cacheTtlMs: 0 })
    : fetchApiJson<T>(url)
}

export function startTrackerRefresh<T>({ visibility, focus, load, onState }: RefreshOptions<T>) {
  let active = true
  let inFlight = false
  let hasData = false
  let timer: ReturnType<typeof setInterval> | undefined

  const refresh = async (fresh: boolean) => {
    if (!active || inFlight) return
    inFlight = true
    if (!hasData) onState({ status: "loading" })
    try {
      const data = await load(fresh)
      if (!active) return
      hasData = true
      onState({ status: "ready", data })
    } catch {
      if (active && !hasData) onState({ status: "error" })
    } finally {
      inFlight = false
    }
  }

  const visible = () => visibility.visibilityState === "visible"
  const refreshVisible = () => { if (visible()) void refresh(true) }
  const syncTimer = () => {
    if (timer !== undefined) clearInterval(timer)
    timer = visible() ? setInterval(refreshVisible, REFRESH_INTERVAL_MS) : undefined
  }
  const onVisibilityChange = () => {
    syncTimer()
    refreshVisible()
  }

  visibility.addEventListener("visibilitychange", onVisibilityChange)
  focus.addEventListener("focus", refreshVisible)
  syncTimer()
  void refresh(false)

  return {
    retry: () => { void refresh(true) },
    stop: () => {
      active = false
      if (timer !== undefined) clearInterval(timer)
      visibility.removeEventListener("visibilitychange", onVisibilityChange)
      focus.removeEventListener("focus", refreshVisible)
    },
  }
}

export function splitTrackerMatches<T extends { date: string; result: "W" | "L" | "-" }>(matches: T[], now: number) {
  const date = (match: T) => Date.parse(match.date)
  const newestFirst = (a: T, b: T) => date(b) - date(a)
  return {
    scheduled: matches.filter((match) => date(match) > now).sort((a, b) => date(a) - date(b)),
    pending: matches.filter((match) => date(match) <= now && match.result === "-").sort(newestFirst),
    recent: matches.filter((match) => date(match) <= now && match.result !== "-").sort(newestFirst),
  }
}

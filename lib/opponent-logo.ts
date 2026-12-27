import { clubLogoUrl } from "./club-domains"

type OpponentLogo = { src: string } | { initials: string }

type Logos = Map<string, string>

export function opponentSetKey(names: string[]) {
  // Sort without changing any names: the resolver keys results by the original strings.
  return JSON.stringify([...new Set(names.filter((name) => name.trim()))].sort())
}

export function createOpponentLogoLookup(resolve: (names: string[]) => Promise<Logos>) {
  const requests = new Map<string, { promise: Promise<Logos>; expires: number }>()

  return (key: string, onResult: (logos: Logos) => void) => {
    const names: string[] = JSON.parse(key)
    if (!names.length) return

    // Recheck the provider after its shortest backoff, even if the fixtures never change.
    const now = Date.now()
    for (const [id, entry] of requests) if (entry.expires <= now) requests.delete(id)
    let request = requests.get(key)
    if (!request) {
      const promise = Promise.resolve().then(() => resolve(names)).catch(() => new Map<string, string>())
      const entry = { promise, expires: Infinity }
      void promise.then(() => { entry.expires = Date.now() + 300_000 })
      requests.set(key, entry)
      request = entry
    }
    let active = true
    void request.promise.then((logos) => { if (active) onResult(logos) })
    return () => { active = false }
  }
}

function parseUrl(src: string, base?: string) {
  try {
    return new URL(src, base)
  } catch {
    return undefined
  }
}

function isCommonsRaster(src: string) {
  const url = parseUrl(src)
  return url?.protocol === "https:" && url.host === "upload.wikimedia.org"
    && /\.(?:png|jpe?g|webp|gif|avif|bmp|tiff?|apng)$/i.test(url.pathname)
}

function isConfiguredLogo(src: string) {
  if (!/^(?:\/|https?:\/\/)/i.test(src.trim())) return false
  const url = parseUrl(src, "https://tracker.invalid")
  const host = url?.hostname.replace(/\.$/, "")
  return !!host && host !== "liquipedia.net" && !host.endsWith(".liquipedia.net")
}

export function selectOpponentLogo(
  name: string,
  commons: string | undefined,
  configured: string | undefined,
  failed: ReadonlySet<string> = new Set(),
): OpponentLogo {
  if (commons && !failed.has(commons) && isCommonsRaster(commons)) return { src: commons }
  if (configured && !failed.has(configured) && isConfiguredLogo(configured)) return { src: configured }
  const club = clubLogoUrl(name)
  if (club && !failed.has(club)) return { src: club }

  const words = name.trim().split(/\s+/)
  const letters = words.length > 1 ? words.slice(0, 2).map((word) => [...word][0]) : [...words[0]].slice(0, 2)
  return { initials: letters.join("").toUpperCase() || "?" }
}

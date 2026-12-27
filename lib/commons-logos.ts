const API = "https://commons.wikimedia.org/w/api.php"
const UPLOAD = "https://upload.wikimedia.org"
const THUMB = "https://thumb.wikimedia.org"
const PATH = "/wikipedia/commons/"
const STORE = "tracker:commons-logos:v1"
const MAX_ENTRIES = 256
const TIMEOUT = 4_000
const DAY = 86_400_000
const HIT_TTL = 7 * DAY
const MISS_TTL = DAY
const FAILURE_TTL = 5 * 60_000
const SUFFIXES = [" Logo.webp", " logo.webp", " Logo.png", " logo.png", " Logo.svg", " logo.svg"]
const BATCH_SIZE = Math.floor(50 / SUFFIXES.length)

type Logo = { title: string; url: string }
type Entry = { logo: Logo | null; expiresAt: number }
const memory = new Map<string, Entry>()
const inFlight = new Map<string, Promise<Logo | null>>()

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : undefined
}

function teamName(name: string): string | undefined {
  const trimmed = name.normalize("NFC").trim().replace(/\s+/g, " ")
  // Keep titles literal (no MediaWiki title syntax or aliases), and bound the encoded GET size.
  if (!/^[\p{L}\p{N}][\p{L}\p{N}\p{M} .&'’!-]*$/u.test(trimmed) || encodeURIComponent(trimmed).length > 100) return
  if (trimmed.toLowerCase() === "movistar koi") return "Movistar KOI" // Commons filenames are case-sensitive after the first letter.
  const [first, ...rest] = trimmed
  return first.toUpperCase().length === first.length ? first.toUpperCase() + rest.join("") : trimmed
}

const titlesFor = (name: string) => SUFFIXES.map((suffix) => `File:${name}${suffix}`)

function rasterUrl(value: unknown, title: string): string | undefined {
  const filename = title.slice("File:".length).replace(/ /g, "_")
  const thumb = filename.endsWith(".svg")
  if (typeof value !== "string" || /[\\\s]/.test(value) ||
    !(value.startsWith(`${UPLOAD}${PATH}`) || (thumb && value.startsWith(`${THUMB}${PATH}thumb/`)))) return
  try {
    const url = new URL(value)
    if (!url.pathname.startsWith(PATH)) return
    const parts = url.pathname.slice(PATH.length).split("/").map(decodeURIComponent)
    const [first, hash, file, size] = thumb ? parts.slice(1) : parts
    if (!/^[0-9a-f]$/.test(first) || !/^[0-9a-f]{2}$/.test(hash) || !hash.startsWith(first) || file !== filename) return
    if (thumb ? parts.length !== 5 || parts[0] !== "thumb" || !size?.endsWith(`-${filename}.png`) ||
      !/^\d+px$/.test(size.slice(0, -filename.length - 5)) : parts.length !== 3) return
    // Commons can return its separate thumbnail host and analytics parameters. The same
    // validated thumbnail path is also served by upload.wikimedia.org.
    return `${UPLOAD}${url.pathname}`
  } catch { return undefined }
}

function metadataField(metadata: Record<string, unknown>, key: string): string | undefined {
  const value = record(metadata[key])?.value
  return typeof value === "string" ? value : undefined
}

const plainText = (value: string) => value.replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/gi, " ")
  .replace(/\s+/g, " ").trim().toLowerCase()

function eligible(metadata: Record<string, unknown>, name: string): boolean {
  const raw = (key: string) => metadataField(metadata, key)
  const text = (key: string) => plainText(raw(key) ?? "")
  const license = text("License")
  const short = text("LicenseShortName")
  const terms = text("UsageTerms")
  const licenseUrl = raw("LicenseUrl")?.trim() ?? ""
  const pd = license === "pd" && short === "public domain" && (!terms || terms === "public domain") &&
    (!licenseUrl || /^https?:\/\/creativecommons\.org\/publicdomain\/mark\/1\.0\/?$/.test(licenseUrl))
  const cc0 = license === "cc-zero" && short === "cc0" && (!terms || terms === "creative commons cc0 license" || terms === "cc0") &&
    (!licenseUrl || /^https?:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0\/?$/.test(licenseUrl))
  const restrictions = text("Restrictions")
  if ((!pd && !cc0) || text("AttributionRequired") !== "false" ||
    ("Copyrighted" in metadata && text("Copyrighted") !== "false") ||
    (restrictions && restrictions !== "trademarked") || text("Attribution")) return false
  for (const key of ["UsageTerms", "LicenseUrl", "Restrictions", "Attribution"]) {
    if (key in metadata && raw(key) === undefined) return false
  }
  // Trademark status alone does not prohibit identifying the team; it is not an endorsement.
  const identity = name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const esports = "e[- ]?sports"
  const role = "(?:organization|organisation|team|club)"
  const description = text("ImageDescription").replace(/ +([,.])/g, "$1")
  // The known Movistar KOI brand is unambiguous, but this file is not tagged as esports.
  if (name === "Movistar KOI" && /^movistar koi['’]s logo(?: \d{4})?\.?$/.test(description)) return true
  if (new RegExp(`\\b(?:of|for) (?:the )?${esports} ${role} ${identity}(?:$|[.!?](?: |$))|` +
    `\\b(?:of|for) ${identity},? (?:an? )?${esports} ${role}\\b`, "u").test(description)) return true
  // A broad esports category is not identity evidence for a short tag such as G2 or NRG.
  return (name.includes(" ") || name.length >= 5) && new RegExp(`\\b${esports}\\b`).test(text("Categories"))
}

function matchLogo(pages: Map<string, Record<string, unknown> | null>, name: string): Logo | null {
  for (const title of titlesFor(name)) {
    const page = pages.get(title)
    if (!page || page.ns !== 6 || !Number.isSafeInteger(page.pageid) ||
      "missing" in page || "invalid" in page || "redirect" in page) continue
    const info = Array.isArray(page.imageinfo) && page.imageinfo.length === 1 ? record(page.imageinfo[0]) : undefined
    const metadata = record(info?.extmetadata)
    const expectedMime = title.endsWith(".svg") ? "image/svg+xml" : title.endsWith(".webp") ? "image/webp" : "image/png"
    if (!info || info.mime !== expectedMime || !metadata || !eligible(metadata, name)) continue
    const url = rasterUrl(expectedMime === "image/svg+xml" ? info.thumburl : info.url, title)
    if (url) return { title, url }
  }
  return null
}

async function query(names: string[]): Promise<Map<string, Record<string, unknown> | null> | null> {
  const params = new URLSearchParams({
    action: "query", format: "json", formatversion: "2", origin: "*", prop: "imageinfo",
    iiprop: "url|mime|extmetadata", iiurlwidth: "120", iiextmetadatalanguage: "en",
    iiextmetadatafilter: "License|LicenseShortName|UsageTerms|LicenseUrl|Copyrighted|AttributionRequired|Attribution|Restrictions|ImageDescription|Categories",
    titles: names.flatMap(titlesFor).join("|"),
  })
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => { controller.abort(); resolve(null) }, TIMEOUT)
    })
    const request = async () => {
      const response = await fetch(`${API}?${params}`, { mode: "cors", credentials: "omit", redirect: "error", signal: controller.signal })
      if (!response.ok) return null
      const body = record(await response.json())
      const pages = record(body?.query)?.pages
      if (!body || "error" in body || "continue" in body || !Array.isArray(pages)) return null
      const index = new Map<string, Record<string, unknown> | null>()
      for (const value of pages) {
        const page = record(value)
        if (page && typeof page.title === "string") index.set(page.title, index.has(page.title) ? null : page)
      }
      return index
    }
    return await Promise.race([request(), timeout])
  } catch { return null }
  finally { clearTimeout(timer) }
}

function readCache(): Map<string, Entry> {
  const entries = new Map<string, Entry>()
  try {
    const raw = globalThis.localStorage?.getItem(STORE)
    if (!raw || raw.length > 256_000) return entries
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data) || data.length > MAX_ENTRIES) return entries
    const now = Date.now()
    for (const pair of data) {
      if (!Array.isArray(pair) || pair.length !== 2) continue
      const [name, value] = pair
      const entry = record(value)
      if (typeof name !== "string" || teamName(name) !== name || typeof entry?.expiresAt !== "number" ||
        !Number.isSafeInteger(entry.expiresAt) || entry.expiresAt <= now) continue
      const expiresAt = entry.expiresAt
      if (entry.logo === null && expiresAt <= now + MISS_TTL) entries.set(name, { logo: null, expiresAt })
      const title = record(entry.logo)?.title
      if (typeof title !== "string" || expiresAt > now + HIT_TTL || !titlesFor(name).includes(title)) continue
      const url = rasterUrl(record(entry.logo)?.url, title)
      if (url) entries.set(name, { logo: { url, title }, expiresAt })
    }
  } catch { /* Storage access is optional. */ }
  return entries
}

function remember(batch: Map<string, Entry>) {
  const now = Date.now()
  for (const [name, entry] of memory) if (entry.expiresAt <= now) memory.delete(name)
  for (const [name, entry] of batch) { memory.delete(name); memory.set(name, entry) }
  while (memory.size > MAX_ENTRIES) {
    const oldest = memory.keys().next()
    if (!oldest.done) memory.delete(oldest.value)
  }
  try {
    const stored = readCache()
    for (const [name, entry] of batch) { stored.delete(name); stored.set(name, entry) }
    globalThis.localStorage?.setItem(STORE, JSON.stringify([...stored].slice(-MAX_ENTRIES)))
  } catch { /* Keep in-memory entries when storage is unavailable or full. */ }
}

export async function resolveCommonsLogos(names: string[]): Promise<Map<string, string>> {
  const originals = [...new Set(names)].map((original) => [original, teamName(original)] as const)
  const stored = readCache()
  const resolutions = new Map<string, Promise<Logo | null>>()
  const missing = new Set<string>()
  const now = Date.now()
  for (const [, name] of originals) {
    if (!name || resolutions.has(name)) continue
    const cached = memory.get(name)
    const hit = cached && cached.expiresAt > now ? cached : stored.get(name)
    const task = hit ? Promise.resolve(hit.logo) : inFlight.get(name)
    if (task) resolutions.set(name, task)
    else missing.add(name)
  }
  const pending = [...missing]
  for (let offset = 0; offset < pending.length; offset += BATCH_SIZE) {
    const names = pending.slice(offset, offset + BATCH_SIZE)
    const request = query(names).then((pages) => {
      const batch = new Map<string, Entry>()
      const now = Date.now()
      for (const name of names) {
        const logo = pages ? matchLogo(pages, name) : null
        batch.set(name, { logo, expiresAt: now + (logo ? HIT_TTL : pages ? MISS_TTL : FAILURE_TTL) })
      }
      remember(batch)
      return batch
    })
    for (const name of names) {
      const task = request.then((batch) => batch.get(name)?.logo ?? null).finally(() => inFlight.delete(name))
      inFlight.set(name, task)
      resolutions.set(name, task)
    }
  }
  const results = await Promise.all(originals.map(async ([original, name]) =>
    [original, name ? await resolutions.get(name) : null] as const))
  const logos = new Map<string, string>()
  for (const [name, logo] of results) if (logo) logos.set(name, logo.url)
  return logos
}

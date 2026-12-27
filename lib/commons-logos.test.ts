import assert from "node:assert/strict"
import { test, type TestContext } from "node:test"
import { resolveCommonsLogos } from "./commons-logos"

const raster = "https://upload.wikimedia.org/wikipedia/commons/"
const field = (value: string) => ({ value, source: "commons-desc-page" })
const pd = {
  License: { value: "pd", source: "commons-templates" }, LicenseShortName: field("Public domain"),
  UsageTerms: field("Public domain"), AttributionRequired: field("false"), Copyrighted: field("False"),
}
const cc0 = {
  License: { value: "cc-zero", source: "commons-templates" }, LicenseShortName: field("CC0"),
  UsageTerms: field("Creative Commons CC0 License"), AttributionRequired: field("false"),
  LicenseUrl: field("https://creativecommons.org/publicdomain/zero/1.0/"),
}

function image(file: string, metadata: Record<string, unknown> = {}, info: Record<string, unknown> = {}) {
  const mime = file.endsWith(".svg") ? "image/svg+xml" : file.endsWith(".webp") ? "image/webp" : "image/png"
  const filename = encodeURIComponent(file.replaceAll(" ", "_"))
  return {
    pageid: 171231355, ns: 6, title: `File:${file}`,
    imageinfo: [{ url: `${raster}a/a3/${filename}`, mime,
      thumburl: `${raster}thumb/a/a3/${filename}/120px-${filename}${mime === "image/svg+xml" ? ".png" : ""}`,
      extmetadata: { Categories: field("Esports team logos|PD textlogo"), ...pd, ...metadata }, ...info }],
  }
}

function mockCommons(t: TestContext, pages: (titles: string[]) => unknown[] = () => []) {
  const requests: { url: URL; titles: string[]; init?: RequestInit }[] = []
  t.mock.method(globalThis, "fetch", async (input: string | URL, init?: RequestInit) => {
    const url = new URL(input)
    const titles = url.searchParams.get("titles")?.split("|") ?? []
    requests.push({ url, titles, init })
    const found = pages(titles)
    const returned = new Set(found.flatMap((page) => page && typeof page === "object" && "title" in page ? [page.title] : []))
    return Response.json({ batchcomplete: true, query: { pages: [
      ...found, ...titles.filter((title) => !returned.has(title)).map((title) => ({ ns: 6, title, missing: true })),
    ] } })
  })
  return requests
}

function withStorage(t: TestContext) {
  const saved = new Map<string, string>()
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage")
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value) },
  } })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous)
    else Reflect.deleteProperty(globalThis, "localStorage")
  })
  return saved
}

async function reload(label: string): Promise<typeof import("./commons-logos")> {
  const path = `./commons-logos.ts?${label}`
  return import(path)
}

test("batches exact Commons titles anonymously, preserves original keys, and prefers WebP independent of API order", async (t) => {
  const koiUrl = `${raster}1/13/Movistar_KOI_Logo.webp`
  const koi = image("Movistar KOI Logo.webp", { Categories: field("PD US|WebP logos with white background"),
    ImageDescription: field("Movistar KOI's logo 2024"), Restrictions: field("") },
  { url: `${koiUrl}?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original` })
  const requests = mockCommons(t, (titles) => titles.includes(koi.title) ? [image("Movistar KOI logo.png"), koi] : [])
  const otherNames = Array.from({ length: 19 }, (_, i) => `Batch Team ${i}`)
  const result = await resolveCommonsLogos(["Movistar KOI", " Movistar Koi ", "Movistar KOI", "G2", ...otherNames])
  assert.deepEqual(result, new Map([["Movistar KOI", koiUrl], [" Movistar Koi ", koiUrl]]))
  assert.ok(requests.length > 1 && requests.length < otherNames.length)
  for (const { url, titles, init } of requests) {
    assert.equal(url.origin + url.pathname, "https://commons.wikimedia.org/w/api.php")
    assert.equal(url.searchParams.get("origin"), "*")
    assert.equal(url.searchParams.get("formatversion"), "2")
    assert.equal(init?.credentials, "omit")
    assert.equal(init?.mode, "cors")
    assert.ok(titles.length > 0 && titles.length <= 50)
  }
  const titles = requests.flatMap(({ titles }) => titles)
  assert.equal(new Set(titles).size, titles.length)
  assert.ok(titles.includes("File:Movistar KOI Logo.webp"))
  assert.ok(!result.has("G2"))
})

test("accepts license-backed exact esports identities and uses a Commons PNG thumbnail for SVG", async (t) => {
  const logo = image("Aurora Circuit Logo.svg", { ...cc0, Categories: undefined,
    ImageDescription: field("<p>Logo of <b>Aurora Circuit</b>, an esports organization.</p>") })
  mockCommons(t, () => [logo, image("Aurora Circuit Academy Logo.webp"), image("G2 Logo.webp")])
  assert.deepEqual(await resolveCommonsLogos(["Aurora Circuit", "G2"]), new Map([["Aurora Circuit", logo.imageinfo[0].thumburl]]))
})

test("accepts the LOUD fixture with explicit esports identity and trademark notice, but rejects political NRG", async (t) => {
  const loudPath = "wikipedia/commons/thumb/9/9f/LOUD_logo.svg/120px-LOUD_logo.svg.png"
  const loud = image("LOUD logo.svg", { Categories: field("With trademark|PD textlogo|Logos of esports teams"),
    ImageDescription: field("The logo of esports organization LOUD."), Restrictions: field("trademarked") },
  { thumburl: `https://thumb.wikimedia.org/${loudPath}?utm_source=commons.wikimedia.org` })
  const nrg = image("NRG logo.png", { Categories: field("Political party logos"),
    ImageDescription: field("Logo of the National Republican Guard.") })
  const academy = image("TSM logo.png", { ImageDescription: field("The logo of esports organization TSM Academy.") })
  const requests = mockCommons(t, () => [nrg, loud, academy])
  assert.deepEqual(await resolveCommonsLogos(["LOUD", "NRG", "TSM"]), new Map([["LOUD", `https://upload.wikimedia.org/${loudPath}`]]))
  assert.ok(requests.some(({ titles }) => titles.includes(loud.title) && titles.includes(nrg.title)))
})

test("rejects ambiguous identity, redirects, conflicting licenses, restrictions, and unsafe or mismatched imagery", async (t) => {
  const cases: [string, unknown][] = [
    ["City Falcons", image("City Falcons Logo.webp", { Categories: field("Association football logos") })],
    ["Copper Jackals", image("Copper Jackals Academy Logo.webp")],
    ["Granite Owls", { ...image("Granite Owls Logo.webp"), redirect: true }],
    ["Crimson Comets", image("Crimson Comets Logo.webp", { License: field("cc-by-sa-4.0") })],
    ["Northern Lynx", image("Northern Lynx Logo.webp", { AttributionRequired: field("true") })],
    ["Thistle Wolves", image("Thistle Wolves Logo.webp", { Restrictions: field("noncommercial") })],
    ["Lunar Tigers", image("Lunar Tigers Logo.webp", { AttributionRequired: { value: false } })],
    ["Forest Owls", image("Forest Owls Logo.webp", { LicenseUrl: field("https://creativecommons.org/licenses/by/4.0/") })],
    ["Ruby Rooks", image("Ruby Rooks Logo.webp", {}, { url: "https://upload.wikimedia.org.evil.test/wikipedia/commons/a/a3/Ruby_Rooks_Logo.webp" })],
    ["Ivory Kites", image("Ivory Kites Logo.webp", {}, { url: `${raster}a/a3/Other_Team_Logo.webp` })],
    ["Silent Badgers", image("Silent Badgers Logo.svg", {}, { thumburl: `${raster}a/a3/Silent_Badgers_Logo.svg` })],
    ["Rapid Foxes", image("Rapid Foxes Logo.png", {}, { mime: "text/html" })],
    ["Sand Wasps", image("Sand Wasps Logo.webp", {}, { extmetadata: [] })],
  ]
  const requests = mockCommons(t, (titles) => cases.filter(([name]) => titles.includes(`File:${name} Logo.webp`)).map(([, page]) => page))
  assert.deepEqual(await resolveCommonsLogos(cases.map(([name]) => name)), new Map())
  assert.ok(cases.every(([name]) => requests.some(({ titles }) => titles.includes(`File:${name} Logo.webp`))))
})

test("coalesces overlapping lookups and persists hits and misses across reload until they expire", async (t) => {
  withStorage(t)
  t.mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 })
  const logo = image("Pacific Lynx Logo.webp")
  const requests = mockCommons(t, (titles) => titles.includes(logo.title) ? [logo] : [])
  const names = ["Pacific Lynx", "Unknown Club"]
  const expected = new Map([[names[0], logo.imageinfo[0].url]])
  assert.deepEqual(await Promise.all([resolveCommonsLogos(names), resolveCommonsLogos(names)]), [expected, expected])
  const fresh = await reload("persistence")
  assert.deepEqual(await fresh.resolveCommonsLogos(names), expected)
  assert.equal(requests.length, 1)
  t.mock.timers.tick(365 * 86_400_000)
  assert.deepEqual(await fresh.resolveCommonsLogos(names), expected)
  assert.equal(requests.length, 2)
})

test("does not return an unsafe URL from persisted cache", async (t) => {
  const saved = withStorage(t)
  const logo = image("Western Lynx Logo.webp")
  let online = true
  const requests = mockCommons(t, () => online ? [logo] : [])
  const names = ["Western Lynx"]
  assert.deepEqual(await resolveCommonsLogos(names), new Map([[names[0], logo.imageinfo[0].url]]))
  assert.equal(saved.size, 1)
  for (const [key, value] of saved) saved.set(key, value.replace("upload.wikimedia.org", "example.com"))
  online = false
  assert.deepEqual(await (await reload("corrupt")).resolveCommonsLogos(names), new Map())
  assert.equal(requests.length, 2)
})

test("treats malformed API responses and unavailable storage as optional", async (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage")
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("denied") } })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous)
    else Reflect.deleteProperty(globalThis, "localStorage")
  })
  const logo = image("Hinterland Squad Logo.webp")
  const fetch = t.mock.method(globalThis, "fetch", async (input: string) => {
    const titles = new URL(input).searchParams.get("titles") ?? ""
    return Response.json({ query: { pages: titles.includes(logo.title) ? [logo] : "invalid" } })
  })
  const names = ["Hinterland Squad", ...Array.from({ length: 8 }, (_, i) => `Unavailable Club ${i}`)]
  const expected = new Map([[names[0], logo.imageinfo[0].url]])
  assert.deepEqual(await resolveCommonsLogos(names), expected)
  assert.deepEqual(await resolveCommonsLogos(names), expected)
  assert.equal(fetch.mock.callCount(), 2)
})

test("times out even if response parsing stalls, then backs off on refresh", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] })
  const fetch = t.mock.method(globalThis, "fetch", async () => ({ ok: true, json: () => new Promise(() => {}) }))
  const names = ["Timeout Squad"]
  const operation = resolveCommonsLogos(names)
  await Promise.resolve()
  t.mock.timers.tick(10_000)
  assert.deepEqual(await operation, new Map())
  assert.deepEqual(await resolveCommonsLogos(names), new Map())
  assert.equal(fetch.mock.callCount(), 1)
})

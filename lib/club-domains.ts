// Exact full-name matches to domains visually verified against official club sites.
// The favicon service explicitly rejects missing icons instead of returning a generic mark.
const CLUB_DOMAINS: Record<string, string> = {
  "barca esports": "fcbarcelona.com",
  "eintracht frankfurt": "eintracht.de",
  "mibr": "mibr.gg",
  "eternal fire": "eternalfire.gg",
  "crazy raccoon": "crazyraccoon.jp",
  "nrg": "nrg.gg",
  "m80": "m80.gg",
  "spacestation gaming": "spacestationgaming.com",
  "hmble": "hmble.it",
  "kds esports": "kds.gg",
  "red canids": "redcanids.com.br",
  "houston empire": "houstonempire.com",
}

const key = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()

export function clubLogoUrl(name: string): string | undefined {
  const domain = CLUB_DOMAINS[key(name)]
  return domain && `https://a.favicon.im/${domain}?larger=true&throw-error-on-404=true`
}

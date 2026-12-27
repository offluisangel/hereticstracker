export type LeagueKey = "lec" | "vct" | "cdl" | "brawl" | "r6s" | "rocketleague"

interface TeamRecord {
  aliases: string[]
  logo?: string
  displayName?: string
}

const TEAMS: Record<LeagueKey, Record<string, TeamRecord>> = {
  lec: {
    fnatic: { aliases: ["fn", "fnc", "fnatic"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Fnatic.webp?v=1786482647551", displayName: "Fnatic" },
    g2: { aliases: ["g2", "g2esports"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/G2%20Esports.webp?v=1786482652843", displayName: "G2" },
    giant: { aliases: ["gx", "giantx"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/GIANTX.webp?v=1786482768991", displayName: "Giantx" },
    kc: { aliases: ["kc", "karminecorp"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Karmine%20Corp.webp?v=1786482830243", displayName: "Karmine Corp" },
    koi: { aliases: ["koi", "mkoi", "movistarkoiesports"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Movistar%20KOI.webp?v=1786482905989", displayName: "Movistar Koi" },
    navi: { aliases: ["navi", "nv", "natusvincere"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Natus%20Vincere.webp?v=1786483077131", displayName: "Natus Vincere" },
    sk: { aliases: ["sk", "skgaming"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/SK%20Gaming.webp?v=1786482986591", displayName: "SK Gaming" },
    shifters: { aliases: ["shft", "shifters"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Shifters.webp?v=1786483053260", displayName: "Shifters" },
    heretics: { aliases: ["th", "heretics", "teamheretics"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Team%20Heretics.webp?v=1786482993764", displayName: "Team Heretics" },
    vitality: { aliases: ["vit", "vitality", "teamvitality"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Team%20Vitality.webp?v=1786482891937", displayName: "Team Vitality" },
  },
  vct: {
    bbl: { aliases: ["bbl", "bblesports"], logo: "https://cdn.escharts.com/uploads/public/63f/d2b/e9b/63fd2be9b247f903859611.png" },
    kc: { aliases: ["kc", "karminecorp"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Karmine%20Corp.webp?v=1786482830243" },
    vitality: { aliases: ["vit", "vitality", "teamvitality"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Team%20Vitality.webp?v=1786482891937" },
    navi: { aliases: ["navi", "natusvincere", "nv"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Natus%20Vincere.webp?v=1786483077131" },
    fnatic: { aliases: ["fn", "fnc", "fnatic"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Fnatic.webp?v=1786482647551" },
    heretics: { aliases: ["th", "heretics", "teamheretics"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Team%20Heretics.webp?v=1786482993764" },
    teamliquid: { aliases: ["tl", "teamliquid", "liquid"], logo: "https://cdn.prod.website-files.com/64bf6e8cda9043babe7ca006/65f44cd149e66e386d8d3da7_Crest-on-light.svg" },
    giant: { aliases: ["gx", "giantx"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/GIANTX.webp?v=1786482768991" },
    fut: { aliases: ["fut", "futesports"], logo: "https://upload.wikimedia.org/wikipedia/az/a/a2/FUT_Esports_logo.png?utm_source=az.wikipedia.org&utm_campaign=index&utm_content=original" },
    gentlemates: { aliases: ["gm", "gentlemates"], logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Paris_Gentle_Mates_logo.svg/960px-Paris_Gentle_Mates_logo.svg.png?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail&_=20251204163540" },
  },
  cdl: {
    ravens: { aliases: ["ravens", "car", "carolinaroyalravens"], logo: "https://images.blz-contentstack.com/v3/assets/blta7b34f1f894a2422/bltc1ddba2549587194/64f74317af49494ad8926c37/ravens-icon-color.svg?auto=webp", displayName: "Carolina Royal Ravens" },
    c9: { aliases: ["c9", "c9ny", "cloud9", "ny", "cloud9newyork"], logo: "https://images.blz-contentstack.com/v3/assets/blta7b34f1f894a2422/blt73e8f6f2194e9370/6719383cef12165a22bf678c/C9NY_Icon_White_NY_(1).svg?auto=webp", displayName: "Cloud9 New York" },
    faze: { aliases: ["faze", "fazeclan", "atlantafaze"], logo: "https://images.blz-contentstack.com/v3/assets/blta7b34f1f894a2422/bltdea71ea67a2999d7/68cc24e4e6f87a2d6e27a6c6/Asset_14.svg?auto=webp", displayName: "Atlanta FaZe" },
    rokkr: { aliases: ["rokkr", "minnesota", "g2minnesota", "g2", "minnesotarokkr"], logo: "https://images.blz-contentstack.com/v3/assets/blta7b34f1f894a2422/blt8f87f7107e1658cc/6732a3d2ac6f71ab1c541288/ROKKR_ICON_MAIN_Red_(1).svg?auto=webp", displayName: "Minnesota Røkkr" },
    optic: { aliases: ["optic", "opt", "optictexas", "tx", "texas"], logo: "https://images.blz-contentstack.com/v3/assets/blta7b34f1f894a2422/blt4bee833057845797/618af2431bb8c23cf8bbede5/cdl_optic_texas_icon_light.svg?auto=webp", displayName: "OpTic Texas" },
    heretics: { aliases: ["th", "heretics", "teamheretics", "miamiheretics", "mk"], logo: "https://images.blz-contentstack.com/v3/assets/blta7b34f1f894a2422/blt46e2a57928dfcb39/64e77a7ff3415dce8124716b/heretics-icon-color.svg?auto=webp", displayName: "Miami Heretics" },
    m80: { aliases: ["m80", "boston", "m80boston", "bos", "bostonbreach"], logo: "https://images.blz-contentstack.com/v3/assets/blta7b34f1f894a2422/blt43e23375d6f06170/6a9860657ec8fec56d0004a7/M80Boston_Logo_(2).svg?auto=webp", displayName: "M80 Boston" },
    thieves: { aliases: ["thieves", "lathieves", "thievesgaming"], logo: "https://images.blz-contentstack.com/v3/assets/blta7b34f1f894a2422/blt4ae7c1816b4ffc52/5fa5a10ea9e913483b74d191/cdl_la_thieves_primary_logo_padding.svg?auto=webp", displayName: "LA Thieves" },
    gentlemates: { aliases: ["m8", "m8paris", "par", "parisgentlemates", "gentlemates", "paris"], logo: "https://images.blz-contentstack.com/v3/assets/blta7b34f1f894a2422/blt68118b0f6e452b79/6925d17d521fe6a55224502c/Paris_Gentle_Mates_block.svg?auto=webp", displayName: "Paris Gentle Mates" },
    falcons: { aliases: ["flcn", "ryd", "riyadhfalcons", "teamfalcons", "falcons", "riyadh"], logo: "https://images.blz-contentstack.com/v3/assets/blta7b34f1f894a2422/blt10cfdbbd775958c4/68c05db642e3074f5b293148/Riyadh_Falcons_Mark_Green_Icon_No_Crop.svg?auto=webp", displayName: "Team Falcons" },
    koi: { aliases: ["tor", "torontokoi", "koi", "movistarkoi", "movistarkoiesports"], logo: "https://images.blz-contentstack.com/v3/assets/blta7b34f1f894a2422/blt7cfe2b2dd1a274d5/690b774337ded4045fe74dfa/koi_frame_(1).svg?auto=webp", displayName: "Toronto Koi" },
    surge: { aliases: ["surge", "seattlesurge", "seattle", "van", "vancouversurge"], logo: "https://images.blz-contentstack.com/v3/assets/blta7b34f1f894a2422/bltbe8507a1cef478bb/5dba15def9bc554996993cd0/SEA_-_Surge.svg?auto=webp", displayName: "Vancouver Surge" },
  },
  brawl: {
    navi: { aliases: ["navi", "nv", "natusvincere"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Natus%20Vincere.webp?v=1786483077131", displayName: "Natus Vincere" },
    sk: { aliases: ["sk", "skgaming"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/SK%20Gaming.webp?v=1786482986591", displayName: "SK Gaming" },
  },
  rocketleague: {
    allgamers: { aliases: ["allgamers", "allgamersglobal", "agg"], logo: "https://images.seeklogo.com/logo-png/54/1/all-gamers-global-logo-png_seeklogo-549632.png", displayName: "All Gamers Global" },
    faze: { aliases: ["faze", "fazeclan"], logo: "https://logos-world.net/wp-content/uploads/2020/05/Faze-Logo-1.png", displayName: "FaZe Clan" },
    furia: { aliases: ["furia", "furiaesports"], logo: "https://imgs.search.brave.com/CVVwBBs-91GxKixfYgUbXjs-p92l9l1my36c1wlNto0/rs:fit:500:0:1:0/g:ce/aHR0cHM6Ly9sb2dv/dHlwLnVzL2ZpbGUv/ZnVyaWEuc3Zn", displayName: "FURIA" },
    geekay: { aliases: ["geekay", "geekayesports"], logo: "https://imgs.search.brave.com/CQEZgnBgv-ZpDUaBAoBFbZNBf-fWXpz2yaN8ghf4f4I/rs:fit:860:0:0:0/g:ce/aHR0cHM6Ly9ibG9n/Z2VyLmdvb2dsZXVz/ZXJjb250ZW50LmNv/bS9pbWcvYi9SMjl2/WjJ4bC9BVnZYc0Vo/aUNteXMzbzJQaGI1/THdGNWZxWGhoS1Zk/ZjRWRVJySk1nbmpt/ZWotZllTVmtKOFJH/U2x6M0JTQ1BFVDZh/N2NuUFR2c0xzQ2JN/Y0ZDSjRtdk9acDVY/Ym1fNkVKTkFGTkly/aHlUTDVCd2tWUnBH/X3FBaTMyVVBoS1Jq/eW1ubnhUZ0Q1ekpH/TEVjNEMzbzdYQWs4/bVhjUEUxZlNWa1Jn/MzVJckY1UDlFc1Va/ejNkSk10ZXRNeFJ2/LU9CM2FGZUtlL3cz/MjAtaDMyMC9HZWVr/YXklMjBFc3BvcnRz/JTIwTG9nby5wbmc", displayName: "Geekay Esports" },
    geng: { aliases: ["geng", "gengmobil1racing", "gengmobilone", "gm"], logo: "", displayName: "Gen.G Mobil1 Racing" },
    gentlemates: { aliases: ["gentlemates", "parisgentlemates"], logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Paris_Gentle_Mates_logo.svg/960px-Paris_Gentle_Mates_logo.svg.png?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail&_=20251204163540", displayName: "Gentle Mates" },
    heretics: { aliases: ["th", "heretics", "teamheretics"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Team%20Heretics.webp?v=1786482993764", displayName: "Team Heretics" },
    kcorp: { aliases: ["kc", "karminecorp"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Karmine%20Corp.webp?v=1786482830243", displayName: "Karmine Corp" },
    falcons: { aliases: ["falcons", "teamfalcons", "riyadhfalcons"], logo: "https://images.blz-contentstack.com/v3/assets/blta7b34f1f894a2422/blt10cfdbbd775958c4/68c05db642e3074f5b293148/Riyadh_Falcons_Mark_Green_Icon_No_Crop.svg?auto=webp", displayName: "Team Falcons" },
    vitality: { aliases: ["vit", "vitality", "teamvitality"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Team%20Vitality.webp?v=1786482891937", displayName: "Team Vitality" },
    mancity: { aliases: ["mancity", "mancityesports", "manchestercityesports"], logo: "https://imgs.search.brave.com/CghMyOBuWUgU0iZgDscG-LuP5BY3BEUskdv0nF1hfQM/rs:fit:860:0:0:0/g:ce/aHR0cHM6Ly9hc3Nl/dHMuZm9vdHlsb2dv/cy5jb20vcHJldmll/d3MvbWFuY2hlc3Rl/ci1jaXR5L21hbmNo/ZXN0ZXItY2l0eS1s/b2dvLWZvb3R5bG9n/b3MtMzIwLndlYnA", displayName: "Man City Esports" },
    m80: { aliases: ["m80"], logo: "", displayName: "M80" },
    nrg: { aliases: ["nrg"], logo: "", displayName: "NRG" },
    ninjasinpyjamas: { aliases: ["nip", "ninjasinpyjamas"], logo: "", displayName: "Ninjas in Pyjamas" },
    pioneers: { aliases: ["kcp", "pioneers", "kansascitypioneers"], logo: "", displayName: "Pioneers" },
    pcsstride: { aliases: ["pcsstride", "stride"], logo: "", displayName: "PCS Stride" },
    pwr: { aliases: ["pwr"], logo: "https://imgs.search.brave.com/n9mhl47VrTwhf7CZEhJkJ-6SSF0fnAF8dFRSXJMAog4/rs:fit:860:0:0:0/g:ce/aHR0cHM6Ly9jZG4u/ZXNjaGFydHMuY29t/L3VwbG9hZHMvcHVi/bGljLzY1ZS9kYmYv/Mzk4LzY1ZWRiZjM5/ODg4NjUwMDQyNjU0/MDMucG5n", displayName: "PWR" },
    shopifyrebellion: { aliases: ["shopifyrebellion", "shopify", "sr"], logo: "", displayName: "Shopify Rebellion" },
    spacestation: { aliases: ["ssg", "spacestation", "spacestationgaming"], logo: "", displayName: "Spacestation Gaming" },
    teamvision: { aliases: ["vision", "teamvision"], logo: "", displayName: "Team Vision" },
    twistedminds: { aliases: ["twistedminds"], logo: "", displayName: "Twisted Minds" },
    wildcard: { aliases: ["wildcard", "wildcardgaming"], logo: "", displayName: "Wildcard" },
    wolves: { aliases: ["wolves", "wolvesesports"], logo: "", displayName: "Wolves Esports" },
    fut: { aliases: ["fut", "futesports"], logo: "https://upload.wikimedia.org/wikipedia/az/a/a2/FUT_Esports_logo.png?utm_source=az.wikipedia.org&utm_campaign=index&utm_content=original", displayName: "FUT Esports" },
  },
  r6s: {
    twisted: { aliases: ["twisted", "twistedminds"], logo: "https://static-esports.ubisoft.com/esports-platform/common/teams/7b847bb6-c6cc-4bf3-8aa6-0d74e062e763.png", displayName: "Twisted Minds" },
    virtus: { aliases: ["virtus", "virtuspro"], logo: "https://static-esports.ubisoft.com/esports-platform/common/teams/ce8ead28-4faa-4957-8ef4-9c6933b5b5e9.png?imwidth=64", displayName: "Virtus.pro" },
    geekay: { aliases: ["geekay", "geekayesports"], logo: "https://geekayesports.netlify.app/images/icon.png", displayName: "Geekay Esports" },
    falcons: { aliases: ["flcn", "ryd", "riyadhfalcons", "teamfalcons", "falcons", "riyadh"], logo: "https://images.blz-contentstack.com/v3/assets/blta7b34f1f894a2422/blt10cfdbbd775958c4/68c05db642e3074f5b293148/Riyadh_Falcons_Mark_Green_Icon_No_Crop.svg?auto=webp", displayName: "Team Falcons" },
    shifters: { aliases: ["shft", "shifters"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Shifters.webp?v=1786483053260", displayName: "Shifters" },
    g2: { aliases: ["g2", "g2esports"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/G2%20Esports.webp?v=1786482652843", displayName: "G2" },
    secret: { aliases: ["secret", "teamsecret"], logo: "https://static-esports.ubisoft.com/esports-platform/common/teams/1fd26ed7-3786-418e-ac38-2bd3dd194763.png?imwidth=64", displayName: "Team Secret" },
    fnatic: { aliases: ["fn", "fnc", "fnatic"], logo: "https://tabgg.sfo3.cdn.digitaloceanspaces.com/medias/teams-color/Fnatic.webp?v=1786482647551", displayName: "Fnatic" },
    rebels: { aliases: ["rebels", "rebelsgaming"], logo: "https://static-esports.ubisoft.com/esports-platform/common/teams/a4c46266-e579-44e5-b019-42b894c93a87.png?imwidth=64", displayName: "Rebels Gaming" },
  },
}

const normalizeKey = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .replace(/ø/gi, "o").toLowerCase().replace(/[^a-z0-9]/g, "")

interface TeamMatch {
  id: string
  displayName?: string
  logo?: string
}

function findTeam(league: LeagueKey, rawName: string): TeamMatch | undefined {
  const key = normalizeKey(rawName)
  const teams = TEAMS[league]
  if (!teams) return undefined

  for (const [id, record] of Object.entries(teams)) {
    if (id === key || record.aliases.some((alias) => alias === key)) {
      return { id, ...record }
    }
  }

  let best: { id: string; record: TeamRecord; alias: string } | undefined
  for (const [id, record] of Object.entries(teams)) {
    const match = record.aliases.find((alias) => alias.length >= 2 && key.startsWith(alias))
    if (match && (!best || match.length > best.alias.length)) {
      best = { id, record, alias: match }
    }
  }
  return best ? { id: best.id, ...best.record } : undefined
}

// Only share full, unambiguous names. Short aliases can mean different teams per game.
const sharedLogos = new Map<string, string | undefined>()
for (const teams of Object.values(TEAMS)) {
  for (const { displayName, logo } of Object.values(teams)) {
    if (!logo || !displayName || !displayName.trim().includes(" ")) continue
    const name = displayName.trim().toLowerCase()
    const conflict = sharedLogos.has(name) && sharedLogos.get(name) !== logo
    sharedLogos.set(name, conflict ? undefined : logo)
  }
}

export const resolveLogoUrl = (league: LeagueKey, opponentName: string): string | undefined => {
  const logo = findTeam(league, opponentName)?.logo
  return logo || sharedLogos.get(opponentName.trim().toLowerCase())
}

export const resolveDisplayName = (league: LeagueKey, name: string): string =>
  findTeam(league, name)?.displayName ?? name

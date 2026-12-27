"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { CalendarDays, CircleAlert, ClipboardList, LoaderCircle, RotateCw } from "lucide-react"
import { OpponentLogo } from "@/components/opponent-logo"
import { TeamHeader } from "@/components/team-header"
import { resolveCommonsLogos } from "@/lib/commons-logos"
import { createOpponentLogoLookup, opponentSetKey } from "@/lib/opponent-logo"
import { teamMatchUrls } from "@/lib/team-match-endpoints"
import { fetchTrackerJson, splitTrackerMatches, startTrackerRefresh, type TrackerRefreshState } from "@/lib/tracker-refresh"
import type { ValorantMatch } from "@/lib/valorant"

type TrackerMatch = {
  id: string
  opponent: string
  opponentLogoUrl?: string
  tournament: string
  date: string
  score: string
  result: "W" | "L" | "-"
}

type TeamConfig = {
  game: string
  league: string
  title: string
  description: string
  logoSrc: string
  loader: (fresh: boolean) => Promise<TrackerMatch[]>
}

// Forma común que devuelven los endpoints de LoL, CoD y Brawl Stars.
type SourceMatch = {
  id: string
  opponent: string
  opponentLogoUrl?: string
  tournament: string
  startTime: string
  score?: { team: number; opponent: number }
}

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short" }).format(new Date(value))

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value))

const resultFor = (score?: { team: number; opponent: number }): TrackerMatch["result"] =>
  !score ? "-" : score.team > score.opponent ? "W" : "L"

const toTrackerMatch = (m: SourceMatch): TrackerMatch => ({
  id: m.id,
  opponent: m.opponent,
  opponentLogoUrl: m.opponentLogoUrl,
  tournament: m.tournament,
  date: m.startTime,
  score: m.score ? `${m.score.team}-${m.score.opponent}` : "Por definir",
  result: resultFor(m.score),
})

const normalizeList = (matches: SourceMatch[]): TrackerMatch[] => matches.map(toTrackerMatch)

const normalizeValorant = (matches: ValorantMatch[]): TrackerMatch[] =>
  matches.map((m, i) => {
    const isHeretics = m.team1.name === "Team Heretics"
    return {
      id: `${m.match_datetime}-${i}`,
      opponent: isHeretics ? m.team2.name : m.team1.name,
      opponentLogoUrl: isHeretics ? m.team2.logo : m.team1.logo,
      tournament: m.tournament_name,
      date: m.match_datetime,
      score: m.score ? `${m.score.team}-${m.score.opponent}` : "Por definir",
      result: resultFor(m.score),
    }
  })

const configs = {
  lec: { game: "League of Legends", league: "LEC", title: "Team Heretics LEC", description: "Resultados y próximos partidos del roster de Team Heretics en la LEC.", logoSrc: "/logos/lollogo.png", loader: async (fresh) => normalizeList((await fetchTrackerJson<{ lec: SourceMatch[] }>(teamMatchUrls.lec, fresh)).lec) },
  valorant: { game: "Valorant", league: "VCT EMEA", title: "Team Heretics Valorant", description: "Resultados y próximos partidos de Team Heretics en VCT EMEA.", logoSrc: "/logos/vctlogo.png", loader: async (fresh) => normalizeValorant(await fetchTrackerJson<ValorantMatch[]>(teamMatchUrls.valorant, fresh)) },
  cod: { game: "Call of Duty", league: "CDL / EWC", title: "Team Heretics CoD", description: "Resultados y próximos partidos de Team Heretics en Call of Duty.", logoSrc: "/logos/thcodlogo.jpg", loader: async (fresh) => normalizeList(await fetchTrackerJson<SourceMatch[]>(teamMatchUrls.cod, fresh)) },
  brawlstars: { game: "Brawl Stars", league: "BSL / BSC", title: "Team Heretics Brawl Stars", description: "Resultados y próximos partidos de Team Heretics en Brawl Stars.", logoSrc: "/logos/bslogo.png", loader: async (fresh) => normalizeList(await fetchTrackerJson<SourceMatch[]>(teamMatchUrls.brawlstars, fresh)) },
  r6s: { game: "Rainbow Six Siege", league: "R6S", title: "Team Heretics R6S", description: "Resultados y próximos partidos de Team Heretics en Rainbow Six Siege.", logoSrc: "/logos/r6slogo.png", loader: async (fresh) => normalizeList(await fetchTrackerJson<SourceMatch[]>(teamMatchUrls.r6s, fresh)) },
  rocketleague: { game: "Rocket League", league: "Rocket League", title: "Team Heretics Rocket League", description: "Resultados y próximos partidos de Team Heretics en Rocket League.", logoSrc: "/logos/rl-logo.png", loader: async (fresh) => normalizeList(await fetchTrackerJson<SourceMatch[]>(teamMatchUrls.rocketleague, fresh)) },
} satisfies Record<string, TeamConfig>

export function TeamTracker({ team }: { team: keyof typeof configs }) {
  return <TeamTrackerView key={team} team={team} />
}

function TeamTrackerView({ team }: { team: keyof typeof configs }) {
  const config = configs[team]
  const [state, setState] = useState<TrackerRefreshState<TrackerMatch[]>>({ status: "loading" })
  const [lookupLogos] = useState(() => createOpponentLogoLookup(resolveCommonsLogos))
  const [resolved, setResolved] = useState<{ key: string; logos: Map<string, string> }>()
  const retry = useRef<(() => void) | null>(null)
  const main = useRef<HTMLElement>(null)

  useEffect(() => {
    const refresh = startTrackerRefresh({ visibility: document, focus: window, load: config.loader, onState: setState })
    retry.current = refresh.retry
    return () => {
      retry.current = null
      refresh.stop()
    }
  }, [config])

  const loading = state.status === "loading"
  const error = state.status === "error"
  const { scheduled, pending, recent } = useMemo(
    () => splitTrackerMatches(state.status === "ready" ? state.data : [], Date.now()),
    [state],
  )
  const upcoming = [...pending, ...scheduled.slice(0, 3)]
  const recentVisible = recent.slice(0, 10)
  const logoKey = opponentSetKey([...upcoming, ...recentVisible].map((match) => match.opponent))
  const commonsLogos = resolved?.key === logoKey ? resolved.logos : undefined

  useEffect(() => lookupLogos(logoKey, (logos) => {
    setResolved((previous) => previous?.key === logoKey && previous.logos === logos ? previous : { key: logoKey, logos })
  }), [logoKey, lookupLogos, state])

  return (
    <main id="main-content" ref={main} tabIndex={-1} className={`tracker-shell team-tracker accent--${team}`}>
      <TeamHeader
        context={`${config.game} / ${config.league}`}
        title={config.title}
        description={config.description}
        logoSrc={config.logoSrc}
        logoClassName={team === "cod" ? "team-mark--cod" : undefined}
      />
      <p className="sr-only" role="status">
        {loading ? "Cargando partidos y resultados…" : error ? "" : "Partidos y resultados actualizados."}
      </p>

      {error ? (
        <div className="tracker-error">
          <CircleAlert size={22} aria-hidden="true" />
          <div role="alert">
            <h2>No se pudieron cargar los partidos.</h2>
            <p>Comprueba tu conexión y vuelve a intentarlo.</p>
          </div>
          <button type="button" onClick={() => {
            main.current?.focus()
            retry.current?.()
          }}><RotateCw size={16} aria-hidden="true" /> Reintentar</button>
        </div>
      ) : (
        <>
          <TrackerSection id="upcoming" title="Próximos partidos" loading={loading}>
            {loading ? <Empty text="Cargando partidos…" loading /> : upcoming.length ? (
              <div className="upcoming-list">
                <table className="match-table upcoming-table">
                  <caption className="sr-only">Próximos partidos de {config.title}</caption>
                  <thead>
                    <tr><th scope="col">Rival</th><th scope="col">Fecha y hora</th><th scope="col">Torneo</th></tr>
                  </thead>
                  <tbody>
                    {upcoming.map((m, index) => (
                      <MatchRow key={m.id} match={m} commonsLogo={commonsLogos?.get(m.opponent)} upcoming next={index === pending.length} pending={index < pending.length} />
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <Empty text="No hay partidos próximos programados." upcoming />}
          </TrackerSection>

          <TrackerSection id="recent" title="Resultados recientes" loading={loading}>
            {loading ? <Empty text="Cargando resultados…" loading /> : recentVisible.length ? (
              <div className="match-list">
                <table className="match-table recent-table">
                  <caption className="sr-only">Resultados recientes de {config.title}</caption>
                  <thead>
                    <tr><th scope="col">Rival</th><th scope="col">Marcador</th><th scope="col">Resultado</th><th scope="col">Torneo</th><th scope="col">Fecha</th></tr>
                  </thead>
                  <tbody>
                    {recentVisible.map((m) => <MatchRow key={m.id} match={m} commonsLogo={commonsLogos?.get(m.opponent)} />)}
                  </tbody>
                </table>
              </div>
            ) : <Empty text="No hay resultados disponibles." />}
          </TrackerSection>
        </>
      )}
    </main>
  )
}

function Empty({ text, loading = false, upcoming = false }: { text: string; loading?: boolean; upcoming?: boolean }) {
  const Icon = loading ? LoaderCircle : upcoming ? CalendarDays : ClipboardList
  return (
    <div className="empty-match">
      <Icon size={19} className={loading ? "loading-icon" : undefined} aria-hidden="true" />
      <p>{text}</p>
    </div>
  )
}

function TrackerSection({ id, title, children, loading }: { id: string; title: string; children: React.ReactNode; loading: boolean }) {
  return (
    <section className="tracker-section" aria-labelledby={`${id}-title`} aria-busy={loading}>
      <div className="section-heading">
        <h2 id={`${id}-title`}>{title}</h2>
        <span aria-hidden="true" />
      </div>
      {children}
    </section>
  )
}

function MatchRow({ match, commonsLogo, upcoming, next, pending }: { match: TrackerMatch; commonsLogo?: string; upcoming?: boolean; next?: boolean; pending?: boolean }) {
  return (
    <tr className={`match-row${upcoming ? " upcoming-row" : ""}`}>
      <td>
        <div className="opponent-cell">
          <OpponentLogo key={match.opponent} name={match.opponent} commons={commonsLogo} configured={match.opponentLogoUrl} />
          <div>
            {next ? <span className="match-next">Siguiente partido</span> : null}
            {pending ? <span className="match-next">Pendiente de resultado</span> : null}
            <strong>{match.opponent}</strong>
          </div>
        </div>
      </td>
      {upcoming ? (
        <>
          <td><time className="upcoming-date" dateTime={match.date}>{formatDateTime(match.date)}</time></td>
          <td className="match-tournament">{match.tournament}</td>
        </>
      ) : (
        <>
          <td className={`match-score${match.result === "-" ? " match-score--pending" : ""}`}>{match.score}</td>
          <td>
            <span className={`result result-${match.result.toLowerCase()}`}>
              {match.result === "W" ? "Victoria" : match.result === "L" ? "Derrota" : "Sin resultado"}
            </span>
          </td>
          <td className="match-tournament">{match.tournament}</td>
          <td><time dateTime={match.date}>{formatDate(match.date)}</time></td>
        </>
      )}
    </tr>
  )
}

"use client"

import { useState } from "react"
import { selectOpponentLogo } from "@/lib/opponent-logo"

export function OpponentLogo({ name, commons, configured }: { name: string; commons?: string; configured?: string }) {
  const [failed, setFailed] = useState(() => new Set<string>())
  const logo = selectOpponentLogo(name, commons, configured, failed)

  return (
    <div className="opponent-logo" aria-hidden="true">
      {"src" in logo ? (
        <img key={logo.src} src={logo.src} alt="" loading="lazy" width={32} height={32}
          onError={() => setFailed((previous) => new Set([...previous, logo.src]))} />
      ) : <span className="opponent-logo-initials">{logo.initials}</span>}
    </div>
  )
}

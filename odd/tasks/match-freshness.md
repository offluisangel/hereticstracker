# Match freshness
Branch: feature/mejoras-pagina
## Specs
S1 "https://hereticstracker.vercel.app/ actualmente no hay ningun partido publicado, lo cual antes tenia sentido porque estabamos en offseason, pero, ya hay partidos publicados en lol, en valorant por ejemplo y en mi pagina no aparecen ese problema me tiene arto. en vlr y liquipedia si. eso es lo primero que quiero arreglar."
S2 "muchas veces en mi pagina los partidos aparecian directamente jugados porque desde que salen con fecha y hora aun asi nunca se actualizaba. tambien he tenido que esperar horas o hasta que se juegue otro para que aparezca el resultado."
## Tasks
T1 S1-S2 LoL source and results | worker | done bb486ac
T2 S1-S2 Valorant source and results | worker | done f884ea9 + f79d8b5
T3 S2 Tracker refresh | worker | done ec07c57 + 875dbd5
## Log
L1 https://hereticstracker.vercel.app/ actualmente no hay ningun partido publicado, lo cual antes tenia sentido porque estabamos en offseason, pero, ya hay partidos publicados en lol, en valorant por ejemplo y en mi pagina no aparecen ese problema me tiene arto. en vlr y liquipedia si. eso es lo primero que quiero arreglar. muchas veces en mi pagina los partidos aparecian directamente jugados porque desde que salen con fecha y hora aun asi nunca se actualizaba. tambien he tenido que esperar horas o hasta que se juegue otro para que aparezca el resultado.
L2 T1: Production returned 0 upcoming. Captured and live GET: 10 results and G2, Shifters, Movistar KOI. Browser confirmed. 3 tests passed. Separate review slices for tracker, LoL and VLR.
L3 T3: 6 tests, browser focus transition and delayed 25-hour render probe passed. Independent verification confirmed fix. Unchanged responses for four sibling APIs.
L4 T2: Overview includes Barça while history does not. Live and captured GETs retained 10 results. Verified detail outages independently. All 18 tests and production build passed. Risk: items 3 and 4 (shared tracker, concurrent requests).

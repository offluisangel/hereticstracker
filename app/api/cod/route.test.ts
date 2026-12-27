import assert from "node:assert/strict"
import { test } from "node:test"
import { GET } from "./route"

test("uses the opponent full name instead of a short code when exposing matches and logos", async (t) => {
  t.mock.method(Date, "now", () => Date.parse("2026-12-27T00:00:00Z"))
  const html = `<table>
    <tr>
      <td><span class="timer-object" data-timestamp="1800123300"></span></td>
      <td></td><td></td><td>CDL 2027</td><td></td><td>2:1</td>
      <td><a href="/callofduty/Minnesota_R%C3%98KKR" title="Minnesota RØKKR">MIN</a></td>
    </tr>
  </table>`
  t.mock.method(globalThis, "fetch", async (input: string) => Response.json({
    parse: { text: { "*": String(input).includes("page=Miami_Heretics") ? html : "" } },
  }))
  const response = await GET(new Request("http://localhost/api/cod", { headers: { "x-real-ip": "cod-title-test" } }))
  assert.equal(response.status, 200)
  const matches = await response.json()
  assert.equal(matches.length, 1)
  assert.equal(matches[0].opponent, "Minnesota Røkkr")
  assert.ok(matches[0].opponentLogoUrl)
})

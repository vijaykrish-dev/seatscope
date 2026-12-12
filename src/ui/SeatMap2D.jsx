import { useRef, useState } from 'react'
import { AIRCRAFT, CABINS, cabinForRow } from '../data/aircraft.js'
import { SEATS, SEAT_BY_ID, formatINR } from '../data/seats.js'

// Rows run left→right (nose on the left), F at the top and A at the bottom —
// the same orientation as the overhead 3D camera.
const LETTER_ROWS = ['F', 'E', 'D', null, 'C', 'B', 'A']
const ORDER = LETTER_ROWS.filter(Boolean)
// Column width per cabin, in map cells: suites and business seats read wider.
const COL = { first: 1.9, business: 1.35, economy: 1 }
const ROWS = Array.from({ length: AIRCRAFT.rows }, (_, i) => i + 1)
const colW = (r) => COL[cabinForRow(r).id]
const span = (from, to) => ROWS.filter((r) => r >= from && r <= to).reduce((a, r) => a + colW(r), 0)
// Same seat letter if this row has it, otherwise the nearest one on the same side.
function nearestInRow(row, letter) {
  const have = ORDER.filter((L) => SEAT_BY_ID[`${row}${L}`])
  const i = ORDER.indexOf(letter)
  const best = have.slice().sort((a, b) => Math.abs(ORDER.indexOf(a) - i) - Math.abs(ORDER.indexOf(b) - i) || (ORDER.indexOf(a) < 3) === (i < 3) ? -1 : 1)
  return `${row}${have.includes(letter) ? letter : best[0]}`
}

export default function SeatMap2D({ selectedId, compareId, onSelect, onHover, label = 'Seat map' }) {
  const [focusId, setFocusId] = useState(selectedId ?? '12A')
  const refs = useRef({})
  const rows = ROWS

  // Arrow keys move between seats that exist: across rows to the nearest seat,
  // within a row skipping the gaps of the 1–1 and 2–2 cabins.
  function move(id, dRow, dLetter) {
    const s = SEAT_BY_ID[id]
    if (dRow) return nearestInRow(Math.min(AIRCRAFT.rows, Math.max(1, s.row + dRow)), s.letter)
    const have = ORDER.filter((L) => SEAT_BY_ID[`${s.row}${L}`])
    const i = have.indexOf(s.letter)
    return `${s.row}${have[Math.min(have.length - 1, Math.max(0, i + dLetter))]}`
  }

  function onKeyDown(e, id) {
    const map = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    let next = null
    if (map[e.key]) next = move(id, ...map[e.key])
    else if (e.key === 'Home') next = nearestInRow(1, SEAT_BY_ID[id].letter)
    else if (e.key === 'End') next = nearestInRow(AIRCRAFT.rows, SEAT_BY_ID[id].letter)
    if (!next) return
    e.preventDefault()
    setFocusId(next)
    refs.current[next]?.focus()
    onHover?.(next)
  }

  const tabId = SEAT_BY_ID[focusId] ? focusId : SEATS[0].id

  return (
    <div className="map2d">
      <div className="map2d-scroll">
        <div className="map2d-plane">
          <div className="map2d-nose" aria-hidden="true"><span>Nose</span></div>
          <div className="map2d-body">
            <div className="map2d-wing top" aria-hidden="true" style={wingStyle()} />
            <div className="map2d-wing bottom" aria-hidden="true" style={wingStyle()} />
            <div role="grid" aria-label={label} aria-rowcount={6} aria-colcount={AIRCRAFT.rows} className="map2d-grid"
              style={{ gridTemplateColumns: `28px ${rows.map((r) => `calc(var(--cell) * ${colW(r)})`).join(' ')}` }}>
              <div className="map2d-row cabins" aria-hidden="true">
                <span />
                {CABINS.map((c) => (
                  <span key={c.id} className={`map2d-cabin c-${c.id}`} style={{ gridColumn: `span ${c.rows[1] - c.rows[0] + 1}` }}>
                    {c.short} <em>{c.layout}</em>
                  </span>
                ))}
              </div>
              <div role="row" className="map2d-row header">
                <span role="columnheader" className="map2d-letter" />
                {rows.map((r) => (
                  <span role="columnheader" key={r} className={`map2d-rownum ${AIRCRAFT.exitRows.includes(r) ? 'exit' : ''} ${cabinStart(r) ? 'cabin-start' : ''}`}>{r}</span>
                ))}
              </div>
              {LETTER_ROWS.map((L) =>
                L === null ? (
                  <div key="aisle" className="map2d-aisle" aria-hidden="true" style={{ gridColumn: `1 / span ${AIRCRAFT.rows + 1}` }}>
                    <span>Aisle</span>
                  </div>
                ) : (
                  <div role="row" key={L} className="map2d-row">
                    <span role="rowheader" className="map2d-letter">{L}</span>
                    {rows.map((r) => {
                      const s = SEAT_BY_ID[`${r}${L}`]
                      if (!s) return <span role="gridcell" key={`${r}${L}`} className={`map2d-gap ${cabinStart(r) ? 'cabin-start' : ''}`} />
                      const state = s.id === selectedId ? 'selected' : s.id === compareId ? 'compare' : ''
                      return (
                        <span role="gridcell" key={s.id} className={cabinStart(r) ? 'cabin-start' : ''}>
                          <button
                            ref={(el) => (refs.current[s.id] = el)}
                            className={`seat2d z-${s.zone} c-${s.cabin} ${state}`}
                            data-id={state ? s.id : undefined}
                            tabIndex={s.id === tabId ? 0 : -1}
                            aria-pressed={s.id === selectedId}
                            aria-label={`Seat ${s.id}, ${CABIN_LABEL[s.cabin]}, ${s.position}, ${s.fee ? formatINR(s.fee) : 'seat choice included'}${s.id === compareId ? ', comparing' : ''}`}
                            title={`${s.id} · ${CABIN_LABEL[s.cabin]} ${s.position} · ${s.fee ? formatINR(s.fee) : 'included'}`}
                            onClick={() => { setFocusId(s.id); onSelect(s.id) }}
                            onFocus={() => setFocusId(s.id)}
                            onKeyDown={(e) => onKeyDown(e, s.id)}
                            onMouseEnter={() => onHover?.(s.id)}
                            onMouseLeave={() => onHover?.(null)}
                          />
                        </span>
                      )
                    })}
                  </div>
                ),
              )}
            </div>
          </div>
          <div className="map2d-tail" aria-hidden="true"><span>Rear</span></div>
        </div>
      </div>
      <p className="map2d-help muted">Use arrow keys to move between seats, Enter to select. Rows run nose (left) to tail (right).</p>
    </div>
  )
}

// Wing band drawn from the same seat data: the rows whose windows see the wing.
const CABIN_LABEL = Object.fromEntries(CABINS.map((c) => [c.id, c.label]))
const cabinStart = (r) => r > 1 && CABINS.some((c) => c.rows[0] === r)
function wingStyle() {
  const over = SEATS.filter((s) => s.letter === 'A' && (s.wing === 'over' || s.wing === 'leading-edge' || s.wing === 'trailing-edge'))
  const first = over[0].row
  const last = over[over.length - 1].row
  return {
    left: `calc(6px + 32px + var(--cell) * ${span(1, first - 1)} + ${(first - 1) * 4}px)`,
    width: `calc(var(--cell) * ${span(first, last)} + ${(last - first + 1) * 4}px)`,
  }
}

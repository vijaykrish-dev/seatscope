import { CABINS, CABIN_BY_ID } from '../data/aircraft.js'
import { SEATS, formatINR } from '../data/seats.js'
import { SEAT_COLORS } from '../three/Cabin.jsx'

// Per-cabin summary from the shared seat data: seat count, pitch, seat fee range
// and class fare difference. Used in the homepage reveal and the empty seat panel.
export const CABIN_SUMMARY = CABINS.map((c) => {
  const seats = SEATS.filter((s) => s.cabin === c.id)
  const fees = seats.map((s) => s.fee)
  // a good first pick: the forward-most window seat over or behind the wing in Economy
  const pick = c.id === 'economy' ? seats.find((s) => s.position === 'window' && s.wing === 'over' && !s.exitRow) ?? seats[0] : seats[0]
  return {
    ...c,
    count: seats.length,
    pitchCm: Math.round(c.pitch * 100),
    fee: Math.max(...fees) === 0 ? 'Seat choice included' : `Seat fee from ${formatINR(Math.min(...fees))}`,
    pick: pick.id,
    color: SEAT_COLORS[c.id === 'economy' ? 'standard' : c.id],
  }
})

const fareDiff = (c, base) => {
  const d = c.fareAdd - CABIN_BY_ID[base ?? 'economy'].fareAdd
  return d === 0 ? 'Base fare' : d > 0 ? `+${formatINR(d)} fare` : `−${formatINR(-d)} fare`
}

export default function CabinGuide({ variant = 'reveal', onPick, searchCabin = 'economy' }) {
  return (
    <ol className={`cabin-guide cg-${variant}`} aria-label="Cabins on the Velora V-180">
      {CABIN_SUMMARY.map((c, i) => {
        const body = (
          <>
            <span className="cg-swatch" style={{ background: c.color }} aria-hidden="true" />
            <span className="cg-main">
              <span className="cg-name">{c.label}</span>
              <span className="cg-meta">Rows {c.rows[0]}–{c.rows[1]} · {c.layout} · {c.count} seats</span>
              {variant === 'reveal' && <span className="cg-blurb">{c.blurb}</span>}
            </span>
            <span className="cg-side">
              <span className="cg-pitch">{c.pitchCm} cm<small>pitch</small></span>
              {variant === 'panel' && <span className="cg-fare">{fareDiff(c, searchCabin)}</span>}
            </span>
          </>
        )
        return (
          <li key={c.id} className="cg-item" style={{ '--i': i }}>
            {onPick ? (
              <button type="button" className="cg-row" onClick={() => onPick(c.pick)} aria-label={`${c.label}: try seat ${c.pick}`}>
                {body}
                <span className="cg-try">Try {c.pick}</span>
              </button>
            ) : <div className="cg-row">{body}</div>}
            {variant === 'panel' && <span className="cg-fee">{c.fee}</span>}
          </li>
        )
      })}
    </ol>
  )
}

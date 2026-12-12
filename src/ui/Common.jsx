import Icon from './Icons.jsx'
import { useBooking, priceBreakdown } from '../state.js'
import { AIRPORT_BY_CODE, fmtDate, fmtDuration } from '../data/flights.js'
import { formatINR, seatTitle, ZONES } from '../data/seats.js'
import { CABIN_BY_ID } from '../data/aircraft.js'

export function FlightContext({ children }) {
  const { booking } = useBooking()
  const f = booking.flight
  const s = booking.search
  if (!f) return null
  const fare = priceBreakdown(booking).fare
  return (
    <section className="context" aria-label="Selected flight">
      <div className="route">
        {s.from} <Icon name="plane" size={16} style={{ transform: 'rotate(90deg)' }} /> {s.to}
      </div>
      <div><span className="k">Date</span>{fmtDate(s.date)}</div>
      <div className="sep" />
      <div><span className="k">Flight</span>{f.id} · {f.aircraft}</div>
      <div className="sep" />
      <div><span className="k">Departs</span>{f.dep} → {f.arr}{f.nextDay ? ' +1' : ''} · {fmtDuration(f.duration)}</div>
      <div className="sep" /><div><span className="k">Cabin</span>{CABIN_BY_ID[s.cabin ?? 'economy'].label}</div>
      {fare && (<><div className="sep" /><div><span className="k">Fare</span>{fare.name}</div></>)}
      <div className="grow" />
      {children}
    </section>
  )
}

export function PriceSummary({ compact = false, showSeat = true }) {
  const { booking } = useBooking()
  const p = priceBreakdown(booking)
  const rows = [
    [`Base fare · ${p.cabin.short}` + (p.fare ? ` ${p.fare.name}` : ''), p.base],
    p.fareDiff ? [`Fare difference · ${CABIN_BY_ID[p.seat.cabin].short} seat`, p.fareDiff] : null,
    showSeat && p.seat ? [`Seat fee ${p.seat.id}${booking.fareId === 'flex' && p.seat.fee ? ' (Flex 50% off)' : ''}`, p.seatFee] : null,
    p.bag ? ['Extra baggage', p.bag] : null,
    ['Taxes & airport fees', p.taxes],
    ['Convenience fee', p.conv],
  ].filter(Boolean)
  return (
    <div className={`price-summary ${compact ? 'compact' : ''}`}>
      {rows.map(([k, v]) => (
        <div className="ps-row" key={k}><span>{k}</span><span className="mono">{v < 0 ? '−' + formatINR(-v) : formatINR(v)}</span></div>
      ))}
      <div className="ps-row total"><span>Total</span><span className="mono">{formatINR(p.total)}</span></div>
    </div>
  )
}

export function SeatChip({ seat }) {
  if (!seat) return null
  return (
    <span className="seat-chip">
      <Icon name="seat" size={16} /> {seatTitle(seat)}{seat.cabin === 'economy' ? ` · ${ZONES[seat.zone].label}` : ''}
    </span>
  )
}

export function airportLabel(code) {
  const a = AIRPORT_BY_CODE[code]
  return a ? `${a.city} (${a.code})` : code
}

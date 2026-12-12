import { useEffect, useState } from 'react'
import Icon from '../ui/Icons.jsx'
import TearTicket from '../ui/TearTicket.jsx'
import { useBooking, priceBreakdown } from '../state.js'
import { PriceSummary, airportLabel } from '../ui/Common.jsx'
import { WING_VIEW_LABEL, formatINR } from '../data/seats.js'
import { CABIN_BY_ID } from '../data/aircraft.js'
import { fmtDate, fmtDuration, AIRPORT_BY_CODE } from '../data/flights.js'

export default function Done() {
  const { booking, dispatch, go, route } = useBooking()
  const p = priceBreakdown(booking)
  const f = booking.flight
  const t = booking.traveler
  const seat = p.seat
  const showTicket = route === 'ticket'

  if (showTicket) {
    return (
      <div className="page ticket-page">
        <button className="link back" onClick={() => go('confirmation')}><Icon name="left" size={16} /> Booking summary</button>
        <BoardingPass booking={booking} />
      </div>
    )
  }

  return (
    <div className="page confirm">
      <div className="confirm-hero">
        <span className="check"><Icon name="check" size={30} /></span>
        <div>
          <h1 className="page-title">You're booked, {t.first}.</h1>
          <p className="muted">Booking reference <strong className="pnr mono">{booking.pnr}</strong> · confirmation sent to {t.email} (demo, not sent)</p>
        </div>
      </div>
      <div className="two-col">
        <div className="stack">
          <section className="card pad">
            <h2 className="h3">{airportLabel(f.from)} → {airportLabel(f.to)}</h2>
            <p className="muted">{fmtDate(f.date, { weekday: 'long', day: 'numeric', month: 'long' })} · {f.id} · {f.dep}–{f.arr} · {fmtDuration(f.duration)}</p>
          </section>
          <section className="card pad seat-confirm">
            <div className="sc-id">{seat.id}</div>
            <div>
              <h2 className="h3">Your seat is confirmed</h2>
              <p className="muted">{seat.position[0].toUpperCase() + seat.position.slice(1)} seat · row {seat.row} · {seat.position === 'window' ? WING_VIEW_LABEL[seat.wing] : 'no window'}</p>
              <p className="muted">{CABIN_BY_ID[seat.cabin].label} · seat fee {p.seatFee ? <strong className="mono">{formatINR(p.seatFee)}</strong> : 'included'}{p.fareDiff ? <> · fare difference <strong className="mono">{formatINR(p.fareDiff)}</strong></> : null}</p>
            </div>
          </section>
          <div className="row-actions">
            <button className="btn btn-dark" onClick={() => go('ticket')}><Icon name="ticket" /> View ticket</button>
            <button className="btn btn-ghost" onClick={() => { dispatch({ type: 'reset' }); go('home') }}>Book another trip</button>
          </div>
        </div>
        <aside className="card pad summary">
          <h2 className="h3">Paid</h2>
          <PriceSummary />
        </aside>
      </div>
    </div>
  )
}

function useViewportWidth() {
  const [w, setW] = useState(() => window.innerWidth)
  useEffect(() => {
    const on = () => setW(window.innerWidth)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return w
}

// The boarding pass is a TearTicket: drag (or press Enter on) the stub to tear it off at the gate.
function BoardingPass({ booking }) {
  const p = priceBreakdown(booking)
  const f = booking.flight
  const t = booking.traveler
  const vw = useViewportWidth()
  const narrow = vw < 760
  const [boarded, setBoarded] = useState(false)
  const [h, m] = f.dep.split(':').map(Number)
  const boardMin = h * 60 + m - 40
  const board = `${String(Math.floor(((boardMin + 1440) % 1440) / 60)).padStart(2, '0')}:${String((boardMin + 1440) % 60).padStart(2, '0')}`
  const gate = `${(f.price % 9) + 1}${'ABC'[f.price % 3]}`
  const width = narrow ? Math.min(380, vw - 32) : Math.min(880, vw - 64)
  const stubSize = narrow ? 190 : 240
  return (
    <div className="pass-wrap">
      <TearTicket
        image="/tickets/velora-flight.jpg"
        imageAlt="Velora V-180 above the clouds"
        orientation={narrow ? 'vertical' : 'horizontal'}
        scrim
        imageRadius={10}
        onTear={() => setBoarded(true)}
        width={width}
        height={narrow ? 600 : 340}
        stubSize={stubSize}
        radius={18}
        holes={narrow ? 14 : 12}
        holeSize={7}
        notch={3}
        roughness={0}
        tearAngle={30}
        stretch={30}
        resistance={0.45}
        rotate={narrow ? 0 : -1.5}
        tilt
        tiltMax={7}
        tiltReach={320}
        parallax={6}
        perspective={1200}
        background="#0e1630"
        color="#f5f5f5"
        border
        borderWidth={1}
        recenter
        ariaLabel={`Boarding stub, seat ${p.seat.id}. Drag or press Enter to tear off at the gate.`}
        stub={
          <div className="pass-stub">
            <span className="ps-k">Boarding pass · admit one</span>
            <div className="ps-seat"><span>Seat</span><strong>{p.seat.id}</strong></div>
            <dl className="ps-grid">
              <div><dt>Gate</dt><dd>{gate}</dd></div>
              <div><dt>Boards</dt><dd>{board}</dd></div>
            </dl>
            <QR text={`${booking.pnr}${f.id}${p.seat.id}`} />
            <span className="ps-pnr mono">{booking.pnr}</span>
            <span className="ps-hint">⟶ Tear to board</span>
          </div>
        }
      >
        <div className="pass-body">
        <div className="pass-top">
          <span className="pass-brand"><span className="tail-dot" /> Velora Air</span>
          <span className="badge">{CABIN_BY_ID[p.seat.cabin].short} · {p.fare.name}</span>
        </div>
        <div className="pass-route">
          <div><strong>{f.from}</strong><span>{AIRPORT_BY_CODE[f.from].city}</span></div>
          <div className="pass-plane" aria-hidden="true"><Icon name="plane" size={22} style={{ transform: 'rotate(90deg)' }} /></div>
          <div className="r"><strong>{f.to}</strong><span>{AIRPORT_BY_CODE[f.to].city}</span></div>
        </div>
        <dl className="pass-grid">
          <div><dt>Passenger</dt><dd>{t.last.toUpperCase()}/{t.first.toUpperCase()} {t.title.toUpperCase()}</dd></div>
          <div><dt>Flight</dt><dd>{f.id}</dd></div>
          <div><dt>Date</dt><dd>{fmtDate(f.date, { day: '2-digit', month: 'short' })}</dd></div>
          <div><dt>Departs</dt><dd>{f.dep}</dd></div>
          <div><dt>Gate</dt><dd>{gate}</dd></div>
          <div className="hl"><dt>Seat</dt><dd>{p.seat.id}</dd></div>
        </dl>
        </div>
      </TearTicket>
      <p className={`pass-status ${boarded ? 'on' : ''}`} role="status" aria-live="polite">
        {boarded
          ? <>Stub torn. You're boarded on {f.id}, seat {p.seat.id}. Have a great flight. <span className="muted">(Demo: not valid for travel.)</span></>
          : <>Drag the stub away from the perforation, or focus it and press Enter, to board. Sample pass for a fictional flight.</>}
      </p>
    </div>
  )
}

// Decorative QR-style pattern derived from the booking (not a real code).
function QR({ text }) {
  let h = 2166136261
  const bits = []
  for (let i = 0; i < 21 * 21; i++) {
    h = Math.imul(h ^ text.charCodeAt(i % text.length) ^ i, 16777619)
    bits.push((h >>> 13) & 1)
  }
  const finder = (x, y) => (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13)
  return (
    <svg viewBox="0 0 21 21" width="120" height="120" role="img" aria-label="Sample boarding code">
      <rect width="21" height="21" fill="#fff" />
      {bits.map((b, i) => {
        const x = i % 21, y = Math.floor(i / 21)
        if (finder(x, y)) return null
        return b ? <rect key={i} x={x} y={y} width="1" height="1" fill="#0e1630" /> : null
      })}
      {[[0, 0], [14, 0], [0, 14]].map(([x, y]) => (
        <g key={`${x}${y}`}>
          <rect x={x} y={y} width="7" height="7" fill="#0e1630" />
          <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
          <rect x={x + 2} y={y + 2} width="3" height="3" fill="#0e1630" />
        </g>
      ))}
    </svg>
  )
}

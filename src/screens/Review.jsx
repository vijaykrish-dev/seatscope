import Icon from '../ui/Icons.jsx'
import { useBooking } from '../state.js'
import { FlightContext, PriceSummary, airportLabel } from '../ui/Common.jsx'
import { seatFacts } from '../ui/SeatPanel.jsx'
import { SEAT_BY_ID } from '../data/seats.js'
import { fmtDate, fmtDuration, FARE_BY_ID } from '../data/flights.js'

export default function Review() {
  const { booking, go } = useBooking()
  const f = booking.flight
  const seat = SEAT_BY_ID[booking.seatId]
  const fare = FARE_BY_ID[booking.fareId]
  const t = booking.traveler
  return (
    <>
      <FlightContext />
      <div className="page two-col">
        <div className="stack">
          <h1 className="page-title">Review your booking</h1>
          <section className="card pad review-block">
            <div className="card-head"><h2 className="h3"><Icon name="plane" /> Flight</h2><button className="link" onClick={() => go('results')}>Change</button></div>
            <p><strong>{airportLabel(f.from)} → {airportLabel(f.to)}</strong></p>
            <p className="muted">{fmtDate(f.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · {f.id} · {f.dep}–{f.arr} · {fmtDuration(f.duration)} · {f.stops ? `1 stop (${f.via})` : 'Non-stop'}</p>
            <p className="muted">{fare.name} fare · {fare.bag} · {fare.change}</p>
          </section>
          <section className="card pad review-block">
            <div className="card-head"><h2 className="h3"><Icon name="seat" /> Seat {seat.id}</h2><button className="link" onClick={() => go('seats')}>Change seat</button></div>
            <dl className="facts-grid">
              {seatFacts(seat, booking.fareId, booking.search.cabin).map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
            </dl>
          </section>
          <section className="card pad review-block">
            <div className="card-head"><h2 className="h3"><Icon name="user" /> Traveler</h2><button className="link" onClick={() => go('traveler')}>Edit</button></div>
            <p><strong>{t.title} {t.first} {t.last}</strong></p>
            <p className="muted">{t.email} · +91 {t.phone} · Born {fmtDate(t.dob, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
            <p className="muted">Baggage: {booking.bags ? `+${booking.bags} kg extra` : 'No extra bag'}</p>
          </section>
        </div>
        <aside className="card pad summary">
          <h2 className="h3">Price details</h2>
          <PriceSummary />
          <button className="btn btn-primary btn-block" onClick={() => go('payment')}><Icon name="lock" /> Continue to payment</button>
          <p className="fine muted">By continuing you accept the fictional Velora Air conditions of carriage. No real booking is made.</p>
        </aside>
      </div>
    </>
  )
}

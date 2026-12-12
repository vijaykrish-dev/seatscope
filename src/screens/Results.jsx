import { useMemo, useState } from 'react'
import Icon from '../ui/Icons.jsx'
import { useBooking } from '../state.js'
import { searchFlights, fmtDuration, fmtDate, cabinPrice } from '../data/flights.js'
import { CABINS, CABIN_BY_ID } from '../data/aircraft.js'
import { airportLabel } from '../ui/Common.jsx'
import { formatINR } from '../data/seats.js'

const SLOTS = [
  { id: 'morning', label: 'Morning', range: [5, 12] },
  { id: 'afternoon', label: 'Afternoon', range: [12, 17] },
  { id: 'evening', label: 'Evening', range: [17, 24] },
]

export default function Results() {
  const { booking, dispatch, go } = useBooking()
  const s = booking.search
  const all = useMemo(() => searchFlights(s), [s])
  const [stops, setStops] = useState('any')
  const [slots, setSlots] = useState([])
  const [sort, setSort] = useState('price')
  const [open, setOpen] = useState(null)

  const list = all
    .filter((f) => stops === 'any' || (stops === 'nonstop' ? f.stops === 0 : f.stops > 0))
    .filter((f) => !slots.length || slots.some((id) => {
      const h = Number(f.dep.slice(0, 2))
      const [a, b] = SLOTS.find((x) => x.id === id).range
      return h >= a && h < b
    }))
    .sort((a, b) => (sort === 'price' ? a.price - b.price : sort === 'duration' ? a.duration - b.duration : a.dep.localeCompare(b.dep)))

  const cabin = s.cabin ?? 'economy'
  const cheapest = Math.min(...all.map((f) => f.price))

  const choose = (f) => {
    dispatch({ type: 'flight', flight: f })
    go('fare')
  }

  return (
    <div className="page results">
      <div className="results-head">
        <div>
          <h1 className="page-title">{airportLabel(s.from)} → {airportLabel(s.to)}</h1>
          <p className="muted">{fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long' })} · 1 adult · {CABIN_BY_ID[cabin].label} · {all.length} flights</p>
        </div>
        <button className="btn btn-ghost" onClick={() => go('home')}>Modify search</button>
      </div>
      <div className="results-grid">
        <aside className="filters card" aria-label="Filters">
          <h2><Icon name="filter" /> Filters</h2>
          <fieldset>
            <legend>Cabin class</legend>
            {CABINS.map((c) => (
              <label key={c.id} className="opt"><input type="radio" name="cabin" checked={cabin === c.id}
                onChange={() => dispatch({ type: 'searchDraft', search: { cabin: c.id } })} /> {c.label} <span className="muted">· {c.layout}</span></label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Stops</legend>
            {[['any', 'Any'], ['nonstop', 'Non-stop'], ['stop', '1 stop']].map(([v, l]) => (
              <label key={v} className="opt"><input type="radio" name="stops" checked={stops === v} onChange={() => setStops(v)} /> {l}</label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Departure time</legend>
            {SLOTS.map((sl) => (
              <label key={sl.id} className="opt">
                <input type="checkbox" checked={slots.includes(sl.id)} onChange={(e) => setSlots(e.target.checked ? [...slots, sl.id] : slots.filter((x) => x !== sl.id))} /> {sl.label}
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Aircraft</legend>
            <label className="opt"><input type="checkbox" checked readOnly /> Velora V-180 (3D seat preview)</label>
          </fieldset>
        </aside>

        <section aria-label="Flights">
          <div className="sortbar" role="radiogroup" aria-label="Sort by">
            {[['price', 'Cheapest'], ['duration', 'Fastest'], ['dep', 'Earliest']].map(([v, l]) => (
              <button key={v} role="radio" aria-checked={sort === v} className={sort === v ? 'on' : ''} onClick={() => setSort(v)}>{l}</button>
            ))}
          </div>
          {list.length === 0 && <p className="card empty">No flights match these filters.</p>}
          <ul className="flight-list">
            {list.map((f) => (
              <li key={f.id} className="flight card">
                <div className="flight-main">
                  <div className="airline"><span className="tail-dot" />Velora Air<span className="muted">{f.id}</span></div>
                  <div className="times">
                    <div><strong>{f.dep}</strong><span className="muted">{f.from}</span></div>
                    <div className="dur">
                      <span className="muted">{fmtDuration(f.duration)}</span>
                      <span className="line"><i /></span>
                      <span className={f.stops ? 'stop' : 'muted'}>{f.stops ? `1 stop · ${f.via}` : 'Non-stop'}</span>
                    </div>
                    <div><strong>{f.arr}{f.nextDay && <sup>+1</sup>}</strong><span className="muted">{f.to}</span></div>
                  </div>
                  <div className="price">
                    {f.price === cheapest && <span className="badge teal">Cheapest</span>}
                    <strong className="mono">{formatINR(cabinPrice(f, cabin))}</strong>
                    <span className="muted">per adult, from</span>
                  </div>
                  <div className="cta">
                    <button className="btn btn-primary" onClick={() => choose(f)}>Select</button>
                    <button className="link" aria-expanded={open === f.id} onClick={() => setOpen(open === f.id ? null : f.id)}>Flight details</button>
                  </div>
                </div>
                {open === f.id && (
                  <div className="flight-details">
                    <div><Icon name="plane" /> <strong>{f.aircraft}</strong> · 168 seats · 3–3 · every seat previewable in 3D</div>
                    <div><Icon name="clock" /> On-time record {f.onTime}% (sample)</div>
                    <div><Icon name="bag" /> 7 kg cabin bag included</div>
                    <div><Icon name="seat" /> {f.seatsLeft} seats left at this fare</div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}

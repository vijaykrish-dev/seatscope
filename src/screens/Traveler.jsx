import { useState } from 'react'
import Icon from '../ui/Icons.jsx'
import { useBooking, BAG_OPTIONS } from '../state.js'
import { FlightContext, PriceSummary, SeatChip } from '../ui/Common.jsx'
import { SEAT_BY_ID, formatINR } from '../data/seats.js'

const SAMPLE = { title: 'Ms', first: 'Aarthi', last: 'Raman', email: 'aarthi.raman@example.com', phone: '98400 12345', dob: '1996-04-18' }

export default function Traveler() {
  const { booking, dispatch, go } = useBooking()
  const [t, setT] = useState(booking.traveler)
  const [bags, setBags] = useState(booking.bags)
  const [errors, setErrors] = useState({})
  const seat = SEAT_BY_ID[booking.seatId]

  const validate = () => {
    const e = {}
    if (!t.first.trim()) e.first = 'Enter a first name.'
    if (!t.last.trim()) e.last = 'Enter a last name.'
    if (!/^\S+@\S+\.\S+$/.test(t.email)) e.email = 'Enter a valid email.'
    if (t.phone.replace(/\D/g, '').length < 10) e.phone = 'Enter a 10-digit mobile number.'
    if (!t.dob) e.dob = 'Enter a date of birth.'
    if (seat?.exitRow && t.dob && ageOn(t.dob) < 15) e.dob = 'Exit-row seats need travelers aged 15+.'
    return e
  }

  const submit = (ev) => {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) {
      document.getElementById(Object.keys(e)[0])?.focus()
      return
    }
    dispatch({ type: 'traveler', traveler: t })
    dispatch({ type: 'bags', bags })
    go('review')
  }

  const f = (k, label, props = {}) => (
    <div className="field">
      <label htmlFor={k}>{label}</label>
      <input id={k} className="input" value={t[k]} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `${k}-err` : undefined}
        onChange={(e) => setT({ ...t, [k]: e.target.value })} {...props} />
      {errors[k] && <span className="err" id={`${k}-err`}>{errors[k]}</span>}
    </div>
  )

  return (
    <>
      <FlightContext />
      <form className="page two-col" onSubmit={submit} noValidate>
        <div className="stack">
          <button type="button" className="link back" onClick={() => go('seats')}><Icon name="left" size={16} /> Change seat</button>
          <section className="card pad" aria-labelledby="t-h">
            <div className="card-head">
              <h1 id="t-h" className="h2">Traveler details</h1>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setT(SAMPLE)}>Fill sample traveler</button>
            </div>
            <p className="muted">Enter names exactly as on the traveler's government ID. This demo uses fictional data only.</p>
            <div className="grid-form">
              <div className="field">
                <label htmlFor="title">Title</label>
                <select id="title" className="input" value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })}>
                  {['Ms', 'Mr', 'Mx', 'Dr'].map((x) => <option key={x}>{x}</option>)}
                </select>
              </div>
              {f('first', 'First name', { autoComplete: 'given-name' })}
              {f('last', 'Last name', { autoComplete: 'family-name' })}
              {f('dob', 'Date of birth', { type: 'date' })}
              {f('email', 'Email', { type: 'email', autoComplete: 'email' })}
              {f('phone', 'Mobile (+91)', { inputMode: 'tel', autoComplete: 'tel-national' })}
            </div>
          </section>

          <section className="card pad" aria-labelledby="b-h">
            <h2 id="b-h" className="h2"><Icon name="bag" /> Baggage</h2>
            <p className="muted">Your fare includes {booking.fareId === 'lite' ? 'a 7 kg cabin bag only' : booking.fareId === 'value' ? '15 kg check-in + 7 kg cabin' : '25 kg check-in + 7 kg cabin'}. Add more for less than at the airport.</p>
            <div className="bag-opts" role="radiogroup" aria-label="Extra baggage">
              {BAG_OPTIONS.map((o) => (
                <button type="button" key={o.kg} role="radio" aria-checked={bags === o.kg} className={`bag-opt ${bags === o.kg ? 'on' : ''}`} onClick={() => setBags(o.kg)}>
                  <strong>{o.label}</strong>
                  <span className="mono muted">{o.price ? formatINR(o.price) : 'Included'}</span>
                </button>
              ))}
            </div>
          </section>
        </div>

        <aside className="card pad summary" aria-label="Trip summary">
          <h2 className="h3">Your seat</h2>
          <SeatChip seat={seat} />
          <h2 className="h3" style={{ marginTop: 18 }}>Price</h2>
          <PriceSummary />
          <button className="btn btn-primary btn-block" type="submit">Continue to review</button>
        </aside>
      </form>
    </>
  )
}

function ageOn(dob) {
  const d = new Date(dob)
  const n = new Date()
  let a = n.getFullYear() - d.getFullYear()
  if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--
  return a
}

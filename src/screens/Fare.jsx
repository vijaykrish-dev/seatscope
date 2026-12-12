import Icon from '../ui/Icons.jsx'
import { useBooking } from '../state.js'
import { FARES, cabinPrice } from '../data/flights.js'
import { FlightContext } from '../ui/Common.jsx'
import { formatINR } from '../data/seats.js'

export default function Fare() {
  const { booking, dispatch, go } = useBooking()
  const f = booking.flight
  const pick = (id) => {
    dispatch({ type: 'fare', fareId: id })
    go('seats')
  }
  return (
    <>
      <FlightContext />
      <div className="page">
        <button className="link back" onClick={() => go('results')}><Icon name="left" size={16} /> All flights</button>
        <h1 className="page-title">Choose your fare</h1>
        <p className="muted">Next, you'll choose a seat from the 3D cabin and can view from it before paying.</p>
        <div className="fares">
          {FARES.map((fare) => (
            <article key={fare.id} className={`fare card ${fare.id === 'value' ? 'popular' : ''}`}>
              {fare.id === 'value' && <span className="badge coral pop">Most chosen</span>}
              <h2>{fare.name}</h2>
              <p className="fare-price mono">{formatINR(cabinPrice(f, booking.search.cabin) + fare.add)}</p>
              <ul>
                <li><Icon name="bag" /> {fare.bag}</li>
                <li><Icon name="calendar" /> {fare.change}</li>
                <li><Icon name="seat" /> {fare.seat}</li>
              </ul>
              <button className={`btn btn-block ${fare.id === 'value' ? 'btn-primary' : 'btn-dark'}`} onClick={() => pick(fare.id)}>
                Continue with {fare.name}
              </button>
            </article>
          ))}
        </div>
      </div>
    </>
  )
}

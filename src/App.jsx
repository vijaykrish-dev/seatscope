import { useEffect } from 'react'
import { BookingContext, useBookingStore, useHashRoute } from './state.js'
import { Logo } from './ui/Icons.jsx'
import Home from './screens/Home.jsx'
import Results from './screens/Results.jsx'
import Fare from './screens/Fare.jsx'
import Seats from './screens/Seats.jsx'
import Traveler from './screens/Traveler.jsx'
import Review from './screens/Review.jsx'
import Payment from './screens/Payment.jsx'
import Done from './screens/Done.jsx'
import './app.css'

const STEPS = [
  { id: 'results', label: 'Flights', routes: ['results', 'fare'] },
  { id: 'seats', label: 'Seat', routes: ['seats'] },
  { id: 'traveler', label: 'Traveler', routes: ['traveler'] },
  { id: 'review', label: 'Review', routes: ['review'] },
  { id: 'payment', label: 'Pay', routes: ['payment'] },
]

export default function App() {
  const [booking, dispatch] = useBookingStore()
  const [route, go] = useHashRoute()

  // Guard deep links: never land on a step whose inputs are missing.
  useEffect(() => {
    const need = {
      fare: booking.flight, seats: booking.flight && booking.fareId, traveler: booking.seatId,
      review: booking.seatId && booking.traveler.first, payment: booking.seatId && booking.traveler.first,
      confirmation: booking.pnr, ticket: booking.pnr,
    }
    if (route in need && !need[route]) go(booking.flight ? 'results' : 'home')
  }, [route]) // eslint-disable-line react-hooks/exhaustive-deps

  const screens = { home: Home, results: Results, fare: Fare, seats: Seats, traveler: Traveler, review: Review, payment: Payment, confirmation: Done, ticket: Done }
  const Screen = screens[route] ?? Home
  const stepIndex = STEPS.findIndex((s) => s.routes.includes(route))

  return (
    <BookingContext.Provider value={{ booking, dispatch, go, route }}>
      <a className="sr-only" href="#main">Skip to content</a>
      <header className={`topbar ${route === 'home' ? 'on-hero' : ''}`}>
        <button className="brand" onClick={() => go('home')} aria-label="SeatScope home">
          <Logo /> SeatScope
        </button>
        <div id="header-slot" className="header-slot" />
        {stepIndex >= 0 ? (
          <ol className="stepper" aria-label="Booking progress">
            {STEPS.map((s, i) => (
              <li key={s.id} className={i < stepIndex ? 'done' : i === stepIndex ? 'current' : ''} aria-current={i === stepIndex ? 'step' : undefined}>
                <span className="n">{i + 1}</span>{s.label}
              </li>
            ))}
          </ol>
        ) : (
          route === 'home' ? null : <span className="demo-tag" style={{ marginLeft: 'auto' }}>Fictional demo · sample fares</span>
        )}
      </header>
      <main id="main">
        <Screen key={route} />
      </main>
    </BookingContext.Provider>
  )
}

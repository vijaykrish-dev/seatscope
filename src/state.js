import { createContext, useContext, useEffect, useReducer, useState } from 'react'
import { SEAT_BY_ID, cabinFareDiff } from './data/seats.js'
import { FARE_BY_ID, cabinPrice } from './data/flights.js'
import { CABIN_BY_ID } from './data/aircraft.js'

const today = new Date()
const plus = (d) => {
  const t = new Date(today)
  t.setDate(t.getDate() + d)
  return t.toISOString().slice(0, 10)
}

export const initialBooking = {
  search: { from: 'MAA', to: 'DEL', date: plus(14), adults: 1, cabin: 'economy' },
  flight: null,
  fareId: null,
  seatId: null,
  preferredSeatId: null, // chosen in the homepage seat demo, pre-selected in the cabin
  traveler: { title: 'Ms', first: '', last: '', email: '', phone: '', dob: '' },
  bags: 0,
  pnr: null,
  paidAt: null,
}

function reducer(state, action) {
  switch (action.type) {
    case 'search':
      return { ...initialBooking, traveler: state.traveler, preferredSeatId: state.preferredSeatId, search: { ...state.search, ...action.search } }
    case 'prefer':
      return { ...state, preferredSeatId: action.seatId }
    case 'searchDraft':
      return { ...state, search: { ...state.search, ...action.search } }
    case 'flight':
      return { ...state, flight: action.flight, fareId: null }
    case 'fare':
      return { ...state, fareId: action.fareId }
    case 'seat':
      return { ...state, seatId: action.seatId }
    case 'traveler':
      return { ...state, traveler: { ...state.traveler, ...action.traveler } }
    case 'bags':
      return { ...state, bags: action.bags }
    case 'paid':
      return { ...state, pnr: action.pnr, paidAt: action.paidAt }
    case 'reset':
      return { ...initialBooking }
    default:
      return state
  }
}

const KEY = 'seatscope-booking-v1'

export function useBookingStore() {
  const [state, dispatch] = useReducer(reducer, null, () => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY))
      return saved ? { ...initialBooking, ...saved, search: { ...initialBooking.search, ...saved.search } } : initialBooking
    } catch {
      return initialBooking
    }
  })
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* storage unavailable — booking still works in memory */
    }
  }, [state])
  return [state, dispatch]
}

export const BAG_OPTIONS = [
  { kg: 0, price: 0, label: 'No extra bag' },
  { kg: 5, price: 1350, label: '+5 kg' },
  { kg: 10, price: 2550, label: '+10 kg' },
  { kg: 15, price: 3650, label: '+15 kg' },
]

// Price breakdown used by every screen that shows money, so the seat fee
// is the same number from the map through the ticket.
export function priceBreakdown(b) {
  const fare = FARE_BY_ID[b.fareId]
  const seat = SEAT_BY_ID[b.seatId]
  const cabin = CABIN_BY_ID[b.search?.cabin ?? 'economy']
  const base = b.flight ? cabinPrice(b.flight, cabin.id) + (fare?.add ?? 0) : 0
  // Class fare difference (seat in another cabin than the one searched) is kept
  // apart from the seat-selection fee everywhere it is shown.
  const fareDiff = b.flight && seat ? cabinFareDiff(seat, cabin.id) : 0
  const seatFee = seat ? (b.fareId === 'flex' ? Math.round(seat.fee / 2) : seat.fee) : 0
  const bag = BAG_OPTIONS.find((o) => o.kg === b.bags)?.price ?? 0
  const taxes = Math.round((base + fareDiff) * 0.12) + 236
  const conv = b.flight ? 199 : 0
  return { base, fareDiff, seatFee, bag, taxes, conv, total: base + fareDiff + seatFee + bag + taxes + conv, seat, fare, cabin }
}

export const BookingContext = createContext(null)
export const useBooking = () => useContext(BookingContext)

export function useReducedMotion() {
  const q = '(prefers-reduced-motion: reduce)'
  const [r, setR] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(q).matches)
  useEffect(() => {
    const m = window.matchMedia?.(q)
    if (!m) return
    const on = () => setR(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return r
}

export function useHashRoute() {
  const read = () => (window.location.hash.replace(/^#\/?/, '') || 'home').split('?')[0]
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => setRoute(read())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const go = (r) => {
    window.location.hash = '/' + r
    window.scrollTo({ top: 0 })
  }
  return [route, go]
}

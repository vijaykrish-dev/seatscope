// Fictional sample data. Velora Air does not exist; fares are illustrative.

export const AIRPORTS = [
  { code: 'MAA', city: 'Chennai', name: 'Chennai International' },
  { code: 'BLR', city: 'Bengaluru', name: 'Kempegowda International' },
  { code: 'DEL', city: 'New Delhi', name: 'Indira Gandhi International' },
  { code: 'BOM', city: 'Mumbai', name: 'Chhatrapati Shivaji Maharaj Intl' },
  { code: 'GOI', city: 'Goa', name: 'Goa (Dabolim)' },
  { code: 'COK', city: 'Kochi', name: 'Cochin International' },
  { code: 'HYD', city: 'Hyderabad', name: 'Rajiv Gandhi International' },
  { code: 'SIN', city: 'Singapore', name: 'Singapore Changi' },
]

export const AIRPORT_BY_CODE = Object.fromEntries(AIRPORTS.map((a) => [a.code, a]))

export const FARES = [
  { id: 'lite', name: 'Lite', add: 0, bag: '7 kg cabin only', change: 'Not changeable', seat: 'Seat fee applies' },
  { id: 'value', name: 'Value', add: 1150, bag: '15 kg check-in + 7 kg cabin', change: 'Change fee ₹1,500', seat: 'Seat fee applies' },
  { id: 'flex', name: 'Flex', add: 2900, bag: '25 kg check-in + 7 kg cabin', change: 'Free changes', seat: '50% off seat fee' },
]

export const FARE_BY_ID = Object.fromEntries(FARES.map((f) => [f.id, f]))

// Rough block times between sample airports, minutes.
function blockMinutes(from, to) {
  const key = [from, to].sort().join('-')
  const table = {
    'BLR-MAA': 60, 'DEL-MAA': 165, 'BOM-MAA': 115, 'GOI-MAA': 95, 'COK-MAA': 75,
    'HYD-MAA': 70, 'MAA-SIN': 240, 'BLR-DEL': 165, 'BLR-BOM': 100, 'BLR-GOI': 70,
  }
  return table[key] ?? 130
}

function hashStr(s) {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}

export function searchFlights({ from, to, date }) {
  const mins = blockMinutes(from, to)
  const seed = hashStr(`${from}${to}${date}`)
  const departures = ['06:10', '08:45', '11:20', '14:05', '17:40', '21:15']
  return departures.map((dep, i) => {
    const [h, m] = dep.split(':').map(Number)
    const stop = i === 3 && mins > 120
    const duration = mins + (stop ? 85 : 0) + ((seed >> i) % 3) * 5
    const arrMin = h * 60 + m + duration
    const arr = `${String(Math.floor(arrMin / 60) % 24).padStart(2, '0')}:${String(arrMin % 60).padStart(2, '0')}`
    const price = Math.round((2400 + mins * 22 + ((seed >> (i + 2)) % 9) * 260 + (i === 0 || i === 5 ? -400 : 300)) / 10) * 10
    return {
      id: `VL ${(seed % 400) + 100 + i * 17}`,
      from, to, date,
      dep, arr,
      nextDay: arrMin >= 24 * 60,
      duration,
      stops: stop ? 1 : 0,
      via: stop ? 'HYD' : null,
      aircraft: 'Velora V-180',
      price,
      seatsLeft: 4 + ((seed >> i) % 19),
      onTime: 82 + ((seed >> (i + 4)) % 15),
    }
  })
}

import { CABIN_BY_ID } from './aircraft.js'
// A flight's fare in a cabin: searchFlights prices Economy; premium cabins add their class fare.
export const cabinPrice = (flight, cabin = 'economy') => flight.price + (CABIN_BY_ID[cabin ?? 'economy']?.fareAdd ?? 0)

export function fmtDuration(min) {
  return `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`
}

export function fmtDate(iso, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', opts)
}

import { AIRCRAFT, CABIN_BY_ID, SEAT_POSITIONS, WINDOW_Z, cabinForRow, rowLetters, rowZ, wingRootSpan } from './aircraft.js'

// One shared seat model. The 3D cabin, the 2D map, the comparison panel and
// the booking review all read from SEATS — nothing else defines a seat.

// Seat-fee zones. Seat choice is included in First and Business fares; the
// class fare difference is priced separately (see CABINS.fareAdd / cabinFareDiff).
export const ZONES = {
  first: { label: 'First Class', base: 0, note: 'Seat choice included' },
  business: { label: 'Business', base: 0, note: 'Seat choice included' },
  exit: { label: 'Extra legroom', base: 999, note: 'Over-wing exit row' },
  forward: { label: 'Economy · forward', base: 449, note: 'Quicker boarding exit' },
  standard: { label: 'Economy', base: 349, note: 'Mid cabin' },
  rear: { label: 'Economy · rear', base: 199, note: 'Near rear galley' },
}

const POSITION_FEE = { window: 100, middle: 0, aisle: 60 }

function zoneFor(row, cabin) {
  if (cabin.id !== 'economy') return cabin.id
  if (AIRCRAFT.exitRows.includes(row)) return 'exit'
  if (row <= 12) return 'forward'
  if (row <= 24) return 'standard'
  return 'rear'
}

// Describe what a window looks onto, derived from the wing geometry.
function wingRelation(z) {
  const { lead, trail } = wingRootSpan()
  if (z < lead - 1.2) return 'ahead'
  if (z < lead + 0.4) return 'leading-edge'
  if (z <= trail - 0.6) return 'over'
  if (z <= trail + 1.6) return 'trailing-edge'
  return 'behind'
}

export const WING_VIEW_LABEL = {
  ahead: 'Clear view, ahead of the wing',
  'leading-edge': 'Wing leading edge in lower view',
  over: 'Directly over the wing',
  'trailing-edge': 'Wing trailing edge and flaps',
  behind: 'Clear view, behind the wing',
}

// How the seat lines up with the fuselage windows (window seats only).
function windowFit(z, cabin) {
  if (cabin.id === 'first') {
    const n = WINDOW_Z.filter((w) => w > z - 0.75 && w < z + 0.5).length
    return n >= 2 ? `${n} windows in the suite` : n === 1 ? '1 window in the suite' : 'No window in line'
  }
  const eye = z - 0.12 // where an aligned window sits, just ahead of the seatback
  const near = WINDOW_Z.reduce((best, w) => (Math.abs(w - eye) < Math.abs(best - eye) ? w : best), WINDOW_Z[0])
  const d = near - eye
  if (Math.abs(d) < 0.12) return 'Aligned with window'
  if (Math.abs(d) < 0.3) return d < 0 ? 'Window slightly ahead' : 'Window slightly behind'
  return 'Between two windows'
}

// Doors: forward (ahead of row 1), the over-wing exits, and the rear door.
const EXITS = [
  { z: AIRCRAFT.fuselage.cabinStartZ + 0.6, row: 0 },
  ...AIRCRAFT.exitRows.map((r) => ({ z: rowZ(r) - 0.42, row: r })),
  { z: AIRCRAFT.fuselage.cabinEndZ - 0.4, row: AIRCRAFT.rows + 1 },
]
function nearestExit(row, z) {
  const e = EXITS.reduce((best, x) => (Math.abs(x.z - z) < Math.abs(best.z - z) ? x : best))
  return { rows: Math.abs(e.row - row), metres: Math.abs(e.z - z) }
}

function buildSeats() {
  const seats = []
  for (let row = 1; row <= AIRCRAFT.rows; row++) {
    const z = rowZ(row)
    const cabin = cabinForRow(row)
    const zone = zoneFor(row, cabin)
    for (const letter of rowLetters(row)) {
      // First suites are all window seats with direct aisle access.
      const position = cabin.id === 'business' && (letter === 'C' || letter === 'D') ? 'aisle' : SEAT_POSITIONS[letter]
      const x = cabin.x[letter]
      const side = x < 0 ? 'left' : 'right'
      const legroomCm = zone === 'exit' ? Math.round((cabin.pitch + 0.12) * 100) : Math.round(cabin.pitch * 100)
      seats.push({
        id: `${row}${letter}`,
        row,
        letter,
        cabin: cabin.id,
        position, // window | middle | aisle
        side,
        zone,
        fee: ZONES[zone].base + (cabin.id === 'economy' ? POSITION_FEE[position] : 0),
        legroomCm,
        widthCm: cabin.widthCm,
        aisleAccess: cabin.id === 'first' || position === 'aisle',
        exitRow: zone === 'exit',
        recline: zone === 'exit' && row === AIRCRAFT.exitRows[0] ? 'Limited' : cabin.recline,
        wing: wingRelation(z),
        windowFit: position === 'window' ? windowFit(z, cabin) : 'No window',
        exit: zone === 'exit' ? { rows: 0, metres: Math.abs(rowZ(row) - 0.42 - z) } : nearestExit(row, z),
        pos: [x, 0, z], // seat centre on the cabin floor
      })
    }
  }
  return seats
}

export const SEATS = buildSeats()
export const SEAT_BY_ID = Object.fromEntries(SEATS.map((s) => [s.id, s]))
export const SEAT_INDEX = Object.fromEntries(SEATS.map((s, i) => [s.id, i]))

// Class fare difference between the cabin a seat is in and the cabin searched.
export const cabinFareDiff = (seat, searchCabin = 'economy') =>
  seat ? CABIN_BY_ID[seat.cabin].fareAdd - CABIN_BY_ID[searchCabin ?? 'economy'].fareAdd : 0

// Eye-level camera for a seat, derived only from its position and cabin. Every
// seat looks toward its own side's windows, angled a little forward, so a window
// seat frames its window and a middle/aisle seat sees its neighbours too.
export function previewCamera(seat) {
  const [x, , z] = seat.pos
  const dir = x < 0 ? -1 : 1
  const inboard = { first: 0.04, business: 0.08, economy: 0.1 }[seat.cabin]
  const back = { first: 0.05, business: 0.08, economy: 0.12 }[seat.cabin] // eye ahead of the seatback
  const eye = [x - dir * (seat.position === 'window' ? inboard : 0), AIRCRAFT.seat.eyeHeight - (seat.cabin === 'first' ? 0.03 : 0), z + back]
  const look = seat.cabin === 'first'
    ? { out: 1.0, fwd: 1.7, y: 0.72 }
    : {
        window: { out: 1.45, fwd: 1.4, y: 0.64 },
        middle: { out: 1.7, fwd: 2.1, y: 0.82 },
        aisle: { out: 1.25, fwd: 2.6, y: 0.86 },
      }[seat.position]
  const target = [eye[0] + dir * look.out, look.y, z - look.fwd]
  return { eye, target }
}

export function formatINR(n) {
  return '₹' + n.toLocaleString('en-IN')
}

export function seatTitle(seat) {
  return `${seat.id} · ${CABIN_BY_ID[seat.cabin].short} ${seat.position}`
}

// Minimal sanity checks — run in dev and exposed for the verification script.
export function validateSeats(seats = SEATS) {
  const problems = []
  const ids = new Set()
  for (const s of seats) {
    if (ids.has(s.id)) problems.push(`duplicate id ${s.id}`)
    ids.add(s.id)
    const { eye, target } = previewCamera(s)
    const all = [...s.pos, ...eye, ...target]
    if (all.some((v) => !Number.isFinite(v))) problems.push(`non-finite position for ${s.id}`)
    const r = AIRCRAFT.fuselage.radius
    const dy = eye[1] - AIRCRAFT.fuselage.centerY
    if (Math.hypot(eye[0], dy) > r - 0.25) problems.push(`eye outside cabin for ${s.id}`)
    if (eye[2] < AIRCRAFT.fuselage.cabinStartZ || eye[2] > AIRCRAFT.fuselage.cabinEndZ)
      problems.push(`eye outside cabin length for ${s.id}`)
  }
  return { count: seats.length, unique: ids.size, problems }
}

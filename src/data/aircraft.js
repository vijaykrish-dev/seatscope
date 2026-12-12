// Single source of truth for the fictional Velora V-180 airframe.
// Units are metres. x = lateral (A side negative), y = up (cabin floor = 0),
// z = longitudinal (nose toward -z). Both the exterior model and the cabin
// read these numbers, so scale, wing position and seat layout always agree.

// Three cabins, front to back. This table is the single source for the seat
// layout: row positions, seat x positions, window placement, the 3D seat
// geometry, the 2D map, row shortcuts, fares and the comparison all read it.
//   pitch: row-to-row spacing (m) · x: seat centre per letter (m, A side negative)
export const CABINS = [
  {
    id: 'first', label: 'First Class', short: 'First', rows: [1, 2], layout: '1–1', pitch: 1.4,
    x: { A: -1.12, F: 1.12 }, widthCm: 76, recline: 'Lie-flat suite', fareAdd: 21500,
    blurb: 'Private suite with a closing door, ottoman and direct aisle access',
  },
  {
    id: 'business', label: 'Business', short: 'Business', rows: [3, 7], layout: '2–2', pitch: 0.96,
    x: { A: -1.33, C: -0.71, D: 0.71, F: 1.33 }, widthCm: 56, recline: 'Deep recline + leg rest', fareAdd: 8900,
    blurb: 'Wider paired seats with a shared centre console',
  },
  {
    id: 'economy', label: 'Economy', short: 'Economy', rows: [8, 31], layout: '3–3', pitch: 0.7,
    x: { A: -1.47, B: -0.99, C: -0.51, D: 0.51, E: 0.99, F: 1.47 }, widthCm: 46, recline: 'Standard', fareAdd: 0,
    blurb: 'Six-across seats with seatback screens',
  },
]
export const CABIN_BY_ID = Object.fromEntries(CABINS.map((c) => [c.id, c]))
export const cabinForRow = (row) => CABINS.find((c) => row >= c.rows[0] && row <= c.rows[1])

const FIRST_ROW_Z = -11.05 // row 1 suite centre; its front wall clears the forward galley
const CLASS_DIVIDER = 0.2 // bulkhead/curtain space between cabins (m)
const EXIT_EXTRA = 0.12 // extra space ahead of each over-wing exit row (m)
const EXIT_ROWS = [13, 14]

// Seat-row centre z, built by walking the cabins: within a cabin rows step by
// its pitch; between cabins by the mean of both pitches plus the divider.
const ROW_Z = (() => {
  const out = [null]
  let z = FIRST_ROW_Z
  for (const c of CABINS) {
    for (let r = c.rows[0]; r <= c.rows[1]; r++) {
      if (r > 1) {
        const prev = cabinForRow(r - 1)
        z += prev === c ? c.pitch : (prev.pitch + c.pitch) / 2 + CLASS_DIVIDER
        if (EXIT_ROWS.includes(r)) z += EXIT_EXTRA
      }
      out[r] = +z.toFixed(4)
    }
  }
  return out
})()

export const AIRCRAFT = {
  name: 'Velora V-180',
  layout: '1–1 · 2–2 · 3–3',
  rows: 31,
  letters: ['A', 'B', 'C', 'D', 'E', 'F'],

  fuselage: {
    radius: 2.0,
    centerY: 0.75, // fuselage axis sits 0.75 m above the cabin floor
    cabinStartZ: -12.2,
    cabinEndZ: 13.4,
    noseLength: 6.2,
    tailLength: 9.5,
  },

  // Window belt: the band of the shell that carries the windows.
  belt: { bottomY: 0.55, topY: 1.62 },
  window: { centerY: 1.02, width: 0.27, height: 0.38 },

  seat: {
    // Economy values; premium cabins override pitch and x (see CABINS)
    pitch: 0.7,
    width: 0.46,
    x: { A: -1.47, B: -0.99, C: -0.51, D: 0.51, E: 0.99, F: 1.47 },
    eyeHeight: 1.18, // seated eye height; seat backs top out just below it (~1.12 m)
  },

  // Low swept wing. z values are at the root, measured on the fuselage side.
  wing: {
    rootLeadingZ: -1.9,
    rootChord: 6.0,
    span: 17.0, // half-span from the fuselage centreline
    sweepDeg: 26,
    tipChord: 1.6,
    rootY: -0.52,
    dihedralDeg: 6.5,
    engineSpan: 5.6,
  },

  exitRows: EXIT_ROWS,
}

export const SEAT_POSITIONS = {
  A: 'window', B: 'middle', C: 'aisle', D: 'aisle', E: 'middle', F: 'window',
}

export function rowZ(row) {
  return ROW_Z[row]
}

// Letters that exist in a row (First 1–1, Business 2–2, Economy 3–3).
export const rowLetters = (row) => Object.keys(cabinForRow(row).x)

// Window centres along the cabin. Economy has one window per row, just ahead of
// the seat (as before); the premium cabins keep the fuselage's regular window
// rhythm, so a suite or business seat sees one or two windows at varying offsets.
export const WINDOW_Z = (() => {
  const eco = CABIN_BY_ID.economy
  const out = []
  for (let r = eco.rows[0]; r <= eco.rows[1]; r++) out.push(+(rowZ(r) - 0.12).toFixed(4))
  const spacing = 0.72
  for (let z = out[0] - spacing; z > rowZ(1) - 0.75; z -= spacing) out.unshift(+z.toFixed(4))
  return out
})()

// Wing leading/trailing edge z at the fuselage wall — used to describe what a
// window seat will actually see, from the same numbers that draw the wing.
export function wingRootSpan() {
  const w = AIRCRAFT.wing
  return { lead: w.rootLeadingZ, trail: w.rootLeadingZ + w.rootChord }
}

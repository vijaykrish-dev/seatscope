import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Seat-local geometry for the premium cabins (seat faces -z, back toward +z,
// origin = seat centre on the floor). Built once, instanced per seat.
// Parts are split by role: cushion/back take the seat-state colour and are
// clickable; back/rear are hidden for the passenger's own seat when seated.

function part(w, h, d, x, y, z, { r = 0.03, rx = 0, seg = 3 } = {}) {
  const g = r > 0 ? new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)) : new THREE.BoxGeometry(w, h, d)
  if (rx) g.rotateX(rx)
  g.translate(x, y, z)
  return g
}
const merge = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false)

// Mirror across x (window side swaps), keeping faces outward.
function mirrorX(g) {
  const m = (g.index ? g.toNonIndexed() : g.clone())
  m.scale(-1, 1, 1)
  // reflection flips winding: swap the 2nd and 3rd vertex of every triangle
  for (const attr of Object.values(m.attributes)) {
    const a = attr.array
    const n = attr.itemSize
    for (let t = 0; t < attr.count; t += 3) {
      for (let k = 0; k < n; k++) {
        const i1 = (t + 1) * n + k
        const i2 = (t + 2) * n + k
        const tmp = a[i1]
        a[i1] = a[i2]
        a[i2] = tmp
      }
    }
    attr.needsUpdate = true
  }
  return m
}
const mirrorSet = (set) => Object.fromEntries(Object.entries(set).map(([k, g]) => [k, mirrorX(g)]))

// First: private suite, window to -x (left side). Width ~0.96 m within a 1.40 m pitch.
function firstSuiteLeft() {
  return {
    cushion: merge([
      part(0.56, 0.14, 0.64, 0, 0.44, -0.02, { r: 0.05 }),
      part(0.44, 0.36, 0.34, 0, 0.18, -0.6, { r: 0.05 }), // ottoman
    ]),
    back: merge([
      part(0.56, 0.6, 0.15, 0, 0.8, 0.33, { r: 0.06, rx: 0.12 }),
      part(0.38, 0.16, 0.1, 0, 1.1, 0.4, { r: 0.04, rx: 0.12 }),
    ]),
    shell: merge([
      part(0.5, 0.37, 0.56, 0, 0.185, 0.02, { r: 0.02 }), // seat base
      part(0.18, 0.64, 1.2, -0.39, 0.32, -0.15, { r: 0.03 }), // window-side console
      part(0.05, 1.1, 0.7, 0.46, 0.55, 0.15, { r: 0.015 }), // aisle privacy wall
      part(0.05, 1.1, 0.16, 0.46, 0.55, -0.66, { r: 0.015 }), // door post (the opening sits between)
      part(0.3, 0.04, 0.34, -0.3, 0.66, -0.44, { r: 0.015 }), // side table
    ]),
    rear: part(0.98, 1.18, 0.06, 0, 0.59, 0.56, { r: 0.02 }), // suite back wall
    screen: part(0.5, 0.3, 0.02, 0, 0.98, 0.6, { r: 0.008 }), // faces the suite behind
    trim: merge([
      part(0.06, 0.03, 0.7, 0.46, 1.115, 0.15, { r: 0.01 }),
      part(0.2, 0.02, 1.2, -0.39, 0.645, -0.15, { r: 0.008 }),
    ]),
  }
}

// Business: wider seat; console on the inner side (+x here), armrest outer.
function businessInnerRight() {
  return {
    cushion: merge([
      part(0.5, 0.13, 0.56, 0, 0.43, -0.02, { r: 0.05 }),
      part(0.46, 0.06, 0.3, 0, 0.3, -0.36, { r: 0.025, rx: -0.9 }), // leg rest
    ]),
    back: merge([
      part(0.52, 0.58, 0.14, 0, 0.79, 0.28, { r: 0.06, rx: 0.14 }),
      part(0.34, 0.14, 0.1, 0, 1.09, 0.33, { r: 0.04, rx: 0.14 }),
    ]),
    shell: merge([
      part(0.4, 0.34, 0.42, 0, 0.17, 0.04, { r: 0.02 }), // pedestal
      part(0.06, 0.64, 0.78, 0.28, 0.32, -0.02, { r: 0.02 }), // half of the shared centre console
      part(0.07, 0.6, 0.64, -0.29, 0.3, 0.0, { r: 0.025 }), // outer armrest
    ]),
    rear: part(0.54, 0.8, 0.05, 0, 0.62, 0.38, { r: 0.02, rx: 0.12 }), // hard seat-back shell
    screen: part(0.28, 0.17, 0.02, 0, 0.84, 0.43, { r: 0.006, rx: 0.12 }),
    trim: part(0.065, 0.03, 0.78, 0.28, 0.655, -0.02, { r: 0.01 }),
  }
}

// Economy: a sculpted six-across seat after the reference cabin — navy upholstery
// in three back segments over a white plastic back shell, white headrest cover,
// seat belt, and (per 3-seat block, see economyBlock) white armrests and pedestals.
function strap(side) {
  // 3.6 cm webbing, 22 cm long, lying on the cushion top
  const g = new THREE.BoxGeometry(0.036, 0.004, 0.22)
  g.rotateY(side * 0.5)
  g.translate(side * 0.075, 0.499, 0.02)
  return g.toNonIndexed()
}

function economySeat() {
  const tilt = 0.13
  const seg = (h, y, w = 0.43, d = 0.1) => part(w, h, d, 0, y, 0.2 + (y - 0.5) * Math.tan(tilt), { r: 0.04, rx: tilt })
  return {
    cushion: merge([
      part(0.43, 0.11, 0.44, 0, 0.44, -0.03, { r: 0.045 }),
      part(0.43, 0.075, 0.09, 0, 0.425, -0.235, { r: 0.035 }), // front bolster
    ]),
    back: merge([
      seg(0.24, 0.62), // lumbar
      seg(0.21, 0.845), // mid
      seg(0.18, 1.03, 0.4), // head (top ≈ 1.12 m, just below seated eye height)
    ]),
    shell: merge([
      part(0.42, 0.06, 0.44, 0, 0.36, -0.03, { r: 0.02 }), // seat pan
    ]),
    // white lower back panel, narrower and shorter than the upholstery so the
    // navy wraps round its sides and top (as on the reference seats)
    rear: part(0.38, 0.42, 0.03, 0, 0.74, 0.258 + 0.24 * Math.tan(tilt), { r: 0.04, rx: tilt }),
    screen: part(0.17, 0.11, 0.01, 0, 0.84, 0.276 + 0.34 * Math.tan(tilt), { r: 0.006, rx: tilt }), // seatback screen
    cover: part(0.26, 0.09, 0.012, 0, 1.04, 0.137 + 0.54 * Math.tan(tilt), { r: 0.01, rx: tilt }), // white headrest cover
    // seat belt: two narrow webbing straps from the seat's rear corners, angled
    // in to meet at the middle; the metal buckle is a separate part
    trim: merge([strap(-1), strap(1)]),
    buckle: merge([
      part(0.05, 0.009, 0.034, 0.0, 0.502, -0.07, { r: 0.004 }),
      part(0.026, 0.006, 0.02, 0.0, 0.508, -0.07, { r: 0.003 }),
    ]),
  }
}

// Per 3-seat block (origin = middle seat): white pedestal legs with a navy
// stripe, a base rail, and four white armrests.
export function economyBlock() {
  const white = [], navy = []
  for (const x of [-0.6, 0, 0.6]) {
    white.push(part(0.05, 0.36, 0.5, x * 0.8, 0.18, 0.02, { r: 0.02 }))
    navy.push(part(0.055, 0.05, 0.42, x * 0.8, 0.2, 0.02, { r: 0.01, rx: -0.55 }))
  }
  white.push(part(1.3, 0.05, 0.08, 0, 0.33, 0.12, { r: 0.02 })) // rear rail
  for (const x of [-0.71, -0.24, 0.24, 0.71]) {
    white.push(part(0.055, 0.07, 0.44, x, 0.63, 0.0, { r: 0.025 }))
    white.push(part(0.04, 0.2, 0.06, x, 0.52, 0.16, { r: 0.015 }))
  }
  return { white: merge(white), navy: merge(navy) }
}

let cache = null
export function premiumSeatGeometry() {
  if (cache) return cache
  const fl = firstSuiteLeft()
  const br = businessInnerRight()
  cache = { firstL: fl, firstR: mirrorSet(fl), bizInR: br, bizInL: mirrorSet(br), eco: economySeat(), ecoBlock: economyBlock() }
  return cache
}

export const shellMaterial = new THREE.MeshStandardMaterial({ color: '#eef0f2', roughness: 0.35, metalness: 0 })
export const trimMaterial = new THREE.MeshStandardMaterial({ color: '#8a6a45', roughness: 0.4, metalness: 0.2 })
export const dividerMaterial = new THREE.MeshStandardMaterial({ color: '#eceef1', roughness: 0.45 })
export const plasticMaterial = new THREE.MeshStandardMaterial({ color: '#f3f4f6', roughness: 0.3, metalness: 0 })
export const beltMaterial = new THREE.MeshStandardMaterial({ color: '#5d6470', roughness: 0.85, metalness: 0 })
export const buckleMaterial = new THREE.MeshStandardMaterial({ color: '#b9bec6', roughness: 0.25, metalness: 0.85 })
export const stripeMaterial = new THREE.MeshStandardMaterial({ color: '#22336f', roughness: 0.5 })
export const coverMaterial = new THREE.MeshStandardMaterial({ color: '#f6f7f9', roughness: 0.85 })

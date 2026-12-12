import * as THREE from 'three'
import { AIRCRAFT, rowZ } from '../data/aircraft.js'

const F = AIRCRAFT.fuselage
const R = F.radius
const CY = F.centerY

export const ANG = {
  beltBottom: Math.asin((AIRCRAFT.belt.bottomY - CY) / R),
  beltTop: Math.asin((AIRCRAFT.belt.topY - CY) / R),
}

// Loft a sequence of elliptical rings along z. Each ring: {z, rx, ry, cy}.
// theta runs counter-clockwise from +x; [t0, t1] limits the arc.
export function loft(rings, t0, t1, segs = 64) {
  const pos = []
  const idx = []
  const uvs = []
  const cols = segs + 1
  rings.forEach((r, i) => {
    for (let j = 0; j <= segs; j++) {
      const t = t0 + ((t1 - t0) * j) / segs
      pos.push(Math.cos(t) * r.rx, r.cy + Math.sin(t) * r.ry, r.z)
      uvs.push(j / segs, i / (rings.length - 1))
    }
  })
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * cols + j
      const b = a + 1
      const c = a + cols
      const d = c + 1
      // winding so normals face outward when rings advance toward +z
      idx.push(a, b, c, b, d, c)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function cabinRings(n = 2) {
  const rings = []
  for (let i = 0; i <= n; i++) {
    const z = F.cabinStartZ + ((F.cabinEndZ - F.cabinStartZ) * i) / n
    rings.push({ z, rx: R, ry: R, cy: CY })
  }
  return rings
}

// Nose: ellipsoidal taper with a slight droop, from the cabin forward.
export function noseRings(n = 28) {
  const rings = []
  for (let i = n; i >= 0; i--) {
    const t = i / n // 1 at tip, 0 at cabin joint
    const z = F.cabinStartZ - t * F.noseLength
    const k = Math.pow(1 - Math.pow(t, 2.1), 0.5)
    rings.push({ z, rx: R * Math.max(k, 0.0001), ry: R * Math.max(k, 0.0001) * (1 - 0.06 * t), cy: CY - 0.55 * t * t })
  }
  return rings
}

// Tail cone: tapers and sweeps upward toward the empennage.
export function tailRings(n = 24) {
  const rings = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const z = F.cabinEndZ + t * F.tailLength
    const k = 1 - 0.86 * Math.pow(t, 1.25)
    const lift = 1.25 * Math.pow(t, 1.6)
    rings.push({ z, rx: R * k, ry: R * k, cy: CY + lift })
  }
  return rings
}

// Window belt for one side, cut with one window per seat row.
// Built flat in (z, arc-length) space, then wrapped onto the cylinder.
export function beltGeometry(side) {
  const { beltBottom, beltTop } = ANG
  const vMax = R * (beltTop - beltBottom)
  const winV = R * (Math.asin((AIRCRAFT.window.centerY - CY) / R) - beltBottom)
  const w = AIRCRAFT.window.width / 2
  const h = AIRCRAFT.window.height / 2
  const rr = Math.min(w, h) * 0.9

  const shape = new THREE.Shape()
  shape.moveTo(F.cabinStartZ, 0)
  shape.lineTo(F.cabinEndZ, 0)
  shape.lineTo(F.cabinEndZ, vMax)
  shape.lineTo(F.cabinStartZ, vMax)
  shape.closePath()

  for (const zc of windowZs()) {
    const hole = new THREE.Path()
    const x0 = zc - w, x1 = zc + w, y0 = winV - h, y1 = winV + h
    hole.moveTo(x0 + rr, y0)
    hole.lineTo(x1 - rr, y0)
    hole.quadraticCurveTo(x1, y0, x1, y0 + rr)
    hole.lineTo(x1, y1 - rr)
    hole.quadraticCurveTo(x1, y1, x1 - rr, y1)
    hole.lineTo(x0 + rr, y1)
    hole.quadraticCurveTo(x0, y1, x0, y1 - rr)
    hole.lineTo(x0, y0 + rr)
    hole.quadraticCurveTo(x0, y0, x0 + rr, y0)
    shape.holes.push(hole)
  }

  const g = new THREE.ShapeGeometry(shape, 4)
  const p = g.attributes.position
  const normals = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const z = p.getX(i)
    const v = p.getY(i)
    const theta = side > 0 ? beltBottom + v / R : Math.PI - beltBottom - v / R
    const x = Math.cos(theta) * R
    const y = CY + Math.sin(theta) * R
    p.setXYZ(i, x, y, z)
    normals.set([Math.cos(theta), Math.sin(theta), 0], i * 3)
  }
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  // ShapeGeometry winds CCW in (z, v); wrapped on the right side that faces inward, so flip it.
  if (side > 0) {
    const ix = g.index.array
    for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]
  }
  return g
}

export function windowZs() {
  const zs = []
  for (let r = 1; r <= AIRCRAFT.rows; r++) zs.push(rowZ(r) - 0.12)
  return zs
}

// Swept, tapered wing with a simple airfoil, built for the right side (+x).
export function wingGeometry() {
  const w = AIRCRAFT.wing
  const rootX = 1.2
  const span = w.span - rootX
  const tanSweep = Math.tan((w.sweepDeg * Math.PI) / 180)
  const tanDih = Math.tan((w.dihedralDeg * Math.PI) / 180)
  // airfoil loop: chord fraction, thickness fraction (top then bottom)
  const foil = []
  const N = 14
  for (let i = 0; i <= N; i++) {
    const c = 1 - i / N
    foil.push([c, thick(c)])
  }
  for (let i = 1; i < N; i++) {
    const c = i / N
    foil.push([c, -thick(c) * 0.45])
  }
  function thick(c) {
    return 0.6 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1015 * c ** 4)
  }
  const stations = 10
  const pos = []
  const col = []
  const idx = []
  const L = foil.length
  const base = new THREE.Color('#f2f4f7')
  const flap = new THREE.Color('#c9ced6')
  const lead = new THREE.Color('#aeb6c2')
  for (let s = 0; s <= stations; s++) {
    const t = s / stations
    const x = rootX + span * t
    const chord = THREE.MathUtils.lerp(w.rootChord + 0.25, w.tipChord, t)
    const zLead = w.rootLeadingZ + (x - rootX) * tanSweep - (t < 0.01 ? 0.25 : 0)
    const y = w.rootY + (x - rootX) * tanDih
    const tk = THREE.MathUtils.lerp(0.62, 0.22, t)
    for (const [c, th] of foil) {
      pos.push(x, y + th * tk * 2.2, zLead + c * chord)
      const cc = c > 0.8 && th > 0 && t < 0.75 ? flap : c < 0.04 ? lead : base
      col.push(cc.r, cc.g, cc.b)
    }
  }
  for (let s = 0; s < stations; s++) {
    for (let i = 0; i < L; i++) {
      const a = s * L + i
      const b = s * L + ((i + 1) % L)
      const c = a + L
      const d = b + L
      idx.push(a, c, b, b, c, d)
    }
  }
  // tip cap
  const tipStart = stations * L
  const centre = pos.length / 3
  let cx = 0, cy = 0, cz = 0
  for (let i = 0; i < L; i++) {
    cx += pos[(tipStart + i) * 3]; cy += pos[(tipStart + i) * 3 + 1]; cz += pos[(tipStart + i) * 3 + 2]
  }
  pos.push(cx / L, cy / L, cz / L)
  col.push(base.r, base.g, base.b)
  for (let i = 0; i < L; i++) idx.push(tipStart + i, centre, tipStart + ((i + 1) % L))

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function wingPointAt(x) {
  const w = AIRCRAFT.wing
  const rootX = 1.2
  const tanSweep = Math.tan((w.sweepDeg * Math.PI) / 180)
  const tanDih = Math.tan((w.dihedralDeg * Math.PI) / 180)
  const t = (x - rootX) / (w.span - rootX)
  return {
    zLead: w.rootLeadingZ + (x - rootX) * tanSweep,
    chord: THREE.MathUtils.lerp(w.rootChord + 0.25, w.tipChord, t),
    y: w.rootY + (x - rootX) * tanDih,
  }
}

// Generic surface between two airfoil sections (used for the tailplanes).
export function finGeometry({ root, tip, rootChord, tipChord, thickness = 0.12 }) {
  const N = 10
  const foil = []
  for (let i = 0; i <= N; i++) foil.push([1 - i / N, 1])
  for (let i = 1; i < N; i++) foil.push([i / N, -1])
  const tk = (c) => thickness * Math.sin(Math.PI * Math.min(1, Math.sqrt(c) * 1.05)) * (1 - c * 0.6)
  const pos = []
  const idx = []
  const L = foil.length
  ;[[root, rootChord], [tip, tipChord]].forEach(([p, chord]) => {
    for (const [c, sgn] of foil) pos.push(p.x + p.nx * sgn * tk(c), p.y + p.ny * sgn * tk(c), p.z + c * chord)
  })
  for (let i = 0; i < L; i++) {
    const a = i, b = (i + 1) % L, c = a + L, d = b + L
    idx.push(a, c, b, b, c, d)
  }
  const centre = pos.length / 3
  let sx = 0, sy = 0, sz = 0
  for (let i = 0; i < L; i++) { sx += pos[(L + i) * 3]; sy += pos[(L + i) * 3 + 1]; sz += pos[(L + i) * 3 + 2] }
  pos.push(sx / L, sy / L, sz / L)
  for (let i = 0; i < L; i++) idx.push(L + i, L + ((i + 1) % L), centre)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// Engine nacelle as a lathe, axis along z.
export function nacelleGeometry() {
  const pts = []
  const len = 3.6
  for (let i = 0; i <= 24; i++) {
    const t = i / 24
    const r = 0.78 * (t < 0.12 ? 0.86 + t * 1.1 : 1 - Math.pow(Math.max(0, t - 0.55), 1.6) * 0.95)
    pts.push(new THREE.Vector2(Math.max(r, 0.32), t * len))
  }
  const g = new THREE.LatheGeometry(pts, 40)
  g.rotateX(Math.PI / 2)
  return g
}

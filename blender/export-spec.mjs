// Writes blender/spec.json from the same source the web app uses, so the GLB
// is built from identical numbers (rows, window positions, wing, fuselage).
import fs from 'fs'
import { AIRCRAFT, CABINS, WINDOW_Z, rowZ, wingRootSpan } from '../src/data/aircraft.js'
const rows = Array.from({ length: AIRCRAFT.rows }, (_, i) => i + 1)
const spec = {
  aircraft: AIRCRAFT,
  rowZ: rows.map(rowZ),
  windowZ: WINDOW_Z,
  cabins: CABINS.map((c) => ({ id: c.id, rows: c.rows, pitch: c.pitch })),
  wingRoot: wingRootSpan(),
}
fs.writeFileSync(new URL('./spec.json', import.meta.url), JSON.stringify(spec, null, 2))
console.log('spec.json written:', rows.length, 'rows')

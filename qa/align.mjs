// Geometry alignment: from every window seat's eye, a ray to the centre of its own
// window must pass through the hull and lining openings (no hit), while a ray to the
// wall between windows must hit. Run on the booking cabin with the GLB loaded.
import puppeteer from 'puppeteer-core'
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await b.newPage()
await page.setViewport({ width: 1400, height: 920 })
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
await page.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await new Promise((r) => setTimeout(r, 1500))
await page.evaluate(() => { sessionStorage.setItem('seatscope-booking-v1', JSON.stringify({ search: { from: 'MAA', to: 'DEL', date: '2026-12-24', adults: 1 }, flight: { id: 'VL 211', from: 'MAA', to: 'DEL', date: '2026-12-24', dep: '08:45', arr: '11:35', nextDay: false, duration: 170, stops: 0, via: null, aircraft: 'Velora V-180', price: 6270, seatsLeft: 9, onTime: 91 }, fareId: 'value' })); history.replaceState(null, '', '/#/seats') })
await page.reload({ waitUntil: 'networkidle0' }); await new Promise((r) => setTimeout(r, 3000))
await page.evaluate(() => window.__seatscope.preview('1A')); await new Promise((r) => setTimeout(r, 1500)) // shell closed
const res = await page.evaluate(() => {
  const T = window.__ssTHREE, scene = window.__ssScene
  const walls = []
  scene.traverse((o) => { if (o.isMesh && /^Upper_(Shell|Lining)/.test(o.name)) walls.push(o) })
  const R = 2.0, CY = 0.75, th = Math.asin((1.02 - CY) / R)
  const out = { walls: walls.length, windowSeats: 0, clearThroughOwnWindow: 0, blockedBetweenWindows: 0, failures: [] }
  const rc = new T.Raycaster()
  for (let row = 1; row <= 28; row++) for (const L of ['A', 'F']) {
    const id = row + L
    const eye = new T.Vector3(...window.__seatscope.expectedEye(id))
    const side = L === 'A' ? -1 : 1
    const zWin = -10 + (row - 1) * 0.81 - 0.12
    const shoot = (z) => {
      const p = new T.Vector3(side * Math.cos(th) * (R + 0.3), CY + Math.sin(th) * (R + 0.3), z)
      const dir = p.clone().sub(eye); const far = dir.length(); rc.set(eye, dir.normalize()); rc.far = far
      return rc.intersectObjects(walls, false).length
    }
    out.windowSeats++
    const clear = shoot(zWin) === 0
    const blocked = shoot(zWin + 0.405) > 0
    if (clear) out.clearThroughOwnWindow++; if (blocked) out.blockedBetweenWindows++
    if (!clear || !blocked) out.failures.push(id)
  }
  return out
})
console.log(JSON.stringify(res))
await b.close()

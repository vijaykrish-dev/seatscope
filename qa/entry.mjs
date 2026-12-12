import puppeteer from 'puppeteer-core'
import fs from 'fs'
const OUT = process.argv[2] || 'entry'; fs.mkdirSync(OUT, { recursive: true })
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu'] })
const p = await b.newPage(); await p.setViewport({ width: 1400, height: 920 })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await sleep(1000)
await p.evaluate(() => { sessionStorage.setItem('seatscope-booking-v1', JSON.stringify({ search: { from: 'MAA', to: 'DEL', date: '2026-12-24', adults: 1 }, flight: { id: 'VL 211', from: 'MAA', to: 'DEL', date: '2026-12-24', dep: '08:45', arr: '11:35', nextDay: false, duration: 170, stops: 0, via: null, aircraft: 'Velora V-180', price: 6270, seatsLeft: 9, onTime: 91 }, fareId: 'value' })); history.replaceState(null, '', '/#/seats') })
await p.reload({ waitUntil: 'networkidle0' }); await sleep(4500)
await p.evaluate(() => { window.__log = []; const loop = () => { const c = window.__ssCamera.position; window.__log.push([c.x, c.y, c.z, 1 - window.__ssShell.current.value]); requestAnimationFrame(loop) }; requestAnimationFrame(loop) })
for (const id of ['16A', '8B', '22C']) {
  for (const dir of ['in', 'out']) {
    await p.evaluate(() => (window.__log = []))
    await p.evaluate((id, dir) => dir === 'in' ? window.__seatscope.preview(id) : window.__seatscope.back(), id, dir)
    for (let i = 0; i < 8; i++) { await sleep(450); await p.screenshot({ path: `${OUT}/${id}-${dir}-${i}.jpg`, type: 'jpeg', quality: 60, clip: { x: 0, y: 126, width: 1020, height: 794 } }) }
    const r = await p.evaluate((id) => {
      const L = window.__log, eye = window.__seatscope.expectedEye(id)
      const inside = (v) => v[1] < 2.05 && Math.abs(v[0]) < 1.75
      const firstInside = L.find(inside)
      // passes through a seatback? seatbacks occupy z in [row+0.2,row+0.36], y<1.2, |x| in [0.27,1.71]
      let hits = 0
      for (const v of L) { const rz = ((v[2] + 10) % 0.81 + 0.81) % 0.81; if (v[1] < 1.17 && Math.abs(v[0]) > 0.27 && Math.abs(v[0]) < 1.71 && rz > 0.22 && rz < 0.34) hits++ }
      const end = L.at(-1)
      return { frames: L.length, shellOpacityWhenEnteringCabin: firstInside ? +firstInside[3].toFixed(2) : null, finalOpacity: +end[3].toFixed(2), maxY: Math.max(...L.map((v) => v[1])).toFixed(1), seatbackHits: hits, distToEye: Math.hypot(end[0] - eye[0], end[1] - eye[1], end[2] - eye[2]).toFixed(3) }
    }, id)
    console.log(id, dir, JSON.stringify(r))
  }
}
await b.close()

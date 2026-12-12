// Wheel-scroll from the hero into the reveal; sample the camera every frame and
// report the largest per-frame jump relative to the median (spikes = jerks).
import puppeteer from 'puppeteer-core'
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage(); await p.setViewport({ width: 1400, height: 920 })
await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await new Promise((r) => setTimeout(r, 3500))
await p.evaluate(() => { window.__cam = []; const loop = () => { const c = window.__ssCamera; if (c) window.__cam.push([...c.position.toArray(), window.scrollY]); requestAnimationFrame(loop) }; requestAnimationFrame(loop) })
await p.mouse.move(900, 500)
await p.evaluate(() => window.scrollTo(0, 3600)); await new Promise((r) => setTimeout(r, 2500)); await p.evaluate(() => { window.__cam = [] }); for (let i = 0; i < 40; i++) { await p.mouse.wheel({ deltaY: -100 }); await new Promise((r) => setTimeout(r, 60)) }
await new Promise((r) => setTimeout(r, 2500))
const res = await p.evaluate(() => {
  const c = window.__cam; const d = []; const sd = []
  for (let i = 1; i < c.length; i++) { d.push(Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1], c[i][2] - c[i - 1][2])); sd.push(Math.abs(c[i][3] - c[i - 1][3])) }
  const moving = d.filter((x) => x > 0.001).sort((a, b) => a - b)
  const acc = []; for (let i = 1; i < d.length; i++) acc.push(Math.abs(d[i] - d[i - 1]))
  const top = d.map((x, i) => [x, i, c[i + 1][3], c[i + 1].slice(0, 3).map((v) => v.toFixed(1)).join(',')]).sort((a, b) => b[0] - a[0]).slice(0, 6)
  const rev = document.getElementById('reveal').offsetTop - innerHeight * 0.5
  return { revealSwitchAt: rev, top: top.map((t) => `${t[0].toFixed(2)}@f${t[1]} y=${t[2]} cam=${t[3]}`), frames: c.length, finalScroll: c.at(-1)[3], camStepMedian: moving[Math.floor(moving.length / 2)]?.toFixed(3), camStepMax: Math.max(...d).toFixed(3), maxStepChange: Math.max(...acc).toFixed(3), scrollStepMax: Math.max(...sd).toFixed(1) }
})
console.log(JSON.stringify(res))
await p.screenshot({ path: 'smooth-end.png' })
await b.close()

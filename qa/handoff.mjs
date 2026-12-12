// Wheel-scroll through the reveal -> try hand-off; measure camera jumps and grab frames.
import puppeteer from 'puppeteer-core'
import fs from 'fs'
const OUT = process.argv[2] || 'handoff'; fs.mkdirSync(OUT, { recursive: true })
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage(); await p.setViewport({ width: Number(process.env.W || 1400), height: Number(process.env.H || 920) })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await sleep(2500)
const start = await p.evaluate(() => { const r = document.getElementById('reveal'); return r.offsetTop + r.offsetHeight * 0.55 })
await p.evaluate((y) => window.scrollTo(0, y), start); await sleep(2500)
await p.evaluate(() => { window.__cam = []; const loop = () => { const c = window.__ssCamera; if (c) window.__cam.push([...c.position.toArray(), c.view?.enabled ? c.view.offsetX : 0, window.scrollY]); requestAnimationFrame(loop) }; requestAnimationFrame(loop) })
await p.mouse.move(700, 500)
let k = 0
for (let i = 0; i < 26; i++) { await p.mouse.wheel({ deltaY: 100 }); await sleep(70); if (i % 3 === 0) await p.screenshot({ path: `${OUT}/f${String(k++).padStart(2, '0')}.png` }) }
await sleep(2000); await p.screenshot({ path: `${OUT}/f${String(k++).padStart(2, '0')}.png` })
const r = await p.evaluate(() => { const c = window.__cam; const d = []; for (let i = 1; i < c.length; i++) d.push(Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1], c[i][2] - c[i - 1][2])); const o = []; for (let i = 1; i < c.length; i++) o.push(Math.abs(c[i][3] - c[i - 1][3])); const acc = []; for (let i = 1; i < d.length; i++) acc.push(Math.abs(d[i] - d[i - 1])); return { camStepMax: Math.max(...d).toFixed(3), maxStepChange: Math.max(...acc).toFixed(3), viewOffsetJumpMax: Math.max(...o).toFixed(1) } })
console.log(JSON.stringify(r))
await b.close()

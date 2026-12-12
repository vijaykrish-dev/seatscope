// Settled camera pose + shell state at fixed scroll fractions (behaviour fingerprint).
import puppeteer from 'puppeteer-core'
import fs from 'fs'
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true })
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu'] })
const p = await b.newPage(); await p.setViewport({ width: 1400, height: 920 })
await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await p.evaluate(() => sessionStorage.clear()); await p.reload({ waitUntil: 'networkidle0' }); await sleep(3000)
const res = []
const ids = ['search', 'reveal', 'try', 'compare']
const pts = [['search', 0], ['search', 0.5], ['reveal', 0], ['reveal', 0.25], ['reveal', 0.5], ['reveal', 0.75], ['try', 0], ['compare', 0]]
let i = 0
for (const [id, f] of pts) {
  await p.evaluate((id, f) => { const e = document.getElementById(id); window.scrollTo(0, e.offsetTop + e.offsetHeight * f) }, id, f)
  await sleep(1500)
  const r = await p.evaluate(() => ({ y: Math.round(scrollY), cam: window.__ssCamera.position.toArray().map((v) => +v.toFixed(2)), shell: +window.__ssShell.current.value.toFixed(2) }))
  res.push({ at: `${id}@${f}`, ...r })
  await p.screenshot({ path: `${OUT}/${String(i++).padStart(2, '0')}-${id}-${f}.jpg`, type: 'jpeg', quality: 70 })
}
fs.writeFileSync(`${OUT}/poses.json`, JSON.stringify(res, null, 1))
console.log(res.map((r) => `${r.at} y=${r.y} cam=${r.cam} shell=${r.shell}`).join('\n'))
await b.close()

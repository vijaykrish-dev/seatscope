// Roof fade during the reveal: fine scroll steps over the fade window, cropped on the fuselage.
import puppeteer from 'puppeteer-core'
import fs from 'fs'
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true })
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu'] })
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await sleep(2500)
const [a, z] = await p.evaluate(() => { const r = document.getElementById('reveal'); const end = r.offsetTop + r.offsetHeight - innerHeight; return [end * 0.3 + (end * 0.7) * 0.4, end * 0.3 + (end * 0.7) * 0.92] })
for (let i = 0; i <= 11; i++) {
  await p.evaluate((y) => window.scrollTo(0, y), a + ((z - a) * i) / 11); await sleep(1100)
  const sh = await p.evaluate(() => +(1 - window.__ssShell.current.value).toFixed(2))
  await p.screenshot({ path: `${OUT}/f${String(i).padStart(2, '0')}-${sh}.jpg`, type: 'jpeg', quality: 75 })
}
await b.close()

// Homepage scroll audit: frames from the hero through the reveal into the seat workspace.
import puppeteer from 'puppeteer-core'
import fs from 'fs'
const OUT = process.argv[2] || 'scroll'; fs.mkdirSync(OUT, { recursive: true })
const sizes = (process.argv[3] || '1400x920,1920x1080').split(',').map((s) => s.split('x').map(Number))
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu'] })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
for (const [w, h] of sizes) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h })
  await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await sleep(2500)
  const end = await p.evaluate(() => document.getElementById('try').offsetTop + 200)
  const steps = 12
  for (let i = 0; i <= steps; i++) {
    const y = Math.round((end * i) / steps)
    await p.evaluate((y) => window.scrollTo(0, y), y); await sleep(1300)
    await p.screenshot({ path: `${OUT}/${w}-${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 70 })
  }
  await p.close()
}
await b.close()

// Homepage states at 1400×920 and 390×844: hero, trip bar, reveal, seat map (3D/2D), preview, compare.
import puppeteer from 'puppeteer-core'
import fs from 'fs'
const OUT = process.argv[2] || 'states'; fs.mkdirSync(OUT, { recursive: true })
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu'] })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
for (const [w, h, tag] of [[1400, 920, 'd'], [390, 844, 'm']]) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: tag === 'm' ? 2 : 1 })
  p.on('pageerror', (e) => console.log('PAGEERR', e.message))
  await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await sleep(2500)
  const go = async (y) => { await p.evaluate((y) => window.scrollTo(0, y), y); await sleep(1600) }
  const sec = (id, f = 0) => p.evaluate((id, f) => { const e = document.getElementById(id); return e.offsetTop + e.offsetHeight * f }, id, f)
  await p.screenshot({ path: `${OUT}/${tag}-1-hero.png` })
  await go(500); await p.screenshot({ path: `${OUT}/${tag}-2-bar.png` })
  await go(await sec('reveal', 0.15)); await p.screenshot({ path: `${OUT}/${tag}-3-reveal-a.png` })
  await go(await sec('reveal', 0.5)); await p.screenshot({ path: `${OUT}/${tag}-4-reveal-b.png` })
  await go(await sec('try')); await sleep(1500)
  await p.evaluate(() => window.__seatscope.select(null)); await sleep(300)
  await p.screenshot({ path: `${OUT}/${tag}-5-try-empty.png` })
  await p.evaluate(() => window.__seatscope.select('14A')); await sleep(600)
  await p.screenshot({ path: `${OUT}/${tag}-6-try-14A.png` })
  await p.evaluate(() => [...document.querySelectorAll('.seg button')].find((x) => x.textContent.includes('2D'))?.click()); await sleep(700)
  await p.screenshot({ path: `${OUT}/${tag}-7-map2d.png` })
  await p.evaluate(() => [...document.querySelectorAll('.seg button')].find((x) => x.textContent.includes('3D'))?.click()); await sleep(400)
  await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.includes('View from seat'))?.click()); await sleep(4500)
  await p.screenshot({ path: `${OUT}/${tag}-8-preview.png` })
  await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Back to seat map'))?.click()); await sleep(2500)
  await go(await sec('compare')); await sleep(2000)
  await p.screenshot({ path: `${OUT}/${tag}-9-compare.png` })
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  console.log(tag, 'h-overflow px', ov)
  await p.close()
}
await b.close()

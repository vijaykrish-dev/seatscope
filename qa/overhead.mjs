// Overhead cabin close-up at the front (labels, First/Business seats) after selecting 3A.
import puppeteer from 'puppeteer-core'
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu'] })
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await sleep(2000)
await p.evaluate(() => window.scrollTo(0, document.getElementById('try').offsetTop + 200)); await sleep(3500)
await p.screenshot({ path: process.argv[2] + '/oh-full.png' })
await p.evaluate(() => window.__seatscope.select('3A')); await sleep(300)
await p.evaluate(() => [...document.querySelectorAll('.zoom-row button')][0].click()); await sleep(300)
await p.evaluate(() => [...document.querySelectorAll('.zoom-row button')][0].click()); await sleep(3000)
await p.screenshot({ path: process.argv[2] + '/oh-zoom.png' })
await b.close()

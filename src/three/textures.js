import * as THREE from 'three'

// Small procedural textures, so the scene needs no external image downloads.

function rng(seed) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

function canvas(size) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return [c, c.getContext('2d')]
}

let fabric
// Woven upholstery: fine diagonal weave used as a bump + roughness map.
export function fabricTexture() {
  if (fabric) return fabric
  const [c, g] = canvas(128)
  const r = rng(11)
  g.fillStyle = '#808080'
  g.fillRect(0, 0, 128, 128)
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const v = 110 + ((x + y) % 8 < 4 ? 40 : 0) + r() * 30
      g.fillStyle = `rgb(${v},${v},${v})`
      g.fillRect(x, y, 2, 2)
    }
  }
  fabric = new THREE.CanvasTexture(c)
  fabric.wrapS = fabric.wrapT = THREE.RepeatWrapping
  fabric.repeat.set(6, 6)
  return fabric
}

let carpet
// Cabin carpet: dark blue-grey with a small repeating motif.
export function carpetTexture() {
  if (carpet) return carpet
  const [c, g] = canvas(256)
  const r = rng(5)
  g.fillStyle = '#353c52'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 9000; i++) {
    const v = 40 + r() * 40
    g.fillStyle = `rgba(${v},${v + 6},${v + 22},0.55)`
    g.fillRect(r() * 256, r() * 256, 1.5, 1.5)
  }
  g.strokeStyle = 'rgba(120,140,190,0.18)'
  g.lineWidth = 2
  for (let y = 16; y < 256; y += 64) for (let x = 16; x < 256; x += 64) {
    g.beginPath()
    g.moveTo(x, y + 16)
    g.lineTo(x + 16, y)
    g.lineTo(x + 32, y + 16)
    g.lineTo(x + 16, y + 32)
    g.closePath()
    g.stroke()
  }
  carpet = new THREE.CanvasTexture(c)
  carpet.colorSpace = THREE.SRGBColorSpace
  carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping
  carpet.repeat.set(3, 20)
  carpet.anisotropy = 8
  return carpet
}

let cloudUrl
// Soft, lumpy cloud puff for billboard clouds (as a data URL for drei's <Clouds>).
export function cloudPuffUrl() {
  if (cloudUrl) return cloudUrl
  const [c, g] = canvas(256)
  const r = rng(3)
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2
    const d = Math.pow(r(), 0.7) * 70
    const x = 128 + Math.cos(a) * d
    const y = 140 + Math.sin(a) * d * 0.6
    const rad = 28 + r() * 46
    const grad = g.createRadialGradient(x, y, 0, x, y, rad)
    grad.addColorStop(0, 'rgba(255,255,255,0.42)')
    grad.addColorStop(0.55, 'rgba(255,255,255,0.18)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.beginPath()
    g.arc(x, y, rad, 0, Math.PI * 2)
    g.fill()
  }
  cloudUrl = c.toDataURL('image/png')
  return cloudUrl
}

let lining
// Cabin sidewall panels: very subtle speckle so walls are not flat plastic.
export function liningTexture() {
  if (lining) return lining
  const [c, g] = canvas(128)
  const r = rng(9)
  g.fillStyle = '#808080'
  g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 4000; i++) {
    const v = 118 + r() * 20
    g.fillStyle = `rgb(${v},${v},${v})`
    g.fillRect(r() * 128, r() * 128, 1, 1)
  }
  lining = new THREE.CanvasTexture(c)
  lining.wrapS = lining.wrapT = THREE.RepeatWrapping
  lining.repeat.set(5, 5)
  return lining
}

let weave
// Woven upholstery as a tangent-space normal map: a fine twill (about 4 mm
// cells, UVs are in metres) so fabric reads up close and stays quiet overhead.
export function weaveNormalTexture() {
  if (weave) return weave
  const N = 128
  const [c, g] = canvas(N)
  const r = rng(21)
  const h = new Float32Array(N * N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const cell = 8
    const u = (x % cell) / cell, v = (y % cell) / cell
    const over = ((Math.floor(x / cell) + Math.floor(y / cell) * 2) % 4) < 2
    const yarn = over ? Math.sin(Math.PI * u) : Math.sin(Math.PI * v)
    h[y * N + x] = yarn * 0.8 + r() * 0.2
  }
  const img = g.createImageData(N, N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const H = (xx, yy) => h[((yy + N) % N) * N + ((xx + N) % N)]
    const dx = (H(x + 1, y) - H(x - 1, y)) * 1.6
    const dy = (H(x, y + 1) - H(x, y - 1)) * 1.6
    const l = Math.hypot(dx, dy, 1)
    const i = (y * N + x) * 4
    img.data[i] = ((-dx / l) * 0.5 + 0.5) * 255
    img.data[i + 1] = ((-dy / l) * 0.5 + 0.5) * 255
    img.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255
    img.data[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  weave = new THREE.CanvasTexture(c)
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping
  weave.repeat.set(42, 42)
  weave.anisotropy = 8
  return weave
}

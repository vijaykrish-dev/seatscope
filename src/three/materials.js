import * as THREE from 'three'
import { AIRCRAFT, rowZ } from '../data/aircraft.js'
import { carpetTexture, liningTexture, weaveNormalTexture } from './textures.js'

// Exterior paint: white body, grey belly, coral cheatline sweeping up to the tail.
// Colour is computed from object-space position so the stripes stay crisp.
export function makeLiveryMaterial() {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.32,
    metalness: 0.05,
    clearcoat: 0.6,
    clearcoatRoughness: 0.25,
  })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vObjPos;
float pnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5), b = fract(sin(dot(i + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5);
  float c = fract(sin(dot(i + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5), d = fract(sin(dot(i + vec2(1, 1), vec2(127.1, 311.7))) * 43758.5);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
float doorLine(vec3 p, float zc, float w, float y0, float y1) {
  vec2 q = vec2(p.z - zc, p.y - (y0 + y1) * 0.5);
  vec2 h = vec2(w * 0.5, (y1 - y0) * 0.5);
  vec2 d = abs(q) - h + 0.12;
  float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.12;
  return 1.0 - smoothstep(0.004, 0.011, abs(sd));
}
vec3 livery(vec3 p) {
  vec3 white = vec3(0.97, 0.975, 0.985);
  vec3 belly = vec3(0.74, 0.78, 0.84);
  vec3 coral = vec3(0.98, 0.3, 0.2);
  vec3 indigo = vec3(0.09, 0.13, 0.36);
  float cy = ${AIRCRAFT.fuselage.centerY.toFixed(2)};
  float sweep = max(0.0, p.z - 9.0) * 0.16;
  float sweepN = max(0.0, -12.5 - p.z) * -0.06;
  float y = p.y - sweep - sweepN;
  vec3 c = white;
  c = mix(c, belly, 1.0 - smoothstep(cy - 1.15, cy - 1.05, p.y));
  float band = smoothstep(0.34, 0.35, y) * (1.0 - smoothstep(0.43, 0.44, y));
  float thin = 0.0;
  c = mix(c, coral, band);
  c = mix(c, indigo, thin);
  // door and emergency-exit outlines on both sides
  float side = step(1.2, abs(p.x));
  float line = 0.0;
  line = max(line, doorLine(p, ${(AIRCRAFT.fuselage.cabinStartZ + 0.85).toFixed(2)}, 0.86, 0.06, 1.95));
  line = max(line, doorLine(p, ${(AIRCRAFT.fuselage.cabinEndZ - 0.75).toFixed(2)}, 0.86, 0.06, 1.95));
  line = max(line, doorLine(p, ${(rowZ(AIRCRAFT.exitRows[0]) - 0.12).toFixed(3)}, 0.5, 0.64, 1.42));
  line = max(line, doorLine(p, ${(rowZ(AIRCRAFT.exitRows[1]) - 0.12).toFixed(3)}, 0.5, 0.64, 1.42));
  // faint skin-panel seams
  float dz = 1.215 - abs(fract((p.z + 40.0) / 2.43) - 0.5) * 2.43;
  float seamZ = 1.0 - smoothstep(0.003, 0.008, dz);
  float seamY = 1.0 - smoothstep(0.003, 0.008, abs(p.y + 0.2));
  c *= 1.0 - side * line * 0.45;
  c *= 1.0 - 0.07 * max(seamZ * step(-12.0, p.z) * step(p.z, 13.2), seamY);
  return c;
}`)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * livery(vObjPos) * (0.985 + 0.03 * pnoise(vObjPos.zy * 0.9)), opacity );')
      .replace('float roughnessFactor = roughness;', 'float roughnessFactor = roughness * (0.8 + 0.45 * pnoise(vObjPos.zy * 2.3 + 7.0));')
  }
  return m
}

export const MAT = {
  livery: makeLiveryMaterial(),
  interior: new THREE.MeshStandardMaterial({ color: '#efebe4', roughness: 0.8, side: THREE.BackSide, emissive: '#3b3732', emissiveIntensity: 0.55 }),
  interiorDouble: new THREE.MeshStandardMaterial({ color: '#ece8e1', roughness: 0.85, side: THREE.DoubleSide }),
  bins: new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.6, emissive: '#2e2b27', emissiveIntensity: 0.5 }),
  binLip: new THREE.MeshStandardMaterial({ color: '#c9c4bb', roughness: 0.7 }),
  floor: new THREE.MeshStandardMaterial({ color: '#3b4256', roughness: 0.95 }),
  aisle: new THREE.MeshStandardMaterial({ color: '#2b3144', roughness: 0.95 }),
  galley: new THREE.MeshStandardMaterial({ color: '#d9d6d0', roughness: 0.5, metalness: 0.15 }),
  wing: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.15, clearcoat: 0.3 }),
  tail: new THREE.MeshPhysicalMaterial({ color: '#16215c', roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide }),
  tailAccent: new THREE.MeshPhysicalMaterial({ color: '#ff5b45', roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide }),
  stab: new THREE.MeshPhysicalMaterial({ color: '#eef0f4', roughness: 0.35, clearcoat: 0.4, side: THREE.DoubleSide }),
  nacelle: new THREE.MeshPhysicalMaterial({ color: '#e9ebf0', roughness: 0.25, metalness: 0.3, clearcoat: 0.7, side: THREE.DoubleSide }),
  intake: new THREE.MeshStandardMaterial({ color: '#1a1d24', roughness: 0.6, metalness: 0.5 }),
  cockpit: new THREE.MeshPhysicalMaterial({ color: '#0f1726', roughness: 0.08, metalness: 0.6, clearcoat: 1, side: THREE.DoubleSide }),
  windowFrame: new THREE.MeshStandardMaterial({ color: '#d8d3ca', roughness: 0.55, side: THREE.DoubleSide }),
  seatFrame: new THREE.MeshStandardMaterial({ color: '#2a2e36', roughness: 0.5, metalness: 0.4 }),
  screen: new THREE.MeshStandardMaterial({ color: '#0b0f17', roughness: 0.2, emissive: '#1b3e6b', emissiveIntensity: 0.35 }),
  headrest: new THREE.MeshStandardMaterial({ color: '#f1efe9', roughness: 0.9 }),
  tray: new THREE.MeshStandardMaterial({ color: '#3a4152', roughness: 0.6 }),
  ceilingLight: new THREE.MeshBasicMaterial({ color: '#fff6e8' }),
}

// Tail: navy with a coral swoosh, computed in object space.
export function makeTailMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.35, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.5, side: THREE.DoubleSide })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vObjPos;
vec3 tailPaint(vec3 p) {
  vec3 navy = vec3(0.035, 0.055, 0.19);
  vec3 coral = vec3(1.0, 0.36, 0.27);
  float s = p.y - 0.62 * (p.z - 17.0);
  float sw = smoothstep(2.2, 2.25, s) * (1.0 - smoothstep(2.75, 2.8, s)) * step(3.2, p.y);
  return mix(navy, coral, sw);
}`)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * tailPaint(vObjPos), opacity );')
  }
  return m
}

const std = (o) => new THREE.MeshStandardMaterial(o)
const phys = (o) => new THREE.MeshPhysicalMaterial(o)

// Maps the material names authored in blender/build_velora.py to web materials.
export function glbMaterialFactory() {
  const weave = weaveNormalTexture()
  const lin = liningTexture()
  const table = {
    Paint: () => makeLiveryMaterial(),
    HullInner: () => std({ color: '#e9ebee', roughness: 0.6, emissive: '#eef1f6', emissiveIntensity: 0.55 }), // above the bins: reads as lit white panels
    HullRim: () => std({ color: '#b9bcc2', roughness: 0.5, metalness: 0.4 }),
    WindowOuter: () => phys({ color: '#06090f', roughness: 0.05, metalness: 0.3, clearcoat: 1, envMapIntensity: 1.2 }),
    CockpitGlass: () => phys({ color: '#0a111c', roughness: 0.04, metalness: 0.5, clearcoat: 1, envMapIntensity: 2, side: THREE.DoubleSide }),
    WingTop: () => phys({ color: '#b6bcc6', roughness: 0.36, metalness: 0.2, clearcoat: 0.2 }),
    WingBottom: () => std({ color: '#a9b0ba', roughness: 0.45, metalness: 0.1 }),
    WingLE: () => std({ color: '#a7adb6', roughness: 0.22, metalness: 0.85 }),
    Flap: () => std({ color: '#a2a9b4', roughness: 0.45, metalness: 0.15 }),
    Winglet: () => phys({ color: '#16215c', roughness: 0.3, clearcoat: 0.6 }),
    Nacelle: () => phys({ color: '#eef0f3', roughness: 0.22, metalness: 0.08, clearcoat: 0.8, side: THREE.DoubleSide }),
    NacelleLip: () => std({ color: '#c3c7cd', roughness: 0.18, metalness: 0.95, side: THREE.DoubleSide }),
    Intake: () => std({ color: '#121317', roughness: 0.55, metalness: 0.5, side: THREE.DoubleSide }),
    Fan: () => std({ color: '#3b3f46', roughness: 0.32, metalness: 0.85, side: THREE.DoubleSide }),
    Spinner: () => std({ color: '#1c1d21', roughness: 0.3, metalness: 0.6, side: THREE.DoubleSide }),
    Exhaust: () => std({ color: '#7d7670', roughness: 0.42, metalness: 0.85, side: THREE.DoubleSide }),
    TailPaint: () => makeTailMaterial(),
    Stab: () => phys({ color: '#e9ecf0', roughness: 0.32, clearcoat: 0.4 }),
    NavRed: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.3, 0.3) }),
    NavGreen: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 4, 0.8) }),
    NavWhite: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4, 4) }),
    Antenna: () => std({ color: '#2a2c31', roughness: 0.5 }),
    Lining: () => std({ color: '#eef0f2', roughness: 0.5, bumpMap: lin, bumpScale: 0.25, emissive: '#ffffff', emissiveIntensity: 0.06 }),
    Reveal: () => std({ color: '#f7f8f9', roughness: 0.38, side: THREE.DoubleSide }),
    Pane: () => phys({ color: '#dfe9f2', roughness: 0.04, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.25 }),
    Shade: () => std({ color: '#e6e1d8', roughness: 0.8, side: THREE.DoubleSide }),
    Bin: () => std({ color: '#f4f5f7', roughness: 0.34, envMapIntensity: 0.9, emissive: '#ffffff', emissiveIntensity: 0.08 }),
    PSU: () => std({ color: '#e3e5e8', roughness: 0.45, emissive: '#e9edf3', emissiveIntensity: 0.5 }), // bin undersides face away from the cabin lights
    Latch: () => std({ color: '#2b2e33', roughness: 0.4, metalness: 0.3 }),
    ReadingLight: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.5, 1.3) }),
    Ceiling: () => std({ color: '#eef0f3', roughness: 0.55, emissive: '#f2f6ff', emissiveIntensity: 0.06, side: THREE.DoubleSide }),
    Cove: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.85, 2.0), side: THREE.DoubleSide }),
    Seal: () => std({ color: '#121316', roughness: 0.75 }),
    CockpitFrame: () => phys({ color: '#14171d', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    Grille: () => std({ color: '#5a5e66', roughness: 0.8 }),
    Galley: () => std({ color: '#eceef0', roughness: 0.28, metalness: 0.15 }),
    Upholstery: () => withStitching(std({ color: '#ffffff', roughness: 0.95, normalMap: weave, normalScale: new THREE.Vector2(0.42, 0.42), envMapIntensity: 0.6 })),
    Headrest: () => std({ color: '#f5f6f8', roughness: 0.8, normalMap: weave, normalScale: new THREE.Vector2(0.4, 0.4), side: THREE.DoubleSide }),
    Frame: () => std({ color: '#cfd3d9', roughness: 0.32, metalness: 0.25 }),
    Armpad: () => std({ color: '#dfe2e6', roughness: 0.5, envMapIntensity: 0.6 }),
    Screen: () => phys({ color: '#04060a', roughness: 0.08, metalness: 0.1, clearcoat: 1, emissive: '#1a2f52', emissiveIntensity: 0.22, side: THREE.DoubleSide }),
    Tray: () => std({ color: '#dde0e5', roughness: 0.4, side: THREE.DoubleSide }),
    Pocket: () => std({ color: '#23262e', roughness: 0.95, side: THREE.DoubleSide }),
  }
  const cache = new Map()
  return (name) => {
    const key = name.replace(/\.\d+$/, '')
    if (!cache.has(key)) cache.set(key, (table[key] ?? (() => std({ color: '#cccccc' })))())
    return cache.get(key)
  }
}

export function carpetMaterial() {
  return std({ map: carpetTexture(), color: '#6b6f78', roughness: 0.95 }) // darkened toward a charcoal cabin floor
}

// Seat panels with sewn seams: two vertical seams and a horizontal one on the
// backrest, plus a piping line round the cushion edge, drawn in seat-local
// space as dashed stitches with a slight crease.
function withStitching(m) {
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSeatPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeatPos = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vSeatPos;
float seam(float d, float along) {
  float line = 1.0 - smoothstep(0.0025, 0.006, abs(d));
  float crease = 1.0 - smoothstep(0.0, 0.016, abs(d));
  float dash = step(0.45, fract(along / 0.011));
  return max(line * dash * 0.9, crease * 0.35);
}`)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `vec4 diffuseColor = vec4( diffuse, opacity );
  {
    vec3 p = vSeatPos;
    float k = 0.0;
    if (p.y > 0.5) { // backrest
      k = max(k, seam(abs(p.x) - 0.12, p.y));
      k = max(k, seam(p.y - 0.95, p.x));
      k = max(k, seam(p.y - 0.62, p.x) * 0.8);
    } else { // cushion: piping set in from the front edge, and side seams
      k = max(k, seam(p.z + 0.21, p.x));
      k = max(k, seam(abs(p.x) - 0.12, p.z) * 0.8);
    }
    diffuseColor.rgb *= 1.0 - 0.45 * k;
  }`)
  }
  return m
}

import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Clouds, Cloud, Environment as DreiEnvironment, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { cloudPuffUrl } from './textures.js'

// One sun for the sky glare, the cloud shading, the key light and its shadows.
// Matches the brightest point of the HDRI (rolled in blender/hdri_web.py) and
// the light direction baked into the cloud-deck photo.
export const SUN_DIR = new THREE.Vector3(-0.46, 0.643, -0.613).normalize() // matches the sun in the sky panorama (about 40 degrees)
export const DECK_Y = -190
export const HORIZON = new THREE.Color('#d3dce8')

// Visible daylight sky, art-directed to the reference: deep blue zenith, a
// bright warm band on the horizon and thin cirrus. (Lighting and reflections
// still come from the photographic HDRI, see SkyLighting.)
const SKY_NOISE = `
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm2(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a*n2(p); p = p*2.07 + vec2(3.1, 1.7); a *= 0.5; } return s; }`

// Sky panorama with moving clouds. Below the horizon each view ray is projected
// onto a virtual cloud layer, slid backward (the aircraft flies toward -z) and
// mapped back into the panorama; two copies half a cycle apart cross-fade so the
// flow loops seamlessly. Near clouds stream past faster than the horizon.
export function SkyDome({ speed = 1 }) {
  const map = useTexture('/textures/sky_pano.jpg')
  const mat = useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    map.wrapS = THREE.RepeatWrapping
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { map: { value: map }, uTime: { value: 0 } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: `uniform sampler2D map; uniform float uTime; varying vec3 vDir;
        vec2 equi(vec3 d){ return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5); }
        vec3 flowSample(vec3 d, float off){
          vec3 p = d / max(-d.y, 0.02);          // point on a cloud layer one unit below
          p.z -= off;
          return texture2D(map, equi(normalize(p))).rgb;
        }
        void main(){
          vec3 d = normalize(vDir);
          vec3 c;
          if (d.y < 0.0) {
            float T = 1.6;
            float t1 = mod(uTime, T), t2 = mod(uTime + T * 0.5, T);
            float w = abs(t1 / T * 2.0 - 1.0);   // 0 when copy 1 wraps, 1 when copy 2 wraps
            c = mix(flowSample(d, t1), flowSample(d, t2), w);
            // keep the horizon band itself exactly the photo
            c = mix(texture2D(map, equi(d)).rgb, c, smoothstep(0.0, 0.05, -d.y));
          } else {
            // high cirrus drifts very slowly
            vec2 uv = equi(d);
            uv.x += uTime * 0.0006;
            c = texture2D(map, uv).rgb;
          }
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    })
  }, [map])
  useFrame((_, dt) => { mat.uniforms.uTime.value += Math.min(dt, 0.1) * 0.06 * speed })
  return (
    <mesh material={mat} frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[1000, 96, 48]} />
    </mesh>
  )
}

// Image-based lighting and reflections from the same photographic sky.
export function SkyLighting() {
  return <DreiEnvironment files="/hdri/sky_1k.hdr" />
}

// The cloud deck far below: two layers of a photographic cloud-top texture at
// different scales (hides tiling), broken up at a large scale and fading into
// horizon haze with distance (aerial perspective).
export function CloudDeck({ speed = 1 }) {
  const [a, b] = useTexture(['/textures/cloud_deck_a.jpg', '/textures/cloud_deck_b.jpg'])
  const mat = useMemo(() => {
    for (const t of [a, b]) {
      t.colorSpace = THREE.SRGBColorSpace
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.anisotropy = 16
    }
    return new THREE.ShaderMaterial({
      fog: false,
      transparent: true,
      depthWrite: false,
      uniforms: { A: { value: a }, B: { value: b }, uTime: { value: 0 }, uHaze: { value: HORIZON }, uCam: { value: new THREE.Vector3() } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D A; uniform sampler2D B; uniform float uTime; uniform vec3 uHaze; uniform vec3 uCam; varying vec3 vW;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
        void main(){
          vec2 p = vW.xz + vec2(0.0, -uTime * 60.0);
          vec3 ca = texture2D(A, p / 700.0).rgb;
          vec3 cb = texture2D(B, p / 260.0 + vec2(0.37, 0.11)).rgb;
          vec3 c = mix(ca, ca * cb * 1.55, 0.32);
          float big = noise(p * 0.00022) * 0.6 + noise(p * 0.0007 + 3.1) * 0.4;
          float lum = dot(c, vec3(0.299, 0.587, 0.114)) * mix(0.86, 1.1, big);
          vec3 shadowC = vec3(0.26, 0.36, 0.56);
          vec3 litC = vec3(1.04, 0.96, 0.86);
          c = mix(shadowC, litC, smoothstep(0.32, 0.92, lum)) * (0.85 + 0.25 * lum);
          float dist = length(vW.xz - uCam.xz);
          c = mix(c, uHaze, clamp(1.0 - exp(-dist * 0.00011), 0.0, 1.0));
          // Hand over to the sky panorama at shallow angles (its clouds have the real depth).
          float down = -normalize(vW - uCam).y;
          gl_FragColor = vec4(c, smoothstep(0.42, 0.72, down));
          #include <colorspace_fragment>
        }`,
    })
  }, [a, b])
  useFrame(({ camera }, dt) => {
    mat.uniforms.uTime.value += Math.min(dt, 0.1) * speed
    mat.uniforms.uCam.value.copy(camera.position)
  })
  return (
    <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[0, DECK_Y, 0]} renderOrder={-5}>
      <planeGeometry args={[60000, 60000, 1, 1]} />
    </mesh>
  )
}

// A field of 3D cumulus between the aircraft and the deck: each cloud is a dome
// of soft puffs (instanced billboards) with warm sunlit tops, cool shaded
// bases and aerial haze with distance. Everything stays well below wing level.
// Cauliflower puff: firm lumpy edge, with light-to-shadow shading baked into
// RGB (top-left lit, bottom-right shaded) and coverage in alpha.
function puffTexture() {
  const N = 256
  const c = document.createElement('canvas')
  c.width = c.height = N
  const g = c.getContext('2d')
  let s = 17
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const blobs = []
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = Math.pow(r(), 0.8) * 62
    blobs.push([N / 2 + Math.cos(a) * d, N / 2 + Math.sin(a) * d * 0.75 + 10, 22 + r() * 30])
  }
  // alpha
  for (const [x, y, rad] of blobs) {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad)
    gr.addColorStop(0, 'rgba(255,255,255,0.95)')
    gr.addColorStop(0.72, 'rgba(255,255,255,0.8)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill()
  }
  // shading in RGB: each lobe brighter toward its upper-left
  const img = g.getImageData(0, 0, N, N)
  const shade = new Float32Array(N * N).fill(0.55)
  for (const [x, y, rad] of blobs) {
    for (let j = Math.max(0, Math.floor(y - rad)); j < Math.min(N, y + rad); j++) {
      for (let i = Math.max(0, Math.floor(x - rad)); i < Math.min(N, x + rad); i++) {
        const dx = (i - x) / rad, dy = (j - y) / rad
        const q = dx * dx + dy * dy
        if (q > 1) continue
        const nz = Math.sqrt(1 - q)
        const l = Math.max(0, -dx * 0.45 - dy * 0.75 + nz * 0.5)
        shade[j * N + i] = Math.max(shade[j * N + i], 0.35 + 0.65 * Math.min(1, l))
      }
    }
  }
  for (let k = 0; k < N * N; k++) {
    const v = Math.round(shade[k] * 255)
    img.data[k * 4] = img.data[k * 4 + 1] = img.data[k * 4 + 2] = v
  }
  g.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.premultiplyAlpha = false
  return t
}

export function Cumulus({ speed = 1, count = 260 }) {
  const { geo, mat } = useMemo(() => {
    let s = 91
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    const offs = [], sizes = [], shades = [], rots = []
    for (let k = 0; k < count; k++) {
      const cx = (r() - 0.5) * 6000, cz = (r() - 0.5) * 6000
      if (Math.hypot(cx, cz) < 700) continue
      const R = 70 + r() * 140, H = 40 + r() * 90
      const base = DECK_Y + 10 + r() * 30
      const n = 16 + Math.floor(r() * 18)
      for (let i = 0; i < n; i++) {
        const a = r() * Math.PI * 2, rr = R * Math.sqrt(r())
        const up = H * (1 - (rr / R) ** 2) * Math.sqrt(r())
        offs.push(cx + Math.cos(a) * rr, base + up, cz + Math.sin(a) * rr * 0.75)
        sizes.push(R * (0.35 + r() * 0.3) * (1 - 0.3 * (up / H)))
        shades.push(up / H)
        rots.push(r() * Math.PI * 2)
      }
    }
    const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1))
    geo.instanceCount = sizes.length
    geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(new Float32Array(offs), 3))
    geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(sizes), 1))
    geo.setAttribute('aShade', new THREE.InstancedBufferAttribute(new Float32Array(shades), 1))
    geo.setAttribute('aRot', new THREE.InstancedBufferAttribute(new Float32Array(rots), 1))
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: { map: { value: puffTexture() }, uTime: { value: 0 }, uHaze: { value: HORIZON }, uSun: { value: SUN_DIR } },
      vertexShader: `attribute vec3 aOff; attribute float aSize; attribute float aShade; attribute float aRot;
        uniform float uTime; varying vec2 vUv; varying float vShade; varying float vDist; varying float vSunSide;
        void main(){
          vec3 c = aOff;
          c.z = mod(c.z + uTime * 60.0 + 3000.0, 6000.0) - 3000.0;
          vec4 mv = viewMatrix * vec4(c, 1.0);
          float cs = cos(aRot), sn = sin(aRot);
          vec2 q = mat2(cs, -sn, sn, cs) * position.xy;
          mv.xy += q * aSize;
          gl_Position = projectionMatrix * mv;
          vUv = uv; vShade = aShade; vDist = length(mv.xyz);
          vSunSide = position.y;
        }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 uHaze; varying vec2 vUv; varying float vShade; varying float vDist; varying float vSunSide;
        void main(){
          vec4 tx = texture2D(map, vUv);
          float a = tx.a;
          if (a < 0.02) discard;
          float lit = clamp(vShade * 0.45 + (vSunSide + 0.5) * 0.25 + (tx.r - 0.5) * 1.1, 0.0, 1.0);
          vec3 shadowC = vec3(0.34, 0.42, 0.58);
          vec3 litC = vec3(1.05, 0.98, 0.9);
          vec3 col = mix(shadowC, litC, smoothstep(0.0, 1.0, lit));
          float haze = clamp(1.0 - exp(-vDist * 0.00013), 0.0, 1.0);
          col = mix(col, uHaze, haze);
          gl_FragColor = vec4(col, a * (1.0 - haze * 0.35));
          #include <colorspace_fragment>
        }`,
    })
    return { geo, mat }
  }, [count])
  useFrame((_, dt) => { mat.uniforms.uTime.value += Math.min(dt, 0.1) * speed })
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={-4} />
}

// Key light with a shadow camera fitted to whatever the camera is looking at.
export function Sun({ focus, size, mapSize = 4096, inside = false }) {
  const light = useRef()
  const hemi = useRef()
  const scene = useThree((st) => st.scene)
  const target = useMemo(() => new THREE.Object3D(), [])
  useFrame(() => {
    const l = light.current
    if (!l) return
    // Inside the cabin the walls block the sky: no sky fill or reflections
    // through them, so window light and cabin lights do the work.
    const envTarget = inside ? 0.1 : 0.62
    scene.environmentIntensity += (envTarget - scene.environmentIntensity) * 0.2
    if (hemi.current) hemi.current.intensity += ((inside ? 0.32 : 0.55) - hemi.current.intensity) * 0.2
    const f = focus.current ?? [0, 0, 1]
    const s = size.current ?? 24
    target.position.set(...f)
    target.updateMatrixWorld()
    l.position.set(f[0] + SUN_DIR.x * 60, f[1] + SUN_DIR.y * 60, f[2] + SUN_DIR.z * 60)
    const cam = l.shadow.camera
    if (cam.right !== s) {
      cam.left = -s
      cam.right = s
      cam.top = s
      cam.bottom = -s
      cam.updateProjectionMatrix()
    }
  })
  return (
    <>
      <primitive object={target} />
      <directionalLight ref={light} target={target} intensity={4.0} color="#fff0de" castShadow
        shadow-mapSize={[mapSize, mapSize]} shadow-bias={-0.0002} shadow-normalBias={0.025}
        shadow-camera-near={1} shadow-camera-far={140} />
      <hemisphereLight ref={hemi} args={['#dfe8f7', '#33476b', 0.55]} />
    </>
  )
}

import { Component, Suspense, memo, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, N8AO, Bloom, ToneMapping, Vignette, SMAA } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import Velora from './Velora.jsx'
import { SkyDome, SkyLighting, CloudDeck, Sun } from './Environment.jsx'
import { AIRCRAFT, rowZ } from '../data/aircraft.js'

// Overhead framing from the real seat extents: front of the row-1 suites to the
// back of the last row, plus a margin (the three-cabin layout fills the cabin).
const SEATED_FRONT = rowZ(1) - 0.85
const SEATED_BACK = rowZ(AIRCRAFT.rows) + 0.45
const CABIN_MID_Z = (SEATED_FRONT + SEATED_BACK) / 2
const CABIN_HALF = (SEATED_BACK - SEATED_FRONT) / 2 + 0.45

export function webglAvailable() {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2')) || !!c.getContext('webgl')
  } catch {
    return false
  }
}

export class GLBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(err) {
    console.warn('[SeatScope] 3D view failed, falling back to 2D', err)
    this.props.onFail?.()
  }
  render() {
    return this.state.failed ? this.props.fallback ?? null : this.props.children
  }
}

const tmp = { dir: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }
const ease = (t) => t * t * (3 - 2 * t)

// Three-quarter exterior orbit; p (0..1) comes from page scroll.
function heroPose(p, aspect, out) {
  const az = THREE.MathUtils.lerp(-2.3, -1.35, p)
  const el = THREE.MathUtils.lerp(0.17, 0.55, p)
  const dist = THREE.MathUtils.lerp(49, 64, p) / Math.min(1, aspect / 1.15)
  const c = new THREE.Vector3(0, 0.6, 2.5)
  out.pos.set(c.x + Math.cos(az) * Math.cos(el) * dist, c.y + Math.sin(el) * dist, c.z + Math.sin(az) * Math.cos(el) * dist)
  out.up.set(0, 1, 0)
  tmp.dir.subVectors(c, out.pos).normalize()
  tmp.right.crossVectors(tmp.dir, out.up).normalize()
  // keep the aircraft right of the copy on wide screens, lower on narrow ones
  out.target.copy(c).addScaledVector(tmp.right, aspect > 1.1 ? -11 : 0).add(new THREE.Vector3(0, aspect > 1.1 ? -2.2 * (1 - p) : -7, 0))
  out.fov = 40
}

// vScale < 1 when part of the canvas is covered by a panel (see CameraRig).
// zoom 1 fits the whole cabin; higher levels move in on focusZ for row inspection.
function overheadPose(aspect, out, vScale = 1, zoom = 1, focusZ = CABIN_MID_Z) {
  const fov = 30
  const tv = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * vScale
  const th = tv * aspect
  const spanZ = CABIN_HALF / zoom
  const spanX = 3.1 / Math.min(zoom, 1.6)
  const hLand = Math.max(spanZ / th, spanX / tv)
  const hPort = Math.max(spanX / th, spanZ / tv)
  const t = (zoom - 1) / 2
  const half = CABIN_HALF - spanZ
  const zc = THREE.MathUtils.clamp(THREE.MathUtils.lerp(CABIN_MID_Z, focusZ, Math.min(1, t * 2)), CABIN_MID_Z - half, CABIN_MID_Z + half)
  if (hLand <= hPort) {
    out.pos.set(-hLand * 0.2, hLand, zc)
    out.up.set(1, 0, 0)
  } else {
    out.pos.set(0, hPort, zc + hPort * 0.15)
    out.up.set(0, 0, -1)
  }
  out.target.set(0, 0, zc)
  out.fov = fov
}

// Canvas settings are module constants: new objects on every render make R3F
// re-apply renderer configuration.
const SHADOWS = { type: THREE.PCFShadowMap }
const CAMERA = { position: [-34, 9, -30], fov: 36, near: 0.04, far: 40000 }
const GL = { antialias: false, powerPreference: 'high-performance' }
const DPR = [1, 1.75]

const pose = () => ({ pos: new THREE.Vector3(), target: new THREE.Vector3(), up: new THREE.Vector3(), fov: 40 })

// Drives the camera for every mode and tells the sun where to fit its shadows.
const F = AIRCRAFT.fuselage
const way = new THREE.Vector3()
// Inside the cabin envelope (below the ceiling, between the sidewalls).
const insideCabin = (v) => v.y < 2.05 && Math.abs(v.x) < 1.75 && v.z > F.cabinStartZ && v.z < F.cabinEndZ

function CameraRig({ mode, progressRef, seatCam, lookRef, reduced, sunFocus, sunSize, insetRef, shellRef, zoomRef }) {
  const { camera, size, scene, gl } = useThree()
  const cur = useRef(null)
  const want = useRef(pose()).current
  const a = useRef(pose()).current
  const b = useRef(pose()).current
  const look = useRef({ yaw: 0, pitch: 0 }).current
  const lastCam = useRef(null)
  if (typeof window !== 'undefined') {
    // Debug handles for the verification scripts.
    window.__ssCamera = camera
    window.__ssScene = scene
    window.__ssTHREE = THREE
    window.__ssGL = gl
    window.__ssShell = shellRef
  }

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const p = progressRef?.current ?? 0
    // Panels may cover the right edge (desktop) or the bottom (narrow) of a
    // full-screen canvas: render a larger virtual frame offset so the subject
    // is centred in the uncovered area.
    const ins = mode === 'hero' ? null : insetRef?.current
    // In the reveal the framing morphs with scroll: from full frame, to clear of the
    // reveal card (left), to clear of the seat panel (right) exactly as the demo
    // section frames it, so the hand-off between sections has no jump.
    const ea = mode === 'reveal' ? THREE.MathUtils.smoothstep(p, 0, 0.4) : 1
    const eq = mode === 'reveal' ? THREE.MathUtils.smoothstep(p, 0.7, 1) : 0
    const il = Math.max(0, ins?.left ?? 0) * ea * (1 - eq)
    const ir = Math.max(0, mode === 'reveal' ? (ins?.rightEnd ?? 0) * eq : ins?.right ?? 0)
    const it = Math.max(0, ins?.top ?? 0) * ea
    const ib = Math.max(0, mode === 'reveal' ? THREE.MathUtils.lerp((ins?.bottom ?? 0) * ea, ins?.bottomEnd ?? ins?.bottom ?? 0, eq) : ins?.bottom ?? 0)
    const fullW = size.width + il + ir
    const fullH = size.height + it + ib
    const aspect = (size.width - il - ir) / Math.max(size.height - it - ib, 1)
    const vScale = (size.height - it - ib) / fullH
    const inset = il > 0.5 || ir > 0.5 || it > 0.5 || ib > 0.5
    if (inset) {
      camera.aspect = fullW / fullH
      camera.setViewOffset(fullW, fullH, ir, ib, size.width, size.height)
    } else if (camera.view?.enabled) {
      camera.clearViewOffset()
      camera.aspect = size.width / size.height
      camera.updateProjectionMatrix()
    }

    if (mode === 'hero') {
      heroPose(p, aspect, want)
    } else if (mode === 'reveal') {
      heroPose(1, aspect, a)
      overheadPose(aspect, b, vScale)
      const t = ease(THREE.MathUtils.clamp(p, 0, 1))
      want.pos.lerpVectors(a.pos, b.pos, t)
      want.target.lerpVectors(a.target, b.target, t)
      want.up.lerpVectors(a.up, b.up, t).normalize()
      want.fov = THREE.MathUtils.lerp(a.fov, b.fov, t)
    } else if (mode === 'seat' && seatCam) {
      // Look-around in place: the eye never moves, only the viewing direction.
      // Yaw is unbounded (full 360°), pitch is clamped so the view stays upright.
      const { eye, target } = seatCam
      const l = lookRef?.current ?? {}
      const ready = !!l.ready
      const wy = ready ? l.yaw ?? 0 : 0
      const wp = ready ? l.pitch ?? 0 : 0
      // take the short way round when the target yaw wraps (e.g. Reset view after a full turn)
      const tw = Math.PI * 2
      look.yaw += Math.round((wy - look.yaw) / tw) * tw
      const lk = 1 - Math.exp(-dt * 10)
      look.yaw += (wy - look.yaw) * lk
      look.pitch += (wp - look.pitch) * lk
      want.pos.set(...eye)
      tmp.dir.set(target[0] - eye[0], target[1] - eye[1], target[2] - eye[2])
      tmp.dir.applyAxisAngle(tmp.up, look.yaw)
      const len = tmp.dir.length()
      const horiz = Math.max(1e-4, Math.hypot(tmp.dir.x, tmp.dir.z))
      const ang = THREE.MathUtils.clamp(Math.atan2(tmp.dir.y, horiz) + look.pitch, -1.3, 1.3)
      tmp.dir.set((tmp.dir.x / horiz) * Math.cos(ang) * len, Math.sin(ang) * len, (tmp.dir.z / horiz) * Math.cos(ang) * len)
      want.target.copy(want.pos).add(tmp.dir)
      want.up.set(0, 1, 0)
      want.fov = aspect < 0.9 ? 78 : 66
    } else {
      overheadPose(aspect, want, vScale, zoomRef?.current?.level ?? 1, zoomRef?.current?.focusZ ?? CABIN_MID_Z)
    }

    // Shell: closed outside, follows scroll in the reveal, open overhead.
    const sh = shellRef.current
    sh.follow = mode === 'reveal'
    sh.target = mode === 'reveal' ? THREE.MathUtils.smoothstep(p, 0.4, 0.88) : mode === 'hero' ? 0 : 1

    if (!cur.current && !reduced && mode === 'overhead') {
      // Entering the booking cabin: start on the exterior, then rise overhead.
      cur.current = { pos: new THREE.Vector3(-34, 4, -30), target: new THREE.Vector3(0, 0.5, 1), up: new THREE.Vector3(0, 1, 0), fov: 36 }
    }
    const c = cur.current
    if (c && !reduced) {
      // Seat-view route: overhead map -> glide to a point above the selected row ->
      // descend vertically through the open roof -> step into the row at eye level.
      // While the camera is in the cabin's column the shell's opacity follows the
      // camera height, so the sidewall, window frames, bins and ceiling are fully
      // back by the time the camera reaches the row (and fade away again on the way up).
      const inside = insideCabin(c.pos)
      const inColumn = Math.abs(c.pos.x) < 1.75 && c.pos.z > F.cabinStartZ && c.pos.z < F.cabinEndZ
      const heightOpen = THREE.MathUtils.smoothstep(c.pos.y, 2.0, 3.6)
      sh.inside = inside
      sh.entry = mode === 'seat' ? inColumn || inside : mode === 'overhead' && inColumn && c.pos.y < 4.5
      if (mode === 'seat' && seatCam) {
        const [ex, , ez] = seatCam.eye
        sh.follow = true
        sh.target = inColumn ? heightOpen : 1
        if (!inside) {
          const nearAbove = Math.abs(c.pos.x) < 0.45 && Math.abs(c.pos.z - ez) < 0.6
          if (!nearAbove) want.pos.set(0, 4.0, ez) // glide to above the row, staying over the roofline
          else want.pos.set(0, 1.3, ez)            // descend into the aisle beside the row
        } else if (Math.abs(c.pos.z - ez) > 0.25) {
          // moving to another row: along the aisle, never through seatbacks
          want.pos.set(0, 1.3, Math.abs(c.pos.x) > 0.3 ? c.pos.z : ez)
        } else if (Math.abs(c.pos.x - ex) > 0.05 && Math.abs(c.pos.x) < 0.3 && c.pos.y > 1.2) {
          want.pos.set(ex, 1.2, ez) // into the row, above the armrests
        }
      } else if (mode === 'overhead') {
        if (inColumn && c.pos.y < 4.5) {
          // back to the map: out of the row to the aisle, then straight up through the roof
          sh.follow = true
          sh.target = heightOpen
          want.target.set(0, 0, c.pos.z - 2)
          want.up.set(0, 1, 0)
          if (Math.abs(c.pos.x) > 0.3 && c.pos.y < 2.05) want.pos.set(0, 1.3, c.pos.z)
          else want.pos.set(0, 5.2, c.pos.z)
        } else if (!inColumn && c.pos.y < 8) {
          sh.target = 0 // entering from outside the aircraft: fade only once the camera is above it
        }
      }
    } else {
      sh.inside = mode === 'seat'
      sh.entry = mode === 'seat'
      if (mode === 'seat') sh.target = 0
    }

    if (!cur.current || reduced) {
      cur.current = { pos: want.pos.clone(), target: want.target.clone(), up: want.up.clone(), fov: want.fov }
    } else {
      const near = mode === 'seat' && insideCabin(cur.current.pos)
      const rate = mode === 'reveal' || mode === 'hero' ? 4.5 : near ? 6 : 2.6
      const k = 1 - Math.exp(-dt * rate)
      cur.current.pos.lerp(want.pos, k)
      // Once seated the view direction is already smoothed (look.yaw/pitch), so
      // follow it exactly: lerping the target point would swing it through the eye
      // on a turn of more than 90°.
      if (mode === 'seat' && lookRef?.current?.ready) cur.current.target.copy(cur.current.pos).add(tmp.dir)
      else cur.current.target.lerp(want.target, mode === 'seat' ? Math.min(1, k * 1.4) : k)
      cur.current.up.lerp(want.up, k).normalize()
      cur.current.fov += (want.fov - cur.current.fov) * k
    }
    camera.position.copy(cur.current.pos)
    camera.up.copy(cur.current.up)
    camera.lookAt(cur.current.target)
    if (Math.abs(camera.fov - cur.current.fov) > 0.01 || inset) {
      camera.fov = cur.current.fov
      camera.updateProjectionMatrix()
    }
    // Look-around unlocks once the camera has settled at the eye point.
    if (lookRef?.current) {
      const settled = mode === 'seat' && !!seatCam && (lookRef.current.ready ? lastCam.current === seatCam : cur.current.pos.distanceTo(want.pos) < 0.03)
      lastCam.current = seatCam
      if (mode !== 'seat') { look.yaw = 0; look.pitch = 0 }
      if (settled !== !!lookRef.current.ready) {
        lookRef.current.ready = settled
        window.dispatchEvent(new CustomEvent('seatscope:look-ready', { detail: settled }))
      }
    }
    // Fit the sun's shadow camera: tight around the seat when inside, whole aircraft outside.
    const inside = mode === 'seat' && seatCam && insideCabin(cur.current.pos)
    sunFocus.current = inside ? seatCam.eye : mode === 'overhead' ? [0, 0, CABIN_MID_Z] : [0, 0, 2]
    sunSize.current = inside ? 6 : mode === 'overhead' ? 16 : 26
  })
  return null
}

function Bob({ active, reduced, children }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!ref.current) return
    if (!active || reduced) {
      ref.current.position.y *= 0.9
      ref.current.rotation.z *= 0.9
      return
    }
    const t = clock.elapsedTime
    ref.current.position.y = Math.sin(t * 0.7) * 0.3
    ref.current.rotation.z = Math.sin(t * 0.45) * 0.02
  })
  return <group ref={ref}>{children}</group>
}

// Effect props stay constant: changing them rebuilds passes and drops frames.
const Effects = memo(function Effects() {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO halfRes aoRadius={0.7} intensity={1.8} distanceFalloff={0.8} quality="medium" />
      <Bloom mipmapBlur intensity={0.45} luminanceThreshold={0.92} luminanceSmoothing={0.25} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.35} darkness={0.32} />
      <SMAA />
    </EffectComposer>
  )
})

export default function Stage({
  mode = 'hero', progressRef, scrollRef, seatCam, lookRef, reduced = false, seatProps, className, dpr = DPR, effects = true, insetRef, zoomRef,
}) {
  const prog = progressRef ?? scrollRef
  // Shared between the camera rig (sets target) and the model (animates the fade).
  const shellRef = useRef({ target: 0, value: mode === 'overhead' && reduced ? 1 : 0, follow: false, inside: false })
  const inCabin = mode === 'overhead' || mode === 'seat'
  const sunFocus = useRef([0, 0, 2])
  const sunSize = useRef(26)
  const [glKey, setGlKey] = useState(0)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const seat = {
    ...seatProps,
    interactive: mode === 'overhead',
    showLabels: mode === 'overhead',
    showMarker: mode === 'overhead',
  }

  return (
    <Canvas
      key={glKey}
      className={className}
      dpr={dpr}
      flat
      shadows={SHADOWS}
      camera={CAMERA}
      gl={GL}
      onPointerMissed={() => seatProps?.onHover?.(null)}
      onCreated={({ gl }) => {
        // A real context loss (GPU reset, driver hiccup) would leave a dead canvas:
        // log it and rebuild the canvas. Deliberate disposal on unmount is ignored.
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          if (!alive.current) return
          e.preventDefault()
          console.warn('[SeatScope] WebGL context lost — rebuilding the 3D view')
          setTimeout(() => alive.current && setGlKey((k) => k + 1), 250)
        })
      }}
    >
      <color attach="background" args={['#dfe9f5']} />
      <fog attach="fog" args={['#cdd8e6', 1500, 9000]} />
      <Sun focus={sunFocus} size={sunSize} inside={mode === 'seat'} />
      <Suspense fallback={null}>
        <SkyDome speed={reduced ? 0 : 1} />
        <SkyLighting />
        <CloudDeck speed={reduced ? 0 : 1} />
      </Suspense>
      <Bob active={!inCabin && mode !== 'reveal'} reduced={reduced}>
        <Suspense fallback={null}>
          <Velora shellRef={shellRef} instant={reduced} seatProps={seat} />
        </Suspense>
      </Bob>
      <CabinLights shellRef={shellRef} />
      <CameraRig mode={mode} progressRef={prog} seatCam={seatCam} lookRef={lookRef} reduced={reduced} sunFocus={sunFocus} sunSize={sunSize} insetRef={insetRef} shellRef={shellRef} zoomRef={zoomRef} />
      {effects && <Effects />}
    </Canvas>
  )
}

// Always mounted (adding lights later would recompile every material);
// they fade up only while the camera is inside the cabin.
function CabinLights({ shellRef }) {
  const group = useRef()
  const zs = [-10, -7, -4, -1, 2, 5, 8, 11]
  useFrame((_, dt) => {
    if (!group.current) return
    const want = shellRef.current.inside ? 4.2 : 0
    for (const l of group.current.children) l.intensity += (want - l.intensity) * (1 - Math.exp(-Math.min(dt, 0.1) * 5))
  })
  return (
    <group ref={group}>
      {zs.map((z) => (
        <pointLight key={z} position={[0, 2.1, z]} intensity={0} distance={7.5} decay={1.2} color="#f3f6ff" />
      ))}
    </group>
  )
}

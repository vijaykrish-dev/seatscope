import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { AIRCRAFT, rowZ } from '../data/aircraft.js'
import {
  ANG, loft, cabinRings, noseRings, tailRings, beltGeometry, windowZs,
  wingGeometry, wingPointAt, finGeometry, nacelleGeometry,
} from './geometry.js'
import { MAT } from './materials.js'
import Cabin from './Cabin.jsx'

const F = AIRCRAFT.fuselage
const R = F.radius
const CY = F.centerY
const FONT = '/fonts/ZohoPuvi-Bold.otf'

// The aircraft is split into independently controllable parts:
// lower hull, upper shell (crown + window belts + bins), wings/engines, tail and cabin.
export default function Aircraft({ shellOpen = 0, cabinVisible = true, seatProps, instant = false }) {
  const shell = useRef()
  const lift = useRef(0)
  const mats = useRef([])

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 3.2)
    lift.current = instant ? shellOpen : lift.current + (shellOpen - lift.current) * k
    if (Math.abs(shellOpen - lift.current) < 0.001) lift.current = shellOpen
    const l = lift.current
    if (!shell.current) return
    shell.current.position.y = l * 4.2
    shell.current.visible = l < 0.985
    const fade = 1 - THREE.MathUtils.smoothstep(l, 0.35, 0.95)
    for (const m of mats.current) {
      m.transparent = fade < 0.999
      m.opacity = fade
      m.depthWrite = fade > 0.6
    }
  })

  const geo = useMemo(() => {
    const { beltBottom, beltTop } = ANG
    return {
      lower: loft(cabinRings(), Math.PI - beltBottom, 2 * Math.PI + beltBottom, 72),
      crown: loft(cabinRings(), beltTop, Math.PI - beltTop, 56),
      beltR: beltGeometry(1),
      beltL: beltGeometry(-1),
      nose: loft(noseRings(), 0, Math.PI * 2, 72),
      cockpitR: loft(cockpitRings(9, 14), 0.42, 0.95, 12),
      cockpitL: loft(cockpitRings(9, 14), Math.PI - 0.95, Math.PI - 0.42, 12),
      cockpitF: loft(cockpitRings(6, 9), 1.02, Math.PI - 1.02, 16),
      tail: loft(tailRings(), 0, Math.PI * 2, 72),
      wing: wingGeometry(),
      nacelle: nacelleGeometry(),
      fin: finGeometry({
        root: { x: 0, y: CY + 1.6, z: F.cabinEndZ + 3.4, nx: 1, ny: 0 },
        tip: { x: 0, y: CY + 8.2, z: F.cabinEndZ + 8.6, nx: 1, ny: 0 },
        rootChord: 5.6, tipChord: 2.0, thickness: 0.22,
      }),
      finAccent: finGeometry({
        root: { x: 0, y: CY + 4.2, z: F.cabinEndZ + 5.9, nx: 1, ny: 0 },
        tip: { x: 0, y: CY + 6.4, z: F.cabinEndZ + 7.5, nx: 1, ny: 0 },
        rootChord: 2.2, tipChord: 1.6, thickness: 0.235,
      }),
      stab: finGeometry({
        root: { x: 0.6, y: CY + 1.05, z: F.cabinEndZ + 5.6, nx: 0, ny: 1 },
        tip: { x: 6.2, y: CY + 1.55, z: F.cabinEndZ + 8.6, nx: 0, ny: 1 },
        rootChord: 3.4, tipChord: 1.3, thickness: 0.12,
      }),
      frame: windowFrameGeometry(),
      winglet: (() => {
        const t = wingPointAt(AIRCRAFT.wing.span - 0.05)
        return finGeometry({
          root: { x: AIRCRAFT.wing.span - 0.05, y: t.y + 0.05, z: t.zLead + 0.05, nx: 1, ny: 0 },
          tip: { x: AIRCRAFT.wing.span + 0.25, y: t.y + 1.75, z: t.zLead + 1.25, nx: 1, ny: 0 },
          rootChord: 1.5, tipChord: 0.55, thickness: 0.07,
        })
      })(),
    }
  }, [])

  const shellMats = useMemo(() => {
    const outer = MAT.livery.clone()
    outer.onBeforeCompile = MAT.livery.onBeforeCompile
    const inner = MAT.interior.clone()
    const bins = MAT.bins.clone()
    const lip = MAT.binLip.clone()
    const frame = MAT.windowFrame.clone()
    const light = MAT.ceilingLight.clone()
    mats.current = [outer, inner, bins, lip, frame, light]
    return { outer, inner, bins, lip, frame, light }
  }, [])

  return (
    <group>
      {/* Lower hull, nose and tail cone stay put */}
      <mesh geometry={geo.lower} material={MAT.livery} />
      <mesh geometry={geo.lower} material={MAT.interior} />
      <mesh geometry={geo.nose} material={MAT.livery} />
      <mesh geometry={geo.cockpitR} material={MAT.cockpit} />
      <mesh geometry={geo.cockpitL} material={MAT.cockpit} />
      <mesh geometry={geo.cockpitF} material={MAT.cockpit} />
      <mesh geometry={geo.tail} material={MAT.livery} />

      {/* Upper shell: lifts away for the cabin cutaway */}
      <group ref={shell} name="upper-shell">
        <mesh geometry={geo.crown} material={shellMats.outer} />
        <mesh geometry={geo.crown} material={shellMats.inner} />
        <mesh geometry={geo.beltR} material={shellMats.outer} />
        <mesh geometry={geo.beltR} material={shellMats.inner} />
        <mesh geometry={geo.beltL} material={shellMats.outer} />
        <mesh geometry={geo.beltL} material={shellMats.inner} />
        <WindowFrames geometry={geo.frame} material={shellMats.frame} />
        <OverheadBins bins={shellMats.bins} lip={shellMats.lip} light={shellMats.light} />
        <Text font={FONT} fontSize={0.95} letterSpacing={0.18} color="#16215c" anchorX="center" anchorY="middle"
          position={[(R + 0.02) * Math.cos(0.62), CY + (R + 0.02) * Math.sin(0.62), -4]} rotation={[0, Math.PI / 2, 0.62, 'ZYX']}>
          VELORA
        </Text>
        <Text font={FONT} fontSize={0.95} letterSpacing={0.18} color="#16215c" anchorX="center" anchorY="middle"
          position={[-(R + 0.02) * Math.cos(0.62), CY + (R + 0.02) * Math.sin(0.62), -4]} rotation={[0, -Math.PI / 2, -0.62, 'ZYX']}>
          VELORA
        </Text>
      </group>

      {/* Wings and engines */}
      <Wing side={1} geo={geo} />
      <Wing side={-1} geo={geo} />

      {/* Empennage */}
      <mesh geometry={geo.fin} material={MAT.tail} />
      <mesh geometry={geo.finAccent} material={MAT.tailAccent} />
      <mesh geometry={geo.stab} material={MAT.stab} />
      <mesh geometry={geo.stab} material={MAT.stab} scale={[-1, 1, 1]} />

      {cabinVisible && <Cabin {...seatProps} />}
    </group>
  )
}

function cockpitRings(a, b) {
  return noseRings().slice(a, b).map((r) => ({ ...r, rx: r.rx + 0.01, ry: r.ry + 0.01 }))
}

function Wing({ side, geo }) {
  const e = wingPointAt(AIRCRAFT.wing.engineSpan)
  return (
    <group scale={[side, 1, 1]}>
      <mesh geometry={geo.wing} material={MAT.wing} />
      {/* winglet */}
      <mesh geometry={geo.winglet} material={MAT.tail} />
      {/* engine */}
      <group position={[AIRCRAFT.wing.engineSpan, e.y - 0.95, e.zLead - 2.1]}>
        <mesh geometry={geo.nacelle} material={MAT.nacelle} />
        <mesh material={MAT.intake} position={[0, 0, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.66, 0.66, 0.12, 32]} />
        </mesh>
        <mesh material={MAT.nacelle} position={[0, 0.72, 2.3]}>
          <boxGeometry args={[0.18, 0.7, 2.6]} />
        </mesh>
      </group>
    </group>
  )
}

function windowFrameGeometry() {
  const w = AIRCRAFT.window.width / 2 + 0.035
  const h = AIRCRAFT.window.height / 2 + 0.04
  const outer = new THREE.Shape()
  outer.absellipse(0, 0, w, h, 0, Math.PI * 2)
  const hole = new THREE.Path()
  hole.absellipse(0, 0, AIRCRAFT.window.width / 2 - 0.005, AIRCRAFT.window.height / 2 - 0.005, 0, Math.PI * 2, true)
  outer.holes.push(hole)
  return new THREE.ShapeGeometry(outer, 24)
}

function WindowFrames({ geometry, material }) {
  const ref = useRef()
  const zs = windowZs()
  const theta = Math.asin((AIRCRAFT.window.centerY - CY) / R)
  const count = zs.length * 2
  const setRef = (m) => {
    if (!m || ref.current === m) return
    ref.current = m
    const o = new THREE.Object3D()
    let i = 0
    for (const side of [1, -1]) {
      for (const z of zs) {
        const rr = R - 0.035
        o.position.set(side * Math.cos(theta) * rr, CY + Math.sin(theta) * rr, z)
        o.rotation.set(0, -side * Math.PI / 2, side * theta, 'ZYX')
        o.updateMatrix()
        m.setMatrixAt(i++, o.matrix)
      }
    }
    m.instanceMatrix.needsUpdate = true
  }
  return (
    <>
      <instancedMesh ref={setRef} args={[geometry, material, count]} frustumCulled={false} />
    </>
  )
}

function OverheadBins({ bins, lip, light }) {
  const z0 = rowZ(1) - 0.7
  const z1 = rowZ(AIRCRAFT.rows) + 0.5
  const len = z1 - z0
  const zc = (z0 + z1) / 2
  return (
    <group>
      {[1, -1].map((s) => (
        <group key={s}>
          <mesh material={bins} position={[s * 1.32, 1.8, zc]} rotation={[0, 0, s * 0.18]}>
            <boxGeometry args={[0.5, 0.36, len]} />
          </mesh>
          <mesh material={lip} position={[s * 1.06, 1.62, zc]}>
            <boxGeometry args={[0.04, 0.06, len]} />
          </mesh>
          {/* reading-light panel under the bins */}
          <mesh material={lip} position={[s * 1.33, 1.6, zc]} rotation={[0, 0, s * 0.18]}>
            <boxGeometry args={[0.46, 0.02, len]} />
          </mesh>
        </group>
      ))}
      <mesh material={light} position={[0, CY + R - 0.08, zc]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.5, len]} />
      </mesh>
    </group>
  )
}

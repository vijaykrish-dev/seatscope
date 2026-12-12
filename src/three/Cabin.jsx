import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { AIRCRAFT, rowZ } from '../data/aircraft.js'
import { SEATS, SEAT_INDEX } from '../data/seats.js'
import { MAT } from './materials.js'

const FONT = '/fonts/ZohoPuvi-Semibold.otf'
const F = AIRCRAFT.fuselage

export const SEAT_COLORS = {
  first: '#8a5a32',
  business: '#4b5466',
  exit: '#2d6f7e',
  forward: '#22336f',
  standard: '#22336f',
  rear: '#22336f',
  selected: '#ff5b45',
  compare: '#19b4a6',
  hover: '#ffb35c',
  focus: '#ffd36b',
}

// Seat parts in seat-local space (seat faces -z, back toward +z).
const PARTS = {
  cushion: { size: [0.44, 0.13, 0.47], pos: [0, 0.4, -0.03], rot: 0, r: 0.045 },
  back: { size: [0.44, 0.7, 0.11], pos: [0, 0.8, 0.25], rot: 0.14, r: 0.05 },
  head: { size: [0.32, 0.16, 0.025], pos: [0, 1.04, 0.2], rot: 0.14, r: 0.01 },
  screen: { size: [0.24, 0.15, 0.012], pos: [0, 0.93, 0.305], rot: 0.14 },
  tray: { size: [0.36, 0.25, 0.012], pos: [0, 0.68, 0.305], rot: 0.14 },
  frame: { size: [0.36, 0.3, 0.34], pos: [0, 0.18, 0.02], rot: 0 },
}

function partMatrices(part) {
  const o = new THREE.Object3D()
  const base = new THREE.Object3D()
  return SEATS.map((s) => {
    base.position.set(...s.pos)
    base.updateMatrix()
    o.position.set(...part.pos)
    o.rotation.set(part.rot, 0, 0)
    o.updateMatrix()
    return new THREE.Matrix4().multiplyMatrices(base.matrix, o.matrix)
  })
}

const rbCache = new Map()
function roundedBox(part) {
  if (!rbCache.has(part)) rbCache.set(part, new RoundedBoxGeometry(...part.size, 3, part.r))
  return rbCache.get(part)
}

function InstancedPart({ part, material, colorFn, interactive, handlers }) {
  const ref = useRef()
  const mats = useMemo(() => partMatrices(part), [part])
  useEffect(() => {
    const m = ref.current
    mats.forEach((mx, i) => m.setMatrixAt(i, mx))
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [mats])
  useEffect(() => {
    if (!colorFn) return
    const m = ref.current
    const c = new THREE.Color()
    SEATS.forEach((s, i) => m.setColorAt(i, c.set(colorFn(s))))
    m.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, material, SEATS.length]} {...(interactive ? handlers : {})}>
      {part.r ? <primitive object={roundedBox(part)} attach="geometry" /> : <boxGeometry args={part.size} />}
    </instancedMesh>
  )
}

export default function Cabin({
  selectedId, compareId, hoverId, onSelect, onHover, interactive = true, showLabels = true, showMarker = true,
}) {
  const upholstery = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.82 }), [])
  const colorFn = (s) =>
    s.id === selectedId ? SEAT_COLORS.selected
      : s.id === compareId ? SEAT_COLORS.compare
      : s.id === hoverId ? SEAT_COLORS.hover
      : SEAT_COLORS[s.zone]

  const handlers = {
    onClick: (e) => {
      e.stopPropagation()
      const s = SEATS[e.instanceId]
      if (s) onSelect?.(s.id)
    },
    onPointerMove: (e) => {
      e.stopPropagation()
      const s = SEATS[e.instanceId]
      if (s && s.id !== hoverId) onHover?.(s.id)
      document.body.style.cursor = 'pointer'
    },
    onPointerOut: () => {
      onHover?.(null)
      document.body.style.cursor = ''
    },
  }

  const z0 = F.cabinStartZ
  const z1 = F.cabinEndZ
  const floorW = 2 * Math.sqrt(F.radius ** 2 - F.centerY ** 2) - 0.02

  return (
    <group name="cabin">
      {/* floor + aisle */}
      <mesh material={MAT.floor} position={[0, -0.005, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[floorW, z1 - z0]} />
      </mesh>
      <mesh material={MAT.aisle} position={[0, 0.001, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.52, z1 - z0 - 0.4]} />
      </mesh>

      <InstancedPart part={PARTS.frame} material={MAT.seatFrame} />
      <InstancedPart part={PARTS.cushion} material={upholstery} colorFn={colorFn} interactive={interactive} handlers={handlers} />
      <InstancedPart part={PARTS.back} material={upholstery} colorFn={colorFn} interactive={interactive} handlers={handlers} />
      <InstancedPart part={PARTS.head} material={MAT.headrest} />
      <InstancedPart part={PARTS.screen} material={MAT.screen} />
      <InstancedPart part={PARTS.tray} material={MAT.tray} />
      <Armrests />

      <Galleys />

      {showLabels && <RowLabels />}
      {showMarker && selectedId && <SeatMarker id={selectedId} color={SEAT_COLORS.selected} />}
      {showMarker && compareId && <SeatMarker id={compareId} color={SEAT_COLORS.compare} />}
    </group>
  )
}

function Armrests() {
  const ref = useRef()
  const list = useMemo(() => {
    const out = []
    for (let row = 1; row <= AIRCRAFT.rows; row++) {
      const z = rowZ(row)
      for (const xs of [[-1.71, -1.23, -0.75, -0.27], [0.27, 0.75, 1.23, 1.71]]) for (const x of xs) out.push([x, z])
    }
    return out
  }, [])
  useEffect(() => {
    const o = new THREE.Object3D()
    list.forEach(([x, z], i) => {
      o.position.set(x, 0.6, z + 0.02)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [list])
  return (
    <instancedMesh ref={ref} args={[undefined, MAT.seatFrame, list.length]}>
      <boxGeometry args={[0.05, 0.05, 0.44]} />
    </instancedMesh>
  )
}

function Galleys() {
  const frontZ = rowZ(1) - 1.15
  const rearZ = rowZ(AIRCRAFT.rows) + 0.95
  return (
    <group>
      {/* forward bulkhead + galley */}
      <mesh material={MAT.galley} position={[-1.05, 0.95, frontZ - 0.55]}>
        <boxGeometry args={[1.35, 1.9, 0.9]} />
      </mesh>
      <mesh material={MAT.galley} position={[1.05, 0.95, frontZ - 0.55]}>
        <boxGeometry args={[1.35, 1.9, 0.9]} />
      </mesh>
      <mesh material={MAT.interiorDouble} position={[-1.05, 1.0, frontZ + 0.02]}>
        <boxGeometry args={[1.4, 2.0, 0.06]} />
      </mesh>
      <mesh material={MAT.interiorDouble} position={[1.05, 1.0, frontZ + 0.02]}>
        <boxGeometry args={[1.4, 2.0, 0.06]} />
      </mesh>
      {/* rear lavatories + galley */}
      <mesh material={MAT.galley} position={[-1.1, 0.95, rearZ + 0.55]}>
        <boxGeometry args={[1.3, 1.9, 1.0]} />
      </mesh>
      <mesh material={MAT.galley} position={[1.1, 0.95, rearZ + 0.55]}>
        <boxGeometry args={[1.3, 1.9, 1.0]} />
      </mesh>
      {/* over-wing exit markers on the floor */}
      {AIRCRAFT.exitRows.map((r) => [-1, 1].map((s) => (
        <mesh key={`${r}${s}`} position={[s * 1.74, 0.006, rowZ(r) - 0.42]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.2, 0.3]} />
          <meshBasicMaterial color="#2fd38b" />
        </mesh>
      )))}
    </group>
  )
}

export function RowLabels() {
  const rows = []
  for (let r = 1; r <= AIRCRAFT.rows; r++) rows.push(r)
  return (
    <group>
      {rows.map((r) => (
        <Text key={r} font={FONT} fontSize={0.2} color="#c7cfdf" anchorX="center" anchorY="middle"
          position={[0, 0.01, rowZ(r)]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
          {String(r)}
        </Text>
      ))}
    </group>
  )
}

export function SeatMarker({ id, color }) {
  const seat = SEATS[SEAT_INDEX[id]]
  const ref = useRef()
  const root = useRef()
  useFrame(({ clock, camera }) => {
    if (!ref.current) return
    // Only meaningful from above; hide while the camera is down in the cabin.
    if (root.current) root.current.visible = camera.position.y > 6
    const t = clock.elapsedTime
    ref.current.position.y = 1.55 + Math.sin(t * 2.2) * 0.06
    ref.current.rotation.y = t * 0.8
  })
  if (!seat) return null
  return (
    <group ref={root} position={[seat.pos[0], 0, seat.pos[2]]}>
      <group ref={ref}>
        <mesh rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.16, 0.34, 24]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} />
        </mesh>
      </group>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3, 0.36, 40]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  )
}

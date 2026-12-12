import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF, Text } from '@react-three/drei'
import * as THREE from 'three'
import { AIRCRAFT, CABINS, CABIN_BY_ID, rowZ } from '../data/aircraft.js'
import { SEATS, SEAT_BY_ID } from '../data/seats.js'
import { premiumSeatGeometry, shellMaterial, trimMaterial, dividerMaterial, plasticMaterial, beltMaterial, buckleMaterial, stripeMaterial, coverMaterial } from './premiumSeats.js'
import { glbMaterialFactory, carpetMaterial } from './materials.js'
import { SEAT_COLORS, RowLabels, SeatMarker } from './Cabin.jsx'

export const MODEL_URL = '/models/velora.glb'
const F = AIRCRAFT.fuselage
const R = F.radius
const CY = F.centerY
const FONT = '/fonts/ZohoPuvi-Bold.otf'
const SKIN = new Set(['Paint', 'HullRim', 'WindowOuter', 'WindowSeals'])
const NO_SHADOW = new Set(['Pane', 'WindowOuter', 'Cove', 'ReadingLight', 'NavRed', 'NavGreen', 'NavWhite', 'CockpitGlass'])

// The Blender object a mesh came from: multi-material objects arrive as a
// group of primitives, single-material ones as the mesh itself.
function sourceName(mesh, root) {
  return mesh.parent && mesh.parent !== root && mesh.parent.type !== 'Scene' ? mesh.parent.name : mesh.name
}

function useVeloraParts() {
  const gltf = useGLTF(MODEL_URL, false)
  return useMemo(() => {
    const matFor = glbMaterialFactory()
    const root = gltf.scene
    const fixed = []
    const upper = []
    const seat = {}
    root.updateMatrixWorld(true)
    root.traverse((o) => {
      if (!o.isMesh) return
      const name = sourceName(o, root)
      const matName = (o.material?.name || '').replace(/\.\d+$/, '')
      const entry = { key: o.uuid, name, matName, geometry: o.geometry }
      if (name.startsWith('SeatPart_')) {
        const part = name.slice(9)
        ;(seat[part] ??= []).push({ ...entry, material: matFor(matName) })
      } else if (name.startsWith('Upper_Shades')) {
        // shades stay open: a window seat's preview must show its own window
      } else if (name.startsWith('Upper_')) {
        upper.push(entry)
      } else {
        fixed.push({ ...entry, material: matFor(matName) })
      }
    })
    // Upper-shell materials are cloned so they can fade without touching the rest.
    const fadeMats = new Map()
    for (const u of upper) {
      if (!fadeMats.has(u.matName)) {
        const base = matFor(u.matName)
        const m = base.clone()
        m.onBeforeCompile = base.onBeforeCompile
        m.userData.baseOpacity = base.opacity
        m.userData.baseTransparent = base.transparent
        m.transparent = true
        fadeMats.set(u.matName, m)
      }
      u.material = fadeMats.get(u.matName)
    }
    // Exterior skin (paint, hull rim, outer window glass and seals) vs the cabin
    // interior; the ceiling panels are tracked separately because the camera
    // descends straight through them on the way into a row.
    const all = [...fadeMats.entries()]
    const skinMats = all.filter(([k]) => SKIN.has(k)).map(([, m]) => m)
    const ceilMats = [...new Set(upper.filter((u) => /^Upper_(Ceiling|Cove)/.test(u.name)).map((u) => u.material))]
    return { fixed, upper, seat, fadeMats: all.map(([, m]) => m), skinMats, ceilMats }
  }, [gltf])
}

// The upper shell (crown, belts, lining, bins) only fades: opaque -> clear in
// about 700 ms, kept rendered until the fade completes, reversible without a
// flash. Its materials always sit in the transparent pass, so a fade never
// recompiles a shader.
export default function Velora({ shellRef, instant = false, seatProps, shadows = true }) {
  const parts = useVeloraParts()
  const shell = useRef()
  const outer = useRef([])
  const textRefs = useRef([])
  const { gl, scene, camera } = useThree()

  // Compile every material once up front so the first reveal or seat view doesn't hitch.
  useEffect(() => {
    gl.compile(scene, camera)
  }, [gl, scene, camera, parts])

  useFrame((_, rawDt) => {
    const sh = shellRef.current
    const dt = Math.min(rawDt, 0.1)
    if (instant) sh.value = sh.target
    else if (sh.follow) sh.value += (sh.target - sh.value) * (1 - Math.exp(-dt * 14))
    else {
      const step = dt / 0.7
      sh.value = sh.value < sh.target ? Math.min(sh.target, sh.value + step) : Math.max(sh.target, sh.value - step)
    }
    const opacity = 1 - THREE.MathUtils.smootherstep(sh.value, 0, 1)
    if (!shell.current) return
    shell.current.visible = opacity > 0.004
    // During seat entry/return the camera crosses the crown: the exterior skin stops
    // drawing colour (it still casts its shadow into the cabin) so the white roof
    // can never fill the frame, and the ceiling only appears once the camera is
    // below it.
    const entry = !!sh.entry
    const ceil = entry ? opacity * (1 - THREE.MathUtils.smoothstep(camera.position.y, 1.85, 2.1)) : opacity
    // Depth writes stay on for every solid layer: layers are drawn inside-out
    // (renderOrder below), so the fade is one continuous blend with no point
    // where the lining and bins suddenly show through the paint.
    for (const m of parts.fadeMats) {
      const o = parts.ceilMats.includes(m) ? ceil : opacity
      m.opacity = m.userData.baseOpacity * o
      m.depthWrite = !m.userData.baseTransparent
    }
    for (const m of parts.skinMats) {
      m.colorWrite = !entry
      if (entry) m.depthWrite = false
    }
    // the VELORA titles are part of the skin: they fade with it
    for (const t of textRefs.current) {
      if (!t) continue
      t.visible = !entry && opacity > 0.004
      t.fillOpacity = opacity
      if (t.material) t.material.transparent = true
    }
    for (const o of outer.current) if (o) o.visible = !sh.inside && !entry
  })

  return (
    <group name="velora">
      {parts.fixed.map((p) => (
        <mesh key={p.key} name={p.name} geometry={p.geometry} material={p.material}
          castShadow={shadows && !NO_SHADOW.has(p.matName)} receiveShadow={shadows} />
      ))}
      <group ref={shell} name="upper-shell">
        {parts.upper.map((p, i) => (
          <mesh key={p.key} name={p.name} geometry={p.geometry} material={p.material}
            ref={p.matName === 'WindowOuter' ? (el) => (outer.current[i] = el) : undefined}
            renderOrder={SKIN.has(p.matName) ? 3 : p.matName === 'HullInner' ? 2 : 1}
            castShadow={shadows && !NO_SHADOW.has(p.matName)} receiveShadow={shadows && p.matName !== 'Paint'} />
        ))}
        <Text renderOrder={4} ref={(el) => (textRefs.current[0] = el)} font={FONT} fontSize={0.95} letterSpacing={0.18} color="#16215c" anchorX="center" anchorY="middle"
          position={[(R + 0.075) * Math.cos(0.62), CY + (R + 0.075) * Math.sin(0.62), -4]} rotation={[0, Math.PI / 2, 0.62, 'ZYX']}>
          VELORA
        </Text>
        <Text renderOrder={4} ref={(el) => (textRefs.current[1] = el)} font={FONT} fontSize={0.95} letterSpacing={0.18} color="#16215c" anchorX="center" anchorY="middle"
          position={[-(R + 0.075) * Math.cos(0.62), CY + (R + 0.075) * Math.sin(0.62), -4]} rotation={[0, -Math.PI / 2, -0.62, 'ZYX']}>
          VELORA
        </Text>
      </group>
      {/* Bulkheads closing the cabin at the nose and tail joints, so the cutaway
          never shows the (outside-only) inside of the nose or tail cone. */}
      {[F.cabinStartZ + 0.02, F.cabinEndZ - 0.02].map((z) => (
        <mesh key={z} position={[0, CY, z]} receiveShadow={shadows}>
          <circleGeometry args={[R - 0.01, 64]} />
          <meshStandardMaterial color="#d9d4cb" roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <CabinInterior seat={parts.seat} shadows={shadows} shellRef={shellRef} {...seatProps} />
    </group>
  )
}

const TMP = new THREE.Object3D()
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0)
const UPHOLSTERY = { first: '#8a5a32', business: '#4b5466', economy: '#22336f' }
const seatMatrix = (s) => {
  TMP.position.set(...s.pos)
  TMP.updateMatrix()
  return TMP.matrix.clone()
}

// Seat lists per cabin and geometry variant (premium seats are handed: the
// window console / inner centre console sit on a specific side).
const BY = {
  economy: SEATS.filter((s) => s.cabin === 'economy'),
  firstL: SEATS.filter((s) => s.cabin === 'first' && s.side === 'left'),
  firstR: SEATS.filter((s) => s.cabin === 'first' && s.side === 'right'),
  bizInR: SEATS.filter((s) => s.cabin === 'business' && (s.letter === 'A' || s.letter === 'D')),
  bizInL: SEATS.filter((s) => s.cabin === 'business' && (s.letter === 'C' || s.letter === 'F')),
}

// One instanced mesh for one seat part over a list of seats; instance i is seats[i].
function SeatInstances({ geometry, material, seats, colorFn, handlers, interactive, shadows, register, register2 }) {
  const ref = useRef()
  const matrices = useMemo(() => seats.map(seatMatrix), [seats])
  useEffect(() => {
    const m = ref.current
    m.userData.seats = seats
    m.userData.index = Object.fromEntries(seats.map((s, i) => [s.id, i]))
    m.userData.matrices = matrices
    const sets = [register, register2].filter(Boolean)
    sets.forEach((r) => r.add(m))
    return () => sets.forEach((r) => r.delete(m))
  }, [register, register2, seats, matrices])
  useEffect(() => {
    const m = ref.current
    matrices.forEach((mx, i) => m.setMatrixAt(i, mx))
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [matrices])
  useEffect(() => {
    if (!colorFn) return
    const m = ref.current
    const c = new THREE.Color()
    seats.forEach((s, i) => m.setColorAt(i, c.set(colorFn(s))))
    m.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[geometry, material, seats.length]} castShadow={shadows} receiveShadow={shadows}
      {...(interactive ? handlers : {})} />
  )
}

// Seats for all three cabins, floor, dividers and markers.
function CabinInterior({ seat, shellRef, seatedId, selectedId, compareId, hoverId, onSelect, onHover, interactive = true, showLabels = true, showMarker = true, shadows }) {
  const blockMatrices = useMemo(() => {
    const out = []
    const eco = CABIN_BY_ID.economy
    for (let r = eco.rows[0]; r <= eco.rows[1]; r++) for (const x of [eco.x.B, eco.x.E]) {
      TMP.position.set(x, 0, rowZ(r))
      TMP.updateMatrix()
      out.push(TMP.matrix.clone())
    }
    return out
  }, [])
  const floor = useMemo(carpetMaterial, [])
  const premium = useMemo(premiumSeatGeometry, [])
  const upholstery = seat.Cushion?.[0]?.material
  const screenMat = seat.Screen?.[0]?.material

  // Seated look-around: the camera stays at the eye point, so the passenger's own
  // seatback, headrest and its fittings are hidden once inside (they'd fill the
  // frame when turning round). The cushion stays, so looking down shows the seat.
  const ownParts = useMemo(() => new Set(), [])
  const hidden = useRef(null)
  useFrame(({ camera }) => {
    // only once the camera is at the eye point: the seatback is then behind it, so it never visibly pops
    const st = seatedId ? SEAT_BY_ID[seatedId] : null
    const c = camera.position
    const atEye = st && shellRef?.current?.inside && Math.abs(c.x - st.pos[0]) < 0.3 && Math.abs(c.z - st.pos[2] - 0.08) < 0.3 && c.y < 1.4
    const want = atEye ? seatedId : null
    if (want === hidden.current) return
    for (const m of ownParts) {
      const { index, matrices } = m.userData
      const prev = index?.[hidden.current]
      const next = index?.[want]
      if (prev !== undefined) m.setMatrixAt(prev, matrices[prev])
      if (next !== undefined) m.setMatrixAt(next, ZERO)
      if (prev !== undefined || next !== undefined) m.instanceMatrix.needsUpdate = true
    }
    hidden.current = want
  })

  // 3D hover is fully imperative: it recolours the two seats involved directly on
  // the instanced meshes, sets the cursor on the canvas only and tells the hover
  // tooltip through a window event. Nothing outside the canvas re-renders, so the
  // page (and the glass layers over it) never repaints because of a hover.
  const hover = useRef({ id: null, timer: 0, canvas: null })
  const colorMeshes = useMemo(() => new Set(), [])
  // Seated, every seat shows its real upholstery (no map colours in the cabin view).
  const colorFn = (s) =>
    seatedId ? UPHOLSTERY[s.cabin]
      : s.id === selectedId ? SEAT_COLORS.selected
      : s.id === compareId ? SEAT_COLORS.compare
      : s.id === (hover.current.id ?? hoverId) ? SEAT_COLORS.hover
      : SEAT_COLORS[s.zone]
  const paintSeat = (id) => {
    const st = SEAT_BY_ID[id]
    if (!st) return
    const c = new THREE.Color(colorFn(st))
    for (const m of colorMeshes) {
      const i = m.userData.index?.[id]
      if (i === undefined) continue
      m.setColorAt(i, c)
      m.instanceColor.needsUpdate = true
    }
  }
  const setHover = (id) => {
    const h = hover.current
    if (id === h.id) return
    const prev = h.id
    h.id = id
    if (prev) paintSeat(prev)
    if (id) paintSeat(id)
    if (h.canvas) h.canvas.style.cursor = id ? 'pointer' : ''
    window.dispatchEvent(new CustomEvent('seatscope:hover', { detail: id }))
  }
  useEffect(() => () => {
    clearTimeout(hover.current.timer)
    if (hover.current.canvas) hover.current.canvas.style.cursor = ''
  }, [])
  const seatOf = (e) => e.object.userData.seats?.[e.instanceId]
  const handlers = {
    onClick: (e) => {
      e.stopPropagation()
      const s = seatOf(e)
      if (s) onSelect?.(s.id)
    },
    onPointerMove: (e) => {
      e.stopPropagation()
      const h = hover.current
      h.canvas = e.nativeEvent?.target ?? h.canvas
      clearTimeout(h.timer)
      const s = seatOf(e)
      if (s) setHover(s.id)
    },
    onPointerOut: () => {
      const h = hover.current
      clearTimeout(h.timer)
      h.timer = setTimeout(() => setHover(null), 120)
    },
  }
  const pick = { colorFn, handlers, interactive, shadows, register: colorMeshes }

  const z0 = F.cabinStartZ
  const z1 = F.cabinEndZ
  const floorW = 2 * Math.sqrt((R - 0.08) ** 2 - CY ** 2)

  return (
    <group name="cabin">
      <mesh material={floor} position={[0, -0.004, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadows}>
        <planeGeometry args={[floorW, z1 - z0]} />
      </mesh>
      <mesh position={[0, 0.002, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadows}>
        <planeGeometry args={[0.56, z1 - z0 - 0.6]} />
        <meshStandardMaterial color="#26282d" roughness={0.9} />
      </mesh>
      {/* floor-path light strips along both aisle edges */}
      {[-0.27, 0.27].map((x) => (
        <mesh key={x} position={[x, 0.004, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.035, z1 - z0 - 0.7]} />
          <meshBasicMaterial color="#e9edf4" />
        </mesh>
      ))}
      <ExitDoors shadows={shadows} />

      {/* Economy: sculpted seats (premiumSeats.js economySeat) + per-block armrests/pedestals */}
      {upholstery && (
        <group>
          <SeatInstances geometry={premium.eco.cushion} material={upholstery} seats={BY.economy} {...pick} />
          <SeatInstances geometry={premium.eco.back} material={upholstery} seats={BY.economy} {...pick} register2={ownParts} />
          <SeatInstances geometry={premium.eco.shell} material={plasticMaterial} seats={BY.economy} shadows={shadows} />
          <SeatInstances geometry={premium.eco.rear} material={plasticMaterial} seats={BY.economy} shadows={shadows} register={ownParts} />
          <SeatInstances geometry={premium.eco.screen} material={screenMat ?? trimMaterial} seats={BY.economy} shadows={false} register={ownParts} />
          <SeatInstances geometry={premium.eco.cover} material={coverMaterial} seats={BY.economy} shadows={false} register={ownParts} />
          <SeatInstances geometry={premium.eco.trim} material={beltMaterial} seats={BY.economy} shadows={false} />
          <SeatInstances geometry={premium.eco.buckle} material={buckleMaterial} seats={BY.economy} shadows={false} />
          <FixedInstances geometry={premium.ecoBlock.white} material={plasticMaterial} matrices={blockMatrices} shadows={shadows} />
          <FixedInstances geometry={premium.ecoBlock.navy} material={stripeMaterial} matrices={blockMatrices} shadows={false} />
        </group>
      )}

      {/* First suites and Business pairs */}
      {upholstery && ['firstL', 'firstR', 'bizInR', 'bizInL'].map((v) => {
        const g = premium[v]
        return (
          <group key={v}>
            <SeatInstances geometry={g.cushion} material={upholstery} seats={BY[v]} {...pick} />
            <SeatInstances geometry={g.back} material={upholstery} seats={BY[v]} {...pick} register2={ownParts} />
            <SeatInstances geometry={g.shell} material={shellMaterial} seats={BY[v]} shadows={shadows} />
            <SeatInstances geometry={g.rear} material={shellMaterial} seats={BY[v]} shadows={shadows} register={ownParts} />
            <SeatInstances geometry={g.screen} material={screenMat ?? trimMaterial} seats={BY[v]} shadows={false} register={ownParts} />
            <SeatInstances geometry={g.trim} material={trimMaterial} seats={BY[v]} shadows={false} />
          </group>
        )
      })}
      <CabinDividers shadows={shadows} />

      {AIRCRAFT.exitRows.map((r) => [-1, 1].map((s) => (
        <mesh key={`${r}${s}`} position={[s * 1.62, 0.006, rowZ(r) - 0.42]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.18, 0.28]} />
          <meshBasicMaterial color="#2fd38b" />
        </mesh>
      )))}
      {showLabels && <RowLabels />}
      {showLabels && <CabinLabels />}
      {showMarker && selectedId && <SeatMarker id={selectedId} color={SEAT_COLORS.selected} />}
      {showMarker && compareId && <SeatMarker id={compareId} color={SEAT_COLORS.compare} />}
    </group>
  )
}

function FixedInstances({ geometry, material, matrices, shadows }) {
  const ref = useRef()
  useEffect(() => {
    const m = ref.current
    matrices.forEach((mx, i) => m.setMatrixAt(i, mx))
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [matrices])
  return <instancedMesh ref={ref} args={[geometry, material, matrices.length]} castShadow={shadows} receiveShadow={shadows} />
}

// Over-wing exit doors (rows 13–14, both sides): a raised plug-door surround
// framed around the row's real window, with a red pull handle and grab bars.
const doorSurround = new THREE.MeshStandardMaterial({ color: '#f6f7f8', roughness: 0.3 })
const doorHandle = new THREE.MeshStandardMaterial({ color: '#c8242b', roughness: 0.35 })
const doorMetal = new THREE.MeshStandardMaterial({ color: '#b9bec6', roughness: 0.25, metalness: 0.8 })
function ExitDoors({ shadows }) {
  const W = 0.62, H = 1.12, wy = AIRCRAFT.window.centerY, ow = 0.36, oh = 0.48 // opening around the window
  const y0 = wy - 0.5
  const parts = [
    // [w(z), h(y), y, z] frame pieces around the window opening
    [W, wy - oh / 2 - y0, (y0 + wy - oh / 2) / 2, 0],
    [W, y0 + H - (wy + oh / 2), (wy + oh / 2 + y0 + H) / 2, 0],
    [(W - ow) / 2, oh, wy, -(ow / 2 + (W - ow) / 4)],
    [(W - ow) / 2, oh, wy, ow / 2 + (W - ow) / 4],
  ]
  return AIRCRAFT.exitRows.flatMap((r) => [-1, 1].map((side) => {
    const z = rowZ(r) - 0.12
    return (
      <group key={`${r}${side}`} position={[side * 1.76, 0, z]} rotation={[0, 0, side * 0.12]}>
        {parts.map(([w, h, y, dz], i) => (
          <mesh key={i} position={[0, y, dz]} material={doorSurround} castShadow={shadows} receiveShadow={shadows}>
            <boxGeometry args={[0.04, h, w]} />
          </mesh>
        ))}
        <mesh position={[-side * 0.03, wy - 0.36, 0]} material={doorHandle} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.014, 0.2, 4, 8]} />
        </mesh>
        {[-1, 1].map((k) => (
          <mesh key={k} position={[-side * 0.035, wy + 0.05, k * (W / 2 + 0.05)]} material={doorMetal}>
            <capsuleGeometry args={[0.011, 0.22, 4, 8]} />
          </mesh>
        ))}
      </group>
    )
  }))
}

// Half-height partitions between cabins (clear of the aisle, so the seat-view
// camera's aisle route is never blocked).
const DIVIDER_Z = CABINS.slice(0, -1).map((c, i) => {
  const next = CABINS[i + 1]
  return (rowZ(c.rows[1]) + rowZ(next.rows[0])) / 2 - (next.pitch - c.pitch) / 4
})
function CabinDividers({ shadows }) {
  return DIVIDER_Z.flatMap((z) => [-1, 1].map((s) => (
    <mesh key={`${z}${s}`} position={[s * 1.16, 0.62, z]} material={dividerMaterial} castShadow={shadows} receiveShadow={shadows}>
      <boxGeometry args={[1.18, 1.24, 0.05]} />
    </mesh>
  )))
}

// Cabin names on the aisle floor, read from the overhead map like the row numbers.
function CabinLabels() {
  return CABINS.map((c) => (
    // in the gap between cabins (clear of the row numbers); First sits ahead of row 1
    <Text key={c.id} font={FONT} fontSize={0.105} letterSpacing={0.1} color="#ffd9a8" anchorX="center" anchorY="middle"
      position={[0, 0.012, c.rows[0] === 1 ? rowZ(1) - 0.62 : (rowZ(c.rows[0] - 1) + rowZ(c.rows[0])) / 2]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
      {c.short.toUpperCase()}
    </Text>
  ))
}

useGLTF.preload(MODEL_URL, false)

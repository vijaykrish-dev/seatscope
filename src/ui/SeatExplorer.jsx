import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Icon from './Icons.jsx'
import Glass from './Glass.jsx'
import { SEAT_BY_ID, formatINR, previewCamera, validateSeats } from '../data/seats.js'
import { AIRCRAFT } from '../data/aircraft.js'
import { SEAT_COLORS } from '../three/Cabin.jsx'

export const SEAT_COUNT = Object.keys(SEAT_BY_ID).length
// Look-around pitch limits (radians, relative to the seat's default view); yaw is unlimited.
const clampPitch = (p) => Math.max(-1.05, Math.min(1.35, p))

// True once the seat camera has settled at the eye point (see CameraRig).
export function useLookReady() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const on = (e) => setReady(!!e.detail)
    window.addEventListener('seatscope:look-ready', on)
    return () => window.removeEventListener('seatscope:look-ready', on)
  }, [])
  return ready
}

// Shared seat-picking state for the booking cabin and the homepage demo:
// selection, comparison, eye-level preview and look-around. Both surfaces use
// the same 168-seat model, so behaviour is identical.
export function useSeatExplorer({ initialId = null, threeD = true, testHook = false } = {}) {
  const [selectedId, setSelectedId] = useState(initialId)
  const [compareId, setCompareId] = useState(null)
  const [comparing, setComparing] = useState(false)
  const [hoverId, setHoverId] = useState(null)
  const [previewId, setPreviewId] = useState(null)
  const lookRef = useRef({ yaw: 0, pitch: 0 })
  const zoomRef = useRef({ level: 1, focusZ: 0 })
  const [zoom, setZoomState] = useState(1)
  const setZoom = (z) => {
    const level = Math.max(1, Math.min(3, z))
    const s = SEAT_BY_ID[selectedId]
    zoomRef.current = { level, focusZ: s ? s.pos[2] : zoomRef.current.focusZ }
    setZoomState(level)
  }

  useEffect(() => {
    const s = SEAT_BY_ID[selectedId]
    if (s) zoomRef.current = { ...zoomRef.current, focusZ: s.pos[2] }
  }, [selectedId])

  const seatCam = useMemo(() => (previewId ? previewCamera(SEAT_BY_ID[previewId]) : null), [previewId])

  const select = useCallback((id) => {
    if (comparing && selectedId && id !== selectedId) {
      setCompareId(id)
      return
    }
    setSelectedId(id)
  }, [comparing, selectedId])

  const preview = useCallback((id) => {
    lookRef.current = { yaw: 0, pitch: 0 }
    window.dispatchEvent(new CustomEvent('seatscope:look-ready', { detail: false }))
    if (threeD) setPreviewId(id)
  }, [threeD])
  const backToMap = useCallback(() => setPreviewId(null), [])
  const startCompare = (second = null) => { setComparing(true); setCompareId(second) }
  const stopCompare = () => { setComparing(false); setCompareId(null) }
  const swap = () => { setSelectedId(compareId); setCompareId(selectedId) }

  // Esc leaves the preview (arrow keys are handled by the focused cabin view, see StageChrome).
  useEffect(() => {
    if (!previewId) return
    const on = (e) => {
      if (e.target.closest?.('input, select, textarea, [role=grid], [role=tablist]')) return
      if (e.key === 'Escape') { setPreviewId(null); e.preventDefault() }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [previewId])

  const api = {
    selectedId, setSelectedId, compareId, setCompareId, comparing, hoverId, setHoverId, previewId, setPreviewId,
    lookRef, seatCam, select, preview, backToMap, startCompare, stopCompare, swap, zoomRef, zoom, setZoom,
  }

  // Test hook used by the verification scripts (qa/verify.mjs).
  useEffect(() => {
    if (!testHook) return
    window.__seatscope = {
      select: (id) => setSelectedId(id),
      preview: (id) => { setSelectedId(id); lookRef.current = { yaw: 0, pitch: 0 }; setPreviewId(id) },
      back: () => setPreviewId(null),
      compare: (a, b) => { setSelectedId(a); setComparing(true); setCompareId(b) },
      look: (yaw, pitch = 0) => (lookRef.current = { yaw, pitch }),
      state: () => ({ selectedId, compareId, previewId, camMode: previewId ? 'seat' : 'overhead' }),
      validate: () => validateSeats(),
      camera: () => window.__ssCamera?.position.toArray(),
      expectedEye: (id) => previewCamera(SEAT_BY_ID[id]).eye,
    }
  })

  return api
}

// Stage chrome shared by the homepage demo and the booking cabin: a slim glass
// toolbar (title + 3D/2D toggle, or preview controls), zoom at the lower left,
// legend at the lower right and, while previewing, the illustrative label.
export function StageChrome({ ex, mode, mapView, setMapView, threeD, title = 'Choose a seat' }) {
  const drag = useRef(null)
  const pv = SEAT_BY_ID[ex.previewId]
  const previewing = mode === 'seat' && pv && !mapView
  const hv = SEAT_BY_ID[ex.hoverId]

  const toggle = (
    <div className="seg" role="tablist" aria-label="Seat view">
      <button role="tab" aria-selected={!mapView} disabled={!threeD} onClick={() => setMapView(false)}><Icon name="cube" size={15} /> 3D cabin</button>
      <button role="tab" aria-selected={mapView} onClick={() => { setMapView(true); ex.backToMap() }}><Icon name="map" size={15} /> 2D map</button>
    </div>
  )

  const ready = useLookReady()
  const onPointerDown = (e) => {
    if (!ex.lookRef.current.ready) return
    drag.current = { x: e.clientX, y: e.clientY, yaw: ex.lookRef.current.yaw, pitch: ex.lookRef.current.pitch }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e) => {
    if (!drag.current || !ex.lookRef.current.ready) return
    const l = ex.lookRef.current
    l.yaw = drag.current.yaw + (e.clientX - drag.current.x) / 300
    l.pitch = clampPitch(drag.current.pitch + (e.clientY - drag.current.y) / 300)
  }
  // Arrow keys look around only while the cabin view itself has focus, so page
  // scrolling and keyboard navigation elsewhere are untouched.
  const onKeyDown = (e) => {
    const l = ex.lookRef.current
    if (!l.ready) return
    const step = e.shiftKey ? 0.5 : 0.2
    if (e.key === 'ArrowLeft') l.yaw += step
    else if (e.key === 'ArrowRight') l.yaw -= step
    else if (e.key === 'ArrowUp') l.pitch = clampPitch(l.pitch + step / 2)
    else if (e.key === 'ArrowDown') l.pitch = clampPitch(l.pitch - step / 2)
    else return
    e.preventDefault()
  }
  const lookEl = useRef(null)
  // When the camera settles, hand focus to the cabin view if the button that
  // opened it has gone (so arrow keys work straight away for keyboard users).
  useEffect(() => {
    if (!ready || !previewing) return
    const a = document.activeElement
    if (!a || a === document.body || !document.contains(a)) lookEl.current?.focus({ preventScroll: true })
  }, [ready, previewing])
  const resetView = () => {
    const l = ex.lookRef.current
    l.yaw = 0
    l.pitch = 0
  }

  // Returning from the preview: keep keyboard focus on a stage control instead of
  // letting it fall back to the page.
  const wasPreviewing = useRef(false)
  useEffect(() => {
    if (wasPreviewing.current && !previewing) {
      const a = document.activeElement
      if (!a || a === document.body || !document.contains(a) || a.closest('.stage-toolbar')) {
        requestAnimationFrame(() => document.querySelector('.stage-toolbar .seg [aria-selected=true], .stage-toolbar button')?.focus({ preventScroll: true }))
      }
    }
    wasPreviewing.current = previewing
  }, [previewing])

  return (
    <>
      {previewing && (
        <div ref={lookEl} className={`look-layer pe ${ready ? 'ready' : ''}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove}
          onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)} onKeyDown={onKeyDown}
          tabIndex={0} role="application" aria-roledescription="360° cabin view"
          aria-label={`View from seat ${pv.id}. Use arrow keys to look around, Escape to return to the seat map.`} />
      )}
      <div className="stage-toolbar pe">
        <Glass radius={12} className="tb-glass">
          {previewing ? (
            <div className="tb tb-preview">
              <button className="btn btn-quiet btn-sm" onClick={ex.backToMap}><Icon name="left" size={15} /> Back to seat map</button>
              <span className="tb-title">View from {pv.id}</span>
              <button className="btn btn-quiet btn-sm" onClick={resetView} disabled={!ready}>Reset view</button>
            </div>
          ) : (
            <div className="tb">
              <div className="tb-left">
                <span className="tb-title">{ex.comparing ? (ex.compareId ? 'Compare seats' : 'Pick a second seat') : title}</span>
                <span className="tb-sub">{SEAT_COUNT} seats · {AIRCRAFT.rows} rows · First, Business, Economy</span>
              </div>
              {toggle}
            </div>
          )}
        </Glass>
      </div>

      {previewing ? (
        <>
          <span className="illus-label">Illustrative preview</span>
          <span className={`look-hint ${ready ? 'show' : ''}`} role="status">
            {ready ? <><Icon name="drag" size={14} /> Drag or use arrow keys to look around</> : 'Moving to your seat…'}
          </span>
        </>
      ) : !mapView && (
        <>
          <HoverTip fallback={hv} />
          <div className="zoom-ctrls pe" role="group" aria-label="Zoom">
            <Glass radius={10} width="auto" className="zoom-glass">
              <div className="zoom-row">
                <button onClick={() => ex.setZoom(ex.zoom + 0.75)} disabled={ex.zoom >= 3} aria-label="Zoom in to the selected rows">+</button>
                <button onClick={() => ex.setZoom(ex.zoom - 0.75)} disabled={ex.zoom <= 1} aria-label="Zoom out">−</button>
                <button onClick={() => ex.setZoom(1)} disabled={ex.zoom === 1} className="fit">Fit</button>
              </div>
            </Glass>
          </div>
          <div className="legend-wrap pe"><Glass radius={10} width="auto" className="legend-glass"><Legend /></Glass></div>
        </>
      )}
    </>
  )
}

// Listens for 3D hover events itself, so hovering re-renders only this tooltip.
function HoverTip({ fallback }) {
  const [id, setId] = useState(null)
  useEffect(() => {
    const on = (e) => setId(e.detail)
    window.addEventListener('seatscope:hover', on)
    return () => window.removeEventListener('seatscope:hover', on)
  }, [])
  const s = SEAT_BY_ID[id] ?? fallback
  return (
    <div className={`hover-tip ${s ? 'show' : ''}`} role="status" aria-live="polite">
      {s && <><strong>{s.id}</strong> {s.cabin === 'economy' ? s.position : s.cabin} · <span className="mono">{s.fee ? formatINR(s.fee) : 'included'}</span></>}
    </div>
  )
}

export function Legend({ inline }) {
  const items = [
    ['First', SEAT_COLORS.first],
    ['Business', SEAT_COLORS.business],
    ['Extra legroom', SEAT_COLORS.exit],
    ['Economy', SEAT_COLORS.standard],
    ['Selected (your pick)', SEAT_COLORS.selected],
    ['Comparing', SEAT_COLORS.compare],
  ]
  return (
    <ul className={`legend ${inline ? 'inline' : ''}`} aria-label="Legend">
      {items.map(([k, c]) => (
        <li key={k}><span className="swatch" style={{ background: c }} />{k}</li>
      ))}
    </ul>
  )
}

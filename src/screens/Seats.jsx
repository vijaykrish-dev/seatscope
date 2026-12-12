import { useMemo, useState } from 'react'
import Stage, { GLBoundary, webglAvailable } from '../three/Stage.jsx'
import SeatMap2D from '../ui/SeatMap2D.jsx'
import SeatPanel from '../ui/SeatPanel.jsx'
import Icon from '../ui/Icons.jsx'
import { FlightContext } from '../ui/Common.jsx'
import { useSeatExplorer, StageChrome, Legend } from '../ui/SeatExplorer.jsx'
import Glass from '../ui/Glass.jsx'
import { useBooking, useReducedMotion } from '../state.js'

export default function Seats() {
  const { booking, dispatch, go } = useBooking()
  const reduced = useReducedMotion()
  const glOK = useMemo(webglAvailable, [])
  const [glFailed, setGlFailed] = useState(false)
  const threeD = glOK && !glFailed
  const [view, setView] = useState(threeD ? '3d' : '2d')
  const ex = useSeatExplorer({ initialId: booking.seatId ?? booking.preferredSeatId ?? null, threeD, testHook: true })

  const camMode = ex.previewId && view === '3d' ? 'seat' : 'overhead'

  const preview = (id) => {
    if (!threeD) return
    setView('3d')
    ex.preview(id)
  }

  const confirm = () => {
    if (!ex.selectedId) return
    dispatch({ type: 'seat', seatId: ex.selectedId })
    go('traveler')
  }

  return (
    <div className="seats-screen">
      <FlightContext />

      <div className="seats-body">
        <section className="seats-main" aria-label={view === '3d' ? '3D cabin view' : '2D seat map'}>
          {view === '3d' && threeD ? (
            <div className="stage-wrap" onWheel={(e) => { if (camMode === 'overhead') ex.setZoom(ex.zoom - Math.sign(e.deltaY) * 0.25) }}>
              <GLBoundary onFail={() => { setGlFailed(true); setView('2d') }} fallback={null}>
                <Stage
                  mode={camMode}
                  seatCam={ex.seatCam}
                  lookRef={ex.lookRef}
                  zoomRef={ex.zoomRef}
                  reduced={reduced}
                  seatProps={{ seatedId: ex.previewId, selectedId: ex.selectedId, compareId: ex.compareId, hoverId: ex.hoverId, onSelect: ex.select, onHover: ex.setHoverId }}
                />
              </GLBoundary>
              <StageChrome ex={ex} mode={camMode} mapView={false} setMapView={(m) => { setView(m ? '2d' : '3d'); if (m) ex.backToMap() }} threeD={threeD} />
              {booking.preferredSeatId && !booking.seatId && camMode === 'overhead' && ex.selectedId === booking.preferredSeatId && (
                <p className="pref-note">Seat {booking.preferredSeatId} carried over from your seat preview. Pick any other seat to change it.</p>
              )}
            </div>
          ) : (
            <div className="map-wrap">
              <StageChrome ex={ex} mode="overhead" mapView setMapView={(m) => setView(m ? '2d' : '3d')} threeD={threeD} />
              {!threeD && (
                <p className="notice"><Icon name="info" size={16} /> 3D preview isn't available on this device, so you're seeing the full 2D seat map. Every seat is still selectable.</p>
              )}
              <SeatMap2D selectedId={ex.selectedId} compareId={ex.compareId} onSelect={ex.select} onHover={ex.setHoverId} />
              <Legend inline />
            </div>
          )}
        </section>

        <div className="seats-side"><Glass variant="panel" radius={12} height="100%" className="panel-glass">
        <SeatPanel
          selectedId={ex.selectedId}
          compareId={ex.compareId}
          comparing={ex.comparing}
          previewId={camMode === 'seat' ? ex.previewId : null}
          fareId={booking.fareId}
          searchCabin={booking.search.cabin}
          threeD={threeD}
          onSelect={(id) => { ex.setSelectedId(id); if (ex.previewId) preview(id) }}
          onPreview={preview}
          onBackToMap={ex.backToMap}
          onResetView={() => Object.assign(ex.lookRef.current, { yaw: 0, pitch: 0 })}
          onStartCompare={() => ex.startCompare()}
          onStopCompare={ex.stopCompare}
          onSwap={ex.swap}
          onConfirm={confirm}
        />
        </Glass></div>
      </div>
    </div>
  )
}

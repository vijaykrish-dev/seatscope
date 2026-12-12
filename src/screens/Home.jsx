import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Lenis from 'lenis'
import Stage, { GLBoundary, webglAvailable } from '../three/Stage.jsx'
import Icon from '../ui/Icons.jsx'
import SeatPanel from '../ui/SeatPanel.jsx'
import SeatMap2D from '../ui/SeatMap2D.jsx'
import { useSeatExplorer, StageChrome, Legend } from '../ui/SeatExplorer.jsx'
import Glass from '../ui/Glass.jsx'
import CabinGuide from '../ui/CabinGuide.jsx'
import { useBooking, useReducedMotion } from '../state.js'
import { AIRPORTS } from '../data/flights.js'
import { SEAT_BY_ID, WING_VIEW_LABEL, formatINR } from '../data/seats.js'
import { AIRCRAFT, CABINS, CABIN_BY_ID } from '../data/aircraft.js'

const SECTIONS = ['search', 'reveal', 'try', 'compare']

const WING_ROWS = (() => {
  const rows = Object.values(SEAT_BY_ID).filter((s) => s.letter === 'A' && s.wing !== 'ahead' && s.wing !== 'behind').map((s) => s.row)
  return `${Math.min(...rows)}–${Math.max(...rows)}`
})()

function useNarrow() {
  const q = '(max-width: 900px)'
  const [n, setN] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setN(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return n
}

export default function Home() {
  const { booking, dispatch, go } = useBooking()
  const reduced = useReducedMotion()
  const narrow = useNarrow()
  const glOK = useMemo(webglAvailable, [])
  const [glFailed, setGlFailed] = useState(false)
  const threeD = glOK && !glFailed
  const refs = useRef({})
  const progressRef = useRef(0)
  const insetRef = useRef({ right: 0, bottom: 0 })
  const sheetRef = useRef(null)
  const revealCardRef = useRef(null)
  const homeRef = useRef(null)
  const [active, setActive] = useState('search')
  const [camPhase, setCamPhase] = useState('hero')
  const phaseRef = useRef('hero')
  useEffect(() => {
    phaseRef.current = camPhase
    window.dispatchEvent(new Event('scroll')) // recompute progress in the new phase's units
  }, [camPhase])
  const [scrolled, setScrolled] = useState(false)
  const [slot, setSlot] = useState(null)
  useEffect(() => setSlot(document.getElementById('header-slot')), [])
  const [mapView, setMapView] = useState(!threeD)
  const ex = useSeatExplorer({ initialId: booking.preferredSeatId ?? null, threeD, testHook: true })

  // Which section is in view, and how far through the scroll-driven ones we are.
  useEffect(() => {
    const on = () => {
      const vh = window.innerHeight
      const y = window.scrollY
      const mid = y + vh * 0.5
      let cur = 'search'
      for (const id of SECTIONS) {
        const el = refs.current[id]
        if (el && el.offsetTop <= mid) cur = id
      }
      const r = refs.current.reveal
      // One continuous camera timeline from the top of the page to the end of
      // the reveal: the first 30% orbits the aircraft, the rest rises overhead
      // and fades the roof. No jumps at section boundaries.
      const end = Math.max(1, r.offsetTop + r.offsetHeight - vh)
      const u = Math.min(1, Math.max(0, y / end))
      let phase = cur === 'try' || cur === 'compare' ? 'demo' : u < 0.3 ? 'hero' : 'reveal'
      // Until React re-renders with the new phase, keep progress in the units of
      // the phase the camera is still in (otherwise one frame aims at the wrong pose).
      const rendered = phaseRef.current
      if (phase === 'hero') progressRef.current = rendered === 'reveal' ? 0 : u / 0.3
      else if (phase === 'reveal') progressRef.current = rendered === 'hero' ? 1 : (u - 0.3) / 0.7
      else progressRef.current = rendered === 'hero' ? 1 : 1
      setCamPhase(phase)
      // Reveal progress for the overlay UI (cabin guide, end prompt); camera untouched.
      homeRef.current?.style.setProperty('--rp', String(phase === 'reveal' ? progressRef.current : phase === 'demo' ? 1 : 0))
      const card = revealCardRef.current
      if (card) {
        // leave before the cabin opens under it (the camera recentres from 0.7)
        const out = phase === 'reveal' ? Math.min(1, Math.max(0, (progressRef.current - 0.6) / 0.16)) : phase === 'demo' ? 1 : 0
        card.style.opacity = String(1 - out)
        card.style.transform = `translateY(${-24 * out}px)`
      }
      setActive(cur)
      setScrolled(y > 420)
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => {
      window.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
    }
  }, [])

  const lenisRef = useRef(null)
  useEffect(() => {
    if (reduced) return
    const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, smoothWheel: true })
    lenisRef.current = lenis
    let raf = requestAnimationFrame(function loop(t) {
      lenis.raf(t)
      raf = requestAnimationFrame(loop)
    })
    return () => {
      cancelAnimationFrame(raf)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [reduced])

  useEffect(() => {
    document.body.classList.toggle('hero-scrolled', scrolled)
    return () => document.body.classList.remove('hero-scrolled')
  }, [scrolled])

  // Leaving the demo sections ends any preview; entering Compare sets up a pair.
  const { backToMap, startCompare, stopCompare, setSelectedId } = ex
  useEffect(() => {
    if (active !== 'try' && active !== 'compare') backToMap()
    if (active === 'compare' && !ex.comparing) {
      if (!ex.selectedId) setSelectedId('14A')
      startCompare(ex.compareId ?? (ex.selectedId === '25C' ? '6F' : '25C'))
    }
    if (active === 'try' && ex.comparing) stopCompare()
  }, [active]) // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the cabin centred beside the seat panel (desktop) or above the sheet (narrow).
  const demo = active === 'try' || active === 'compare'
  useEffect(() => {
    const update = () => {
      if (camPhase === 'reveal') insetRef.current = narrow ? { bottom: Math.round(window.innerHeight * 0.32), bottomEnd: Math.round(window.innerHeight * 0.46) } : { left: 460, rightEnd: 412 }
      else if (!demo) insetRef.current = { right: 0, bottom: 0 }
      else if (narrow) insetRef.current = { right: 0, bottom: sheetRef.current?.offsetHeight ?? 0 }
      else insetRef.current = { right: 412, bottom: 0 }
    }
    update()
    const ro = new ResizeObserver(update)
    if (sheetRef.current) ro.observe(sheetRef.current)
    return () => ro.disconnect()
  }, [active, camPhase, demo, narrow, ex.selectedId, ex.comparing, ex.compareId])

  const mode = camPhase === 'hero' ? 'hero' : camPhase === 'reveal' ? 'reveal' : ex.previewId ? 'seat' : 'overhead'

  const scrollTo = (id) => {
    const el = refs.current[id]
    if (!el) return
    if (lenisRef.current) lenisRef.current.scrollTo(el, { duration: 1.4 })
    else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
  }
  const carrySeat = (seat) => {
    dispatch({ type: 'prefer', seatId: seat.id })
    dispatch({ type: 'search', search: booking.search })
    go('results')
  }
  const preview = (id) => {
    setMapView(false)
    ex.preview(id)
  }
  const seatPanel = (
    <SeatPanel
      selectedId={ex.selectedId}
      compareId={ex.compareId}
      comparing={ex.comparing}
      previewId={mode === 'seat' ? ex.previewId : null}
      fareId={null}
      threeD={threeD}
      searchCabin={booking.search.cabin}
      onSelect={(id) => { ex.setSelectedId(id); if (ex.previewId) ex.preview(id) }}
      onPreview={preview}
      onBackToMap={ex.backToMap}
      onResetView={() => Object.assign(ex.lookRef.current, { yaw: 0, pitch: 0 })}
      onStartCompare={() => scrollTo('compare')}
      onStopCompare={() => scrollTo('try')}
      onSwap={ex.swap}
      onConfirm={() => carrySeat(SEAT_BY_ID[ex.selectedId])}
      confirmLabel={(seat) => <>Find flights with {seat.id}</>}
    />
  )

  return (
    <div ref={homeRef} className={`home phase-${camPhase} sec-${active} ${narrow ? 'narrow' : ''} ${mode === 'seat' ? 'previewing' : ''}`}>
      <div className="hero-stage">
        {threeD ? (
          <GLBoundary fallback={<div className="hero-fallback" />} onFail={() => { setGlFailed(true); setMapView(true) }}>
            <Stage
              mode={mode}
              progressRef={progressRef}
              insetRef={insetRef}
              reduced={reduced}
              seatCam={ex.seatCam}
              lookRef={ex.lookRef}
              zoomRef={ex.zoomRef}
              seatProps={{ seatedId: ex.previewId, selectedId: ex.selectedId, compareId: ex.compareId, hoverId: ex.hoverId, onSelect: ex.select, onHover: ex.setHoverId }}
            />
          </GLBoundary>
        ) : (
          <div className="hero-fallback" />
        )}
        <div className="hero-shade" aria-hidden="true" />
      </div>

      {!scrolled && slot && createPortal(<button className="nav-explore" onClick={() => scrollTo('reveal')}>Explore cabin</button>, slot)}
      {scrolled && slot && createPortal(<MiniSearch onEdit={() => { scrollTo('search'); setTimeout(() => document.getElementById('from')?.focus(), 500) }} />, slot)}

      {/* 1 — Search flights */}
      <section id="search" ref={(el) => (refs.current.search = el)} className="hsec hero" aria-labelledby="h-search">
        <div className="hero-copy">
          <h1 id="h-search">See your seat<br />before you book.</h1>
          <p className="lede">Explore the cabin and preview any seat before you choose.</p>
        </div>
        <SearchCard />
        <button className="explore-cta pe" onClick={() => scrollTo('reveal')}>Explore the 3D cabin <Icon name="down" size={18} /></button>
      </section>

      {/* 2 — Aircraft reveal (scroll-driven: the camera rises and the upper shell lifts) */}
      <section id="reveal" ref={(el) => (refs.current.reveal = el)} className="hsec reveal" aria-labelledby="h-reveal">
        <div className="reveal-caption pe" ref={revealCardRef}>
          <Glass radius={12}>
            <div className="rc">
              <h2 id="h-reveal">Inside the {AIRCRAFT.name}</h2>
              <p>Scroll to reveal the cabin</p>
              <p className="rc-meta">{Object.keys(SEAT_BY_ID).length} seats · {AIRCRAFT.rows} rows</p>
            </div>
          </Glass>
          <CabinGuide />
        </div>
        <button className="reveal-next pe" onClick={() => scrollTo('try')} tabIndex={camPhase === 'reveal' ? 0 : -1} aria-hidden={camPhase !== 'reveal'}>
          Choose a seat <Icon name="down" size={16} />
        </button>
      </section>

      {/* Try any seat / compare: the workspace below is shared by both sections */}
      <section id="try" ref={(el) => (refs.current.try = el)} className="hsec demo" aria-labelledby="h-try">
        <h2 id="h-try" className="sr-only">Choose a seat</h2>
      </section>
      <section id="compare" ref={(el) => (refs.current.compare = el)} className="hsec demo" aria-labelledby="h-compare">
        <h2 id="h-compare" className="sr-only">Compare seats</h2>
      </section>

      {/* Demo UI shared by sections 3 and 4, laid over the same 168-seat cabin */}
      {demo && (
        <div className="demo-layer">
          <div className="demo-overlay">
            <StageChrome ex={ex} mode={mode} mapView={mapView} setMapView={setMapView} threeD={threeD} />
            {mapView && (
              <div className="map-card pe">
                <SeatMap2D selectedId={ex.selectedId} compareId={ex.compareId} onSelect={ex.select} onHover={ex.setHoverId} label="Seat map" />
                <Legend inline />
              </div>
            )}
          </div>
          <div className="demo-panel pe" ref={sheetRef}><Glass variant="panel" radius={12} height="100%" className="panel-glass">{seatPanel}</Glass></div>
          <p className="demo-disclaimer">Velora Air, fares and payments are fictional · sample fares</p>
        </div>
      )}
    </div>
  )
}

// Trip summary that lives in the slim navy header once the search form scrolls away.
function MiniSearch({ onEdit }) {
  const { booking, dispatch, go } = useBooking()
  const s = booking.search
  const pref = booking.preferredSeatId
  const fmt = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  return (
    <div className="trip-sum" role="search" aria-label="Your trip">
      <span className="ts-route">{s.from} <Icon name={s.trip === 'round' ? 'swap' : 'right'} size={14} /> {s.to}</span>
      <span className="ts-meta">{fmt(s.date)}{s.trip === 'round' && s.returnDate ? ` – ${fmt(s.returnDate)}` : ''} · 1 adult · {CABIN_BY_ID[s.cabin ?? 'economy'].short}{pref ? ` · seat ${pref}${SEAT_BY_ID[pref] && SEAT_BY_ID[pref].cabin !== (s.cabin ?? 'economy') ? ` (${CABIN_BY_ID[SEAT_BY_ID[pref].cabin].short})` : ''}` : ''}</span>
      <span className="ts-actions">
        <button className="btn btn-ghost-dark btn-sm" onClick={onEdit}>Edit trip</button>
        <button className="btn btn-primary btn-sm" onClick={() => { if (s.from !== s.to) { dispatch({ type: 'search', search: s }); go('results') } else onEdit() }}>
          <Icon name="search" size={15} /> Search
        </button>
      </span>
    </div>
  )
}

function SearchCard() {
  const { booking, dispatch, go } = useBooking()
  const [s, setLocal] = useState(booking.search)
  const setS = (v) => { setLocal(v); dispatch({ type: 'searchDraft', search: v }) }
  const [err, setErr] = useState('')
  const min = new Date().toISOString().slice(0, 10)
  const pref = SEAT_BY_ID[booking.preferredSeatId]
  const trip = s.trip ?? 'one'

  const submit = (e) => {
    e.preventDefault()
    if (s.from === s.to) return setErr('Choose two different airports.')
    if (!s.date || s.date < min) return setErr('Choose today or a later date.')
    if (trip === 'round' && (!s.returnDate || s.returnDate < s.date)) return setErr('Choose a return date on or after departure.')
    dispatch({ type: 'search', search: s })
    go('results')
  }

  return (
    <Glass variant="panel" radius={12} className="search-glass pe">
    <form className="search-card" onSubmit={submit} aria-label="Search flights">
      <div className="trip-type" role="radiogroup" aria-label="Trip type">
        {[['one', 'One way'], ['round', 'Round trip']].map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={trip === v} className={trip === v ? 'on' : ''}
            onClick={() => setS({ ...s, trip: v, returnDate: v === 'round' ? s.returnDate || plusDays(s.date, 5) : s.returnDate })}>{l}</button>
        ))}
      </div>
      <div className="od">
        <div className="field">
          <label htmlFor="from">From</label>
          <select id="from" className="input" value={s.from} onChange={(e) => setS({ ...s, from: e.target.value })}>
            {AIRPORTS.map((a) => <option key={a.code} value={a.code}>{a.city} ({a.code})</option>)}
          </select>
        </div>
        <button type="button" className="swap" aria-label="Swap origin and destination" onClick={() => setS({ ...s, from: s.to, to: s.from })}>
          <Icon name="swap" />
        </button>
        <div className="field">
          <label htmlFor="to">To</label>
          <select id="to" className="input" value={s.to} onChange={(e) => setS({ ...s, to: e.target.value })}>
            {AIRPORTS.map((a) => <option key={a.code} value={a.code}>{a.city} ({a.code})</option>)}
          </select>
        </div>
      </div>
      <div className={`row2 ${trip === 'round' ? 'three' : ''}`}>
        <DateField id="date" label="Departure" min={min} value={s.date} onChange={(v) => setS({ ...s, date: v, returnDate: s.returnDate && s.returnDate < v ? v : s.returnDate })} />
        {trip === 'round' && <DateField id="ret" label="Return" min={s.date} value={s.returnDate} onChange={(v) => setS({ ...s, returnDate: v })} />}
        <div className="field">
          <label htmlFor="pax">Travelers &amp; class</label>
          <select id="pax" className="input" value={s.cabin ?? 'economy'} onChange={(e) => setS({ ...s, cabin: e.target.value })}>
            {CABINS.map((c) => <option key={c.id} value={c.id}>1 adult · {c.short}</option>)}
          </select>
        </div>
      </div>
      {pref && (
        <p className="pref-chip"><Icon name="seat" size={15} /> Preferred seat <strong>{pref.id}</strong> · {CABIN_BY_ID[pref.cabin].short} {pref.position} · {pref.position === 'window' ? WING_VIEW_LABEL[pref.wing].toLowerCase() : `row ${pref.row}`}</p>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn btn-primary btn-block btn-lg" type="submit">Search flights</button>
    </form>
    </Glass>
  )
}

function plusDays(iso, n) {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

// Native date input (keyboard + picker) with a readable "24 Dec 2026" display.
function DateField({ id, label, value, min, onChange }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="date-field">
        <input id={id} type="date" className="input date-native" min={min} value={value || ''} onChange={(e) => onChange(e.target.value)}
          onClick={(e) => e.currentTarget.showPicker?.()} />
        <span className="date-display" aria-hidden="true">{value ? new Date(value + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Select date'}</span>
      </div>
    </div>
  )
}

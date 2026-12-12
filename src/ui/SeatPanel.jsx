import Icon from './Icons.jsx'
import CabinGuide from './CabinGuide.jsx'
import { SEAT_BY_ID, ZONES, WING_VIEW_LABEL, formatINR, cabinFareDiff } from '../data/seats.js'
import { CABIN_BY_ID, rowLetters } from '../data/aircraft.js'

function cap(s) {
  return s[0].toUpperCase() + s.slice(1)
}

const exitText = (seat) => {
  const { rows, metres } = seat.exit
  return rows === 0 ? 'Exit row' : `${rows} row${rows > 1 ? 's' : ''} · ${metres.toFixed(1)} m`
}

const viewText = (seat) => (seat.position === 'window' ? WING_VIEW_LABEL[seat.wing] : seat.position === 'middle' ? 'No window · between seats' : 'No window · aisle access')
const accessText = (seat) =>
  seat.cabin === 'first' ? 'Window + direct aisle' : seat.position === 'window' ? 'Window' : seat.position === 'aisle' ? 'Aisle' : 'Between seats'
export const seatFee = (seat, fareId) => (fareId === 'flex' ? Math.round(seat.fee / 2) : seat.fee)
const feeText = (seat, fareId) => (seat.fee ? formatINR(seatFee(seat, fareId)) : 'Included')
const cabinOf = (seat) => CABIN_BY_ID[seat.cabin]
// Class fare difference vs the cabin searched (kept separate from the seat fee).
export const fareDiffText = (seat, searchCabin) => {
  const d = cabinFareDiff(seat, searchCabin)
  return d === 0 ? 'None' : d > 0 ? `+${formatINR(d)}` : `−${formatINR(-d)}`
}

// Shared fact list (also used by the booking review).
export function seatFacts(seat, fareId, searchCabin) {
  return [
    ['Cabin class', `${cabinOf(seat).label} · ${cabinOf(seat).layout}`],
    ['Seat type', cabinOf(seat).id === 'first' ? 'Private suite' : cap(seat.position)],
    ['Seat fee', feeText(seat, fareId) + (fareId === 'flex' && seat.fee ? ' (Flex −50%)' : '')],
    ['Fare difference', fareDiffText(seat, searchCabin)],
    ['Seat pitch', `${seat.legroomCm} cm`],
    ['Window view', viewText(seat)],
    ['Window alignment', seat.windowFit],
    ['Nearest exit', exitText(seat)],
    ['Recline', seat.recline],
  ]
}

// Rows of the comparison table, the differences people choose between first.
const COMPARE_ROWS = [
  ['Cabin class', (s) => cabinOf(s).label],
  ['Seat type', (s) => (s.cabin === 'first' ? 'Private suite' : cap(s.position))],
  ['Window / aisle', accessText],
  ['View', viewText],
  ['Seat pitch', (s) => `${s.legroomCm} cm`],
  ['Seat width', (s) => `${s.widthCm} cm`],
  ['Window alignment', (s) => s.windowFit],
  ['Recline', (s) => s.recline],
  ['Nearest exit', exitText],
]

export default function SeatPanel({
  selectedId, compareId, comparing, previewId, fareId, onPreview, onBackToMap, onResetView, onStartCompare, onStopCompare,
  onSwap, onConfirm, onSelect, threeD, confirmLabel, searchCabin = 'economy',
}) {
  const seat = SEAT_BY_ID[selectedId]
  const other = SEAT_BY_ID[compareId]
  // Button shows what choosing this seat adds: class fare difference and/or seat fee.
  const adds = (s) => {
    const d = cabinFareDiff(s, searchCabin)
    const f = seatFee(s, fareId)
    const parts = [d ? `${d > 0 ? '+' : '−'}${formatINR(Math.abs(d))} fare` : null, f ? formatINR(f) : null].filter(Boolean)
    return parts.length ? parts.join(' + ') : 'included'
  }
  const book = (s) => (confirmLabel ? confirmLabel(s) : <>Confirm seat {s.id} · {adds(s)}</>)

  if (!seat) {
    return (
      <aside className="sp" aria-label="Seat details">
        <p className="sp-prompt"><Icon name="seat" size={20} /> Choose any seat to see its view and fee.</p>
        <p className="sp-kicker">Three cabins · tap one to start</p>
        <CabinGuide variant="panel" onPick={onSelect} searchCabin={searchCabin} />
        <p className="sp-hint">Or pick any of the {Object.keys(SEAT_BY_ID).length} seats on the cabin or the 2D map. Fees and views come from the seat you choose.</p>
      </aside>
    )
  }

  if (comparing) {
    return (
      <aside className="sp" aria-label="Compare seats">
        <header className="sp-bar">
          <h2 className="sp-h">Compare seats</h2>
          <button className="icon-btn" onClick={onStopCompare} aria-label="Exit comparison"><Icon name="close" size={18} /></button>
        </header>
        {!other ? (
          <p className="sp-prompt">Select a second seat on the cabin or map to compare it with <strong>{seat.id}</strong>.</p>
        ) : (
          <>
            <table className="cmp">
              <colgroup><col className="cmp-col-k" /><col /><col /></colgroup>
              <thead>
                <tr>
                  <th scope="col"><span className="sr-only">Detail</span></th>
                  {[[seat, 'Your pick', 'sel'], [other, 'Comparing', 'cmp']].map(([s, label, k]) => (
                    <th scope="col" key={s.id}>
                      <span className={`cmp-tag ${k}`}>{s.id}</span>
                      <span className="cmp-fee-h mono">{feeText(s, fareId)}</span>
                      <span className="cmp-sub">Seat fee</span>
                      <span className="cmp-diff mono">{fareDiffText(s, searchCabin)}</span>
                      <span className="cmp-sub">Fare difference</span>
                      <span className="cmp-label">{label}{k === 'sel' ? ' · chosen' : ''}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...COMPARE_ROWS].sort((a, b) => (a[1](seat) === a[1](other)) - (b[1](seat) === b[1](other))).map(([k, fn]) => (
                  <tr key={k} className={fn(seat) !== fn(other) ? 'diff' : ''}>
                    <th scope="row">{k}</th><td>{fn(seat)}</td><td>{fn(other)}</td>
                  </tr>
                ))}
                {threeD && (
                  <tr className="cmp-actions-row">
                    <th scope="row"><span className="sr-only">Preview</span></th>
                    {[seat, other].map((s) => (
                      <td key={s.id}>
                        <button className={`btn btn-sm btn-block ${previewId === s.id ? 'btn-dark' : 'btn-quiet'}`} aria-pressed={previewId === s.id} onClick={() => onPreview(s.id)}>
                          <Icon name="eye" size={15} /> {previewId === s.id ? 'Viewing' : 'Preview'} {s.id}
                        </button>
                      </td>
                    ))}
                  </tr>
                )}
              </tbody>
            </table>
            <button className="link sp-swap" onClick={onSwap}><Icon name="swap" size={15} /> Choose {other.id} instead</button>
          </>
        )}
        <div className="sp-foot">
          <button className="btn btn-primary btn-block" onClick={onConfirm}>{book(seat)}</button>
        </div>
      </aside>
    )
  }

  const inPreview = previewId === seat.id
  const facts = [
    ['Seat pitch', `${seat.legroomCm} cm`],
    ['View', viewText(seat)],
    ['Window', seat.windowFit],
    ['Recline', seat.recline],
    ['Nearest exit', exitText(seat)],
    ['Seat width', `${seat.widthCm} cm`],
  ]
  return (
    <aside className="sp" aria-label="Seat details" aria-live="polite">
      <header className="sp-seat">
        <span className="sp-id">{seat.id}</span>
        <div className="sp-what">
          <h2 className="sp-h">{cabinOf(seat).short} · {seat.cabin === 'first' ? 'private suite' : `${seat.position} seat`}</h2>
          <p className="sp-sub">Row {seat.row} · {seat.side === 'left' ? 'left' : 'right'} side · {seat.cabin === 'economy' ? ZONES[seat.zone].label : `${cabinOf(seat).layout} cabin`}</p>
        </div>
      </header>

      <div className="sp-fee">
        <span className="sp-fee-k">Seat fee</span>
        <strong className="mono">{feeText(seat, fareId)}</strong>
        <span className="sp-fee-note">{seat.fee ? `${fareId === 'flex' ? 'Flex fare: 50% off · ' : ''}Added to your flight fare` : `Seat choice included in ${cabinOf(seat).short}`}</span>
        {cabinFareDiff(seat, searchCabin) !== 0 && (
          <span className="sp-fare-diff">Fare difference <strong className="mono">{fareDiffText(seat, searchCabin)}</strong> vs {CABIN_BY_ID[searchCabin].short} · priced separately</span>
        )}
      </div>

      <dl className="sp-facts">
        {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {seat.exitRow && <p className="sp-note"><Icon name="info" size={15} /> Exit row: travelers must be 15+ and able to assist.</p>}

      <div className="hop" role="group" aria-label={`Seats in row ${seat.row}`}>
        <span className="hop-label">Row {seat.row}</span>
        <div className="hop-seats">
          {rowLetters(seat.row).map((L, i, all) => {
            const s = SEAT_BY_ID[`${seat.row}${L}`]
            return (
              <span key={s.id} style={{ display: 'contents' }}>
                {i === all.length / 2 && <span className="hop-aisle" aria-hidden="true" />}
                <button className={`hop-seat ${s.id === seat.id ? 'on' : ''}`} aria-pressed={s.id === seat.id} onClick={() => onSelect(s.id)} aria-label={`Seat ${s.id}`}>{L}</button>
              </span>
            )
          })}
        </div>
      </div>

      <div className="sp-actions">
        {inPreview ? (
          <p className="sp-previewing" role="status"><Icon name="eye" size={15} /> Viewing from {seat.id} · use the toolbar to go back or reset</p>
        ) : (
          <button className="btn btn-dark btn-block" disabled={!threeD} onClick={() => onPreview(seat.id)}><Icon name="eye" /> View from seat</button>
        )}
        <button className="btn btn-quiet btn-block" onClick={onStartCompare}><Icon name="compare" /> Compare seats</button>
        <button className="btn btn-primary btn-block" onClick={onConfirm}>{book(seat)}</button>
      </div>
    </aside>
  )
}

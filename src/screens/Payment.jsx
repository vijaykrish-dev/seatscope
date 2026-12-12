import { useState } from 'react'
import Icon from '../ui/Icons.jsx'
import { useBooking, priceBreakdown } from '../state.js'
import { FlightContext, PriceSummary, SeatChip } from '../ui/Common.jsx'
import { formatINR } from '../data/seats.js'

// Mock checkout. Nothing is sent anywhere; the "card" is never stored.
export default function Payment() {
  const { booking, dispatch, go } = useBooking()
  const p = priceBreakdown(booking)
  const [method, setMethod] = useState('card')
  const [card, setCard] = useState({ number: '', name: '', exp: '', cvv: '' })
  const [upi, setUpi] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const fmtCard = (v) => v.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim()
  const fmtExp = (v) => v.replace(/\D/g, '').slice(0, 4).replace(/^(\d{2})(\d)/, '$1/$2')

  const pay = (e) => {
    e.preventDefault()
    if (method === 'card') {
      if (card.number.replace(/\s/g, '').length !== 16) return setErr('Enter a 16-digit card number.')
      if (!card.name.trim()) return setErr('Enter the name on the card.')
      if (!/^\d{2}\/\d{2}$/.test(card.exp)) return setErr('Enter expiry as MM/YY.')
      if (card.cvv.length < 3) return setErr('Enter the 3-digit CVV.')
    } else if (!/^[\w.-]+@[\w]+$/.test(upi)) return setErr('Enter a UPI ID like name@bank.')
    setErr('')
    setBusy(true)
    setTimeout(() => {
      const pnr = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')
      dispatch({ type: 'paid', pnr, paidAt: new Date().toISOString() })
      go('confirmation')
    }, 900)
  }

  return (
    <>
      <FlightContext />
      <form className="page two-col" onSubmit={pay} noValidate>
        <div className="stack">
          <button type="button" className="link back" onClick={() => go('review')}><Icon name="left" size={16} /> Back to review</button>
          <section className="card pad">
            <div className="card-head">
              <h1 className="h2"><Icon name="lock" /> Payment</h1>
              <span className="badge dark">Mock payment · no charge</span>
            </div>
            <div className="pay-tabs" role="tablist" aria-label="Payment method">
              {[['card', 'Card', 'card'], ['upi', 'UPI', 'ticket']].map(([id, l, ic]) => (
                <button type="button" key={id} role="tab" aria-selected={method === id} className={method === id ? 'on' : ''} onClick={() => setMethod(id)}>
                  <Icon name={ic} /> {l}
                </button>
              ))}
            </div>
            {method === 'card' ? (
              <div className="grid-form">
                <div className="field span2">
                  <label htmlFor="cn">Card number</label>
                  <input id="cn" className="input mono" inputMode="numeric" autoComplete="off" placeholder="0000 0000 0000 0000" value={card.number} onChange={(e) => setCard({ ...card, number: fmtCard(e.target.value) })} />
                </div>
                <div className="field span2">
                  <label htmlFor="cname">Name on card</label>
                  <input id="cname" className="input" autoComplete="off" value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="exp">Expiry</label>
                  <input id="exp" className="input mono" placeholder="MM/YY" autoComplete="off" value={card.exp} onChange={(e) => setCard({ ...card, exp: fmtExp(e.target.value) })} />
                </div>
                <div className="field">
                  <label htmlFor="cvv">CVV</label>
                  <input id="cvv" className="input mono" inputMode="numeric" autoComplete="off" value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
                </div>
              </div>
            ) : (
              <div className="field">
                <label htmlFor="upi">UPI ID</label>
                <input id="upi" className="input" placeholder="name@bank" autoComplete="off" value={upi} onChange={(e) => setUpi(e.target.value)} />
              </div>
            )}
            <button type="button" className="link" style={{ marginTop: 14 }}
              onClick={() => (method === 'card' ? setCard({ number: '4111 1111 1111 1111', name: 'SAMPLE TRAVELER', exp: '12/30', cvv: '123' }) : setUpi('sample@velora'))}>
              Use sample {method === 'card' ? 'test card' : 'UPI ID'}
            </button>
            {err && <p className="err" role="alert" style={{ marginTop: 10 }}>{err}</p>}
          </section>
        </div>
        <aside className="card pad summary">
          <h2 className="h3">Paying for</h2>
          <SeatChip seat={p.seat} />
          <PriceSummary />
          <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
            {busy ? 'Processing…' : `Pay ${formatINR(p.total)}`}
          </button>
          <p className="fine muted">This is a mock checkout for a fictional airline. No payment details leave your browser.</p>
        </aside>
      </form>
    </>
  )
}

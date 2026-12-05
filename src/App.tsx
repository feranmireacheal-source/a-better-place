import { useEffect, useState } from 'react'
import { supabase, env, configured } from './supabase'

const TICKETS = [
  { id: 'REGULAR', name: 'Regular', price: 3000, note: 'General admission' },
  { id: 'PLUS1', name: 'Plus 1', price: 5000, note: 'Enhanced seating' },
  { id: 'VIP', name: 'VIP', price: 30000, note: 'Premium experience' },
]
const naira = (n: number) => '₦' + n.toLocaleString('en-NG')
const wa = (msg: string) => `https://wa.me/${env.VITE_WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`
const FAQ = [
  ['When will I get my tickets?', 'After your Paystack payment is confirmed, each ticket (with its own QR code) is issued automatically.'],
  ['How do I pay?', 'Securely on Paystack by card, bank transfer or USSD. We never see your card details.'],
  ['Does each ticket have its own QR?', 'Yes. Every ticket has a unique QR code and can be used once at the entrance.'],
]

const COUNTDOWN_CSS = `
@keyframes abpGlow { 0%,100% { box-shadow: 0 0 6px rgba(182,242,58,.25), inset 0 0 8px rgba(212,175,55,.10) } 50% { box-shadow: 0 0 22px rgba(182,242,58,.55), inset 0 0 14px rgba(212,175,55,.25) } }
@keyframes abpPop { 0% { transform: translateY(-8px) scale(1.2); opacity: .3 } 100% { transform: none; opacity: 1 } }
@keyframes abpSweep { 0% { left: -60% } 60%, 100% { left: 130% } }
.abp-tile { position: relative; overflow: hidden; animation: abpGlow 2.6s ease-in-out infinite }
.abp-tile::after { content: ''; position: absolute; top: 0; left: -60%; width: 40%; height: 100%; background: linear-gradient(100deg, transparent, rgba(255,255,255,.18), transparent); animation: abpSweep 3.2s ease-in-out infinite }
.abp-pop { animation: abpPop .45s ease-out }
@media (prefers-reduced-motion: reduce) { .abp-tile, .abp-tile::after, .abp-pop { animation: none } }
`

function Countdown() {
  const target = new Date('2026-12-06T16:00:00+01:00').getTime()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const diff = target - now
  if (diff < -6 * 3600000) return null
  if (diff <= 0) return <p className="mt-8 text-lg text-gold">The premiere is happening now. Thank you for coming!</p>
  const d = Math.floor(diff / 86400000)
  const h = Math.floor((diff % 86400000) / 3600000)
  const m = Math.floor((diff % 3600000) / 60000)
  const s = Math.floor((diff % 60000) / 1000)
  const box = (v: number, l: string) => (
    <div key={l} className="abp-tile min-w-[64px] rounded-xl border border-gold/40 bg-forest/70 px-3 py-2 text-center">
      <p key={v} className="abp-pop font-display text-3xl text-lime">{String(v).padStart(2, '0')}</p>
      <p className="text-[10px] uppercase tracking-widest text-zinc-400">{l}</p>
    </div>)
  return (
    <div className="mt-8">
      <style>{COUNTDOWN_CSS}</style>
      <p className="mb-2 text-xs uppercase tracking-[.3em] text-gold">Red carpet starts in</p>
      <div className="flex gap-3">{box(d, 'Days')}{box(h, 'Hours')}{box(m, 'Minutes')}{box(s, 'Seconds')}</div>
    </div>)
}function PaidTickets({ reference }: { reference: string }) {
  const [res, setRes] = useState<any>(null)
  const [gaveUp, setGaveUp] = useState(false)
  const [noKey, setNoKey] = useState(false)
  useEffect(() => {
    document.getElementById('tickets')?.scrollIntoView({ behavior: 'smooth' })
    let stop = false
    let key = ''
    try { key = localStorage.getItem('abp_key') || '' } catch { key = '' }
    if (!key) { setNoKey(true); return }
    async function check(n: number) {
      if (stop) return
      const { data } = await supabase.functions.invoke('my-tickets', { body: { key } })
      if (stop) return
      setRes(data)
      if (data?.status === 'PAID') return
      if (n >= 20) return setGaveUp(true)
      setTimeout(() => check(n + 1), 3000)
    }
    check(0)
    return () => { stop = true }
  }, [])
  const box = 'rounded-2xl border border-gold/40 bg-forest/80 p-6 space-y-3'
  const help = <a className="block text-sm underline" href={wa(`Hello, my booking reference is ${reference}.`)}>Need help? WhatsApp us</a>
  if (res?.status === 'PAID') return (
    <div className={box}>
      <h3 className="font-display text-2xl text-gold">Payment confirmed. Your tickets</h3>
      <p>Booking reference: <b className="text-lime">{res.reference}</b></p>
      {res.tickets.map((t: any) => (
        <div key={t.number} className="flex items-center justify-between rounded-lg bg-black/40 p-3">
          <span>{t.number} · {t.category}</span>
          <a className="rounded bg-lime px-4 py-2 font-semibold text-ink" href={t.url} target="_blank" rel="noreferrer">Download ticket</a>
        </div>))}
      <p className="text-sm text-zinc-400">Each ticket has its own QR code and admits one person, once. Save or screenshot your tickets and do not share them.</p>
      {help}
    </div>)
  if (noKey || gaveUp) return (
    <div className={box}>
      <h3 className="font-display text-2xl text-gold">We could not show your tickets here</h3>
      <p>Your booking reference is <b className="text-lime">{reference}</b>. If you paid, send us this reference on WhatsApp and we will confirm it. Please open this page in the same browser you booked from.</p>
      {help}
    </div>)
  return (
    <div className={box}>
      <h3 className="font-display text-2xl text-gold">Confirming your payment…</h3>
      <p>Please keep this page open. Your tickets appear here as soon as the payment is confirmed.</p>
      {help}
    </div>)
}function Booking() {
  const [cat, setCat] = useState('REGULAR')
  const [qtyText, setQtyText] = useState('1')
  const qty = parseInt(qtyText, 10) || 0
  const [f, setF] = useState({ name: '', email: '', email2: '', phone: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState<{ ref: string; total: number } | null>(null)
  const [key] = useState(() => crypto.randomUUID()) // idempotency key: double-clicks create one booking
  const [seller, setSeller] = useState(() => { try { const r = new URLSearchParams(window.location.search).get('ref'); if (r) localStorage.setItem('abp_ref', r); return r || localStorage.getItem('abp_ref') || '' } catch { return '' } })
  const price = TICKETS.find(t => t.id === cat)!.price

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (busy) return
    setErr('')
    if (!configured) return setErr('Site not configured yet: add your Supabase URL and anon key to the .env file, then restart.')
    if (f.name.trim().length < 2) return setErr('Enter your full name.')
    if (qty < 1 || qty > 30) return setErr('Enter how many tickets you want (1 to 30).')
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Enter a valid email.')
    if (f.email.trim().toLowerCase() !== f.email2.trim().toLowerCase()) return setErr('The two email addresses do not match. Please check them carefully, because your tickets are sent there.')
    if (!/^[0-9+\s-]{10,16}$/.test(f.phone)) return setErr('Enter a valid phone number.')
    setBusy(true)
    const { data, error } = await supabase.rpc('create_booking', {
      p_name: f.name, p_email: f.email, p_phone: f.phone, p_category: cat, p_qty: qty, p_key: key, p_seller: seller || null })
    setBusy(false)
    if (error || !data?.[0]) return setErr('Could not create booking. Please try again or contact us on WhatsApp.')
    try { localStorage.setItem('abp_key', key) } catch { /* ignore */ }
    setDone({ ref: data[0].reference, total: data[0].total_amount })
    pay(data[0].reference, f.email)
  }
  async function pay(ref: string, email: string) {
    setErr(''); setBusy(true)
    const { data, error } = await supabase.functions.invoke('paystack-init', { body: { reference: ref, email } })
    setBusy(false)
    if (error || !data?.url) return setErr('Could not open payment page. Tap "Pay now" to try again, or WhatsApp us.')
    window.location.href = data.url
  }
  const inp = 'w-full rounded-lg bg-black/40 border border-lime/20 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-lime'

  const paidRef = new URLSearchParams(window.location.search).get('paid')
  if (paidRef) return <PaidTickets reference={paidRef} />

  if (done) return (
    <div className="rounded-2xl border border-gold/40 bg-forest/80 p-6 space-y-4">
      <h3 className="font-display text-2xl text-gold">Booking created</h3>
      <p>Reference: <b className="text-lime text-xl">{done.ref}</b> · Amount: <b>{naira(done.total)}</b></p>
      <p className="text-sm text-zinc-400">Opening secure Paystack checkout… Your tickets are not valid until payment is confirmed.</p>
      {err && <p role="alert" className="text-red-400">{err}</p>}
      <button disabled={busy} onClick={() => pay(done.ref, f.email)} className="rounded-lg bg-lime px-5 py-3 font-semibold text-ink disabled:opacity-50">Pay now</button>
      <a className="block text-sm underline" href={wa(`Hello, my booking reference is ${done.ref}.`)}>Need help? WhatsApp us</a>
    </div>)

  return (
    <form onSubmit={submit} className="space-y-4">
      <input className={inp} placeholder="Full name" value={f.name} maxLength={80} onChange={e => setF({ ...f, name: e.target.value })} />
      <input className={inp} type="email" placeholder="Email address" value={f.email} maxLength={120} onChange={e => setF({ ...f, email: e.target.value })} />
      <input className={inp} type="email" placeholder="Confirm email address (type it again)" value={f.email2} maxLength={120} onPaste={e => e.preventDefault()} onChange={e => setF({ ...f, email2: e.target.value })} />
      <input className={inp} type="tel" placeholder="Phone number" value={f.phone} maxLength={16} onChange={e => setF({ ...f, phone: e.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <select aria-label="Ticket category" className={inp} value={cat} onChange={e => setCat(e.target.value)}>
          {TICKETS.map(t => <option key={t.id} value={t.id}>{t.name} – {naira(t.price)}</option>)}</select>
        <input aria-label="Number of tickets" className={inp} inputMode="numeric" placeholder="How many tickets? (1-30)" value={qtyText}
          onChange={e => setQtyText(e.target.value.replace(/\D/g, '').slice(0, 2))} />
      </div>
      <input className={inp} placeholder="Seller code (optional)" value={seller} maxLength={30} onChange={e => setSeller(e.target.value)} />
      <p className="text-lg">Estimated total: <b className="text-gold">{naira(price * qty)}</b>
        <span className="text-xs text-zinc-500"> (a small Paystack processing fee is added at checkout)</span></p>
      {err && <p role="alert" className="text-red-400">{err}</p>}
      <button disabled={busy} className="w-full rounded-lg bg-lime px-6 py-4 font-bold text-ink disabled:opacity-50">{busy ? 'Please wait…' : 'Book and pay'}</button>
    </form>)
}

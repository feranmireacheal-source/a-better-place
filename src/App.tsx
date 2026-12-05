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
}

function PaidTickets({ reference }: { reference: string }) {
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

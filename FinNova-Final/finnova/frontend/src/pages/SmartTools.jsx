import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mic, QrCode, Building2, Zap, ArrowRight, CheckCircle } from 'lucide-react'
import QRScanner   from '../components/QRScanner'
import VoiceInput  from '../components/VoiceInput'
import BankConnect from '../components/BankConnect'

// ─── Feature card definition ──────────────────────────────────────────────────
const FEATURES = [
  {
    id:    'voice',
    icon:  Mic,
    emoji: '🎙️',
    title: 'Voice Transactions',
    desc:  'Say "Spent 250 on lunch" — our NLP engine parses it into a ready transaction instantly.',
    gradient: 'linear-gradient(135deg,#7C3AED,#6D28D9)',
    glow:     'rgba(124,58,237,.25)',
    tags: ['Natural language', 'Auto-categorise', 'Works offline'],
  },
  {
    id:    'qr',
    icon:  QrCode,
    emoji: '📷',
    title: 'Auto QR Scanner',
    desc:  'Scan any UPI or BharatQR code. Payee, amount and note are auto-filled into the transaction form.',
    gradient: 'linear-gradient(135deg,#3B82F6,#1D4ED8)',
    glow:     'rgba(59,130,246,.25)',
    tags: ['Instant detect', 'UPI / BharatQR', 'Auto-fill'],
  },
  {
    id:    'bank',
    icon:  Building2,
    emoji: '🏦',
    title: 'Bank Connectivity',
    desc:  'Connect your bank account and auto-import transactions. Duplicates are detected and skipped.',
    gradient: 'linear-gradient(135deg,#10B981,#059669)',
    glow:     'rgba(16,185,129,.25)',
    tags: ['6 banks supported', 'Duplicate guard', 'Auto-categorise'],
  },
]

export default function SmartTools() {
  const navigate  = useNavigate()
  const [active, setActive] = useState(null)  // 'voice' | 'qr' | 'bank' | null
  const [toasts, setToasts] = useState([])

  const addToast = (msg, type = 'success') => {
    const id = Date.now()
    setToasts(p => [...p, { id, msg, type }])
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 3500)
  }

  // ── QR detected → navigate to transactions with pre-filled state ───────────
  const handleQRDetected = (parsed) => {
    setActive(null)
    // Build prefill and navigate
    const prefill = {
      type:           'expense',
      amount:         parsed.amount || '',
      description:    parsed.payee || parsed.note || '',
      payment_method: parsed.isUPI ? 'upi' : 'cash',
      qr_data:        parsed.raw,
      source:         'qr',
    }
    navigate('/transactions', { state: { openModal: true, prefill } })
  }

  // ── Voice parsed → navigate to transactions with pre-filled state ──────────
  const handleVoiceParsed = (result) => {
    setActive(null)
    navigate('/transactions', { state: { openModal: true, prefill: result } })
  }

  // ── Bank synced ────────────────────────────────────────────────────────────
  const handleBankSynced = (data) => {
    setActive(null)
    addToast(`✓ Imported ${data.imported} transactions from bank`)
  }

  return (
    <div className="space-y-8 animate-fade-in">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
          ⚡ Smart Tools
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
          AI-powered features to add transactions faster than ever
        </p>
      </div>

      {/* Feature cards */}
      <div className="grid md:grid-cols-3 gap-5">
        {FEATURES.map(f => {
          const Icon = f.icon
          return (
            <div key={f.id}
              className="glass relative overflow-hidden p-6 flex flex-col gap-4 cursor-pointer transition-all duration-300 hover:-translate-y-1"
              style={{ boxShadow: `0 0 0 1px var(--border), 0 8px 32px rgba(0,0,0,.3)` }}
              onClick={() => setActive(f.id)}
              onMouseOver={e => e.currentTarget.style.boxShadow = `0 0 0 1px rgba(139,92,246,.4), 0 12px 40px ${f.glow}`}
              onMouseOut={e  => e.currentTarget.style.boxShadow = `0 0 0 1px var(--border), 0 8px 32px rgba(0,0,0,.3)`}>

              {/* Glow background */}
              <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full blur-2xl opacity-20 pointer-events-none"
                style={{ background: f.gradient }} />

              {/* Icon */}
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center"
                style={{ background: f.gradient }}>
                <Icon size={22} className="text-white" />
              </div>

              {/* Text */}
              <div>
                <h3 className="font-bold text-base mb-1.5" style={{ color: 'var(--text-primary)' }}>{f.title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{f.desc}</p>
              </div>

              {/* Tags */}
              <div className="flex flex-wrap gap-1.5 mt-auto">
                {f.tags.map(tag => (
                  <span key={tag} className="text-xs px-2 py-0.5 rounded-full font-medium"
                    style={{ background: 'rgba(139,92,246,.12)', color: '#A78BFA' }}>
                    {tag}
                  </span>
                ))}
              </div>

              {/* CTA */}
              <button className="flex items-center gap-1.5 text-sm font-semibold mt-1 w-fit px-4 py-2 rounded-xl text-white"
                style={{ background: f.gradient }}>
                Launch <ArrowRight size={14} />
              </button>
            </div>
          )
        })}
      </div>

      {/* How it works */}
      <div className="glass p-6">
        <h2 className="font-bold text-base mb-5" style={{ color: 'var(--text-primary)' }}>How it works</h2>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { step:'01', icon:'🎙️', title:'Speak or Scan',  desc:'Use your voice or point the camera at a QR code' },
            { step:'02', icon:'🤖', title:'AI Parses',      desc:'NLP extracts amount, category, payee and payment method automatically' },
            { step:'03', icon:'✅', title:'Review & Save',  desc:'Review the pre-filled form, make any edits, then save instantly' },
          ].map(({ step, icon, title, desc }) => (
            <div key={step} className="flex gap-4">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white"
                  style={{ background: 'linear-gradient(135deg,#7C3AED,#3B82F6)' }}>
                  {step}
                </div>
              </div>
              <div>
                <p className="font-semibold text-sm mb-1" style={{ color: 'var(--text-primary)' }}>
                  {icon} {title}
                </p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick actions */}
      <div className="glass p-6">
        <h2 className="font-bold text-base mb-4" style={{ color: 'var(--text-primary)' }}>Quick Launch</h2>
        <div className="flex flex-wrap gap-3">
          {FEATURES.map(f => {
            const Icon = f.icon
            return (
              <button key={f.id} onClick={() => setActive(f.id)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 hover:-translate-y-0.5"
                style={{ background: f.gradient }}>
                <Icon size={15} /> {f.title}
              </button>
            )
          })}
        </div>
      </div>

      {/* Modals */}
      {active === 'qr'    && <QRScanner   onDetected={handleQRDetected}  onClose={() => setActive(null)} />}
      {active === 'voice' && <VoiceInput  onParsed={handleVoiceParsed}   onClose={() => setActive(null)} />}
      {active === 'bank'  && <BankConnect onSynced={handleBankSynced}    onClose={() => setActive(null)} />}

      {/* Toast notifications */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map(t => (
          <div key={t.id} className="flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-medium text-white shadow-xl"
            style={{ background: 'linear-gradient(135deg,#7C3AED,#3B82F6)', animation: 'fnSlideUp .3s ease', pointerEvents: 'auto' }}>
            <CheckCircle size={15} />
            {t.msg}
          </div>
        ))}
      </div>

      <style>{`@keyframes fnSlideUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}`}</style>
    </div>
  )
}

import { useState, useRef, useEffect } from 'react'
import { Mic, MicOff, X, CheckCircle, AlertCircle, Loader2, RefreshCw, Zap } from 'lucide-react'
import api from '../services/api'

const EXAMPLES = [
  'Spent 250 on lunch via UPI',
  'Paid 1500 for electricity bill',
  'Received 75000 salary from company',
  'Bought groceries for 840 on Blinkit',
  'Uber ride 180 rupees',
]

const SUPPORT = !!(window.SpeechRecognition || window.webkitSpeechRecognition)

export default function VoiceInput({ onParsed, onClose }) {
  const recogRef  = useRef(null)
  const [phase, setPhase]         = useState('idle')   // idle | listening | processing | done | error | nosupport
  const [transcript, setTranscript] = useState('')
  const [interim, setInterim]     = useState('')
  const [result, setResult]       = useState(null)
  const [errMsg, setErrMsg]       = useState('')

  const stopListening = () => recogRef.current?.stop()

  useEffect(() => () => {
    const recognition = recogRef.current
    recogRef.current = null
    recognition?.abort()
  }, [])

  const startListening = () => {
    if (!SUPPORT) { setPhase('nosupport'); return }
    setPhase('listening')
    setTranscript('')
    setInterim('')
    setResult(null)
    setErrMsg('')

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const recog = new SpeechRecognition()
    recog.lang           = 'en-IN'
    recog.continuous     = false
    recog.interimResults = true
    recog.maxAlternatives = 1
    recogRef.current     = recog
    let finalText = ''
    let interimText = ''
    let failed = false

    recog.onresult = e => {
      if (recogRef.current !== recog) return
      finalText = ''
      interimText = ''
      for (const res of e.results) {
        if (res.isFinal) finalText   += res[0].transcript
        else             interimText += res[0].transcript
      }
      setTranscript(finalText)
      setInterim(interimText)
    }

    recog.onerror = e => {
      if (recogRef.current !== recog) return
      failed = true
      setErrMsg(
        e.error === 'not-allowed' ? 'Microphone permission denied.' :
        e.error === 'no-speech'   ? 'No speech detected. Please try again.' :
        `Recognition error: ${e.error}`
      )
      setPhase('error')
    }

    recog.onend = () => {
      if (recogRef.current !== recog) return
      recogRef.current = null
      if (failed) return
      const text = (finalText || interimText).trim()
      setInterim('')
      if (text) {
        setTranscript(text)
        parseText(text)
      } else {
        setPhase('idle')
      }
    }

    try {
      recog.start()
    } catch {
      recogRef.current = null
      setErrMsg('Could not start the microphone.')
      setPhase('error')
    }
  }

  const parseText = async (text) => {
    setPhase('processing')
    try {
      const { data } = await api.post('/smart/voice-parse', { text })
      setResult(data.result)
      setPhase('done')
    } catch {
      setErrMsg('Failed to parse voice input. Please try again.')
      setPhase('error')
    }
  }

  const handleManualText = async (text) => {
    setTranscript(text)
    parseText(text)
  }

  const handleUse = () => {
    if (result) onParsed(result, transcript)
  }

  const reset = () => {
    const recognition = recogRef.current
    recogRef.current = null
    recognition?.abort()
    setPhase('idle')
    setTranscript('')
    setInterim('')
    setResult(null)
    setErrMsg('')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}
      onClick={e => e.target === e.currentTarget && onClose()}>

      <div className="w-full max-w-md overflow-hidden"
        style={{ borderRadius: 20, background: 'var(--bg-secondary)', border: '1px solid rgba(139,92,246,0.3)', animation: 'fnSlideUp .3s ease' }}>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#7C3AED,#3B82F6)' }}>
              <Mic size={15} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>Voice Transaction</p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Speak naturally to add transactions</p>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10" style={{ color: 'var(--text-secondary)' }}>
            <X size={15} />
          </button>
        </div>

        <div className="p-5 space-y-4">

          {/* No support message */}
          {phase === 'nosupport' && (
            <div className="rounded-xl p-4 text-sm text-center" style={{ background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.2)', color: '#EF4444' }}>
              <AlertCircle size={20} className="mx-auto mb-2" />
              Voice recognition is not supported in this browser.<br />
              <span className="text-xs opacity-80">Please use Chrome or Edge.</span>
            </div>
          )}

          {/* Mic button */}
          {phase !== 'nosupport' && (
            <div className="flex flex-col items-center gap-4 py-2">
              <button
                onClick={phase === 'listening' ? stopListening : phase === 'idle' ? startListening : reset}
                disabled={phase === 'processing'}
                className="relative w-20 h-20 rounded-full flex items-center justify-center transition-all"
                style={{
                  background: phase === 'listening'
                    ? 'linear-gradient(135deg,#EF4444,#DC2626)'
                    : 'linear-gradient(135deg,#7C3AED,#3B82F6)',
                  boxShadow: phase === 'listening'
                    ? '0 0 0 8px rgba(239,68,68,.15), 0 0 0 16px rgba(239,68,68,.07)'
                    : '0 0 0 8px rgba(139,92,246,.15)',
                }}>
                {phase === 'processing'
                  ? <Loader2 size={28} className="text-white animate-spin" />
                  : phase === 'listening'
                  ? <MicOff size={28} className="text-white" />
                  : phase === 'done'
                  ? <RefreshCw size={28} className="text-white" />
                  : <Mic size={28} className="text-white" />}

                {/* Pulse rings when listening */}
                {phase === 'listening' && (
                  <>
                    <span className="absolute inset-0 rounded-full animate-ping opacity-20" style={{ background: '#EF4444' }} />
                    <span className="absolute -inset-3 rounded-full animate-ping opacity-10 animation-delay-150" style={{ background: '#EF4444' }} />
                  </>
                )}
              </button>

              <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                {phase === 'idle'       && 'Tap the mic to start'}
                {phase === 'listening'  && <span className="text-red-400 font-semibold">● Listening…</span>}
                {phase === 'processing' && 'Parsing your voice…'}
                {phase === 'done'       && 'Done! Review below'}
                {phase === 'error'      && 'Something went wrong'}
              </p>
            </div>
          )}

          {/* Live transcript box */}
          {(phase === 'listening' || phase === 'processing' || phase === 'done') && (
            <div className="rounded-xl p-3 min-h-12" style={{ background: 'rgba(139,92,246,.07)', border: '1px solid rgba(139,92,246,.2)' }}>
              <p className="text-sm" style={{ color: 'var(--text-primary)' }}>
                {transcript || interim || <span style={{ color: 'var(--text-secondary)' }}>Waiting for speech…</span>}
              </p>
              {interim && !transcript && (
                <p className="text-xs mt-1 italic" style={{ color: 'var(--text-secondary)' }}>{interim}</p>
              )}
            </div>
          )}

          {/* Error */}
          {phase === 'error' && (
            <div className="rounded-xl p-3 text-sm flex items-start gap-2" style={{ background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.2)', color: '#EF4444' }}>
              <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
              {errMsg}
            </div>
          )}

          {/* Parsed result card */}
          {phase === 'done' && result && (
            <div className="rounded-xl p-4 space-y-2.5" style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>Parsed Result</p>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${result.confidence === 'high' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
                  {result.confidence === 'high' ? '✓ High confidence' : '⚠ Low confidence'}
                </span>
              </div>

              {[
                ['Type',     result.type === 'income' ? '📈 Income' : '📉 Expense'],
                ['Amount',   `₹${result.amount}`],
                ['Category', result.category],
                ['Method',   result.payment_method],
                ['Desc',     result.description],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between text-xs">
                  <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
                  <span className="font-medium text-right max-w-[60%] truncate" style={{ color: 'var(--text-primary)' }}>{value}</span>
                </div>
              ))}
            </div>
          )}

          {/* Action buttons */}
          {phase === 'done' && result && (
            <div className="flex gap-3">
              <button onClick={reset} className="flex-1 flex items-center justify-center gap-1.5 text-sm font-medium py-2.5 rounded-xl transition-all" style={{ border: '1px solid var(--border)', color: 'var(--text-secondary)', background: 'transparent' }}>
                <RefreshCw size={13} /> Redo
              </button>
              <button onClick={handleUse} className="flex-1 flex items-center justify-center gap-1.5 text-sm font-medium py-2.5 rounded-xl text-white" style={{ background: 'linear-gradient(135deg,#7C3AED,#3B82F6)' }}>
                <Zap size={13} /> Use This
              </button>
            </div>
          )}

          {/* Manual text fallback + examples */}
          {(phase === 'idle' || phase === 'error' || phase === 'nosupport') && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>Or type it</p>
              <ManualInput onSubmit={handleManualText} />
              <p className="text-xs mt-3" style={{ color: 'var(--text-secondary)' }}>Examples:</p>
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLES.map(ex => (
                  <button key={ex} onClick={() => handleManualText(ex)}
                    className="text-xs px-2.5 py-1 rounded-full transition-all hover:border-purple-500"
                    style={{ border: '1px solid var(--border)', color: 'var(--text-secondary)', background: 'transparent' }}>
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`@keyframes fnSlideUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}`}</style>
    </div>
  )
}

function ManualInput({ onSubmit }) {
  const [text, setText] = useState('')
  return (
    <div className="flex gap-2">
      <input
        className="input-field flex-1 text-sm"
        placeholder="e.g. Spent 500 on food via UPI"
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && text.trim() && onSubmit(text.trim())}
      />
      <button
        onClick={() => text.trim() && onSubmit(text.trim())}
        disabled={!text.trim()}
        className="px-3 py-2 rounded-xl text-white text-sm font-medium disabled:opacity-40"
        style={{ background: 'linear-gradient(135deg,#7C3AED,#3B82F6)' }}>
        Parse
      </button>
    </div>
  )
}

import { useEffect, useRef, useState, useCallback } from 'react'
import { X, QrCode, CheckCircle, AlertCircle, RefreshCw, Zap } from 'lucide-react'

function parseQRData(raw) {
  const result = { raw, isUPI: false, payee: '', amount: '', note: '', vpa: '' }
  if (!raw) return result
  if (raw.toLowerCase().startsWith('upi://')) {
    try {
      const url = new URL(raw)
      result.isUPI  = true
      result.vpa    = url.searchParams.get('pa') || ''
      result.payee  = url.searchParams.get('pn') || url.searchParams.get('pa') || ''
      result.amount = url.searchParams.get('am') || ''
      result.note   = url.searchParams.get('tn') || url.searchParams.get('tr') || ''
    } catch {}
    return result
  }
  if (/pa=/i.test(raw)) {
    result.isUPI = true
    raw.split(/[&;\n]/).forEach(pair => {
      const [k, v] = pair.split('=')
      if (!k || !v) return
      const key = k.trim().toLowerCase()
      if (key === 'pa') result.vpa    = v.trim()
      if (key === 'pn') result.payee  = v.trim()
      if (key === 'am') result.amount = v.trim()
      if (key === 'tn') result.note   = v.trim()
    })
    if (!result.payee) result.payee = result.vpa
  }
  return result
}

export default function QRScanner({ onDetected, onClose }) {
  const scannerRef = useRef(null)
  const scanId = useRef(0)
  const stopping = useRef(Promise.resolve())
  const [status, setStatus]   = useState('init')
  const [parsed, setParsed]   = useState(null)
  const [errMsg, setErrMsg]   = useState('')

  const stopScanner = useCallback(() => {
    scanId.current += 1
    const scan = scannerRef.current
    scannerRef.current = null
    if (!scan) return
    stopping.current = scan.starting.catch(() => {}).then(async () => {
      if (scan.scanner.isScanning) await scan.scanner.stop()
      scan.scanner.clear()
    }).catch(() => {})
  }, [])

  const onSuccess = useCallback((raw) => {
    stopScanner()
    const data = parseQRData(raw.trim())
    setParsed(data)
    setStatus('detected')
    if (navigator.vibrate) navigator.vibrate([80, 40, 80])
  }, [stopScanner])

  const startScanner = useCallback(async () => {
    const id = ++scanId.current
    setStatus('scanning')
    setErrMsg('')
    setParsed(null)
    try {
      await stopping.current
      const { Html5Qrcode } = await import('html5-qrcode')
      if (id !== scanId.current) return
      const scanner = new Html5Qrcode('fn-qr-reader', { verbose: false })
      const starting = scanner.start(
        { facingMode: 'environment' },
        { fps: 15, qrbox: { width: 220, height: 220 } },
        text => {
          if (id === scanId.current) onSuccess(text)
        },
        () => {}
      )
      scannerRef.current = { scanner, starting }
      await starting
    } catch (err) {
      if (id !== scanId.current) return
      stopScanner()
      setStatus('error')
      setErrMsg(err.toString().includes('ermission')
        ? 'Camera permission denied. Allow camera access and retry.'
        : `Camera error: ${err.message || err}`)
    }
  }, [onSuccess, stopScanner])

  useEffect(() => { startScanner(); return () => stopScanner() }, [startScanner, stopScanner])

  const handleRescan = () => { setParsed(null); startScanner() }
  const handleUse    = () => { if (parsed) onDetected(parsed) }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}
      onClick={e => e.target === e.currentTarget && onClose()}>

      <div className="w-full max-w-sm overflow-hidden"
        style={{ borderRadius: 20, background: 'var(--bg-secondary)', border: '1px solid rgba(139,92,246,0.3)', animation: 'fnSlideUp .3s ease' }}>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#7C3AED,#3B82F6)' }}>
              <QrCode size={15} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>QR Scanner</p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Auto-detects UPI & payment codes</p>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10" style={{ color: 'var(--text-secondary)' }}>
            <X size={15} />
          </button>
        </div>

        {/* Camera */}
        <div className="relative bg-black" style={{ height: 300 }}>
          <div id="fn-qr-reader" className="w-full h-full" style={{ display: status === 'scanning' ? 'block' : 'none' }} />

          {status === 'init' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
              <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs" style={{ color: '#9D8FBB' }}>Starting camera…</p>
            </div>
          )}

          {status === 'scanning' && (
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 220px 220px at 50% 50%, transparent 40%, rgba(0,0,0,.6) 100%)' }} />
              {[['top-14','left-14',''], ['top-14','right-14','scaleX(-1)'], ['bottom-14','left-14','scaleY(-1)'], ['bottom-14','right-14','scale(-1)']].map(([t,s,tr], i) => (
                <div key={i} className={`absolute w-8 h-8 ${t} ${s}`}
                  style={{ borderTop: '3px solid #8B5CF6', borderLeft: '3px solid #8B5CF6', borderRadius: '4px 0 0 0', transform: tr }} />
              ))}
              <div className="absolute left-14 right-14" style={{ height: 2, background: 'linear-gradient(90deg,transparent,#8B5CF6,transparent)', animation: 'fnScanLine 2s ease-in-out infinite', top: '14.5%' }} />
            </div>
          )}

          {status === 'error' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
              <AlertCircle size={36} className="text-red-400" />
              <p className="text-sm text-red-300">{errMsg}</p>
              <button onClick={handleRescan} className="text-sm py-2 px-5 rounded-xl text-white flex items-center gap-2" style={{ background: 'linear-gradient(135deg,#7C3AED,#3B82F6)' }}>
                <RefreshCw size={13} /> Retry
              </button>
            </div>
          )}

          {status === 'detected' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ background: 'rgba(10,10,15,.88)' }}>
              <div className="w-16 h-16 rounded-full flex items-center justify-center mb-3" style={{ background: 'rgba(16,185,129,.2)' }}>
                <CheckCircle size={36} className="text-emerald-400" />
              </div>
              <p className="text-white font-semibold text-sm">QR Detected!</p>
            </div>
          )}
        </div>

        {/* Bottom */}
        <div className="p-4">
          {status === 'scanning' && (
            <p className="text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
              Point at any <span className="text-purple-400 font-medium">UPI QR code</span> — auto-detects instantly
            </p>
          )}

          {status === 'detected' && parsed && (
            <div className="space-y-3">
              <div className="rounded-xl p-3 space-y-1.5" style={{ background: 'rgba(139,92,246,.08)', border: '1px solid rgba(139,92,246,.2)' }}>
                {parsed.payee && <div className="flex justify-between text-xs"><span style={{ color: 'var(--text-secondary)' }}>Payee</span><span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{parsed.payee}</span></div>}
                {parsed.vpa   && <div className="flex justify-between text-xs"><span style={{ color: 'var(--text-secondary)' }}>UPI ID</span><span className="font-mono text-purple-300">{parsed.vpa}</span></div>}
                {parsed.amount && <div className="flex justify-between text-xs"><span style={{ color: 'var(--text-secondary)' }}>Amount</span><span className="font-bold text-emerald-400 font-mono">₹{parsed.amount}</span></div>}
                {parsed.note  && <div className="flex justify-between text-xs"><span style={{ color: 'var(--text-secondary)' }}>Note</span><span style={{ color: 'var(--text-primary)' }}>{parsed.note.substring(0, 35)}</span></div>}
                {!parsed.payee && !parsed.amount && <p className="text-xs text-center" style={{ color: 'var(--text-secondary)' }}>{parsed.raw.substring(0, 55)}…</p>}
              </div>
              <div className="flex gap-3">
                <button onClick={handleRescan} className="flex-1 flex items-center justify-center gap-1.5 text-sm font-medium py-2.5 rounded-xl transition-all" style={{ border: '1px solid var(--border)', color: 'var(--text-secondary)', background: 'transparent' }}>
                  <RefreshCw size={13} /> Rescan
                </button>
                <button onClick={handleUse} className="flex-1 flex items-center justify-center gap-1.5 text-sm font-medium py-2.5 rounded-xl text-white" style={{ background: 'linear-gradient(135deg,#7C3AED,#3B82F6)' }}>
                  <Zap size={13} /> Autofill
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes fnScanLine { 0%{top:14.5%;opacity:0} 15%{opacity:1} 85%{opacity:1} 100%{top:85%;opacity:0} }
        @keyframes fnSlideUp  { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
      `}</style>
    </div>
  )
}

import { useState, useEffect } from 'react'
import { X, Building2, CheckCircle, RefreshCw, Download, ChevronRight, Loader2, AlertCircle } from 'lucide-react'
import api from '../services/api'

export default function BankConnect({ onSynced, onClose }) {
  const [phase, setPhase]           = useState('banks')  // banks | connecting | accounts | syncing | done | error
  const [banks, setBanks]           = useState([])
  const [selectedBank, setSelectedBank] = useState(null)
  const [accounts, setAccounts]     = useState([])
  const [selectedAccount, setSelectedAccount] = useState(null)
  const [syncResult, setSyncResult] = useState(null)
  const [errMsg, setErrMsg]         = useState('')

  useEffect(() => {
    api.get('/smart/bank/list')
      .then(r => setBanks(r.data.banks))
      .catch(() => setBanks([]))
  }, [])

  const connectBank = async (bank) => {
    setSelectedBank(bank)
    setPhase('connecting')
    try {
      // Simulate OAuth consent delay
      await new Promise(r => setTimeout(r, 1400))
      const { data } = await api.post('/smart/bank/connect', { bank_id: bank.id })
      setAccounts(data.accounts)
      setPhase('accounts')
    } catch (err) {
      setErrMsg(err.response?.data?.error || 'Failed to connect to bank')
      setPhase('error')
    }
  }

  const syncAccount = async (account) => {
    setSelectedAccount(account)
    setPhase('syncing')
    try {
      const { data } = await api.post('/smart/bank/sync', { account_id: account.id })
      setSyncResult(data)
      setPhase('done')
      if (onSynced) onSynced(data)
    } catch (err) {
      setErrMsg(err.response?.data?.error || 'Sync failed')
      setPhase('error')
    }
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
              <Building2 size={15} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>Bank Connectivity</p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Connect & auto-import transactions</p>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10" style={{ color: 'var(--text-secondary)' }}>
            <X size={15} />
          </button>
        </div>

        <div className="p-5">

          {/* ── PHASE: banks ── */}
          {phase === 'banks' && (
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--text-secondary)' }}>
                Select your bank
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {banks.map(bank => (
                  <button key={bank.id} onClick={() => connectBank(bank)}
                    className="flex items-center gap-3 p-3.5 rounded-xl text-left transition-all hover:scale-[1.02]"
                    style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)' }}
                    onMouseOver={e => e.currentTarget.style.borderColor = '#8B5CF6'}
                    onMouseOut={e  => e.currentTarget.style.borderColor = 'var(--border)'}>
                    <span className="text-2xl">{bank.logo}</span>
                    <span className="text-xs font-semibold leading-tight" style={{ color: 'var(--text-primary)' }}>
                      {bank.name}
                    </span>
                  </button>
                ))}
              </div>
              {/* Security note */}
              <div className="mt-4 p-3 rounded-xl flex items-start gap-2"
                style={{ background: 'rgba(16,185,129,.07)', border: '1px solid rgba(16,185,129,.15)' }}>
                <CheckCircle size={14} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Bank-grade 256-bit encryption. Read-only access. Your credentials are never stored.
                </p>
              </div>
            </div>
          )}

          {/* ── PHASE: connecting ── */}
          {phase === 'connecting' && (
            <div className="flex flex-col items-center gap-5 py-8">
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl"
                  style={{ background: `${selectedBank?.color}20`, border: `2px solid ${selectedBank?.color}40` }}>
                  {selectedBank?.logo}
                </div>
                <div className="absolute -right-1 -bottom-1 w-6 h-6 rounded-full border-2 border-t-transparent border-purple-500 animate-spin"
                  style={{ borderColor: '#8B5CF6', borderTopColor: 'transparent' }} />
              </div>
              <div className="text-center">
                <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>
                  Connecting to {selectedBank?.name}
                </p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  Establishing secure connection…
                </p>
              </div>
              {/* Animated steps */}
              <div className="w-full space-y-2">
                {['Initiating secure handshake', 'Verifying bank credentials', 'Fetching account list'].map((step, i) => (
                  <div key={i} className="flex items-center gap-2.5 text-xs" style={{ color: 'var(--text-secondary)', animationDelay: `${i * 400}ms` }}>
                    <div className="w-4 h-4 rounded-full border border-purple-500 flex items-center justify-center flex-shrink-0">
                      <div className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
                    </div>
                    {step}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── PHASE: accounts ── */}
          {phase === 'accounts' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-xl">{selectedBank?.logo}</span>
                <div>
                  <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{selectedBank?.name}</p>
                  <div className="flex items-center gap-1">
                    <CheckCircle size={11} className="text-emerald-400" />
                    <span className="text-xs text-emerald-400">Connected</span>
                  </div>
                </div>
              </div>

              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                Select account to sync
              </p>

              {accounts.map(acc => (
                <button key={acc.id} onClick={() => syncAccount(acc)}
                  className="w-full flex items-center justify-between p-4 rounded-xl text-left transition-all hover:scale-[1.01]"
                  style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)' }}
                  onMouseOver={e => e.currentTarget.style.borderColor = '#8B5CF6'}
                  onMouseOut={e  => e.currentTarget.style.borderColor = 'var(--border)'}>
                  <div>
                    <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{acc.type}</p>
                    <p className="text-xs font-mono mt-0.5" style={{ color: 'var(--text-secondary)' }}>{acc.number}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <p className={`text-sm font-bold font-mono ${acc.balance < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                        {acc.balance < 0 ? '-' : ''}₹{Math.abs(acc.balance).toLocaleString('en-IN')}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Balance</p>
                    </div>
                    <ChevronRight size={16} style={{ color: 'var(--text-secondary)' }} />
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* ── PHASE: syncing ── */}
          {phase === 'syncing' && (
            <div className="flex flex-col items-center gap-5 py-8">
              <div className="w-16 h-16 rounded-full flex items-center justify-center"
                style={{ background: 'rgba(139,92,246,.15)', border: '2px solid rgba(139,92,246,.3)' }}>
                <Download size={28} className="text-purple-400 animate-bounce" />
              </div>
              <div className="text-center">
                <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>
                  Syncing transactions…
                </p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  Importing from {selectedAccount?.type} {selectedAccount?.number}
                </p>
              </div>
              <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-primary)' }}>
                <div className="h-full rounded-full animate-pulse"
                  style={{ width: '70%', background: 'linear-gradient(90deg,#7C3AED,#3B82F6)' }} />
              </div>
            </div>
          )}

          {/* ── PHASE: done ── */}
          {phase === 'done' && syncResult && (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-3 py-4">
                <div className="w-16 h-16 rounded-full flex items-center justify-center"
                  style={{ background: 'rgba(16,185,129,.15)' }}>
                  <CheckCircle size={32} className="text-emerald-400" />
                </div>
                <p className="font-bold text-lg" style={{ color: 'var(--text-primary)' }}>Sync Complete!</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Imported',   value: syncResult.imported, color: '#10B981' },
                  { label: 'Duplicates', value: syncResult.skipped,  color: '#F59E0B' },
                ].map(({ label, value, color }) => (
                  <div key={label} className="rounded-xl p-4 text-center"
                    style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
                    <p className="text-2xl font-bold font-mono" style={{ color }}>{value}</p>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>{label}</p>
                  </div>
                ))}
              </div>

              {/* Preview of imported transactions */}
              {syncResult.transactions?.length > 0 && (
                <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
                  <p className="text-xs font-semibold px-3 py-2 uppercase tracking-wider"
                    style={{ background: 'var(--bg-primary)', color: 'var(--text-secondary)', borderBottom: '1px solid var(--border)' }}>
                    Preview
                  </p>
                  {syncResult.transactions.slice(0, 5).map(t => (
                    <div key={t.id} className="flex items-center justify-between px-3 py-2.5"
                      style={{ borderBottom: '1px solid var(--border)' }}>
                      <div>
                        <p className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>{t.description}</p>
                        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t.category} · {t.date}</p>
                      </div>
                      <span className={`text-xs font-bold font-mono ${t.type === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
                        {t.type === 'income' ? '+' : '-'}₹{Number(t.amount).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <button onClick={onClose}
                className="w-full py-3 rounded-xl text-white text-sm font-semibold"
                style={{ background: 'linear-gradient(135deg,#7C3AED,#3B82F6)' }}>
                Done — View Transactions
              </button>
            </div>
          )}

          {/* ── PHASE: error ── */}
          {phase === 'error' && (
            <div className="space-y-4 py-4">
              <div className="flex flex-col items-center gap-3">
                <AlertCircle size={36} className="text-red-400" />
                <p className="text-sm text-center" style={{ color: 'var(--text-secondary)' }}>{errMsg}</p>
              </div>
              <button onClick={() => setPhase('banks')}
                className="w-full py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2"
                style={{ border: '1px solid var(--border)', color: 'var(--text-primary)', background: 'transparent' }}>
                <RefreshCw size={13} /> Try Again
              </button>
            </div>
          )}
        </div>
      </div>

      <style>{`@keyframes fnSlideUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}`}</style>
    </div>
  )
}

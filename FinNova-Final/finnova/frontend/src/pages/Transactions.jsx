import { useEffect, useState, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import api from '../services/api'
import { Plus, Search, Filter, Trash2, Edit2, QrCode, Mic, X, Loader2, RefreshCw } from 'lucide-react'
import QRScanner  from '../components/QRScanner'
import VoiceInput from '../components/VoiceInput'
import { format } from 'date-fns'

const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Entertainment', 'Health', 'Education', 'Housing', 'Utilities', 'Salary', 'Freelance', 'Investment', 'Other']
const PAYMENT_METHODS = ['cash', 'upi', 'card', 'net_banking', 'wallet', 'cheque']

const DEFAULT_FORM = {
  type: 'expense', amount: '', category: 'Food', description: '', notes: '',
  payment_method: 'upi', date: format(new Date(), 'yyyy-MM-dd'),
  is_recurring: false, recurrence_type: 'monthly', recurrence_end_date: '', qr_data: '',
}

function TransactionModal({ txn, onClose, onSaved }) {
  const [form, setForm] = useState(txn ? { ...txn, date: txn.date } : DEFAULT_FORM)
  const [loading, setLoading] = useState(false)
  const [showQR, setShowQR] = useState(false)
  const qrRef = useRef(null)
  const scannerRef = useRef(null)

  const startQR = async () => {
    setShowQR(true)
    setTimeout(async () => {
      const { Html5Qrcode } = await import('html5-qrcode')
      scannerRef.current = new Html5Qrcode('qr-reader')
      scannerRef.current.start({ facingMode: 'environment' },
        { fps: 10, qrbox: 250 },
        (text) => {
          stopQR()
          setForm(f => ({ ...f, qr_data: text, description: `QR: ${text.substring(0, 40)}` }))
        },
        () => {}
      ).catch(() => {})
    }, 300)
  }

  const stopQR = () => {
    scannerRef.current?.stop().catch(() => {})
    setShowQR(false)
  }

  const handleSubmit = async e => {
    e.preventDefault()
    setLoading(true)
    try {
      if (txn?.id) {
        const r = await api.put(`/transactions/${txn.id}`, form)
        onSaved(r.data.transaction, 'update')
      } else {
        const r = await api.post('/transactions/', form)
        onSaved(r.data.transaction, 'create')
      }
      onClose()
    } catch (err) {
      alert(err.response?.data?.error || 'Error saving transaction')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="glass w-full max-w-lg max-h-[90vh] overflow-y-auto animate-slide-up">
        <div className="flex items-center justify-between p-6 pb-0">
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            {txn?.id ? 'Edit' : 'Add'} Transaction
          </h2>
          <div className="flex gap-2">
            <button onClick={startQR} className="btn-ghost text-xs flex items-center gap-1.5 py-1.5 px-3">
              <QrCode size={14} /> Scan QR
            </button>
            <button onClick={onClose} style={{ color: 'var(--text-secondary)' }}><X size={20} /></button>
          </div>
        </div>

        {showQR && (
          <div className="p-6 pb-0">
            <div id="qr-reader" ref={qrRef} className="rounded-xl overflow-hidden" />
            <button onClick={stopQR} className="btn-ghost w-full mt-3 text-sm justify-center py-2">Cancel Scan</button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Type */}
          <div className="flex gap-2">
            {['expense', 'income'].map(t => (
              <button key={t} type="button"
                className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${form.type === t ? 'text-white' : 'btn-ghost'}`}
                style={form.type === t ? { background: t === 'income' ? '#10B981' : '#EF4444' } : {}}
                onClick={() => setForm(f => ({ ...f, type: t }))}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>

          {/* Amount */}
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Amount (₹)</label>
            <input type="number" step="0.01" className="input-field text-xl font-mono" placeholder="0.00"
              value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} required />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Category</label>
              <select className="input-field" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Payment Method</label>
              <select className="input-field" value={form.payment_method} onChange={e => setForm(f => ({ ...f, payment_method: e.target.value }))}>
                {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m.replace('_', ' ')}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Description</label>
            <input className="input-field" placeholder="What was this for?"
              value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Date</label>
              <input type="date" className="input-field" value={form.date}
                onChange={e => setForm(f => ({ ...f, date: e.target.value }))} required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Notes</label>
              <input className="input-field" placeholder="Optional notes"
                value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>

          {/* Recurring */}
          <div className="p-4 rounded-xl" style={{ background: 'var(--bg-secondary)' }}>
            <label className="flex items-center gap-3 cursor-pointer">
              <div className={`w-10 h-5 rounded-full transition-colors relative ${form.is_recurring ? 'bg-purple-500' : ''}`}
                style={!form.is_recurring ? { background: 'var(--bg-card)' } : {}}
                onClick={() => setForm(f => ({ ...f, is_recurring: !f.is_recurring }))}>
                <div className={`w-4 h-4 bg-white rounded-full absolute top-0.5 transition-transform ${form.is_recurring ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </div>
              <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>Recurring Transaction</span>
            </label>

            {form.is_recurring && (
              <div className="grid grid-cols-2 gap-3 mt-3">
                <div>
                  <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Frequency</label>
                  <select className="input-field text-xs" value={form.recurrence_type}
                    onChange={e => setForm(f => ({ ...f, recurrence_type: e.target.value }))}>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>End Date</label>
                  <input type="date" className="input-field text-xs" value={form.recurrence_end_date}
                    onChange={e => setForm(f => ({ ...f, recurrence_end_date: e.target.value }))} />
                </div>
              </div>
            )}
          </div>

          {form.qr_data && (
            <div className="p-3 rounded-xl text-xs" style={{ background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
              <span className="font-medium">QR Data:</span> {form.qr_data.substring(0, 60)}...
            </div>
          )}

          <button type="submit" className="btn-primary w-full justify-center py-3" disabled={loading}>
            {loading ? <Loader2 size={16} className="animate-spin" /> : txn?.id ? 'Update Transaction' : 'Add Transaction'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default function Transactions() {
  const [transactions, setTransactions] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [modal, setModal]         = useState(null)
  const [showQR, setShowQR]         = useState(false)
  const [showVoice, setShowVoice]   = useState(false)
  const [filters, setFilters]       = useState({ search: '', type: '', category: '' })
  const location = useLocation()

  // Open modal pre-filled when navigated from SmartTools
  useEffect(() => {
    if (location.state?.openModal) {
      setModal(location.state.prefill || null)
      window.history.replaceState({}, '') // clear state
    }
  }, [location.state])

  const fetchData = async (p = 1) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: p, per_page: 15, ...filters })
      const r = await api.get(`/transactions/?${params}`)
      setTransactions(r.data.transactions)
      setTotal(r.data.total)
      setPages(r.data.pages)
      setPage(p)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData(1) }, [filters])

  const handleSaved = (txn, action) => {
    if (action === 'create') setTransactions(p => [txn, ...p])
    else setTransactions(p => p.map(t => t.id === txn.id ? txn : t))
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this transaction?')) return
    await api.delete(`/transactions/${id}`)
    setTransactions(p => p.filter(t => t.id !== id))
  }

  return (
    <div className="space-y-6 animate-stagger">
      {showQR    && <QRScanner
          onDetected={parsed => { setShowQR(false); setModal({ amount: parsed.amount, description: parsed.payee || parsed.note || '', payment_method: parsed.isUPI ? 'upi' : 'cash', qr_data: parsed.raw, type: 'expense', category: 'Other' }) }}
          onClose={() => setShowQR(false)} />}
      {showVoice && <VoiceInput
          onParsed={(result) => { setShowVoice(false); setModal(result) }}
          onClose={() => setShowVoice(false)} />}
      {modal !== undefined && <TransactionModal txn={modal} onClose={() => setModal(undefined)} onSaved={handleSaved} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Transactions</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>{total} total records</p>
        </div>
        <div className="flex gap-2">
          <button
            className="flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-xl transition-all hover:opacity-90"
            style={{ background: 'rgba(139,92,246,.15)', color: '#A78BFA', border: '1px solid rgba(139,92,246,.25)' }}
            onClick={() => setShowVoice(true)}
            title="Add via voice">
            <Mic size={15} /> Voice
          </button>
          <button
            className="flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-xl transition-all hover:opacity-90"
            style={{ background: 'rgba(59,130,246,.15)', color: '#60A5FA', border: '1px solid rgba(59,130,246,.25)' }}
            onClick={() => setShowQR(true)}
            title="Scan QR code">
            <QrCode size={15} /> Scan QR
          </button>
          <button className="btn-primary" onClick={() => setModal(null)}>
            <Plus size={16} /> Add
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass p-4 flex flex-wrap gap-3">
        <div className="flex-1 min-w-48 relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-secondary)' }} />
          <input className="input-field pl-9 text-sm" placeholder="Search transactions..."
            value={filters.search} onChange={e => setFilters(f => ({ ...f, search: e.target.value }))} />
        </div>
        <select className="input-field w-36 text-sm" value={filters.type}
          onChange={e => setFilters(f => ({ ...f, type: e.target.value }))}>
          <option value="">All Types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
        </select>
        <select className="input-field w-40 text-sm" value={filters.category}
          onChange={e => setFilters(f => ({ ...f, category: e.target.value }))}>
          <option value="">All Categories</option>
          {['Food', 'Transport', 'Shopping', 'Entertainment', 'Health', 'Salary', 'Freelance', 'Other'].map(c => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button className="btn-ghost text-sm" onClick={() => fetchData(page)}>
          <RefreshCw size={14} />
        </button>
      </div>

      {/* Table */}
      <div className="glass overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-7 h-7 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : transactions.length === 0 ? (
          <div className="text-center py-16" style={{ color: 'var(--text-secondary)' }}>
            <p className="text-lg font-medium">No transactions found</p>
            <p className="text-sm mt-1">Add your first transaction to get started</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['Date', 'Description', 'Category', 'Method', 'Amount', ''].map(h => (
                    <th key={h} className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--text-secondary)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {transactions.map(t => (
                  <tr key={t.id} className="transition-colors hover:bg-white/2"
                    style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="px-6 py-4 text-sm font-mono" style={{ color: 'var(--text-secondary)' }}>{t.date}</td>
                    <td className="px-6 py-4">
                      <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{t.description || '—'}</p>
                      {t.is_recurring && <span className="text-xs bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded-full">↻ {t.recurrence_type}</span>}
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-xs px-2.5 py-1 rounded-full font-medium"
                        style={{ background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>{t.category}</span>
                    </td>
                    <td className="px-6 py-4 text-sm capitalize" style={{ color: 'var(--text-secondary)' }}>
                      {t.payment_method?.replace('_', ' ')}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-sm font-semibold font-mono ${t.type === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
                        {t.type === 'income' ? '+' : '-'}₹{Number(t.amount).toLocaleString('en-IN')}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button onClick={() => setModal(t)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/5 transition-colors"
                          style={{ color: 'var(--text-secondary)' }}>
                          <Edit2 size={14} />
                        </button>
                        <button onClick={() => handleDelete(t.id)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-red-500/10 transition-colors text-red-400">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pages > 1 && (
          <div className="flex items-center justify-between px-6 py-4" style={{ borderTop: '1px solid var(--border)' }}>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Page {page} of {pages}</p>
            <div className="flex gap-2">
              <button className="btn-ghost text-xs py-1.5 px-3" disabled={page <= 1} onClick={() => fetchData(page - 1)}>Prev</button>
              <button className="btn-ghost text-xs py-1.5 px-3" disabled={page >= pages} onClick={() => fetchData(page + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

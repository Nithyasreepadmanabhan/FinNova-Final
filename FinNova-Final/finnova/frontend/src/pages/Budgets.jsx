import { useEffect, useState } from 'react'
import api from '../services/api'
import { Plus, Trash2, X, Loader2, AlertTriangle } from 'lucide-react'
import { format } from 'date-fns'

const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Entertainment', 'Health', 'Education', 'Housing', 'Utilities', 'Other']

const CATEGORY_COLORS = {
  Food: '#F59E0B', Transport: '#3B82F6', Shopping: '#EC4899', Entertainment: '#8B5CF6',
  Health: '#10B981', Education: '#06B6D4', Housing: '#F97316', Utilities: '#EF4444', Other: '#6B7280',
}

function BudgetCard({ budget, onDelete }) {
  const pct = budget.percentage || 0
  const isOver = pct >= 100
  const isWarn = pct >= budget.alert_threshold

  return (
    <div className="glass p-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full" style={{ background: CATEGORY_COLORS[budget.category] || '#8B5CF6' }} />
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{budget.category}</span>
            {isOver && <AlertTriangle size={14} className="text-red-400" />}
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            ₹{Number(budget.spent).toLocaleString('en-IN')} / ₹{Number(budget.monthly_limit).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-sm font-bold font-mono ${isOver ? 'text-red-400' : isWarn ? 'text-yellow-400' : 'text-emerald-400'}`}>
            {pct.toFixed(0)}%
          </span>
          <button onClick={() => onDelete(budget.id)}
            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-red-500/10 text-red-400">
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      <div className="progress-bar">
        <div className={`progress-fill ${isOver ? 'danger' : isWarn ? 'warning' : 'success'}`}
          style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>

      <div className="flex justify-between mt-2">
        <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Remaining</span>
        <span className={`text-xs font-medium font-mono ${budget.remaining < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
          {budget.remaining < 0 ? '-' : ''}₹{Math.abs(Number(budget.remaining)).toLocaleString('en-IN')}
        </span>
      </div>
    </div>
  )
}

export default function Budgets() {
  const today = new Date()
  const [month, setMonth] = useState(today.getMonth() + 1)
  const [year, setYear] = useState(today.getFullYear())
  const [budgets, setBudgets] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ category: 'Food', monthly_limit: '', alert_threshold: 80 })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setLoading(true)
    api.get(`/budgets/?month=${month}&year=${year}`)
      .then(r => setBudgets(r.data.budgets))
      .finally(() => setLoading(false))
  }, [month, year])

  const handleSave = async e => {
    e.preventDefault()
    setSaving(true)
    try {
      const r = await api.post('/budgets/', { ...form, month, year })
      setBudgets(p => {
        const existing = p.findIndex(b => b.id === r.data.budget.id)
        if (existing >= 0) { const n = [...p]; n[existing] = r.data.budget; return n }
        return [...p, r.data.budget]
      })
      setShowModal(false)
    } catch (err) {
      alert(err.response?.data?.error || 'Error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async id => {
    if (!confirm('Delete this budget?')) return
    await api.delete(`/budgets/${id}`)
    setBudgets(p => p.filter(b => b.id !== id))
  }

  const totalBudget = budgets.reduce((s, b) => s + b.monthly_limit, 0)
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0)

  return (
    <div className="space-y-6 animate-stagger">
      {showModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
          onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="glass w-full max-w-md animate-slide-up p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>Set Budget</h2>
              <button onClick={() => setShowModal(false)} style={{ color: 'var(--text-secondary)' }}><X size={20} /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Category</label>
                <select className="input-field" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                  {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Monthly Limit (₹)</label>
                <input type="number" className="input-field" placeholder="5000"
                  value={form.monthly_limit} onChange={e => setForm(f => ({ ...f, monthly_limit: e.target.value }))} required />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Alert at {form.alert_threshold}%
                </label>
                <input type="range" min={50} max={100} step={5} value={form.alert_threshold}
                  onChange={e => setForm(f => ({ ...f, alert_threshold: Number(e.target.value) }))}
                  className="w-full accent-purple-500" />
              </div>
              <button type="submit" className="btn-primary w-full justify-center py-3" disabled={saving}>
                {saving ? <Loader2 size={16} className="animate-spin" /> : 'Save Budget'}
              </button>
            </form>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Budgets</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>Monthly spending limits</p>
        </div>
        <button className="btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={16} /> Set Budget
        </button>
      </div>

      {/* Month picker */}
      <div className="glass p-4 flex items-center gap-4">
        <select className="input-field w-36 text-sm" value={month} onChange={e => setMonth(Number(e.target.value))}>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i + 1} value={i + 1}>{format(new Date(2024, i, 1), 'MMMM')}</option>
          ))}
        </select>
        <select className="input-field w-28 text-sm" value={year} onChange={e => setYear(Number(e.target.value))}>
          {[2023, 2024, 2025, 2026].map(y => <option key={y}>{y}</option>)}
        </select>

        {budgets.length > 0 && (
          <div className="ml-auto text-right">
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Total Spent</p>
            <p className="text-lg font-bold font-mono" style={{ color: 'var(--text-primary)' }}>
              ₹{totalSpent.toLocaleString('en-IN')} <span className="text-sm font-normal" style={{ color: 'var(--text-secondary)' }}>/ ₹{totalBudget.toLocaleString('en-IN')}</span>
            </p>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-7 h-7 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : budgets.length === 0 ? (
        <div className="glass flex flex-col items-center justify-center py-20 text-center">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4 bg-purple-500/10">
            <Plus size={24} className="text-purple-400" />
          </div>
          <p className="font-medium" style={{ color: 'var(--text-primary)' }}>No budgets set</p>
          <p className="text-sm mt-1 mb-6" style={{ color: 'var(--text-secondary)' }}>Set spending limits for your categories</p>
          <button className="btn-primary" onClick={() => setShowModal(true)}>Set First Budget</button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-stagger">
          {budgets.map(b => <BudgetCard key={b.id} budget={b} onDelete={handleDelete} />)}
        </div>
      )}
    </div>
  )
}

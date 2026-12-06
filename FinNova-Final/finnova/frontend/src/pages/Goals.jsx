import { useEffect, useState } from 'react'
import api from '../services/api'
import { Plus, Trash2, Edit2, X, Loader2, Target } from 'lucide-react'
import { format, differenceInDays } from 'date-fns'

const ICONS = ['🎯', '🏠', '✈️', '🚗', '📱', '💍', '🎓', '💼', '🏋️', '🌟']
const COLORS = ['#7C3AED', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#06B6D4', '#F97316']

const DEFAULT_FORM = { name: '', target_amount: '', current_amount: 0, deadline: '', icon: '🎯', color: '#7C3AED' }

function GoalCard({ goal, onEdit, onDelete }) {
  const daysLeft = goal.deadline ? differenceInDays(new Date(goal.deadline), new Date()) : null

  return (
    <div className="glass p-6 relative overflow-hidden">
      {/* Decorative */}
      <div className="absolute top-0 right-0 w-24 h-24 rounded-full -translate-y-12 translate-x-12"
        style={{ background: `${goal.color}20` }} />

      <div className="flex items-start justify-between mb-4 relative">
        <div className="flex items-center gap-3">
          <span className="text-3xl">{goal.icon}</span>
          <div>
            <h3 className="font-bold" style={{ color: 'var(--text-primary)' }}>{goal.name}</h3>
            {goal.deadline && (
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {daysLeft > 0 ? `${daysLeft} days left` : daysLeft === 0 ? 'Due today' : 'Overdue'}
              </p>
            )}
          </div>
        </div>
        <div className="flex gap-1">
          <button onClick={() => onEdit(goal)}
            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/5"
            style={{ color: 'var(--text-secondary)' }}>
            <Edit2 size={13} />
          </button>
          <button onClick={() => onDelete(goal.id)}
            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-red-500/10 text-red-400">
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      <div className="mb-3">
        <div className="flex justify-between text-xs mb-2">
          <span style={{ color: 'var(--text-secondary)' }}>Progress</span>
          <span className="font-mono font-bold" style={{ color: goal.color }}>{goal.progress}%</span>
        </div>
        <div className="h-2 rounded-full" style={{ background: 'var(--bg-secondary)' }}>
          <div className="h-full rounded-full transition-all duration-700"
            style={{ width: `${Math.min(goal.progress, 100)}%`, background: goal.color }} />
        </div>
      </div>

      <div className="flex justify-between text-sm">
        <div>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Saved</p>
          <p className="font-bold font-mono" style={{ color: 'var(--text-primary)' }}>
            ₹{Number(goal.current_amount).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Target</p>
          <p className="font-bold font-mono" style={{ color: 'var(--text-secondary)' }}>
            ₹{Number(goal.target_amount).toLocaleString('en-IN')}
          </p>
        </div>
      </div>
    </div>
  )
}

function GoalModal({ goal, onClose, onSaved }) {
  const [form, setForm] = useState(goal ? { ...goal, deadline: goal.deadline || '' } : DEFAULT_FORM)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async e => {
    e.preventDefault()
    setLoading(true)
    try {
      if (goal?.id) {
        const r = await api.put(`/goals/${goal.id}`, form)
        onSaved(r.data.goal, 'update')
      } else {
        const r = await api.post('/goals/', form)
        onSaved(r.data.goal, 'create')
      }
      onClose()
    } catch (err) {
      alert(err.response?.data?.error || 'Error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="glass w-full max-w-md animate-slide-up p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{goal?.id ? 'Edit' : 'New'} Goal</h2>
          <button onClick={onClose} style={{ color: 'var(--text-secondary)' }}><X size={20} /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Icon picker */}
          <div>
            <label className="block text-xs font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>Icon</label>
            <div className="flex gap-2 flex-wrap">
              {ICONS.map(ic => (
                <button key={ic} type="button"
                  className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center transition-all ${form.icon === ic ? 'ring-2 ring-purple-500' : ''}`}
                  style={{ background: 'var(--bg-secondary)' }}
                  onClick={() => setForm(f => ({ ...f, icon: ic }))}>
                  {ic}
                </button>
              ))}
            </div>
          </div>

          {/* Color picker */}
          <div>
            <label className="block text-xs font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>Color</label>
            <div className="flex gap-2">
              {COLORS.map(c => (
                <button key={c} type="button"
                  className={`w-7 h-7 rounded-full transition-transform ${form.color === c ? 'scale-125 ring-2 ring-white/50' : ''}`}
                  style={{ background: c }}
                  onClick={() => setForm(f => ({ ...f, color: c }))} />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Goal Name</label>
            <input className="input-field" placeholder="e.g. Buy a MacBook"
              value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Target (₹)</label>
              <input type="number" className="input-field" placeholder="100000"
                value={form.target_amount} onChange={e => setForm(f => ({ ...f, target_amount: e.target.value }))} required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Saved So Far (₹)</label>
              <input type="number" className="input-field" placeholder="0"
                value={form.current_amount} onChange={e => setForm(f => ({ ...f, current_amount: e.target.value }))} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Target Date</label>
            <input type="date" className="input-field" value={form.deadline}
              onChange={e => setForm(f => ({ ...f, deadline: e.target.value }))} />
          </div>

          <button type="submit" className="btn-primary w-full justify-center py-3" disabled={loading}>
            {loading ? <Loader2 size={16} className="animate-spin" /> : goal?.id ? 'Update Goal' : 'Create Goal'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default function Goals() {
  const [goals, setGoals] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(undefined)

  useEffect(() => {
    api.get('/goals/').then(r => setGoals(r.data.goals)).finally(() => setLoading(false))
  }, [])

  const handleSaved = (goal, action) => {
    if (action === 'create') setGoals(p => [...p, goal])
    else setGoals(p => p.map(g => g.id === goal.id ? goal : g))
  }

  const handleDelete = async id => {
    if (!confirm('Delete this goal?')) return
    await api.delete(`/goals/${id}`)
    setGoals(p => p.filter(g => g.id !== id))
  }

  return (
    <div className="space-y-6 animate-stagger">
      {modal !== undefined && <GoalModal goal={modal} onClose={() => setModal(undefined)} onSaved={handleSaved} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Savings Goals</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>Track your financial aspirations</p>
        </div>
        <button className="btn-primary" onClick={() => setModal(null)}>
          <Plus size={16} /> New Goal
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-7 h-7 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : goals.length === 0 ? (
        <div className="glass flex flex-col items-center justify-center py-20 text-center">
          <Target size={40} className="mb-4 text-purple-400" />
          <p className="font-medium" style={{ color: 'var(--text-primary)' }}>No goals yet</p>
          <p className="text-sm mt-1 mb-6" style={{ color: 'var(--text-secondary)' }}>Start saving towards something meaningful</p>
          <button className="btn-primary" onClick={() => setModal(null)}>Create First Goal</button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-stagger">
          {goals.map(g => <GoalCard key={g.id} goal={g} onEdit={g => setModal(g)} onDelete={handleDelete} />)}
        </div>
      )}
    </div>
  )
}

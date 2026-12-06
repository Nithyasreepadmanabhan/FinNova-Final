import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import api from '../services/api'
import { User, Save, Bell, Sun, Moon, Loader2, Check } from 'lucide-react'

export default function Profile() {
  const { user, updateUser } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [form, setForm] = useState({ name: '', currency: 'INR', password: '', confirm: '' })
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (user) setForm(f => ({ ...f, name: user.name, currency: user.currency || 'INR' }))
    api.get('/notifications/').then(r => setNotifications(r.data.notifications || []))
  }, [user])

  const handleSave = async e => {
    e.preventDefault()
    if (form.password && form.password !== form.confirm) {
      alert('Passwords do not match')
      return
    }
    setLoading(true)
    try {
      const payload = { name: form.name, currency: form.currency, theme }
      if (form.password) payload.password = form.password
      const r = await api.put('/auth/profile', payload)
      updateUser(r.data.user)
      setForm(f => ({ ...f, password: '', confirm: '' }))
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } catch (err) {
      alert(err.response?.data?.error || 'Error saving')
    } finally {
      setLoading(false)
    }
  }

  const markAllRead = async () => {
    await api.put('/notifications/read-all')
    setNotifications(p => p.map(n => ({ ...n, is_read: true })))
  }

  return (
    <div className="space-y-6 animate-stagger max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Profile & Settings</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>Manage your account and preferences</p>
      </div>

      {/* Profile form */}
      <form onSubmit={handleSave} className="glass p-6 space-y-5">
        <h2 className="font-semibold" style={{ color: 'var(--text-primary)' }}>Personal Info</h2>

        {/* Avatar */}
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl text-white font-bold"
            style={{ background: 'var(--gradient-purple)' }}>
            {user?.name?.[0]?.toUpperCase() || 'U'}
          </div>
          <div>
            <p className="font-medium" style={{ color: 'var(--text-primary)' }}>{user?.name}</p>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{user?.email}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Full Name</label>
            <input className="input-field" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Currency</label>
            <select className="input-field" value={form.currency} onChange={e => setForm(f => ({ ...f, currency: e.target.value }))}>
              <option value="INR">INR – ₹</option>
              <option value="USD">USD – $</option>
              <option value="EUR">EUR – €</option>
              <option value="GBP">GBP – £</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>New Password</label>
            <input type="password" className="input-field" placeholder="Leave blank to keep"
              value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Confirm Password</label>
            <input type="password" className="input-field" placeholder="Confirm new password"
              value={form.confirm} onChange={e => setForm(f => ({ ...f, confirm: e.target.value }))} />
          </div>
        </div>

        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? <Loader2 size={15} className="animate-spin" /> : saved ? <><Check size={15} /> Saved!</> : <><Save size={15} /> Save Changes</>}
        </button>
      </form>

      {/* Theme */}
      <div className="glass p-6">
        <h2 className="font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Appearance</h2>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {theme === 'dark' ? <Moon size={20} className="text-purple-400" /> : <Sun size={20} className="text-yellow-400" />}
            <div>
              <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Switch your preferred theme</p>
            </div>
          </div>
          <button onClick={toggleTheme}
            className={`w-12 h-6 rounded-full transition-colors relative ${theme === 'dark' ? 'bg-purple-500' : 'bg-gray-200'}`}>
            <div className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${theme === 'dark' ? 'translate-x-6' : 'translate-x-0.5'}`} />
          </button>
        </div>
      </div>

      {/* Notifications */}
      <div className="glass p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-semibold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Bell size={18} /> Notifications
          </h2>
          {notifications.some(n => !n.is_read) && (
            <button className="btn-ghost text-xs py-1.5 px-3" onClick={markAllRead}>Mark all read</button>
          )}
        </div>

        {notifications.length === 0 ? (
          <p className="text-sm text-center py-6" style={{ color: 'var(--text-secondary)' }}>No notifications</p>
        ) : (
          <div className="space-y-3">
            {notifications.map(n => (
              <div key={n.id} className={`p-4 rounded-xl transition-colors ${!n.is_read ? 'border border-purple-500/30' : ''}`}
                style={{ background: n.is_read ? 'var(--bg-secondary)' : 'rgba(139,92,246,0.08)' }}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{n.title}</p>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>{n.message}</p>
                  </div>
                  {!n.is_read && <span className="w-2 h-2 rounded-full bg-purple-500 flex-shrink-0 mt-1.5" />}
                </div>
                <p className="text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>
                  {new Date(n.created_at).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

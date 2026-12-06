import { useEffect, useState } from 'react'
import api from '../services/api'
import { Download, FileText, FileSpreadsheet } from 'lucide-react'
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts'
import { format } from 'date-fns'

const COLORS = ['#7C3AED', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#06B6D4', '#F97316', '#6B7280']

export default function Reports() {
  const today = new Date()
  const [month, setMonth] = useState(today.getMonth() + 1)
  const [year, setYear] = useState(today.getFullYear())
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setError('')
    setLoading(true)
    api.get(`/reports/summary?month=${month}&year=${year}`)
      .then(r => { if (active) setData(r.data) })
      .catch(() => {
        if (active) {
          setData(null)
          setError('Could not load the report for this month.')
        }
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [month, year])

  const pieData = data ? Object.entries(data.by_category)
    .map(([cat, vals]) => ({ name: cat, value: vals.expense || 0 }))
    .filter(d => d.value > 0) : []

  const barData = data ? Object.entries(data.by_category)
    .map(([cat, vals]) => ({ name: cat, Income: vals.income || 0, Expense: vals.expense || 0 })) : []

  const downloadReport = async extension => {
    setError('')
    try {
      const response = await api.get(`/reports/export/${extension}`, { params: { month, year }, responseType: 'blob' })
      const url = URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = url
      link.download = `finnova_${month}_${year}.${extension}`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setError(`Could not download the ${extension.toUpperCase()} report.`)
    }
  }

  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null
    return (
      <div className="glass p-3 text-xs">
        <p className="font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>{payload[0].name}</p>
        <p style={{ color: payload[0].fill }}>₹{Number(payload[0].value).toLocaleString('en-IN')}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-stagger">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Reports</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>Analyse your spending patterns</p>
        </div>

        <div className="flex gap-3">
          <button className="btn-ghost text-sm" onClick={() => downloadReport('csv')}>
            <FileSpreadsheet size={15} /> Export CSV
          </button>
          <button className="btn-primary text-sm" onClick={() => downloadReport('pdf')}>
            <Download size={15} /> Export PDF
          </button>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

      {/* Month picker */}
      <div className="glass p-4 flex items-center gap-4">
        <select className="input-field w-36 text-sm" value={month} onChange={e => setMonth(Number(e.target.value))}>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i + 1} value={i + 1}>{format(new Date(2024, i, 1), 'MMMM')}</option>
          ))}
        </select>
        <select className="input-field w-28 text-sm" value={year} onChange={e => setYear(Number(e.target.value))}>
          {Array.from({ length: today.getFullYear() - 2022 }, (_, i) => 2023 + i).map(y => <option key={y}>{y}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-7 h-7 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : barData.length === 0 ? (
        <div className="glass text-center py-16" style={{ color: 'var(--text-secondary)' }}>
          <FileText size={40} className="mx-auto mb-3 opacity-30" />
          <p>No data for this period</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Pie chart */}
          <div className="glass p-6">
            <h3 className="font-semibold mb-6" style={{ color: 'var(--text-primary)' }}>Expense by Category</h3>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={70} outerRadius={110}
                  paddingAngle={3} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={{ stroke: 'var(--text-secondary)' }}>
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Bar chart */}
          <div className="glass p-6">
            <h3 className="font-semibold mb-6" style={{ color: 'var(--text-primary)' }}>Income vs Expense by Category</h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={barData} margin={{ bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 10 }} angle={-30} textAnchor="end" />
                <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 10 }} />
                <Tooltip content={({ active, payload, label }) => {
                  if (!active) return null
                  return <div className="glass p-3 text-xs">
                    <p className="font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>{label}</p>
                    {payload.map(p => <p key={p.name} style={{ color: p.fill }}>
                      {p.name}: ₹{Number(p.value).toLocaleString('en-IN')}
                    </p>)}
                  </div>
                }} />
                <Legend wrapperStyle={{ fontSize: 12, color: 'var(--text-secondary)' }} />
                <Bar dataKey="Income" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expense" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Category breakdown table */}
          <div className="glass p-6 lg:col-span-2">
            <h3 className="font-semibold mb-5" style={{ color: 'var(--text-primary)' }}>Category Breakdown</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    {['Category', 'Income', 'Expense', 'Net'].map(h => (
                      <th key={h} className="text-left pb-3 pr-6 text-xs font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--text-secondary)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(data.by_category).map(([cat, vals], i) => {
                    const net = (vals.income || 0) - (vals.expense || 0)
                    return (
                      <tr key={cat} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td className="py-3 pr-6">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                            <span style={{ color: 'var(--text-primary)' }}>{cat}</span>
                          </div>
                        </td>
                        <td className="py-3 pr-6 font-mono text-emerald-400">
                          {vals.income ? `+₹${Number(vals.income).toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className="py-3 pr-6 font-mono text-red-400">
                          {vals.expense ? `-₹${Number(vals.expense).toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className={`py-3 font-mono font-semibold ${net >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {net >= 0 ? '+' : ''}₹{Number(net).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

import type { ReactNode } from 'react'

interface StatCardProps {
  icon: ReactNode
  value: string | number
  label: string
  /** accent color for value text, defaults to cyan */
  color?: string
  trend?: {
    value: string
    up: boolean
  }
  loading?: boolean
}

export default function StatCard({ icon, value, label, color = '#00D4FF', trend, loading }: StatCardProps) {
  if (loading) {
    return (
      <div className="card" style={{ padding: '20px 24px' }}>
        <div className="skeleton" style={{ width: 32, height: 32, borderRadius: 8, marginBottom: 12 }} />
        <div className="skeleton" style={{ width: '60%', height: 28, marginBottom: 8 }} />
        <div className="skeleton" style={{ width: '80%', height: 14 }} />
      </div>
    )
  }

  return (
    <div
      className="card"
      style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 8 }}
    >
      {/* Icon */}
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: 8,
          background: `${color}1A`,
          border: `1px solid ${color}33`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: color,
          fontSize: 18,
          marginBottom: 4,
        }}
      >
        {icon}
      </div>

      {/* Value */}
      <div
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: 28,
          fontWeight: 700,
          color: color,
          lineHeight: 1,
          letterSpacing: '-0.02em',
        }}
      >
        {value}
      </div>

      {/* Label + trend */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{label}</span>
        {trend && (
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: trend.up ? '#00E676' : '#FF5252',
              background: trend.up ? 'rgba(0,230,118,0.1)' : 'rgba(255,82,82,0.1)',
              padding: '1px 6px',
              borderRadius: 4,
            }}
          >
            {trend.up ? '↑' : '↓'} {trend.value}
          </span>
        )}
      </div>
    </div>
  )
}

interface RiskBadgeProps {
  level: 'safe' | 'low' | 'medium' | 'high'
  score?: number
}

const CONFIG = {
  safe:   { label: '安全',   bg: 'rgba(0,230,118,0.12)',   color: '#00E676', border: 'rgba(0,230,118,0.35)'   },
  low:    { label: '低风险', bg: 'rgba(68,138,255,0.12)',  color: '#448AFF', border: 'rgba(68,138,255,0.35)'  },
  medium: { label: '中风险', bg: 'rgba(255,179,0,0.12)',   color: '#FFB300', border: 'rgba(255,179,0,0.35)'   },
  high:   { label: '高风险', bg: 'rgba(255,82,82,0.12)',   color: '#FF5252', border: 'rgba(255,82,82,0.35)'   },
} as const

export default function RiskBadge({ level, score }: RiskBadgeProps) {
  const cfg = CONFIG[level] ?? CONFIG.safe
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '2px 10px',
        borderRadius: 20,
        fontSize: 11,
        fontWeight: 600,
        letterSpacing: '0.04em',
        background: cfg.bg,
        color: cfg.color,
        border: `1px solid ${cfg.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          background: cfg.color,
          flexShrink: 0,
        }}
      />
      {cfg.label}
      {score !== undefined && (
        <span style={{ fontFamily: 'var(--font-mono)', opacity: 0.85 }}>
          {score.toFixed(2)}
        </span>
      )}
    </span>
  )
}

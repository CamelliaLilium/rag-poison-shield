import { useEffect, useState } from 'react'
import ReactECharts from 'echarts-for-react'
import { getStats } from '../api/client'
import type { StatsResponse } from '../api/client'
import StatCard from '../components/StatCard'
import RiskBadge from '../components/RiskBadge'
import { chartColors } from '../theme/colors'

const EMPTY_ACTIVITY = [
  { time: '—', event: '暂无活动记录', doc: '—', risk: 'safe' as const, detector: '—' },
]

function buildPieOption(data: Record<string, number>) {
  const entries = Object.entries(data)
  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      backgroundColor: '#1A2332',
      borderColor: '#1E2A3A',
      textStyle: { color: '#E8EDF5', fontSize: 12, fontFamily: "'Noto Sans SC'" },
      formatter: '{b}: {c} ({d}%)',
    },
    legend: {
      orient: 'vertical',
      right: 10,
      top: 'center',
      textStyle: { color: '#8899AA', fontSize: 11, fontFamily: "'Noto Sans SC'" },
    },
    series: [
      {
        name: '平台分布',
        type: 'pie',
        radius: ['45%', '70%'],
        center: ['38%', '50%'],
        avoidLabelOverlap: false,
        label: { show: false },
        emphasis: {
          label: { show: true, fontSize: 12, fontWeight: 'bold', color: '#E8EDF5' },
          itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0,0,0,0.5)' },
        },
        data: entries.map(([name, value], i) => ({
          name,
          value,
          itemStyle: { color: chartColors.series[i % chartColors.series.length] },
        })),
      },
    ],
  }
}

function buildBarOption(data: Record<string, number>) {
  const riskOrder = ['safe', 'low', 'medium', 'high']
  const riskLabels: Record<string, string> = { safe: '安全', low: '低风险', medium: '中风险', high: '高风险' }
  const riskColorsMap: Record<string, string> = {
    safe: '#00E676', low: '#448AFF', medium: '#FFB300', high: '#FF5252',
  }
  const categories = riskOrder.filter((k) => k in data)
  const values = categories.map((k) => data[k] ?? 0)

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#1A2332',
      borderColor: '#1E2A3A',
      textStyle: { color: '#E8EDF5', fontSize: 12, fontFamily: "'Noto Sans SC'" },
    },
    grid: { top: 20, bottom: 30, left: 40, right: 20 },
    xAxis: {
      type: 'category',
      data: categories.map((k) => riskLabels[k] ?? k),
      axisLine: { lineStyle: { color: '#2A3A4A' } },
      axisLabel: { color: '#8899AA', fontSize: 11 },
      splitLine: { show: false },
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisLabel: { color: '#8899AA', fontSize: 11 },
      splitLine: { lineStyle: { color: '#1E2A3A' } },
    },
    series: [
      {
        type: 'bar',
        data: values.map((v, i) => ({
          value: v,
          itemStyle: {
            color: riskColorsMap[categories[i]] ?? '#00D4FF',
            borderRadius: [4, 4, 0, 0],
          },
        })),
        barMaxWidth: 48,
      },
    ],
  }
}

export default function Dashboard() {
  const [stats, setStats] = useState<StatsResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getStats()
      .then(setStats)
      .catch((err) => {
        console.error('[Dashboard] getStats failed:', err)
        // Show zeros — makes it obvious backend is unreachable
        setStats({
          total_documents: 0,
          poisoned_documents: 0,
          clean_documents: 0,
          detection_rate: 0,
          platform_distribution: {},
          risk_distribution: {},
          last_scan_time: null,
        })
      })
      .finally(() => setLoading(false))
  }, [])

  const detectionPct = stats ? (stats.detection_rate * 100).toFixed(1) + '%' : '—'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Page title */}
      <div>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>
          系统概览
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
          RAG 知识库投毒检测系统实时监控面板
        </p>
      </div>

      {/* Stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
        <StatCard
          loading={loading}
          icon={<DocIcon />}
          value={stats?.total_documents ?? 0}
          label="知识库文档总数"
          color="#00D4FF"
        />
        <StatCard
          loading={loading}
          icon={<PoisonIcon />}
          value={stats?.poisoned_documents ?? 0}
          label="已检出投毒文档"
          color="#FF5252"
        />
        <StatCard
          loading={loading}
          icon={<ShieldIcon />}
          value={detectionPct}
          label="检测准确率"
          color="#00E676"
        />
        <StatCard
          loading={loading}
          icon={<ScanIcon />}
          value={stats?.clean_documents ?? 0}
          label="安全文档数量"
          color="#448AFF"
        />
      </div>

      {/* Charts row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div className="card" style={{ padding: 20 }}>
          <div style={{ marginBottom: 12 }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>平台来源分布</span>
            <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginLeft: 8 }}>知识库文档来源占比</span>
          </div>
          {loading ? (
            <div className="skeleton" style={{ height: 220 }} />
          ) : (
            <ReactECharts
              option={buildPieOption(stats?.platform_distribution ?? {})}
              style={{ height: 220 }}
              theme="dark"
            />
          )}
        </div>

        <div className="card" style={{ padding: 20 }}>
          <div style={{ marginBottom: 12 }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>风险等级分布</span>
            <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginLeft: 8 }}>文档风险评估统计</span>
          </div>
          {loading ? (
            <div className="skeleton" style={{ height: 220 }} />
          ) : (
            <ReactECharts
              option={buildBarOption(stats?.risk_distribution ?? {})}
              style={{ height: 220 }}
              theme="dark"
            />
          )}
        </div>
      </div>

      {/* Recent activity */}
      <div className="card" style={{ padding: 20 }}>
        <div style={{ marginBottom: 16 }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>近期活动记录</span>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>时间</th>
              <th>事件类型</th>
              <th>文档 ID</th>
              <th>风险等级</th>
              <th>检测器</th>
            </tr>
          </thead>
          <tbody>
            {EMPTY_ACTIVITY.map((row, i) => (
              <tr key={i}>
                <td>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)' }}>
                    {row.time}
                  </span>
                </td>
                <td>{row.event}</td>
                <td>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--cyan)' }}>
                    {row.doc}
                  </span>
                </td>
                <td>
                  <RiskBadge level={row.risk} />
                </td>
                <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{row.detector}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function DocIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  )
}
function PoisonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 3v4l-4 8a2 2 0 0 0 1.8 3h8.4a2 2 0 0 0 1.8-3l-4-8V3" />
      <path d="M9 3h6" />
    </svg>
  )
}
function ShieldIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  )
}
function ScanIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}

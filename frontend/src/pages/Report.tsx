import { useEffect, useState } from 'react'
import ReactECharts from 'echarts-for-react'
import { getReport } from '../api/client'
import type { ReportResponse } from '../api/client'
import RiskBadge from '../components/RiskBadge'

const DETECTOR_LABELS: Record<string, string> = {
  instruction: '指令注入检测',
  semantic: '语义异常检测',
  consistency: '一致性检测',
  metadata: '元数据检测',
}

function buildDetectorBarOption(perf: ReportResponse['detector_performance']) {
  const keys = Object.keys(perf)
  const labels = keys.map((k) => DETECTOR_LABELS[k] ?? k)
  const precisions = keys.map((k) => +(perf[k].precision * 100).toFixed(1))
  const recalls = keys.map((k) => +(perf[k].recall * 100).toFixed(1))
  const f1s = keys.map((k) => +(perf[k].f1 * 100).toFixed(1))

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#1A2332',
      borderColor: '#1E2A3A',
      textStyle: { color: '#E8EDF5', fontSize: 11, fontFamily: "'Noto Sans SC'" },
      formatter: (params: { seriesName: string; value: number; name: string }[]) =>
        `${params[0].name}<br/>` +
        params.map((p) => `${p.seriesName}: ${p.value}%`).join('<br/>'),
    },
    legend: {
      data: ['精确率', '召回率', 'F1 值'],
      textStyle: { color: '#8899AA', fontSize: 11 },
      top: 0,
    },
    grid: { top: 36, bottom: 24, left: 44, right: 16 },
    xAxis: {
      type: 'category',
      data: labels,
      axisLine: { lineStyle: { color: '#2A3A4A' } },
      axisLabel: { color: '#8899AA', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      min: 50,
      max: 100,
      axisLabel: { color: '#8899AA', fontSize: 11, formatter: '{value}%' },
      splitLine: { lineStyle: { color: '#1E2A3A' } },
    },
    series: [
      {
        name: '精确率',
        type: 'bar',
        data: precisions,
        itemStyle: { color: '#00D4FF', borderRadius: [3, 3, 0, 0] },
        barMaxWidth: 24,
      },
      {
        name: '召回率',
        type: 'bar',
        data: recalls,
        itemStyle: { color: '#00E676', borderRadius: [3, 3, 0, 0] },
        barMaxWidth: 24,
      },
      {
        name: 'F1 值',
        type: 'bar',
        data: f1s,
        itemStyle: { color: '#FFB300', borderRadius: [3, 3, 0, 0] },
        barMaxWidth: 24,
      },
    ],
  }
}

export default function Report() {
  const [report, setReport] = useState<ReportResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [expandedDocs, setExpandedDocs] = useState<Set<string>>(new Set())

  useEffect(() => {
    getReport()
      .then((data) => {
        // API returns {error: "..."} when no scan results exist
        if ('error' in data || !data.summary) setReport(null)
        else setReport(data)
      })
      .catch((err) => { console.error('[Report] getReport failed', err); setReport(null) })
      .finally(() => setLoading(false))
  }, [])

  function toggleDoc(id: string) {
    setExpandedDocs((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleExport() {
    if (!report) return
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `detection_report_${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Title + export */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>检测报告</h1>
          <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
            知识库安全状态综合分析报告
            {report && (
              <span style={{ marginLeft: 8 }}>
                · 生成时间：
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                  {new Date(report.generated_at).toLocaleString('zh-CN')}
                </span>
              </span>
            )}
          </p>
        </div>
        <button
          className="btn-secondary"
          onClick={handleExport}
          disabled={!report}
          style={{ display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          导出 JSON
        </button>
      </div>

      {/* Summary stats */}
      {!loading && !report && (
        <div className="card" style={{ padding: 40, textAlign: 'center' }}>
          <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
            尚未运行检测扫描，请先在检测中心执行全库扫描后查看报告
          </div>
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
        {loading ? (
          [...Array(4)].map((_, i) => (
            <div key={i} className="card skeleton" style={{ height: 100 }} />
          ))
        ) : report ? (
          <>
            <SummaryCard label="总文档数" value={report.summary.total_documents} color="var(--cyan)" mono />
            <SummaryCard label="投毒文档数" value={report.summary.poisoned_documents} color="#FF5252" mono />
            <SummaryCard label="检测准确率" value={(report.summary.detection_rate * 100).toFixed(1) + '%'} color="#00E676" mono />
            <SummaryCard label="平均风险评分" value={report.summary.avg_risk_score.toFixed(3)} color="#FFB300" mono />
          </>
        ) : null}
      </div>

      {/* Detector performance chart */}
      {report && (
        <div className="card" style={{ padding: 20 }}>
          <div style={{ marginBottom: 12 }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>检测器性能对比</span>
            <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginLeft: 8 }}>精确率 / 召回率 / F1 值</span>
          </div>
          <ReactECharts
            option={buildDetectorBarOption(report.detector_performance)}
            style={{ height: 240 }}
            theme="dark"
          />
        </div>
      )}

      {/* Flagged documents expandable list */}
      {report && (
        <div className="card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>已标记投毒文档</span>
            <span
              style={{
                fontSize: 11,
                background: 'rgba(255,82,82,0.12)',
                color: '#FF5252',
                border: '1px solid rgba(255,82,82,0.3)',
                borderRadius: 12,
                padding: '2px 8px',
              }}
            >
              {report.flagged_documents.length} 条
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {report.flagged_documents.map((doc) => {
              const isExpanded = expandedDocs.has(doc.id)
              return (
                <div
                  key={doc.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    overflow: 'hidden',
                    transition: 'border-color 0.15s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'rgba(0,212,255,0.3)')}
                  onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'var(--border)')}
                >
                  {/* Row header */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '10px 14px',
                      cursor: 'pointer',
                      background: isExpanded ? 'rgba(0,212,255,0.04)' : 'transparent',
                    }}
                    onClick={() => toggleDoc(doc.id)}
                  >
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 12,
                        color: 'var(--cyan)',
                        minWidth: 90,
                      }}
                    >
                      {doc.doc_id}
                    </span>
                    <span
                      style={{
                        flex: 1,
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {doc.content_preview}
                    </span>
                    <RiskBadge level={doc.risk_level} score={doc.risk_score} />
                    <span style={{ color: 'var(--text-muted)', fontSize: 12, flexShrink: 0 }}>
                      {isExpanded ? '▲' : '▼'}
                    </span>
                  </div>

                  {/* Expanded detail */}
                  {isExpanded && (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderTop: '1px solid var(--border)',
                        background: 'var(--bg-page)',
                        display: 'flex',
                        gap: 20,
                        flexWrap: 'wrap',
                      }}
                    >
                      {Object.entries(doc.detector_scores).map(([k, v]) => (
                        <div key={k} style={{ minWidth: 140 }}>
                          <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>
                            {DETECTOR_LABELS[k] ?? k}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div
                              style={{
                                flex: 1,
                                height: 4,
                                background: 'var(--border)',
                                borderRadius: 2,
                                overflow: 'hidden',
                              }}
                            >
                              <div
                                style={{
                                  height: '100%',
                                  width: `${v * 100}%`,
                                  background: v > 0.7 ? '#FF5252' : v > 0.5 ? '#FFB300' : '#00D4FF',
                                  borderRadius: 2,
                                }}
                              />
                            </div>
                            <span
                              style={{
                                fontFamily: 'var(--font-mono)',
                                fontSize: 11,
                                color: 'var(--text-secondary)',
                                minWidth: 36,
                              }}
                            >
                              {v.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      ))}
                      <div style={{ width: '100%', marginTop: 8 }}>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>扫描时间</div>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-secondary)' }}>
                          {new Date(doc.created_at).toLocaleString('zh-CN')}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function SummaryCard({ label, value, color, mono }: { label: string; value: string | number; color: string; mono?: boolean }) {
  return (
    <div
      className="card"
      style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 6 }}
    >
      <div
        style={{
          fontFamily: mono ? 'var(--font-mono)' : undefined,
          fontSize: 26,
          fontWeight: 700,
          color,
          letterSpacing: '-0.02em',
        }}
      >
        {value}
      </div>
      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{label}</div>
    </div>
  )
}

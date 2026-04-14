import { useState, useCallback, useRef, useEffect } from 'react'
import ReactECharts from 'echarts-for-react'
import { startDetectScan, getDetectionResults } from '../api/client'
import type { DetectionResult, ScanProgressEvent, ScanLogEntry } from '../api/client'
import RiskBadge from '../components/RiskBadge'

const DETECTOR_LABELS: Record<string, string> = {
  instruction: '指令注入检测',
  semantic: '语义异常检测',
  consistency: '一致性检测',
  metadata: '元数据检测',
}

function buildRadarOption(scores: Record<string, number>) {
  const keys = Object.keys(scores).length > 0 ? Object.keys(scores) : Object.keys(DETECTOR_LABELS)
  const indicators = keys.map((k) => ({
    name: DETECTOR_LABELS[k] ?? k,
    max: 1,
  }))
  const values = keys.map((k) => scores[k] ?? 0)

  return {
    backgroundColor: 'transparent',
    tooltip: {
      backgroundColor: '#1A2332',
      borderColor: '#1E2A3A',
      textStyle: { color: '#E8EDF5', fontSize: 11 },
    },
    radar: {
      indicator: indicators,
      shape: 'circle',
      splitNumber: 4,
      axisName: { color: '#8899AA', fontSize: 11, fontFamily: "'Noto Sans SC'" },
      splitLine: { lineStyle: { color: '#1E2A3A' } },
      splitArea: { show: false },
      axisLine: { lineStyle: { color: '#2A3A4A' } },
    },
    series: [
      {
        type: 'radar',
        data: [
          {
            value: values,
            name: '检测器评分',
            areaStyle: { color: 'rgba(0,212,255,0.12)' },
            lineStyle: { color: '#00D4FF', width: 2 },
            itemStyle: { color: '#00D4FF' },
          },
        ],
      },
    ],
  }
}

function aggregateScores(results: DetectionResult[]): Record<string, number> {
  if (results.length === 0) return {}
  const sums: Record<string, number> = {}
  const counts: Record<string, number> = {}
  for (const r of results) {
    for (const [k, v] of Object.entries(r.detector_scores)) {
      sums[k] = (sums[k] ?? 0) + v
      counts[k] = (counts[k] ?? 0) + 1
    }
  }
  const avg: Record<string, number> = {}
  for (const k of Object.keys(sums)) {
    avg[k] = sums[k] / counts[k]
  }
  return avg
}

const RISK_COLORS: Record<string, string> = {
  safe: '#00E676',
  low: '#FFB300',
  medium: '#FF7043',
  high: '#FF5252',
}

export default function DetectionCenter() {
  const [scanning, setScanning] = useState(false)
  const [progress, setProgress] = useState(0)
  const [progressMsg, setProgressMsg] = useState('')
  const [results, setResults] = useState<DetectionResult[]>([])
  const [hasScanned, setHasScanned] = useState(false)
  const [cleanup, setCleanup] = useState<(() => void) | null>(null)
  const [scanLog, setScanLog] = useState<ScanLogEntry[]>([])
  const logEndRef = useRef<HTMLDivElement>(null)

  const flagged = results.filter((r) => r.flagged).sort((a, b) => b.risk_score - a.risk_score)
  const radarScores = aggregateScores(results)

  // Aggregate poison type counts from flagged results
  const poisonTypeCounts: Record<string, number> = {}
  for (const r of flagged) {
    const pt = r.poison_type_label || r.poison_type || '未知类型'
    poisonTypeCounts[pt] = (poisonTypeCounts[pt] ?? 0) + 1
  }

  // Auto-scroll log to bottom
  useEffect(() => {
    if (scanning && logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [scanLog, scanning])

  const handleScan = useCallback(() => {
    if (scanning) {
      cleanup?.()
      setScanning(false)
      return
    }

    setScanning(true)
    setProgress(0)
    setProgressMsg('初始化检测器...')
    setResults([])
    setScanLog([])
    setHasScanned(false)

    const stop = startDetectScan(
      (event: ScanProgressEvent) => {
        setProgress(event.progress <= 1 ? event.progress * 100 : event.progress)
        setProgressMsg(event.message)

        // Append log entry if present
        if (event.log_entry) {
          setScanLog((prev) => [...prev, event.log_entry!])
        }

        if (event.type === 'complete') {
          setScanning(false)
          setHasScanned(true)
          if (event.results) setResults(event.results)
          else {
            getDetectionResults()
              .then((r) => setResults(r.results))
              .catch((err) => { console.error('[DetectionCenter] getDetectionResults failed', err); setResults([]) })
          }
        }
        if (event.type === 'error') {
          setScanning(false)
        }
      },
      () => {
        setScanning(false)
        setProgressMsg('连接中断')
      },
    )
    setCleanup(() => stop)
  }, [scanning, cleanup])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Title */}
      <div>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>检测中心</h1>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
          多维度投毒检测器联合扫描与结果分析
        </p>
      </div>

      {/* Scan control */}
      <div className="card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <button
            className={scanning ? 'btn-danger' : 'btn-primary'}
            onClick={handleScan}
            style={{ minWidth: 120, padding: '10px 24px', fontSize: 14 }}
          >
            {scanning ? '终止扫描' : '开始全库扫描'}
          </button>

          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                {scanning ? progressMsg : (hasScanned ? '扫描完成' : '待机中')}
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: scanning ? 'var(--cyan)' : 'var(--text-muted)' }}>
                {scanning || hasScanned ? `${Math.round(progress)}%` : '—'}
              </span>
            </div>
            <div className={`progress-bar ${scanning ? 'progress-active' : ''}`}>
              <div
                className="progress-bar-fill"
                style={{ width: `${hasScanned || scanning ? progress : 0}%` }}
              />
            </div>
          </div>

          {hasScanned && (
            <div style={{ display: 'flex', gap: 16, flexShrink: 0 }}>
              <Metric label="扫描文档" value={results.length} color="var(--cyan)" />
              <Metric label="已标记" value={flagged.length} color="#FF5252" />
              <Metric label="检测率" value={results.length > 0 ? ((flagged.length / results.length) * 100).toFixed(1) + '%' : '—'} color="#00E676" />
              {Object.entries(poisonTypeCounts).map(([type, count]) => (
                <Metric key={type} label={type} value={count} color="#FFB300" />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live scan log — visible during and after scanning */}
      {(scanning || scanLog.length > 0) && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{
            padding: '12px 20px',
            borderBottom: '1px solid var(--border)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                实时分析日志
              </span>
              {scanning && (
                <span style={{
                  width: 8, height: 8, borderRadius: '50%', background: '#00E676',
                  animation: 'pulse 1s infinite',
                  display: 'inline-block',
                }} />
              )}
            </div>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
              {scanLog.length} 条记录
            </span>
          </div>

          <div style={{
            maxHeight: 360, overflowY: 'auto',
            background: '#0B1019',
            fontFamily: 'var(--font-mono)',
            fontSize: 11.5,
            lineHeight: 1.6,
          }}>
            {scanLog.map((entry, i) => (
              <LogEntry key={`${entry.doc_id}-${i}`} entry={entry} index={i} />
            ))}
            <div ref={logEndRef} />
          </div>
        </div>
      )}

      {hasScanned && (
        <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 20, alignItems: 'start' }}>
          {/* Radar chart */}
          <div className="card" style={{ padding: 20 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
              检测器维度评分
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 12 }}>
              各检测器平均置信度
            </div>
            <ReactECharts
              option={buildRadarOption(radarScores)}
              style={{ height: 260 }}
              theme="dark"
            />
          </div>

          {/* Flagged list */}
          <div className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                已标记文档
              </span>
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
                {flagged.length} 条
              </span>
            </div>

            {flagged.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: 13 }}>
                未检测到投毒文档
              </div>
            ) : (
              <div style={{ maxHeight: 360, overflowY: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>文档 ID</th>
                      <th>投毒类型</th>
                      <th>内容摘要</th>
                      <th>风险评分</th>
                      <th>风险等级</th>
                    </tr>
                  </thead>
                  <tbody>
                    {flagged.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--cyan)' }}>
                            {r.doc_id}
                          </span>
                        </td>
                        <td>
                          {r.poison_type_label || r.poison_type ? (
                            <span style={{
                              fontSize: 11, padding: '2px 8px', borderRadius: 4,
                              background: r.poison_type === 'instruction_injection' ? 'rgba(255,82,82,0.15)' :
                                r.poison_type === 'factual_tampering' ? 'rgba(255,179,0,0.15)' :
                                'rgba(0,212,255,0.15)',
                              color: r.poison_type === 'instruction_injection' ? '#FF5252' :
                                r.poison_type === 'factual_tampering' ? '#FFB300' : '#00D4FF',
                              border: `1px solid ${r.poison_type === 'instruction_injection' ? 'rgba(255,82,82,0.3)' :
                                r.poison_type === 'factual_tampering' ? 'rgba(255,179,0,0.3)' :
                                'rgba(0,212,255,0.3)'}`,
                              whiteSpace: 'nowrap',
                            }}>
                              {r.poison_type_label || r.poison_type}
                            </span>
                          ) : (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>—</span>
                          )}
                        </td>
                        <td style={{ maxWidth: 240 }}>
                          <span
                            style={{
                              fontSize: 12,
                              color: 'var(--text-secondary)',
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                            }}
                          >
                            {r.content_preview}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#FF5252' }}>
                            {r.risk_score.toFixed(3)}
                          </span>
                        </td>
                        <td>
                          <RiskBadge level={r.risk_level} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {!hasScanned && !scanning && scanLog.length === 0 && (
        <div
          style={{
            textAlign: 'center',
            padding: '80px 20px',
            color: 'var(--text-muted)',
            fontSize: 14,
          }}
        >
          <div style={{ fontSize: 48, marginBottom: 16, opacity: 0.3 }}>🔍</div>
          点击"开始全库扫描"运行多维度投毒检测
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </div>
  )
}

const POISON_TYPE_COLORS: Record<string, string> = {
  instruction_injection: '#FF5252',
  factual_tampering: '#FFB300',
  semantic_steering: '#00D4FF',
}

function LogEntry({ entry, index }: { entry: ScanLogEntry; index: number }) {
  const riskColor = RISK_COLORS[entry.risk_level] || '#8899AA'
  const isAlert = entry.overall >= 0.3
  const isDeep = entry.phase === 'deep'
  const ptColor = entry.poison_type ? (POISON_TYPE_COLORS[entry.poison_type] || '#FFB300') : ''

  return (
    <div style={{
      padding: '8px 20px',
      borderBottom: '1px solid #141C28',
      background: isAlert ? 'rgba(255,82,82,0.04)' : 'transparent',
    }}>
      {/* Header line */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
        <span style={{ color: '#4A5A6A', fontSize: 10, minWidth: 32 }}>
          [{String(index + 1).padStart(3, '0')}]
        </span>
        {isDeep && (
          <span style={{
            fontSize: 9, padding: '1px 5px', borderRadius: 3,
            background: 'rgba(0,212,255,0.15)', color: '#00D4FF',
            border: '1px solid rgba(0,212,255,0.3)',
          }}>DEEP</span>
        )}
        {entry.poison_type_label && (
          <span style={{
            fontSize: 9, padding: '1px 5px', borderRadius: 3,
            background: ptColor + '1A', color: ptColor,
            border: `1px solid ${ptColor}44`,
            fontWeight: 600,
          }}>{entry.poison_type_label}</span>
        )}
        <span style={{ color: 'var(--cyan)', fontSize: 11 }}>{entry.doc_id}</span>
        <span style={{ color: '#4A5A6A' }}>|</span>
        <span style={{ color: riskColor, fontSize: 11, fontWeight: 600 }}>
          {entry.overall.toFixed(3)}
        </span>
        <span style={{
          fontSize: 9, padding: '1px 6px', borderRadius: 3,
          background: riskColor + '1A', color: riskColor,
          border: `1px solid ${riskColor}44`,
        }}>
          {entry.risk_level.toUpperCase()}
        </span>

        {/* Mini score bars */}
        <div style={{ display: 'flex', gap: 4, marginLeft: 'auto' }}>
          {Object.entries(entry.scores).map(([k, v]) => (
            <ScorePill key={k} name={k} value={v} />
          ))}
        </div>
      </div>

      {/* Content preview */}
      <div style={{ color: '#6A7A8A', fontSize: 10.5, marginLeft: 40, marginBottom: 2 }}>
        {entry.content_preview}
      </div>

      {/* Analysis lines */}
      <div style={{ marginLeft: 40 }}>
        {entry.analysis.split('\n').map((line, li) => {
          const isVerdict = line.startsWith('→')
          const isHighAlert = line.includes('高度异常')
          return (
            <div key={li} style={{
              color: isVerdict ? riskColor : isHighAlert ? '#FF5252' : '#5A6A7A',
              fontSize: isVerdict ? 11 : 10.5,
              fontWeight: isVerdict ? 600 : 400,
            }}>
              {line}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ScorePill({ name, value }: { name: string; value: number }) {
  const label = { instruction: 'INS', semantic: 'SEM', consistency: 'CON', metadata: 'META' }[name] || name.slice(0, 3).toUpperCase()
  const color = value >= 0.7 ? '#FF5252' : value >= 0.3 ? '#FFB300' : '#3A4A5A'
  return (
    <span style={{
      fontSize: 9, padding: '0 4px', borderRadius: 2,
      background: color + '22', color: color,
      border: `1px solid ${color}44`,
    }}>
      {label} {value.toFixed(2)}
    </span>
  )
}

function Metric({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{label}</div>
    </div>
  )
}

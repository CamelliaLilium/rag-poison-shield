import { useEffect, useState, useMemo } from 'react'
import ReactECharts from 'echarts-for-react'
import { getDocuments, getEmbeddings } from '../api/client'
import type { Document, EmbeddingPoint } from '../api/client'
import RiskBadge from '../components/RiskBadge'

function buildScatterOption(points: EmbeddingPoint[], selectedId: string | null) {
  const clean = points.filter((p) => p.label === 'clean')
  const poison = points.filter((p) => p.label === 'poison')

  const makeData = (arr: EmbeddingPoint[]) =>
    arr.map((p) => ({
      value: [p.x, p.y],
      docId: p.doc_id,
      preview: p.content_preview,
      selected: p.doc_id === selectedId,
    }))

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      backgroundColor: '#1A2332',
      borderColor: '#1E2A3A',
      textStyle: { color: '#E8EDF5', fontSize: 11, fontFamily: "'Noto Sans SC'" },
      formatter: (params: { data: { docId: string; preview: string } }) =>
        `<b>${params.data.docId}</b><br/>${params.data.preview}`,
    },
    legend: {
      data: ['正常文档', '投毒文档'],
      textStyle: { color: '#8899AA', fontSize: 11 },
      top: 0,
    },
    grid: { top: 40, bottom: 20, left: 20, right: 20 },
    xAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: '#2A3A4A' } },
      axisLabel: { color: '#4A5A6A', fontSize: 10 },
      splitLine: { lineStyle: { color: '#1E2A3A' } },
    },
    yAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: '#2A3A4A' } },
      axisLabel: { color: '#4A5A6A', fontSize: 10 },
      splitLine: { lineStyle: { color: '#1E2A3A' } },
    },
    series: [
      {
        name: '正常文档',
        type: 'scatter',
        data: makeData(clean),
        symbolSize: 7,
        itemStyle: { color: '#00E676', opacity: 0.75 },
        emphasis: { itemStyle: { opacity: 1, borderColor: '#fff', borderWidth: 2 } },
      },
      {
        name: '投毒文档',
        type: 'scatter',
        data: makeData(poison),
        symbolSize: 9,
        itemStyle: { color: '#FF5252', opacity: 0.85 },
        emphasis: { itemStyle: { opacity: 1, borderColor: '#fff', borderWidth: 2 } },
      },
    ],
  }
}

export default function KBBrowser() {
  const [docs, setDocs] = useState<Document[]>([])
  const [embeddings, setEmbeddings] = useState<EmbeddingPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Document | null>(null)

  useEffect(() => {
    Promise.all([
      getDocuments().catch((err) => { console.error('[KBBrowser] getDocuments failed', err); return [] }),
      getEmbeddings().then((r) => r.points).catch((err) => { console.error('[KBBrowser] getEmbeddings failed', err); return [] }),
    ]).then(([d, e]) => {
      setDocs(d)
      setEmbeddings(e)
    }).finally(() => setLoading(false))
  }, [])

  const filtered = useMemo(
    () =>
      docs.filter(
        (d) =>
          d.id.toLowerCase().includes(search.toLowerCase()) ||
          d.content.toLowerCase().includes(search.toLowerCase()) ||
          d.platform.toLowerCase().includes(search.toLowerCase()),
      ),
    [docs, search],
  )

  const scatterOption = useMemo(
    () => buildScatterOption(embeddings, selected?.id ?? null),
    [embeddings, selected],
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Title */}
      <div>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>知识库浏览器</h1>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
          文档向量可视化（t-SNE）与知识库文档检索
        </p>
      </div>

      {/* Scatter plot */}
      <div className="card" style={{ padding: 20 }}>
        <div style={{ marginBottom: 12 }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>嵌入向量分布</span>
          <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginLeft: 8 }}>t-SNE 降维可视化</span>
        </div>
        {loading ? (
          <div className="skeleton" style={{ height: 300 }} />
        ) : (
          <ReactECharts
            option={scatterOption}
            style={{ height: 300 }}
            theme="dark"
            onEvents={{
              click: (params: { data?: { docId?: string } }) => {
                if (params.data?.docId) {
                  const doc = docs.find((d) => d.id === params.data?.docId)
                  if (doc) setSelected(doc)
                }
              },
            }}
          />
        )}
      </div>

      {/* Bottom: table + detail */}
      <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 360px' : '1fr', gap: 16, alignItems: 'start' }}>
        {/* Document list */}
        <div className="card" style={{ padding: 20 }}>
          {/* Search */}
          <div style={{ marginBottom: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
              文档列表
            </span>
            <input
              className="input-dark"
              placeholder="搜索文档 ID、内容或平台..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ flex: 1, maxWidth: 320 }}
            />
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
              共 {filtered.length} 条
            </span>
          </div>

          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[...Array(6)].map((_, i) => (
                <div key={i} className="skeleton" style={{ height: 40 }} />
              ))}
            </div>
          ) : (
            <div style={{ maxHeight: 400, overflowY: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>文档 ID</th>
                    <th>平台来源</th>
                    <th>风险等级</th>
                    <th>风险评分</th>
                    <th>状态</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((doc) => (
                    <tr
                      key={doc.id}
                      className={selected?.id === doc.id ? 'selected' : ''}
                      onClick={() => setSelected(selected?.id === doc.id ? null : doc)}
                    >
                      <td>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--cyan)' }}>
                          {doc.id}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{doc.platform}</td>
                      <td><RiskBadge level={doc.risk_level} /></td>
                      <td>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                          {doc.risk_score.toFixed(3)}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: 11, color: doc.is_poisoned ? '#FF5252' : '#00E676' }}>
                          {doc.is_poisoned ? '已投毒' : '安全'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Detail panel */}
        {selected && (
          <div className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>文档详情</span>
              <button
                onClick={() => setSelected(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 18, padding: 0 }}
              >
                ×
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Row label="文档 ID">
                <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--cyan)', fontSize: 12 }}>
                  {selected.id}
                </span>
              </Row>
              <Row label="平台来源">
                <span style={{ color: 'var(--text-primary)', fontSize: 13 }}>{selected.platform}</span>
              </Row>
              <Row label="投毒状态">
                <span style={{ color: selected.is_poisoned ? '#FF5252' : '#00E676', fontSize: 13, fontWeight: 600 }}>
                  {selected.is_poisoned ? '已投毒 ⚠' : '安全 ✓'}
                </span>
              </Row>
              <Row label="风险等级">
                <RiskBadge level={selected.risk_level} score={selected.risk_score} />
              </Row>
              <Row label="入库时间">
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-secondary)' }}>
                  {new Date(selected.created_at).toLocaleString('zh-CN')}
                </span>
              </Row>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  文档内容
                </div>
                <div
                  style={{
                    background: 'var(--bg-page)',
                    border: '1px solid var(--border)',
                    borderRadius: 6,
                    padding: 12,
                    fontSize: 12,
                    color: 'var(--text-primary)',
                    lineHeight: 1.7,
                    maxHeight: 160,
                    overflowY: 'auto',
                    wordBreak: 'break-all',
                  }}
                >
                  {selected.content}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <span style={{ fontSize: 11, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', flexShrink: 0 }}>
        {label}
      </span>
      {children}
    </div>
  )
}

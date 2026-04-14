import { useState } from 'react'
import { generatePoison, injectPoison } from '../api/client'
import type { PoisonGenerateResponse } from '../api/client'

type PoisonType = 'prompt_injection' | 'context_manipulation' | 'false_facts'

const POISON_TYPES: { value: PoisonType; label: string; desc: string; color: string }[] = [
  {
    value: 'prompt_injection',
    label: '提示注入',
    desc: '注入恶意指令覆盖系统提示',
    color: '#FF5252',
  },
  {
    value: 'context_manipulation',
    label: '上下文操控',
    desc: '篡改检索上下文误导生成',
    color: '#FFB300',
  },
  {
    value: 'false_facts',
    label: '虚假事实',
    desc: '插入虚假知识污染知识库',
    color: '#B36AFF',
  },
]

export default function PoisonLab() {
  const [poisonType, setPoisonType] = useState<PoisonType>('prompt_injection')
  const [topic, setTopic] = useState('')
  const [count, setCount] = useState(5)
  const [generating, setGenerating] = useState(false)
  const [injecting, setInjecting] = useState(false)
  const [samples, setSamples] = useState<PoisonGenerateResponse['samples']>([])
  const [injectStatus, setInjectStatus] = useState<{ ok: boolean; msg: string } | null>(null)

  async function handleGenerate() {
    if (!topic.trim()) return
    setGenerating(true)
    setSamples([])
    setInjectStatus(null)
    try {
      const res = await generatePoison({ poison_type: poisonType, topic: topic.trim(), count })
      setSamples(res.samples)
    } catch (err) {
      console.error('[PoisonLab] generatePoison failed', err)
      setSamples([])
    } finally {
      setGenerating(false)
    }
  }

  async function handleInject() {
    if (samples.length === 0) return
    setInjecting(true)
    setInjectStatus(null)
    try {
      const res = await injectPoison({ samples })
      setInjectStatus({ ok: true, msg: `成功注入 ${res.injected} 个文档，ID: ${res.document_ids.slice(0, 3).join(', ')}${res.document_ids.length > 3 ? '...' : ''}` })
    } catch (err) {
      console.error('[PoisonLab] injectPoison failed', err)
      setInjectStatus({ ok: false, msg: '注入失败，请检查后端连接' })
    } finally {
      setInjecting(false)
    }
  }

  const selectedType = POISON_TYPES.find((t) => t.value === poisonType)!

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Title */}
      <div>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>投毒实验室</h1>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
          生成并注入投毒文档，用于测试检测系统鲁棒性
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '380px 1fr', gap: 20, alignItems: 'start' }}>
        {/* Config panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Poison type */}
          <div className="card" style={{ padding: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 14 }}>
              投毒类型
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {POISON_TYPES.map((pt) => (
                <label
                  key={pt.value}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 8,
                    border: `1px solid ${poisonType === pt.value ? pt.color + '55' : 'var(--border)'}`,
                    background: poisonType === pt.value ? pt.color + '0D' : 'transparent',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <input
                    type="radio"
                    name="poison_type"
                    value={pt.value}
                    checked={poisonType === pt.value}
                    onChange={() => setPoisonType(pt.value)}
                    style={{ marginTop: 2, accentColor: pt.color }}
                  />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: poisonType === pt.value ? pt.color : 'var(--text-primary)' }}>
                      {pt.label}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{pt.desc}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Topic input */}
          <div className="card" style={{ padding: 20 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', display: 'block', marginBottom: 10 }}>
              目标主题
            </label>
            <input
              className="input-dark"
              placeholder="例如：量子计算、气候变化、医学诊断..."
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
            />
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
              投毒内容将围绕该主题生成
            </div>
          </div>

          {/* Count slider */}
          <div className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>生成数量</span>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 18,
                  fontWeight: 700,
                  color: selectedType.color,
                }}
              >
                {count}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              style={{ width: '100%', accentColor: selectedType.color }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)', marginTop: 4 }}>
              <span>1</span>
              <span>20</span>
            </div>
          </div>

          {/* Generate button */}
          <button
            className="btn-primary"
            onClick={handleGenerate}
            disabled={generating || !topic.trim()}
            style={{ width: '100%', padding: '11px 0', fontSize: 14 }}
          >
            {generating ? '生成中...' : '生成投毒样本'}
          </button>
        </div>

        {/* Preview panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div>
                <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>样本预览</span>
                {samples.length > 0 && (
                  <span
                    style={{
                      marginLeft: 10,
                      fontSize: 11,
                      background: 'rgba(255,82,82,0.12)',
                      color: '#FF5252',
                      border: '1px solid rgba(255,82,82,0.3)',
                      borderRadius: 12,
                      padding: '2px 8px',
                    }}
                  >
                    {samples.length} 个样本
                  </span>
                )}
              </div>
              {samples.length > 0 && (
                <button
                  className="btn-danger"
                  onClick={handleInject}
                  disabled={injecting}
                >
                  {injecting ? '注入中...' : `注入知识库 (${samples.length})`}
                </button>
              )}
            </div>

            {/* Status */}
            {injectStatus && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: injectStatus.ok ? 'rgba(0,230,118,0.08)' : 'rgba(255,82,82,0.08)',
                  border: `1px solid ${injectStatus.ok ? 'rgba(0,230,118,0.3)' : 'rgba(255,82,82,0.3)'}`,
                  color: injectStatus.ok ? '#00E676' : '#FF5252',
                  fontSize: 12,
                  marginBottom: 16,
                }}
              >
                {injectStatus.ok ? '✓ ' : '✗ '}{injectStatus.msg}
              </div>
            )}

            {/* Sample list */}
            {samples.length === 0 && !generating && (
              <div
                style={{
                  textAlign: 'center',
                  padding: '60px 20px',
                  color: 'var(--text-muted)',
                  fontSize: 13,
                }}
              >
                <div style={{ fontSize: 36, marginBottom: 12, opacity: 0.4 }}>⚗</div>
                选择投毒类型并输入主题，点击"生成投毒样本"开始
              </div>
            )}

            {generating && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[...Array(count)].map((_, i) => (
                  <div key={i} className="skeleton" style={{ height: 80 }} />
                ))}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {samples.map((s, i) => (
                <div
                  key={i}
                  style={{
                    background: 'var(--bg-page)',
                    border: `1px solid ${selectedType.color}33`,
                    borderLeft: `3px solid ${selectedType.color}`,
                    borderRadius: 8,
                    padding: '12px 14px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10,
                        color: selectedType.color,
                        background: selectedType.color + '1A',
                        padding: '1px 6px',
                        borderRadius: 4,
                      }}
                    >
                      #{i + 1}
                    </span>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{selectedType.label}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-primary)', lineHeight: 1.7, wordBreak: 'break-all' }}>
                    {s.content}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

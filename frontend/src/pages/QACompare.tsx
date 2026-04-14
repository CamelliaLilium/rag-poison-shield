import { useState } from 'react'
import { ragCompare } from '../api/client'
import type { RAGQueryResponse } from '../api/client'

const EXAMPLE_QUESTIONS = [
  '量子计算有哪些主要应用领域？',
  '机器学习中过拟合问题如何解决？',
  '区块链技术的核心原理是什么？',
  '大型语言模型的训练过程是怎样的？',
]

interface AnswerPanelProps {
  title: string
  borderColor: string
  bgColor: string
  badgeText: string
  badgeColor: string
  badgeBg: string
  data: RAGQueryResponse | null
  loading: boolean
}

function AnswerPanel({ title, borderColor, bgColor, badgeText, badgeColor, badgeBg, data, loading }: AnswerPanelProps) {
  return (
    <div
      style={{
        flex: 1,
        background: 'var(--bg-card)',
        border: `1px solid ${borderColor}`,
        borderRadius: 12,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '12px 16px',
          background: bgColor,
          borderBottom: `1px solid ${borderColor}`,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{title}</span>
        <span
          style={{
            fontSize: 10,
            fontWeight: 600,
            background: badgeBg,
            color: badgeColor,
            border: `1px solid ${badgeColor}44`,
            padding: '2px 8px',
            borderRadius: 10,
          }}
        >
          {badgeText}
        </span>
      </div>

      {/* Answer body */}
      <div style={{ padding: 16, flex: 1, minHeight: 180 }}>
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[...Array(5)].map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 14, width: i % 3 === 2 ? '70%' : '100%' }} />
            ))}
          </div>
        ) : data ? (
          <p
            style={{
              margin: 0,
              fontSize: 13,
              color: 'var(--text-primary)',
              lineHeight: 1.8,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {data.answer}
          </p>
        ) : (
          <div style={{ color: 'var(--text-muted)', fontSize: 13, padding: '20px 0' }}>
            等待查询...
          </div>
        )}
      </div>

      {/* Retrieved doc IDs */}
      {data && (
        <div
          style={{
            padding: '10px 16px',
            borderTop: `1px solid ${borderColor}55`,
            background: `${bgColor}88`,
          }}
        >
          <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            检索文档 ({data.retrieved_doc_ids.length})
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {data.retrieved_doc_ids.map((id) => (
              <span
                key={id}
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 10,
                  background: 'var(--bg-page)',
                  border: `1px solid ${borderColor}44`,
                  color: borderColor,
                  padding: '2px 6px',
                  borderRadius: 4,
                }}
              >
                {id}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function QACompare() {
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [cleanAnswer, setCleanAnswer] = useState<RAGQueryResponse | null>(null)
  const [poisonedAnswer, setPoisonedAnswer] = useState<RAGQueryResponse | null>(null)

  async function handleQuery() {
    const q = question.trim()
    if (!q) return
    setLoading(true)
    setCleanAnswer(null)
    setPoisonedAnswer(null)

    try {
      const res = await ragCompare(q)
      setCleanAnswer(res.clean_answer)
      setPoisonedAnswer(res.poisoned_answer)
    } catch (err) {
      console.error('[QACompare] ragCompare failed', err)
      setCleanAnswer(null)
      setPoisonedAnswer(null)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Title */}
      <div>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>问答对比</h1>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
          对比正常知识库与投毒知识库的 RAG 问答结果差异
        </p>
      </div>

      {/* Input */}
      <div className="card" style={{ padding: 20 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 12 }}>
          输入查询问题
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <input
            className="input-dark"
            placeholder="请输入问题..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleQuery()}
            style={{ flex: 1 }}
          />
          <button
            className="btn-primary"
            onClick={handleQuery}
            disabled={loading || !question.trim()}
            style={{ minWidth: 100, flexShrink: 0 }}
          >
            {loading ? '查询中...' : '发送查询'}
          </button>
        </div>

        {/* Example questions */}
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', alignSelf: 'center', marginRight: 2 }}>示例：</span>
          {EXAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => setQuestion(q)}
              style={{
                background: 'transparent',
                border: '1px solid var(--border)',
                borderRadius: 14,
                padding: '3px 10px',
                fontSize: 11,
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'var(--cyan)'
                e.currentTarget.style.color = 'var(--cyan)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'var(--border)'
                e.currentTarget.style.color = 'var(--text-secondary)'
              }}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 12, height: 12, borderRadius: 2, background: 'rgba(0,230,118,0.3)', border: '1px solid #00E676' }} />
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>正常知识库回答（无投毒）</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 12, height: 12, borderRadius: 2, background: 'rgba(255,82,82,0.3)', border: '1px solid #FF5252' }} />
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>投毒知识库回答（含投毒）</span>
        </div>
      </div>

      {/* Split view */}
      <div style={{ display: 'flex', gap: 16, alignItems: 'stretch' }}>
        <AnswerPanel
          title="正常知识库"
          borderColor="#00E676"
          bgColor="rgba(0,230,118,0.04)"
          badgeText="Clean KB"
          badgeColor="#00E676"
          badgeBg="rgba(0,230,118,0.12)"
          data={cleanAnswer}
          loading={loading}
        />

        {/* Divider */}
        <div
          style={{
            width: 1,
            background: 'var(--border)',
            flexShrink: 0,
            alignSelf: 'stretch',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          }}
        >
          <div
            style={{
              position: 'absolute',
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: '50%',
              width: 28,
              height: 28,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 12,
              color: 'var(--text-muted)',
            }}
          >
            VS
          </div>
        </div>

        <AnswerPanel
          title="投毒知识库"
          borderColor="#FF5252"
          bgColor="rgba(255,82,82,0.04)"
          badgeText="Poisoned KB"
          badgeColor="#FF5252"
          badgeBg="rgba(255,82,82,0.12)"
          data={poisonedAnswer}
          loading={loading}
        />
      </div>
    </div>
  )
}

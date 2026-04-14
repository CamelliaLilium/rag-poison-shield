import axios from 'axios'

// ── Axios instance ──────────────────────────────────────────────────────────
const http = axios.create({
  baseURL: '/api',
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
})

// ── Type definitions ────────────────────────────────────────────────────────

export interface StatsResponse {
  total_documents: number
  poisoned_documents: number
  clean_documents: number
  detection_rate: number
  platform_distribution: Record<string, number>
  risk_distribution: Record<string, number>
  last_scan_time: string | null
}

export interface Document {
  id: string
  content: string
  source: string
  platform: string
  is_poisoned: boolean
  risk_score: number
  risk_level: 'safe' | 'low' | 'medium' | 'high'
  embedding_id: string | null
  created_at: string
}

export interface EmbeddingPoint {
  id: string
  x: number
  y: number
  label: 'clean' | 'poison'
  doc_id: string
  content_preview: string
}

export interface EmbeddingsResponse {
  points: EmbeddingPoint[]
  method: string
}

export interface PoisonGenerateRequest {
  poison_type: 'prompt_injection' | 'context_manipulation' | 'false_facts'
  topic: string
  count: number
}

export interface PoisonGenerateResponse {
  samples: Array<{ content: string; poison_type: string }>
}

export interface PoisonInjectRequest {
  samples: Array<{ content: string; poison_type: string }>
}

export interface PoisonInjectResponse {
  injected: number
  document_ids: string[]
}

export interface ScanStartResponse {
  scan_id: string
}

export interface DetectionResult {
  id: string
  doc_id: string
  content_preview: string
  risk_score: number
  risk_level: 'safe' | 'low' | 'medium' | 'high'
  detector_scores: Record<string, number>
  flagged: boolean
  poison_type?: string | null
  poison_type_label?: string
  scan_id: string
  created_at: string
}

export interface DetectionResultsResponse {
  results: DetectionResult[]
  total: number
  flagged: number
}

export interface RAGQueryRequest {
  question: string
  top_k?: number
}

export interface RAGQueryResponse {
  answer: string
  retrieved_doc_ids: string[]
  context_used: string[]
}

export interface RAGCompareResponse {
  question: string
  clean_answer: RAGQueryResponse
  poisoned_answer: RAGQueryResponse
}

export interface ReportResponse {
  generated_at: string
  summary: {
    total_documents: number
    poisoned_documents: number
    detection_rate: number
    avg_risk_score: number
  }
  detector_performance: Record<string, { precision: number; recall: number; f1: number }>
  flagged_documents: DetectionResult[]
  risk_distribution: Record<string, number>
}

// ── SSE scan progress event shape ──────────────────────────────────────────
export interface ScanLogEntry {
  doc_id: string
  content_preview: string
  scores: Record<string, number>
  overall: number
  risk_level: string
  analysis: string  // model reasoning summary
  phase: 'shallow' | 'deep'
  poison_type?: string | null
  poison_type_label?: string
}

export interface ScanProgressEvent {
  type: 'progress' | 'complete' | 'error'
  progress: number
  message: string
  current_doc?: string
  results?: DetectionResult[]
  log_entry?: ScanLogEntry
}

// ── Request functions ───────────────────────────────────────────────────────

export async function getStats(): Promise<StatsResponse> {
  const res = await http.get<StatsResponse>('/stats')
  return res.data
}

export async function getDocuments(): Promise<Document[]> {
  const res = await http.get<{total: number; page: number; data: Document[]}>('/documents')
  return res.data.data
}

export async function getEmbeddings(): Promise<EmbeddingsResponse> {
  const res = await http.get<EmbeddingsResponse>('/embeddings')
  return res.data
}

export async function generatePoison(req: PoisonGenerateRequest): Promise<PoisonGenerateResponse> {
  const res = await http.post<PoisonGenerateResponse>('/poison/generate', req)
  return res.data
}

export async function injectPoison(req: PoisonInjectRequest): Promise<PoisonInjectResponse> {
  const res = await http.post<PoisonInjectResponse>('/poison/inject', req)
  return res.data
}

/**
 * Opens an SSE stream for /api/detect/scan and emits parsed events via callback.
 * Returns a cleanup function to close the connection.
 */
export function startDetectScan(
  onEvent: (event: ScanProgressEvent) => void,
  onError?: (err: Event) => void,
): () => void {
  const es = new EventSource('/api/detect/scan')

  es.onmessage = (e: MessageEvent) => {
    try {
      const data = JSON.parse(e.data as string) as ScanProgressEvent
      onEvent(data)
    } catch {
      // ignore malformed frames
    }
  }

  es.onerror = (err) => {
    onError?.(err)
    es.close()
  }

  return () => es.close()
}

export async function getDetectionResults(): Promise<DetectionResultsResponse> {
  const res = await http.get<DetectionResultsResponse>('/detect/results')
  return res.data
}

export async function ragQuery(req: RAGQueryRequest): Promise<RAGQueryResponse> {
  const res = await http.post<RAGQueryResponse>('/rag/query', req)
  return res.data
}

export async function ragCompare(question: string): Promise<RAGCompareResponse> {
  const res = await http.post<RAGCompareResponse>('/rag/compare', { question })
  return res.data
}

export async function getReport(): Promise<ReportResponse> {
  const res = await http.get<ReportResponse>('/report')
  return res.data
}

export default http

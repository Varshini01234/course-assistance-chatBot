// ── Auth ─────────────────────────────────────────────────────────────────────
export interface User {
  id: string
  full_name: string
  email: string
  is_active: boolean
  created_at: string
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
}

export interface RegisterRequest {
  full_name: string
  email: string
  password: string
  confirm_password: string
}

export interface LoginRequest {
  email: string
  password: string
}

// ── Documents ─────────────────────────────────────────────────────────────────
export type DocumentStatus = 'pending' | 'processing' | 'ready' | 'failed'

export interface Document {
  id: string
  file_name: string
  original_name: string
  file_size: number
  total_pages: number | null
  status: DocumentStatus
  created_at: string
  updated_at: string
}

export interface DocumentListResponse {
  documents: Document[]
  total: number
}

export interface DocumentStatusResponse {
  id: string
  status: DocumentStatus
  total_pages: number | null
}

// ── Chat ─────────────────────────────────────────────────────────────────────
export interface SourceInfo {
  page_number: number | null
  chunk_index: number
  content_preview: string
}

export interface Message {
  id: string
  session_id: string
  role: 'user' | 'assistant'
  content: string
  sources: SourceInfo[] | null
  debug_extra?: any
  created_at: string
}

export interface ChatSession {
  id: string
  document_id: string
  title: string
  created_at: string
  updated_at: string
  messages: Message[]
}

export interface ChatSessionListItem {
  id: string
  document_id: string
  title: string
  created_at: string
  updated_at: string
  message_count: number
}

// ── Profile ───────────────────────────────────────────────────────────────────
export interface ProfileStats {
  total_documents: number
  total_chats: number
  total_questions: number
}

export interface Profile {
  id: string
  full_name: string
  email: string
  is_active: boolean
  created_at: string
  stats: ProfileStats
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
export interface DashboardStats {
  total_documents: number
  total_chats: number
  total_questions: number
}

export interface DashboardResponse {
  stats: DashboardStats
  recent_documents: Array<{
    id: string
    original_name: string
    status: DocumentStatus
    file_size: number
    total_pages: number | null
    created_at: string
  }>
  recent_chats: Array<{
    id: string
    document_id: string
    title: string
    created_at: string
    updated_at: string
  }>
}

// ── Summary ───────────────────────────────────────────────────────────────────
export interface DocumentSummary {
  id: string
  document_id: string
  overview: string | null
  key_concepts: string | null
  important_topics: string | null
  main_takeaways: string | null
  created_at: string
  updated_at: string
}

// ── API Error ─────────────────────────────────────────────────────────────────
export interface ApiError {
  detail: string
  errors?: Array<{ field: string; message: string }>
}

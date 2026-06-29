/**
 * ChatPage — Phase 2 UX Upgrade
 * Features: Intent routing, SSE streaming, suggestions chips, timestamps,
 *           stop button (AbortController), dark mode, auto-scroll, Enter-to-send,
 *           document name in session list, friendly errors.
 */
import { useState, useEffect, useMemo, useRef, useCallback, KeyboardEvent } from 'react'
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  MessageSquare,
  Plus,
  Trash2,
  Loader2,
  Send,
  FileText,
  Copy,
  Check,
  BookOpen,
  Search,
  Square,
  ChevronRight,
  ArrowRight,
  GraduationCap,
  Sparkles,
  HelpCircle,
  BookMarked,
  Lightbulb,
  X,
  Clock,
  AlertCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import ReactMarkdown from 'react-markdown'

import { chatApi } from '@/api/chat'
import { documentsApi } from '@/api/documents'
import { useAuthStore } from '@/store/authStore'
import { getErrorMessage } from '@/api/client'
import { cn, formatFileSize } from '@/lib/utils'

// ── TYPES ─────────────────────────────────────────────────────────────────────
interface LocalMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: any[]
  debugExtra?: any
  timestamp: Date
  isStreaming?: boolean
  isError?: boolean
  suggestions?: string[]
}

// ── STARTER CHIPS ─────────────────────────────────────────────────────────────
const STARTER_CHIPS = [
  { icon: HelpCircle, label: 'Key concepts', prompt: 'What are the key concepts in this document?' },
  { icon: BookMarked, label: 'Summarize', prompt: 'Give me a concise summary of this document.' },
  { icon: Lightbulb, label: 'Quiz me', prompt: 'Ask me 3 quiz questions based on this document.' },
  { icon: Sparkles, label: 'Main topics', prompt: 'What are the main topics covered in this document?' },
]

// ── UTILITIES ─────────────────────────────────────────────────────────────────
function formatTime(date: Date) {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

// ── USER MESSAGE BUBBLE ───────────────────────────────────────────────────────
function UserMessage({ text, timestamp }: { text: string; timestamp: Date }) {
  return (
    <div className="flex justify-end px-4 md:px-8 lg:px-16 py-1 group">
      <div className="max-w-[70%]">
        <div className="rounded-2xl rounded-br-sm bg-[#1c1c1e] dark:bg-violet-700 text-white px-4 py-3 text-sm leading-relaxed shadow-sm">
          {text}
        </div>
        <p className="mt-1 text-right text-[10px] text-slate-400 dark:text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity">
          {formatTime(timestamp)}
        </p>
      </div>
    </div>
  )
}

// ── CITATION PILL ─────────────────────────────────────────────────────────────
function CitationPill({ source, index }: { source: any; index: number }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="inline-block">
      <button
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition-colors"
      >
        <BookOpen className="h-3 w-3 text-violet-500" />
        p.{source.page_number ?? '?'}
        <span className="text-slate-400 dark:text-slate-500">[{index + 1}]</span>
      </button>
      {open && (
        <div className="mt-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 p-3 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 font-mono max-h-28 overflow-y-auto">
          &ldquo;{source.content_preview}&rdquo;
        </div>
      )}
    </span>
  )
}

// ── TYPING INDICATOR ──────────────────────────────────────────────────────────
function TypingIndicator() {
  return (
    <div className="px-4 md:px-8 lg:px-16 py-3">
      <div className="flex items-center gap-2 mb-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-violet-700 flex-shrink-0">
          <GraduationCap className="h-3.5 w-3.5 text-white" />
        </div>
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">AI Course Assistant</span>
      </div>
      <div className="pl-8">
        <div className="flex items-center gap-1 py-2">
          <span className="h-2 w-2 rounded-full bg-violet-400 animate-bounce [animation-delay:0ms]" />
          <span className="h-2 w-2 rounded-full bg-violet-400 animate-bounce [animation-delay:150ms]" />
          <span className="h-2 w-2 rounded-full bg-violet-400 animate-bounce [animation-delay:300ms]" />
        </div>
      </div>
    </div>
  )
}

// ── SUGGESTION CHIPS ──────────────────────────────────────────────────────────
function SuggestionChips({ questions, onSelect }: { questions: string[]; onSelect: (q: string) => void }) {
  if (!questions.length) return null
  return (
    <div className="px-4 md:px-8 lg:px-16 py-2 pl-[4.5rem]">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
        Follow-up questions
      </p>
      <div className="flex flex-wrap gap-2">
        {questions.map((q, i) => (
          <button
            key={i}
            onClick={() => onSelect(q)}
            className="flex items-center gap-1.5 rounded-full border border-violet-200 dark:border-violet-700 bg-violet-50 dark:bg-violet-900/30 hover:bg-violet-100 dark:hover:bg-violet-900/50 px-3 py-1.5 text-xs text-violet-700 dark:text-violet-300 transition-all hover:shadow-sm"
          >
            <Sparkles className="h-3 w-3 flex-shrink-0" />
            {q}
          </button>
        ))}
      </div>
    </div>
  )
}

// ── ASSISTANT MESSAGE ─────────────────────────────────────────────────────────
interface AssistantMessageProps {
  msg: LocalMessage
  onInspect?: () => void
}

function AssistantMessage({ msg, onInspect }: AssistantMessageProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(msg.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (msg.isError) {
    return (
      <div className="px-4 md:px-8 lg:px-16 py-3">
        <div className="flex items-center gap-2 mb-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-900/30 flex-shrink-0">
            <AlertCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
          </div>
          <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">Something went wrong</span>
        </div>
        <div className="pl-8">
          <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-900/20 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            {msg.content || 'An unexpected error occurred. Please try again.'}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 md:px-8 lg:px-16 py-3 group">
      {/* AI avatar row */}
      <div className="flex items-center gap-2 mb-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-violet-700 flex-shrink-0">
          <GraduationCap className="h-3.5 w-3.5 text-white" />
        </div>
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">AI Course Assistant</span>
        <span className="text-[10px] text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity ml-1">
          {formatTime(msg.timestamp)}
        </span>
      </div>

      {/* Message body */}
      <div className="pl-8">
        <div className="prose prose-slate dark:prose-invert max-w-none text-sm prose-p:my-1.5 prose-headings:my-2.5 prose-headings:font-semibold prose-strong:text-slate-900 dark:prose-strong:text-slate-100 prose-code:bg-slate-100 dark:prose-code:bg-slate-800 prose-code:rounded prose-code:px-1 prose-code:text-[0.8em] prose-pre:bg-[#1c1c1e] prose-pre:text-slate-200">
          <ReactMarkdown>{msg.content}</ReactMarkdown>
        </div>

        {/* Source citations */}
        {(msg.sources ?? []).length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(msg.sources ?? []).map((src, i) => (
              <CitationPill key={i} source={src} index={i} />
            ))}
          </div>
        )}

        {/* Action row */}
        {msg.content && !msg.isStreaming && (
          <div className="mt-2 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={handleCopy}
              title="Copy"
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            {/* {msg.debugExtra && onInspect && (
              <button
                onClick={onInspect}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-violet-500 hover:text-violet-700 hover:bg-violet-50 dark:hover:bg-violet-900/30 transition-colors"
              >
                <Search className="h-3 w-3" />
                Inspect RAG
              </button>
            )} */}
          </div>
        )}
      </div>
    </div>
  )
}

// ── RAG DEBUG PANEL ───────────────────────────────────────────────────────────
function RAGDebugPanel({ debugData, onClose }: { debugData: any; onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<'retrieval' | 'context' | 'llm'>('retrieval')

  return (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 px-4 py-3">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-violet-500" />
          <div>
            <h3 className="text-sm font-semibold">RAG Debugger</h3>
            <p className="text-[10px] text-slate-400">Dev only</p>
          </div>
        </div>
        <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 transition-colors">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-100 dark:border-slate-700">
        {(['retrieval', 'context', 'llm'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              'flex-1 py-2 text-xs font-medium border-b-2 transition-colors capitalize',
              activeTab === tab
                ? 'border-violet-500 text-violet-700 dark:text-violet-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            )}
          >
            {tab === 'retrieval' ? 'Chunks' : tab === 'context' ? 'Prompt' : 'Tokens'}
          </button>
        ))}
      </div>

      {!debugData ? (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-slate-400">
          <Search className="h-8 w-8 mb-2 opacity-30" />
          <p className="text-xs">Send a query to see debug info</p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {activeTab === 'retrieval' && (
            <div className="space-y-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Top {debugData.retrieved_chunks?.length || 0} Chunks
              </p>
              {(debugData.retrieved_chunks || []).map((chunk: any, i: number) => {
                const score = chunk.score ?? 0
                const isGood = score < 0.9
                const isMid = score >= 0.9 && score <= 1.1
                return (
                  <div key={i} className="rounded-xl border border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        #{i + 1} · Page {chunk.page_number ?? '?'}
                      </span>
                      <span className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-bold',
                        isGood ? 'bg-emerald-100 text-emerald-700' :
                          isMid ? 'bg-amber-100 text-amber-700' :
                            'bg-rose-100 text-rose-700'
                      )}>
                        L2: {score.toFixed(3)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 font-mono leading-relaxed line-clamp-4">
                      {chunk.content}
                    </p>
                  </div>
                )
              })}
            </div>
          )}
          {activeTab === 'context' && (
            <div className="space-y-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Context Sent</p>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 p-3 text-[11px] font-mono text-slate-600 dark:text-slate-300 max-h-48 overflow-y-auto whitespace-pre-wrap">
                  {debugData.context_sent || '—'}
                </div>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Full Payload</p>
                <div className="rounded-xl bg-[#1c1c1e] p-3 text-[11px] font-mono text-slate-300 max-h-64 overflow-y-auto whitespace-pre">
                  {JSON.stringify(debugData.final_prompt, null, 2)}
                </div>
              </div>
            </div>
          )}
          {activeTab === 'llm' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3">
                  <p className="text-[9px] font-bold uppercase text-slate-400">Model</p>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5 truncate">{debugData.model_used || '—'}</p>
                </div>
                <div className="rounded-xl border border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3">
                  <p className="text-[9px] font-bold uppercase text-slate-400">Temperature</p>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-0.5">{debugData.temperature?.toFixed(1) ?? '—'}</p>
                </div>
              </div>
              <div className="rounded-xl border border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-4 space-y-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Token Usage</p>
                <div className="grid grid-cols-3 gap-2">
                  {(['prompt_tokens', 'completion_tokens', 'total_tokens'] as const).map((k) => (
                    <div key={k} className="text-center bg-white dark:bg-slate-700 rounded-xl border border-slate-100 dark:border-slate-600 p-2">
                      <p className="text-[9px] font-bold uppercase text-slate-400">{k.split('_')[0]}</p>
                      <p className="text-sm font-extrabold text-slate-800 dark:text-slate-200">{debugData.token_usage?.[k] ?? 0}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── CHAT WORKSPACE ────────────────────────────────────────────────────────────
function ChatWorkspace({ sessionId }: { sessionId: string }) {
  const queryClient = useQueryClient()
  const [showDebug, setShowDebug] = useState(false)
  const [activeDebug, setActiveDebug] = useState<any>(null)
  const [messages, setMessages] = useState<LocalMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const abortControllerRef = useRef<AbortController | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const initialized = useRef(false)

  const { data: session, isLoading } = useQuery({
    queryKey: ['session', sessionId],
    queryFn: () => chatApi.getSession(sessionId),
  })

  const { data: document } = useQuery({
    queryKey: ['document', session?.document_id],
    enabled: !!session?.document_id,
    queryFn: () => documentsApi.get(session!.document_id),
  })

  // Auto-scroll to bottom
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, scrollToBottom])

  // Initialize messages from session data (only once per session)
  useEffect(() => {
    if (session && !initialized.current) {
      initialized.current = true
      const mapped: LocalMessage[] = (session.messages || []).map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        sources: m.sources ?? [],
        debugExtra: m.debug_extra,
        timestamp: new Date(m.created_at),
      }))
      setMessages(mapped)
    }
  }, [session])

  // Reset on session change
  useEffect(() => {
    initialized.current = false
    setMessages([])
    setActiveDebug(null)
    setIsStreaming(false)
    setInputValue('')
  }, [sessionId])

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isStreaming) return

    const userMsg: LocalMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text.trim(),
      timestamp: new Date(),
    }

    const assistantMsgId = `assistant-${Date.now()}`
    const assistantMsg: LocalMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      sources: [],
      timestamp: new Date(),
      isStreaming: true,
    }

    setMessages((prev) => [...prev, userMsg, assistantMsg])
    setInputValue('')
    setIsStreaming(true)
    setActiveDebug(null)

    const controller = new AbortController()
    abortControllerRef.current = controller

    try {
      const token = useAuthStore.getState().accessToken
      const BASE_URL = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || ''

      const response = await fetch(
        `${BASE_URL}/api/v1/chat/sessions/${sessionId}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ content: text.trim() }),
          signal: controller.signal,
        }
      )

      if (!response.ok) {
        const errText = await response.text()
        throw new Error(errText || 'Failed to get a response')
      }

      const reader = response.body?.getReader()
      if (!reader) throw new Error('Stream reader unavailable')

      const decoder = new TextDecoder()
      let buffer = ''
      let fullText = ''
      let sources: any[] = []
      let debugObj: any = null
      let suggestions: string[] = []

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed || !trimmed.startsWith('data: ')) continue
          try {
            const parsed = JSON.parse(trimmed.slice(6))
            if (parsed.type === 'sources') {
              sources = parsed.sources
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, sources } : m
                )
              )
            } else if (parsed.type === 'text') {
              fullText += parsed.delta
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, content: fullText } : m
                )
              )
            } else if (parsed.type === 'debug') {
              debugObj = parsed.debug
              setActiveDebug(parsed.debug)
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, debugExtra: parsed.debug } : m
                )
              )
            } else if (parsed.type === 'suggestions') {
              suggestions = parsed.questions || []
            } else if (parsed.type === 'error') {
              throw new Error(parsed.detail || 'Stream error')
            }
            // 'start' and 'done' events are handled silently
          } catch (parseErr: any) {
            if (parseErr?.message && parseErr.message !== 'Stream error') {
              // skip malformed lines
            } else if (parseErr?.message === 'Stream error') {
              throw parseErr
            }
          }
        }
      }

      // Finalize the assistant message
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? { ...m, content: fullText, isStreaming: false, sources, debugExtra: debugObj, suggestions }
            : m
        )
      )

      queryClient.invalidateQueries({ queryKey: ['session', sessionId] })
      queryClient.invalidateQueries({ queryKey: ['sessions'] })

    } catch (err: any) {
      if (err?.name === 'AbortError') {
        // User cancelled — mark as not streaming
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId ? { ...m, isStreaming: false } : m
          )
        )
      } else {
        const errMsg = err?.message?.includes('{')
          ? 'An error occurred while generating a response.'
          : (err?.message || 'An unexpected error occurred.')
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, isStreaming: false, isError: true, content: errMsg }
              : m
          )
        )
      }
    } finally {
      setIsStreaming(false)
      abortControllerRef.current = null
    }
  }, [sessionId, isStreaming, queryClient])

  const handleStop = useCallback(() => {
    abortControllerRef.current?.abort()
  }, [])

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(inputValue)
    }
  }, [sendMessage, inputValue])

  const handleStarterChip = useCallback((prompt: string) => {
    sendMessage(prompt)
  }, [sendMessage])

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-[#0e0f14]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 text-violet-500 animate-spin" />
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading conversation…</p>
        </div>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 dark:bg-[#0e0f14] text-slate-400 text-sm">
        Session not found.
      </div>
    )
  }

  const isEmpty = messages.length === 0

  return (
    <div className="flex h-full bg-slate-50 dark:bg-[#0e0f14] overflow-hidden">
      {/* Main chat area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Breadcrumb header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0 text-sm">
            <GraduationCap className="h-4 w-4 text-violet-600 shrink-0" />
            <span className="font-semibold text-slate-900 dark:text-slate-100">AI Course</span>
            <span className="text-slate-300 dark:text-slate-600">/</span>
            <span className="text-slate-600 dark:text-slate-300 truncate max-w-[280px]" title={document?.original_name}>
              {document?.original_name || 'Loading…'}
            </span>
            {document?.total_pages && (
              <>
                <span className="text-slate-300 dark:text-slate-600">&nbsp;·</span>
                <span className="text-xs text-slate-400 dark:text-slate-500">{document.total_pages}p</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {document && (
              <Link
                to={`/summaries?document=${document.id}`}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <BookOpen className="h-3.5 w-3.5 text-emerald-600" />
                Notes
              </Link>
            )}
            {/* <button
              onClick={() => setShowDebug(!showDebug)}
              className={cn(
                'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
                showDebug
                  ? 'border-violet-300 bg-violet-600 text-white'
                  : 'border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
              )}
            >
              <Search className="h-3.5 w-3.5" />
              {showDebug ? 'Hide Debug' : 'RAG Debug'}
            </button> */}
          </div>
        </div>

        {/* Messages viewport */}
        <div className="flex-1 overflow-y-auto scroll-smooth py-4 bg-slate-50 dark:bg-[#0e0f14]">
          {isEmpty ? (
            /* Empty state */
            <div className="flex h-full flex-col items-center justify-center text-center px-6">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-violet-700 shadow-lg shadow-violet-200 dark:shadow-violet-900/30">
                <GraduationCap className="h-6 w-6 text-white" />
              </div>
              <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-1">
                How can I help you?
              </h3>
              {document && (
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 max-w-xs">
                  Ask me anything about <span className="font-medium text-slate-700 dark:text-slate-200">{document.original_name}</span>
                </p>
              )}
              {/* Starter chips */}
              <div className="flex flex-wrap gap-2 justify-center max-w-lg">
                {STARTER_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    onClick={() => handleStarterChip(chip.prompt)}
                    className="flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-violet-300 dark:hover:border-violet-500 px-3 py-1.5 text-sm text-slate-700 dark:text-slate-300 transition-all shadow-sm hover:shadow"
                  >
                    <chip.icon className="h-3.5 w-3.5 text-violet-500" />
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto w-full space-y-1">
              {messages.map((msg, idx) => {
                if (msg.role === 'user') {
                  return <UserMessage key={msg.id} text={msg.content} timestamp={msg.timestamp} />
                }
                const showSuggestions = msg.suggestions && msg.suggestions.length > 0 && !msg.isStreaming
                return (
                  <div key={msg.id}>
                    {msg.isStreaming && !msg.content ? (
                      <TypingIndicator />
                    ) : (
                      <AssistantMessage
                        msg={msg}
                        onInspect={msg.debugExtra ? () => { setShowDebug(true); setActiveDebug(msg.debugExtra) } : undefined}
                      />
                    )}
                    {showSuggestions && (
                      <SuggestionChips
                        questions={msg.suggestions!}
                        onSelect={(q) => sendMessage(q)}
                      />
                    )}
                  </div>
                )
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-4 shrink-0">
          <div className="max-w-3xl mx-auto w-full">
            <div className="relative rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 shadow-sm focus-within:border-slate-300 dark:focus-within:border-slate-500 focus-within:shadow-md transition-all">
              <textarea
                ref={inputRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask a question about this document… (Enter to send, Shift+Enter for newline)"
                rows={1}
                disabled={isStreaming}
                className="w-full resize-none bg-transparent px-4 pt-3.5 pb-10 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 outline-none leading-relaxed max-h-40 overflow-y-auto disabled:opacity-60"
              />
              {/* Bottom bar */}
              <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-3 py-2 border-t border-slate-100 dark:border-slate-700">
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1 rounded-full bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <FileText className="h-3 w-3" />
                    RAG
                  </div>
                  {isStreaming && (
                    <div className="flex items-center gap-1 text-[11px] text-violet-500 dark:text-violet-400 animate-pulse">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Generating…
                    </div>
                  )}
                </div>
                {isStreaming ? (
                  <button
                    onClick={handleStop}
                    title="Stop generating"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                  >
                    <Square className="h-3 w-3 fill-current" />
                  </button>
                ) : (
                  <button
                    onClick={() => sendMessage(inputValue)}
                    disabled={!inputValue.trim()}
                    title="Send (Enter)"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1c1c1e] dark:bg-violet-600 text-white disabled:bg-slate-200 dark:disabled:bg-slate-700 disabled:text-slate-400 hover:bg-slate-700 dark:hover:bg-violet-700 transition-colors"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
            <p className="mt-2 text-center text-[10px] text-slate-400 dark:text-slate-500">
              Answers grounded in your uploaded document · page citations included
            </p>
          </div>
        </div>
      </div>

      {/* Debug panel */}
      {showDebug && (
        <div className="w-[380px] flex-shrink-0 overflow-hidden border-l border-slate-200 dark:border-slate-700">
          <RAGDebugPanel
            debugData={activeDebug}
            onClose={() => setShowDebug(false)}
          />
        </div>
      )}
    </div>
  )
}

// ── SIDEBAR SESSION ITEM ──────────────────────────────────────────────────────
function SessionItem({ session, active, onSelect, onDelete, docName }: {
  session: any; active: boolean; onSelect: () => void; onDelete: () => void; docName?: string
}) {
  return (
    <div
      onClick={onSelect}
      className={cn(
        'group relative flex flex-col gap-0.5 rounded-lg px-3 py-2 text-sm cursor-pointer transition-colors',
        active
          ? 'bg-slate-200/70 dark:bg-slate-700 text-slate-900 dark:text-slate-100'
          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
      )}
    >
      <div className="flex items-center gap-2">
        <MessageSquare className={cn('h-4 w-4 flex-shrink-0', active ? 'text-slate-700 dark:text-slate-300' : 'text-slate-400 dark:text-slate-500')} />
        <span className="flex-1 truncate text-[13px] font-medium">{session.title}</span>
        <button
          onClick={(e) => { e.stopPropagation(); onDelete() }}
          className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-all"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      {docName && (
        <div className="flex items-center gap-1 pl-6 text-[10px] text-slate-400 dark:text-slate-500 truncate">
          <FileText className="h-2.5 w-2.5 flex-shrink-0" />
          <span className="truncate">{docName}</span>
        </div>
      )}
    </div>
  )
}

// ── MAIN CHAT PAGE ────────────────────────────────────────────────────────────
export function ChatPage() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: sessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ['sessions'],
    queryFn: chatApi.listSessions,
  })

  const { data: docsData, isLoading: docsLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: documentsApi.list,
  })

  const createMutation = useMutation({
    mutationFn: ({ docId, title }: { docId: string; title: string }) =>
      chatApi.createSession(docId, title),
    onSuccess: (s) => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
      navigate(`/chat/${s.id}`)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: chatApi.deleteSession,
    onSuccess: (_, id) => {
      toast.success('Chat deleted')
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      if (sessionId === id) navigate('/chat')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  // URL redirect for ?document=id
  const targetDocId = searchParams.get('document')
  useEffect(() => {
    if (targetDocId && sessions && docsData) {
      const readyDoc = docsData.documents.find((d) => d.id === targetDocId && d.status === 'ready')
      if (!readyDoc) {
        toast.error('Document is not ready yet.')
        navigate('/chat', { replace: true })
        return
      }
      const existing = sessions.find((s) => s.document_id === targetDocId)
      if (existing) {
        navigate(`/chat/${existing.id}`, { replace: true })
      } else {
        createMutation.mutate({ docId: targetDocId, title: `Chat: ${readyDoc.original_name}` })
      }
    }
  }, [targetDocId, sessions, docsData])

  const readyDocuments = useMemo(
    () => (docsData?.documents ?? []).filter((d) => d.status === 'ready'),
    [docsData]
  )

  // Build a doc name lookup for session list
  const docNameMap = useMemo(() => {
    const map: Record<string, string> = {}
    for (const doc of docsData?.documents ?? []) {
      map[doc.id] = doc.original_name
    }
    return map
  }, [docsData])

  return (
    <div className="flex h-[calc(100vh-64px)] overflow-hidden bg-white dark:bg-[#0e0f14]">
      {/* ── Left Sidebar (sessions list) ── */}
      <div className="flex w-[240px] flex-shrink-0 flex-col border-r border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
        {/* New Chat button */}
        <div className="p-3">
          <button
            onClick={() => navigate('/chat')}
            className="flex w-full items-center gap-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 px-3 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-sm"
          >
            <Plus className="h-4 w-4 text-slate-500 dark:text-slate-400" />
            New Chat
          </button>
        </div>

        {/* Sessions list */}
        <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-0.5">
          {sessionsLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-9 rounded-lg bg-slate-200/50 dark:bg-slate-700/50 animate-pulse mx-1 my-1" />
            ))
          ) : (sessions ?? []).length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-slate-400 dark:text-slate-500">No conversations yet</p>
          ) : (
            (sessions ?? []).map((s) => (
              <SessionItem
                key={s.id}
                session={s}
                active={s.id === sessionId}
                onSelect={() => navigate(`/chat/${s.id}`)}
                onDelete={() => deleteMutation.mutate(s.id)}
                docName={docNameMap[s.document_id]}
              />
            ))
          )}
        </div>
      </div>

      {/* ── Main area ── */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {sessionId ? (
          <ChatWorkspace sessionId={sessionId} />
        ) : (
          /* ── No session selected: document picker ── */
          <div className="flex flex-1 flex-col items-center justify-center p-8 bg-slate-50 dark:bg-[#0e0f14] overflow-y-auto">
            <div className="w-full max-w-2xl">
              <div className="text-center mb-8">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-violet-700 shadow-lg shadow-violet-200 dark:shadow-violet-900/30">
                  <GraduationCap className="h-7 w-7 text-white" />
                </div>
                <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">AI Course Assistant</h2>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  Select a document to start an AI-powered chat session with source citations.
                </p>
              </div>

              {/* Document grid */}
              {docsLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="h-28 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                  ))}
                </div>
              ) : readyDocuments.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 p-10 text-center">
                  <FileText className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
                  <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">No ready documents</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Upload and process a PDF first</p>
                  <Link
                    to="/documents/upload"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 transition-colors"
                  >
                    Upload PDF <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {readyDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      className="group rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 p-5 hover:border-violet-300 dark:hover:border-violet-500 hover:shadow-md transition-all cursor-pointer"
                      onClick={() =>
                        createMutation.mutate({ docId: doc.id, title: `Chat: ${doc.original_name}` })
                      }
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-violet-50 dark:bg-violet-900/30 text-violet-600 border border-violet-100 dark:border-violet-800">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-sm text-slate-900 dark:text-slate-100 truncate" title={doc.original_name}>
                            {doc.original_name}
                          </p>
                          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                            {doc.total_pages ?? '—'} pages · {formatFileSize(doc.file_size)}
                          </p>
                        </div>
                      </div>
                      <div className="mt-4 flex justify-end">
                        <span className="flex items-center gap-1 text-xs font-semibold text-violet-600 dark:text-violet-400 group-hover:text-violet-700 dark:group-hover:text-violet-300">
                          Start Chat <ChevronRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

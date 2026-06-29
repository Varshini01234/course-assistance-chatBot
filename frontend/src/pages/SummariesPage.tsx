import { useState, useMemo, useEffect } from 'react'
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  BookOpen,
  FileText,
  Sparkles,
  Lightbulb,
  ListCollapse,
  RefreshCw,
  Loader2,
  ChevronRight,
  MessageSquare,
  ArrowRight,
  AlertCircle,
  Clock,
} from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { summariesApi } from '@/api/summaries'
import { documentsApi } from '@/api/documents'
import { chatApi } from '@/api/chat'
import { formatFileSize, cn } from '@/lib/utils'
import { toast } from 'sonner'
import { getErrorMessage } from '@/api/client'

type TabKey = 'overview' | 'key_concepts' | 'important_topics' | 'main_takeaways'

export function SummariesPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // Track selected tab
  const [activeTab, setActiveTab] = useState<TabKey>('overview')

  // Document ID can be read from search query parameter `?document=id` or we can let the user pick
  const targetDocId = searchParams.get('document')

  // 1. Fetch ready documents
  const { data: docsData, isLoading: docsLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: documentsApi.list,
  })

  const readyDocuments = useMemo(() => {
    return (docsData?.documents ?? []).filter((d) => d.status === 'ready')
  }, [docsData])

  // Automatically select the first document if none is chosen in URL
  useEffect(() => {
    if (!targetDocId && readyDocuments.length > 0) {
      navigate(`/summaries?document=${readyDocuments[0].id}`, { replace: true })
    }
  }, [targetDocId, readyDocuments])

  // Active document details
  const activeDocument = useMemo(() => {
    return readyDocuments.find((d) => d.id === targetDocId)
  }, [readyDocuments, targetDocId])

  // 2. Fetch Document Summary
  const {
    data: summary,
    isLoading: summaryLoading,
    isError: isSummaryError,
    error: summaryError,
    refetch: refetchSummary,
  } = useQuery({
    queryKey: ['summary', targetDocId],
    queryFn: () => summariesApi.getSummary(targetDocId!),
    enabled: !!targetDocId,
    retry: false, // Don't keep retrying if summary does not exist yet
  })

  // 3. Generate/Regenerate Summary Mutation
  const generateMutation = useMutation({
    mutationFn: (docId: string) => summariesApi.regenerateSummary(docId),
    onSuccess: (data) => {
      toast.success('Summary generation started in background.')
      queryClient.setQueryData(['summary', targetDocId], data)
      // Poll to see when it finishes
      setTimeout(() => refetchSummary(), 4000)
    },
    onError: (err) => {
      toast.error(getErrorMessage(err))
    },
  })

  // 4. Open in Chat
  const handleOpenInChat = async () => {
    if (!targetDocId) return
    try {
      const sessions = await chatApi.listSessions()
      const existing = sessions.find((s) => s.document_id === targetDocId)
      if (existing) {
        navigate(`/chat/${existing.id}`)
      } else {
        const newSession = await chatApi.createSession(
          targetDocId,
          `Chat: ${activeDocument?.original_name}`
        )
        navigate(`/chat/${newSession.id}`)
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  // Tabs metadata config
  const tabs: Array<{ key: TabKey; label: string; icon: React.ElementType }> = [
    { key: 'overview', label: 'Overview', icon: FileText },
    { key: 'key_concepts', label: 'Key Concepts', icon: Lightbulb },
    { key: 'important_topics', label: 'Important Topics', icon: ListCollapse },
    { key: 'main_takeaways', label: 'Main Takeaways', icon: Sparkles },
  ]

  const hasProcessingStatus =
    summary?.overview?.includes('progress') || summary?.overview?.includes('check back')

  // Poll summaries periodically if it's currently processing
  useEffect(() => {
    if (hasProcessingStatus && targetDocId) {
      const interval = setInterval(() => {
        refetchSummary()
      }, 3000)
      return () => clearInterval(interval)
    }
  }, [hasProcessingStatus, targetDocId])

  return (
    <div className="flex h-[calc(100vh-130px)] gap-6 overflow-hidden animate-fade-in text-slate-900 dark:text-slate-100">
      {/* Left Sidebar PDF Selector */}
      <div className="flex w-64 flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-sm overflow-hidden flex-shrink-0">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-405">
            Select Course Material
          </h3>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
          {docsLoading ? (
            <div className="flex flex-col gap-2 p-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
              ))}
            </div>
          ) : readyDocuments.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 dark:text-slate-500">
              No ready documents available
            </div>
          ) : (
            readyDocuments.map((doc) => {
              const active = doc.id === targetDocId
              return (
                <div
                  key={doc.id}
                  onClick={() => navigate(`/summaries?document=${doc.id}`)}
                  className={cn(
                    'group flex items-center gap-3 rounded-xl px-3 py-3 text-xs font-semibold transition-all cursor-pointer border border-transparent',
                    active
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-850 dark:text-emerald-305 border-emerald-100/50 dark:border-emerald-900/30'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                  )}
                >
                  <BookOpen
                    className={cn(
                      'h-4 w-4 flex-shrink-0',
                      active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-slate-900 dark:text-slate-100 font-semibold">{doc.original_name}</p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-normal mt-0.5">
                      {doc.total_pages ?? '—'} pages · {formatFileSize(doc.file_size)}
                    </p>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Main Study Notes Panel */}
      <div className="flex-1 h-full overflow-hidden">
        {targetDocId ? (
          <div className="flex h-full flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-sm overflow-hidden animate-fade-in">
            {/* Header banner */}
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-4 z-10 shadow-sm">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100 leading-tight truncate" title={activeDocument?.original_name}>
                    {activeDocument?.original_name || 'Loading document...'}
                  </h3>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                    AI-Generated Course Summaries & Study Notes
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleOpenInChat}
                  disabled={!summary}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-sm disabled:opacity-50"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-violet-650 dark:text-violet-400" />
                  Ask AI Chat
                </button>
                <button
                  onClick={() => generateMutation.mutate(targetDocId)}
                  disabled={generateMutation.isPending || hasProcessingStatus}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-750 px-3 py-1.5 text-xs font-semibold text-white transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {generateMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Regenerate Notes
                </button>
              </div>
            </div>

            {/* Content view */}
            {summaryLoading ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 py-20 bg-slate-50/20 dark:bg-slate-900/10">
                <Loader2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400 animate-spin" />
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Loading AI summaries…</p>
              </div>
            ) : isSummaryError ? (
              <div className="flex-1 p-8 bg-slate-50/20 dark:bg-slate-900/10 overflow-y-auto">
                <div className="rounded-2xl border border-amber-100 dark:border-amber-900/30 bg-amber-50 dark:bg-amber-950/20 p-6 text-center max-w-md mx-auto mt-12 shadow-sm">
                  <AlertCircle className="mx-auto h-10 w-10 text-amber-505" />
                  <h4 className="mt-3 font-semibold text-slate-900 dark:text-slate-100">No Summary Found</h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    This document does not have a generated summary. Click the button below to generate study notes using AI.
                  </p>
                  <button
                    onClick={() => generateMutation.mutate(targetDocId)}
                    disabled={generateMutation.isPending}
                    className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-750 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {generateMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Generate Study Notes
                  </button>
                </div>
              </div>
            ) : hasProcessingStatus ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-slate-50/10 dark:bg-slate-900/10">
                <div className="relative mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 animate-pulse border border-emerald-100 dark:border-emerald-900/30">
                  <Clock className="h-7 w-7" />
                </div>
                <h4 className="text-base font-semibold text-slate-800 dark:text-slate-200">Generating Study Summary...</h4>
                <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500 max-w-xs leading-relaxed">
                  OpenAI is reading the document and extracting key themes. This page will refresh automatically in a moment.
                </p>
              </div>
            ) : (
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Tabs selection */}
                <div className="border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 px-6">
                  <div className="flex gap-4">
                    {tabs.map((t) => {
                      const Icon = t.icon
                      const active = activeTab === t.key
                      return (
                        <button
                          key={t.key}
                          onClick={() => setActiveTab(t.key)}
                          className={cn(
                            'flex items-center gap-1.5 border-b-2 py-3 px-1 text-xs font-semibold transition-all outline-none',
                            active
                              ? 'border-emerald-600 text-emerald-700 dark:border-emerald-500 dark:text-emerald-400'
                              : 'border-transparent text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {t.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Markdown content container */}
                <div className="flex-1 overflow-y-auto p-8 bg-slate-50/30 dark:bg-slate-900/10">
                  <div className="max-w-3xl mx-auto w-full rounded-2xl border border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm min-h-[300px]">
                    <div className="prose prose-slate dark:prose-invert max-w-none prose-sm leading-relaxed prose-headings:text-slate-900 dark:prose-headings:text-slate-100 prose-strong:text-slate-900 dark:prose-strong:text-slate-100 text-slate-800 dark:text-slate-200">
                      <ReactMarkdown>
                        {summary?.[activeTab] || 'No summary text generated for this section.'}
                      </ReactMarkdown>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex h-full flex-col bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl shadow-sm p-8 overflow-y-auto">
            <div className="mx-auto max-w-xl text-center mt-12">
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 shadow-lg shadow-emerald-200 dark:shadow-emerald-900/30">
                <BookOpen className="h-10 w-10 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">AI Study Notes</h2>
              <p className="mt-3 text-slate-500 dark:text-slate-400 leading-relaxed text-sm">
                Get an organized study guide for your courses. Select a processed PDF document from the left sidebar to generate or view notes, including key terms, important concepts, and takeaways.
              </p>
            </div>

            {readyDocuments.length > 0 && (
              <div className="mt-12 max-w-2xl mx-auto w-full">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-4">
                  Select a document to begin
                </h4>
                <div className="grid grid-cols-1 gap-2.5">
                  {readyDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      onClick={() => navigate(`/summaries?document=${doc.id}`)}
                      className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400 dark:hover:border-emerald-500 hover:bg-emerald-50/10 dark:hover:bg-emerald-900/10 cursor-pointer p-4 transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FileText className="h-5 w-5 text-slate-400 dark:text-slate-500 flex-shrink-0" />
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {doc.original_name}
                        </span>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

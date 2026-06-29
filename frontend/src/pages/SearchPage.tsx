import { useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Search,
  FileText,
  Loader2,
  ChevronRight,
  MessageSquare,
  BookOpen,
  ArrowRight,
  X,
  AlertCircle,
} from 'lucide-react'
import { searchApi, SearchResult } from '@/api/search'
import { documentsApi } from '@/api/documents'
import { chatApi } from '@/api/chat'
import { formatFileSize, cn } from '@/lib/utils'
import { toast } from 'sonner'
import { getErrorMessage } from '@/api/client'

export function SearchPage() {
  const { documentId } = useParams<{ documentId: string }>()
  const navigate = useNavigate()
  const [queryInput, setQueryInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  // 1. Fetch all ready documents
  const { data: docsData, isLoading: docsLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: documentsApi.list,
  })

  const readyDocuments = useMemo(() => {
    return (docsData?.documents ?? []).filter((d) => d.status === 'ready')
  }, [docsData])

  // Get active document details
  const activeDocument = useMemo(() => {
    return readyDocuments.find((d) => d.id === documentId)
  }, [readyDocuments, documentId])

  // 2. Fetch search results from API
  const { data: searchData, isLoading: searchLoading, isError, error } = useQuery({
    queryKey: ['document-search', documentId, searchQuery],
    queryFn: () => searchApi.searchInsideDocument(documentId!, searchQuery),
    enabled: !!documentId && !!searchQuery,
  })

  // 3. Navigate to chat session
  const handleAskInChat = async () => {
    if (!activeDocument) return
    try {
      // Fetch all sessions to see if one exists
      const sessions = await chatApi.listSessions()
      const existing = sessions.find((s) => s.document_id === activeDocument.id)
      if (existing) {
        navigate(`/chat/${existing.id}`)
      } else {
        const newSession = await chatApi.createSession(
          activeDocument.id,
          `Chat: ${activeDocument.original_name}`
        )
        navigate(`/chat/${newSession.id}`)
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!queryInput.trim()) return
    setSearchQuery(queryInput)
  }

  return (
    <div className="flex h-[calc(100vh-130px)] gap-6 overflow-hidden animate-fade-in text-slate-900 dark:text-slate-100">
      {/* Left Sidebar Document Picker */}
      <div className="flex w-64 flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-sm overflow-hidden flex-shrink-0">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Select PDF Material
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
              const active = doc.id === documentId
              return (
                <div
                  key={doc.id}
                  onClick={() => {
                    setQueryInput('')
                    setSearchQuery('')
                    navigate(`/search/${doc.id}`)
                  }}
                  className={cn(
                    'group flex items-center gap-3 rounded-xl px-3 py-3 text-xs font-semibold transition-all cursor-pointer border border-transparent',
                    active
                      ? 'bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border-violet-100/50'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                  )}
                >
                  <FileText
                    className={cn(
                      'h-4 w-4 flex-shrink-0',
                      active ? 'text-violet-750 dark:text-violet-400' : 'text-slate-400 dark:text-slate-500'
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

      {/* Main Search Panel */}
      <div className="flex-1 h-full overflow-hidden">
        {documentId ? (
          <div className="flex h-full flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-sm overflow-hidden animate-fade-in">
            {/* Header info */}
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-4 z-10 shadow-sm">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400 border border-violet-100 dark:border-violet-800">
                  <Search className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100 leading-tight truncate">
                    {activeDocument?.original_name || 'Loading document...'}
                  </h3>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                    Search terms conceptually using AI Embeddings
                  </p>
                </div>
              </div>
              <button
                onClick={handleAskInChat}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-sm"
              >
                <MessageSquare className="h-3.5 w-3.5 text-violet-650 dark:text-violet-400" />
                Open in Chat
              </button>
            </div>

            {/* Input form */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/20 dark:bg-slate-800/10">
              <form onSubmit={handleSearchSubmit} className="flex gap-2 max-w-2xl">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                  <input
                    type="text"
                    value={queryInput}
                    onChange={(e) => setQueryInput(e.target.value)}
                    placeholder="Enter keywords, definitions, or conceptual terms to search..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 pl-10 pr-4 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20"
                  />
                  {queryInput && (
                    <button
                      type="button"
                      onClick={() => setQueryInput('')}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={!queryInput.trim() || searchLoading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-750 transition-colors shadow-md shadow-violet-900/10 cursor-pointer disabled:opacity-50"
                >
                  {searchLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Search
                </button>
              </form>
            </div>

            {/* Results Grid */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/30 dark:bg-slate-900/10">
              {searchLoading ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3">
                  <Loader2 className="h-8 w-8 text-violet-600 dark:text-violet-400 animate-spin" />
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                    Querying vector embeddings index…
                  </p>
                </div>
              ) : isError ? (
                <div className="rounded-2xl border border-red-100 dark:border-red-900/30 bg-red-50 dark:bg-red-950/20 p-4 text-sm text-red-700 dark:text-red-305 flex gap-2">
                  <AlertCircle className="h-5 w-5 flex-shrink-0" />
                  <div>
                    <p className="font-semibold">Search Error</p>
                    <p className="mt-1 text-red-600 dark:text-red-400">{getErrorMessage(error)}</p>
                  </div>
                </div>
              ) : !searchQuery ? (
                <div className="text-center py-20">
                  <Search className="mx-auto h-12 w-12 text-slate-200 dark:text-slate-800" />
                  <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-350">Ready to Search</p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs mx-auto">
                    Type a query above to retrieve matching excerpts and paragraphs from the PDF.
                  </p>
                </div>
              ) : searchData?.results.length === 0 ? (
                <div className="text-center py-20">
                  <X className="mx-auto h-12 w-12 text-slate-200 dark:text-slate-800" />
                  <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">No Matches Found</p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs mx-auto">
                    We couldn't find any relevant results for "{searchQuery}". Try using different terms.
                  </p>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto space-y-4 w-full">
                  <div className="flex items-center justify-between text-xs text-slate-400 dark:text-slate-500 mb-2">
                    <span>
                      Found {searchData?.total} match{searchData?.total !== 1 ? 'es' : ''}
                    </span>
                    <span className="font-semibold bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 px-2 py-0.5 rounded border border-violet-100/50">
                      Mode: {searchData?.search_type === 'vector' ? 'AI Semantic' : 'Keyword Fallback'}
                    </span>
                  </div>

                  {searchData?.results.map((res: SearchResult, idx: number) => (
                    <div
                      key={res.chunk_index}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-violet-300 dark:hover:border-violet-800 transition-all p-5 shadow-sm space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 px-2.5 py-1 text-xs font-semibold border border-violet-100/50">
                          <BookOpen className="h-3 w-3" />
                          Page {res.page_number}
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold">
                          Chunk #{res.chunk_index}
                        </span>
                      </div>

                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-serif bg-slate-50/50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800 rounded-xl p-4 italic">
                        "...{res.content}..."
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl shadow-sm p-8 overflow-y-auto">
            <div className="mx-auto max-w-xl text-center mt-12">
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-violet-700 shadow-lg shadow-violet-200 dark:shadow-violet-900/30">
                <Search className="h-10 w-10 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Document Search</h2>
              <p className="mt-3 text-slate-500 dark:text-slate-400 leading-relaxed text-sm">
                Select one of your processed PDF documents from the left sidebar to perform intelligent search over concepts, keywords, or definitions.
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
                      onClick={() => navigate(`/search/${doc.id}`)}
                      className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-violet-400 dark:hover:border-violet-500 hover:bg-violet-50/20 dark:hover:bg-slate-800/40 cursor-pointer p-4 transition-all"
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

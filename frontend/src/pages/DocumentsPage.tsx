import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useDropzone } from 'react-dropzone'
import { useNavigate } from 'react-router-dom'
import {
  Upload,
  FileText,
  Trash2,
  MessageSquare,
  BookOpen,
  Search,
  RefreshCw,
  X,
  CheckCircle2,
  AlertCircle,
  Clock,
  Loader2,
  ChevronUp,
  ChevronDown,
} from 'lucide-react'
import { toast } from 'sonner'
import { documentsApi } from '@/api/documents'
import { formatFileSize, formatDate } from '@/lib/utils'
import type { Document, DocumentStatus } from '@/types'
import { getErrorMessage } from '@/api/client'

// ── Status Badge ──────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: DocumentStatus }) {
  const map: Record<DocumentStatus, { label: string; icon: React.ElementType; className: string }> = {
    pending: { label: 'Pending', icon: Clock, className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400' },
    processing: { label: 'Processing', icon: Loader2, className: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400' },
    ready: { label: 'Ready', icon: CheckCircle2, className: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' },
    failed: { label: 'Failed', icon: AlertCircle, className: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' },
  }
  const { label, icon: Icon, className } = map[status]
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>
      <Icon className={`h-3 w-3 ${status === 'processing' ? 'animate-spin' : ''}`} />
      {label}
    </span>
  )
}

// ── Upload Zone ───────────────────────────────────────────────────────────────
function UploadZone({ onUpload }: { onUpload: (file: File) => void }) {
  const [progress, setProgress] = useState<number | null>(null)
  const [uploading, setUploading] = useState(false)
  const queryClient = useQueryClient()

  const handleFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      toast.error('Only PDF files are supported')
      return
    }
    if (file.size > 50 * 1024 * 1024) {
      toast.error('File exceeds the 50 MB limit')
      return
    }
    setUploading(true)
    setProgress(0)
    try {
      await documentsApi.upload(file, setProgress)
      toast.success(`"${file.name}" uploaded successfully!`)
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      onUpload(file)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setUploading(false)
      setProgress(null)
    }
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (accepted) => { if (accepted[0]) handleFile(accepted[0]) },
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1,
    disabled: uploading,
  })

  return (
    <div
      {...getRootProps()}
      className={`relative cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-200 ${isDragActive
        ? 'border-violet-500 dark:border-violet-500 bg-violet-50 dark:bg-violet-950/25 scale-[1.01]'
        : uploading
          ? 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 cursor-not-allowed'
          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-violet-400 dark:hover:border-violet-500 hover:bg-violet-50/50 dark:hover:bg-violet-950/10'
        }`}
    >
      <input {...getInputProps()} />

      {uploading ? (
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 dark:bg-violet-950/30">
            <Loader2 className="h-7 w-7 text-violet-600 dark:text-violet-400 animate-spin" />
          </div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Uploading…</p>
          {progress !== null && (
            <div className="w-full max-w-xs">
              <div className="mb-1 flex justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Progress</span>
                <span>{progress}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-violet-600 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <div className={`flex h-14 w-14 items-center justify-center rounded-2xl transition-colors ${isDragActive ? 'bg-violet-600 dark:bg-violet-600' : 'bg-violet-100 dark:bg-violet-900/30'}`}>
            <Upload className={`h-7 w-7 ${isDragActive ? 'text-white' : 'text-violet-600 dark:text-violet-400'}`} />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              {isDragActive ? 'Drop your PDF here' : 'Drag & drop a PDF, or click to browse'}
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">PDF files only · Max 50 MB</p>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Delete Dialog ─────────────────────────────────────────────────────────────
function DeleteDialog({
  document,
  onConfirm,
  onCancel,
  isDeleting,
}: {
  document: Document
  onConfirm: () => void
  onCancel: () => void
  isDeleting: boolean
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 border border-slate-100 dark:border-slate-800 shadow-2xl animate-scale-in">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-950/30">
          <Trash2 className="h-5 w-5 text-red-600" />
        </div>
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Delete Document</h3>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Are you sure you want to delete <span className="font-medium text-slate-700 dark:text-slate-300">"{document.original_name}"</span>? This will also remove all associated chat sessions and summaries. This action cannot be undone.
        </p>
        <div className="mt-6 flex gap-3">
          <button
            onClick={onCancel}
            disabled={isDeleting}
            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-705 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isDeleting}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 transition-colors disabled:opacity-60"
          >
            {isDeleting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isDeleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
type SortKey = 'original_name' | 'created_at'
type SortDir = 'asc' | 'desc'

export function DocumentsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [showUpload, setShowUpload] = useState(false)
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('created_at')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['documents'],
    queryFn: documentsApi.list,
    refetchInterval: (query) => {
      const hasPending = query.state.data?.documents.some(
        (d) => d.status === 'pending' || d.status === 'processing'
      )
      return hasPending ? 3000 : false
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => documentsApi.delete(id),
    onSuccess: () => {
      toast.success('Document deleted')
      setDeleteTarget(null)
      queryClient.invalidateQueries({ queryKey: ['documents'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (err) => {
      toast.error(getErrorMessage(err))
    },
  })

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

  const filtered = (data?.documents ?? [])
    .filter((d) => d.original_name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      const av = sortKey === 'original_name' ? a.original_name : a.created_at
      const bv = sortKey === 'original_name' ? b.original_name : b.created_at
      return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av)
    })

  const SortIcon = ({ k }: { k: SortKey }) =>
    sortKey === k
      ? sortDir === 'asc' ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />
      : <ChevronDown className="h-3.5 w-3.5 opacity-30" />

  return (
    <div className="space-y-6 animate-fade-in text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Your Documents</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {data?.total ?? 0} document{(data?.total ?? 0) !== 1 ? 's' : ''} in your library
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => refetch()}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            onClick={() => setShowUpload(!showUpload)}
            className="flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 transition-colors shadow-sm"
          >
            {showUpload ? <X className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
            {showUpload ? 'Close' : 'Upload PDF'}
          </button>
        </div>
      </div>

      {/* Upload Zone */}
      {showUpload && (
        <div className="animate-fade-in">
          <UploadZone onUpload={() => setShowUpload(false)} />
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
        <input
          type="text"
          placeholder="Search documents…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 pl-10 pr-4 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20"
        />
        {search && (
          <button onClick={() => setSearch('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        {isLoading ? (
          <div className="divide-y divide-slate-50 dark:divide-slate-800">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-6 py-4 animate-pulse">
                <div className="h-9 w-9 rounded-lg bg-slate-200 dark:bg-slate-800" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-64 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-2.5 w-32 rounded bg-slate-200 dark:bg-slate-800" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <FileText className="mx-auto h-12 w-12 text-slate-200 dark:text-slate-800" />
            <p className="mt-3 text-sm font-medium text-slate-500 dark:text-slate-400">
              {search ? `No documents matching "${search}"` : 'No documents yet'}
            </p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50">
                <th className="px-6 py-3 text-left">
                  <button onClick={() => handleSort('original_name')} className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300">
                    File Name <SortIcon k="original_name" />
                  </button>
                </th>
                <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 md:table-cell">Pages</th>
                <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 lg:table-cell">Size</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Status</th>
                <th className="hidden px-4 py-3 text-left md:table-cell">
                  <button onClick={() => handleSort('created_at')} className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300">
                    Uploaded <SortIcon k="created_at" />
                  </button>
                </th>
                <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {filtered.map((doc) => (
                <tr key={doc.id} className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400">
                        <FileText className="h-4 w-4" />
                      </div>
                      <span className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-xs" title={doc.original_name}>
                        {doc.original_name}
                      </span>
                    </div>
                  </td>
                  <td className="hidden px-4 py-4 text-slate-500 dark:text-slate-400 md:table-cell">
                    {doc.total_pages ?? '—'}
                  </td>
                  <td className="hidden px-4 py-4 text-slate-500 dark:text-slate-400 lg:table-cell">
                    {formatFileSize(doc.file_size)}
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge status={doc.status} />
                  </td>
                  <td className="hidden px-4 py-4 text-slate-500 dark:text-slate-400 md:table-cell">
                    {formatDate(doc.created_at)}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {doc.status === 'ready' && (
                        <>
                          <button
                            onClick={() => navigate(`/chat?document=${doc.id}`)}
                            title="Chat with this document"
                            className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            Chat
                          </button>
                          <button
                            onClick={() => navigate(`/summaries?document=${doc.id}`)}
                            title="Generate summary"
                            className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-colors"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            Summary
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => setDeleteTarget(doc)}
                        title="Delete document"
                        className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Delete Confirmation */}
      {deleteTarget && (
        <DeleteDialog
          document={deleteTarget}
          onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
          onCancel={() => setDeleteTarget(null)}
          isDeleting={deleteMutation.isPending}
        />
      )}
    </div>
  )
}

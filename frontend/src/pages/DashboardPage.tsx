import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  FileText,
  MessageSquare,
  HelpCircle,
  TrendingUp,
  ArrowRight,
  Upload,
  Clock,
} from 'lucide-react'
import { dashboardApi } from '@/api/dashboard'
import { useAuthStore } from '@/store/authStore'
import { formatDate, formatFileSize } from '@/lib/utils'
import type { DocumentStatus } from '@/types'

// ── Status Badge ──────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: DocumentStatus }) {
  const map: Record<DocumentStatus, { label: string; className: string }> = {
    pending:    { label: 'Pending',    className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400' },
    processing: { label: 'Processing', className: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400' },
    ready:      { label: 'Ready',      className: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' },
    failed:     { label: 'Failed',     className: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' },
  }
  const { label, className } = map[status]
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>
      {label}
    </span>
  )
}

// ── Stat Card ─────────────────────────────────────────────────────────────────
function StatCard({
  label,
  value,
  icon: Icon,
  gradient,
  to,
}: {
  label: string
  value: number
  icon: React.ElementType
  gradient: string
  to: string
}) {
  return (
    <Link
      to={to}
      className="group relative overflow-hidden rounded-2xl p-6 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-0.5"
    >
      <div className={`absolute inset-0 opacity-0 group-hover:opacity-5 transition-opacity ${gradient}`} />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-505 dark:text-slate-400">{label}</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">{value}</p>
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${gradient} shadow-sm`}>
          <Icon className="h-5 w-5 text-white" />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-1 text-xs font-medium text-slate-400 group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors">
        View all <ArrowRight className="h-3 w-3" />
      </div>
    </Link>
  )
}

// ── Skeleton ─────────────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm p-6 animate-pulse">
      <div className="flex justify-between">
        <div className="space-y-2">
          <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-8 w-16 rounded bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="h-11 w-11 rounded-xl bg-slate-200 dark:bg-slate-800" />
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardApi.getStats,
  })

  const stats = data?.stats
  const recentDocs = data?.recent_documents ?? []
  const recentChats = data?.recent_chats ?? []

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Welcome */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
          Welcome back, {user?.full_name?.split(' ')[0] ?? 'there'} 👋
        </h2>
        <p className="mt-1 text-slate-500 dark:text-slate-400">Here's an overview of your learning activity.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
        ) : (
          <>
            <StatCard label="Total Documents" value={stats?.total_documents ?? 0} icon={FileText} gradient="bg-gradient-to-br from-violet-500 to-violet-700" to="/documents" />
            <StatCard label="Chat Sessions" value={stats?.total_chats ?? 0} icon={MessageSquare} gradient="bg-gradient-to-br from-blue-500 to-blue-700" to="/chat" />
            <StatCard label="Questions Asked" value={stats?.total_questions ?? 0} icon={HelpCircle} gradient="bg-gradient-to-br from-emerald-500 to-emerald-700" to="/chat" />
            <StatCard label="Study Progress" value={stats?.total_documents ?? 0} icon={TrendingUp} gradient="bg-gradient-to-br from-amber-500 to-orange-600" to="/documents" />
          </>
        )}
      </div>

      {/* Quick actions */}
      <div className="flex flex-wrap gap-3">
        <Link
          to="/documents/upload"
          className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-violet-700 transition-colors"
        >
          <Upload className="h-4 w-4" />
          Upload PDF
        </Link>
        <Link
          to="/chat"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <MessageSquare className="h-4 w-4" />
          Start Chat
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Documents */}
        <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-6 py-4">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">Recent Documents</h3>
            </div>
            <Link to="/documents" className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:text-violet-755 dark:hover:text-violet-300">
              View all
            </Link>
          </div>
          <div className="divide-y divide-slate-50 dark:divide-slate-800">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="px-6 py-4 animate-pulse">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-lg bg-slate-200 dark:bg-slate-800" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 w-48 rounded bg-slate-200 dark:bg-slate-800" />
                      <div className="h-2.5 w-24 rounded bg-slate-200 dark:bg-slate-800" />
                    </div>
                  </div>
                </div>
              ))
            ) : recentDocs.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <FileText className="mx-auto h-10 w-10 text-slate-200 dark:text-slate-800" />
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No documents yet</p>
                <Link to="/documents/upload" className="mt-2 inline-block text-xs font-medium text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300">
                  Upload your first PDF →
                </Link>
              </div>
            ) : (
              recentDocs.map((doc) => (
                <div key={doc.id} className="flex items-center gap-3 px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400 flex-shrink-0">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100" title={doc.original_name}>
                      {doc.original_name}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      {formatFileSize(doc.file_size)} · {doc.total_pages ? `${doc.total_pages} pages` : '—'} · {formatDate(doc.created_at)}
                    </p>
                  </div>
                  <StatusBadge status={doc.status} />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Chats */}
        <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-6 py-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">Recent Chats</h3>
            </div>
            <Link to="/chat" className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300">
              View all
            </Link>
          </div>
          <div className="divide-y divide-slate-50 dark:divide-slate-800">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="px-6 py-4 animate-pulse">
                  <div className="h-3 w-48 rounded bg-slate-200 dark:bg-slate-800 mb-2" />
                  <div className="h-2.5 w-24 rounded bg-slate-200 dark:bg-slate-800" />
                </div>
              ))
            ) : recentChats.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <MessageSquare className="mx-auto h-10 w-10 text-slate-200 dark:text-slate-800" />
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No chats started yet</p>
                <Link to="/chat" className="mt-2 inline-block text-xs font-medium text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300">
                  Start your first chat →
                </Link>
              </div>
            ) : (
              recentChats.map((chat) => (
                <Link
                  key={chat.id}
                  to={`/chat/${chat.id}`}
                  className="flex items-center gap-3 px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 flex-shrink-0">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{chat.title}</p>
                    <p className="flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
                      <Clock className="h-3 w-3" /> {formatDate(chat.updated_at)}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 dark:text-slate-600" />
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

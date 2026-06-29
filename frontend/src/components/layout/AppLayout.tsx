import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { TopNavbar } from './TopNavbar'
import { cn } from '@/lib/utils'
import { useDarkMode } from '@/lib/useDarkMode'

const PAGE_META: Record<string, { title: string; subtitle?: string }> = {
  '/dashboard': { title: 'Dashboard', subtitle: 'Overview of your activity' },
  '/documents': { title: 'Documents', subtitle: 'Manage your PDF materials' },
  '/documents/upload': { title: 'Upload Document', subtitle: 'Add a new PDF to your library' },
  '/chat': { title: 'AI Chat', subtitle: 'Ask questions about your documents' },
  '/summaries': { title: 'AI Study Notes', subtitle: 'AI-generated document summaries' },
  '/search': { title: 'Document Search', subtitle: 'Conceptually search key terms inside your PDFs' },
  '/profile': { title: 'Profile', subtitle: 'Manage your account' },
}

export function AppLayout() {
  const { pathname } = useLocation()
  const meta = PAGE_META[pathname] || { title: 'AI Course Assistant' }
  const isChat = pathname.startsWith('/chat')
  const { isDark, toggle: toggleDark } = useDarkMode()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-[#0e0f14]">
      {/* Mobile overlay backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 md:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileSidebarOpen}
        onToggleCollapse={() => setSidebarCollapsed((p) => !p)}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <TopNavbar
          title={meta.title}
          subtitle={meta.subtitle}
          isDark={isDark}
          onToggleDark={toggleDark}
          onToggleMobileSidebar={() => setMobileSidebarOpen((p) => !p)}
        />
        <main className={cn('flex-1 overflow-hidden', !isChat && 'overflow-y-auto p-6')}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}

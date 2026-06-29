import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  FileText,
  Upload,
  MessageSquare,
  BookOpen,
  User,
  LogOut,
  GraduationCap,
  ChevronRight,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store/authStore'
import { authApi } from '@/api/auth'
import { toast } from 'sonner'

interface NavItem {
  label: string
  to: string
  icon: React.ElementType
  end?: boolean
}

interface NavGroup {
  title?: string
  items: NavItem[]
}

interface SidebarProps {
  collapsed?: boolean
  mobileOpen?: boolean
  onToggleCollapse?: () => void
  onMobileClose?: () => void
}

const navGroups: NavGroup[] = [
  {
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, end: true },
    ],
  },
  {
    title: 'Documents',
    items: [
      { label: 'Upload PDF', to: '/documents/upload', icon: Upload },
      { label: 'All Documents', to: '/documents', icon: FileText, end: true },
    ],
  },
  {
    title: 'AI Features',
    items: [
      { label: 'AI Chat', to: '/chat', icon: MessageSquare },
      { label: 'AI Study Notes', to: '/summaries', icon: BookOpen },
      { label: 'Document Search', to: '/search', icon: Search },
    ],
  },
  {
    title: 'Account',
    items: [
      { label: 'Profile', to: '/profile', icon: User },
    ],
  },
]

export function Sidebar({ collapsed = false, mobileOpen = false, onToggleCollapse, onMobileClose }: SidebarProps) {
  const { user, refreshToken, logout } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = async () => {
    try {
      if (refreshToken) await authApi.logout(refreshToken)
    } catch {
      // proceed anyway
    }
    logout()
    toast.success('Logged out successfully')
    navigate('/login')
    onMobileClose?.()
  }

  return (
    <aside
      className={cn(
        // Desktop positioning
        'hidden md:flex h-full flex-col bg-slate-900 text-slate-100 transition-all duration-300 ease-in-out',
        collapsed ? 'w-[68px]' : 'w-64',
        // Mobile: fixed overlay
        'md:relative md:z-auto',
        // Mobile open: fixed sidebar sliding in from left
        mobileOpen && 'flex fixed inset-y-0 left-0 z-30 w-64',
        !mobileOpen && 'max-md:hidden',
      )}
    >
      {/* Logo + Collapse toggle */}
      <div className={cn('flex items-center border-b border-slate-800', collapsed ? 'justify-center px-3 py-5' : 'gap-3 px-6 py-5')}>
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-violet-600 shadow-lg shadow-violet-900/50">
          <GraduationCap className="h-5 w-5 text-white" />
        </div>
        {!collapsed && (
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold leading-tight text-white">AI Course</p>
            <p className="text-xs text-slate-400 leading-tight">Material Assistant</p>
          </div>
        )}
        {/* Collapse toggle (desktop only) */}
        <button
          onClick={onToggleCollapse}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={cn(
            'hidden md:flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-slate-300 transition-colors',
            collapsed && 'mt-0 w-full justify-center'
          )}
        >
          {collapsed
            ? <PanelLeftOpen className="h-4 w-4" />
            : <PanelLeftClose className="h-4 w-4" />
          }
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-5">
        {navGroups.map((group, gi) => (
          <div key={gi}>
            {group.title && !collapsed && (
              <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                {group.title}
              </p>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onMobileClose}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150',
                        collapsed ? 'justify-center px-2' : '',
                        isActive
                          ? 'bg-violet-600 text-white shadow-md shadow-violet-900/30'
                          : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon className={cn('h-4 w-4 flex-shrink-0', isActive ? 'text-white' : 'text-slate-500 group-hover:text-violet-400')} />
                        {!collapsed && <span className="flex-1">{item.label}</span>}
                        {!collapsed && isActive && <ChevronRight className="h-3 w-3 opacity-60" />}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* User + Logout */}
      {!collapsed && (
        <div className="border-t border-slate-800 p-4">
          {user && (
            <div className="mb-3 flex items-center gap-3 px-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-700 text-xs font-bold text-white flex-shrink-0">
                {user.full_name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">{user.full_name}</p>
                <p className="truncate text-xs text-slate-500">{user.email}</p>
              </div>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-400 hover:bg-slate-800 hover:text-red-400 transition-colors duration-150"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      )}

      {collapsed && (
        <div className="border-t border-slate-800 py-4 flex flex-col items-center gap-2">
          {user && (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-700 text-xs font-bold text-white">
              {user.full_name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
            </div>
          )}
          <button
            onClick={handleLogout}
            title="Logout"
            className="flex items-center justify-center rounded-lg p-2 text-slate-500 hover:bg-slate-800 hover:text-red-400 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      )}
    </aside>
  )
}

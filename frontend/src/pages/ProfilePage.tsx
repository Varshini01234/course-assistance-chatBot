import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { User, FileText, MessageSquare, HelpCircle, Loader2, CheckCircle2, Lock, Edit3 } from 'lucide-react'
import { toast } from 'sonner'
import { profileApi } from '@/api/profile'
import { useAuthStore } from '@/store/authStore'
import { getInitials, formatDate } from '@/lib/utils'
import { getErrorMessage } from '@/api/client'

// ── Schemas ───────────────────────────────────────────────────────────────────
const profileSchema = z.object({ full_name: z.string().min(2, 'Name must be at least 2 characters') })
const passwordSchema = z
  .object({
    current_password: z.string().min(1, 'Required'),
    new_password: z.string().min(8, 'Minimum 8 characters'),
    confirm_password: z.string(),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  })

type ProfileForm = z.infer<typeof profileSchema>
type PasswordForm = z.infer<typeof passwordSchema>

// ── Stat Card ─────────────────────────────────────────────────────────────────
function StatCard({ label, value, icon: Icon, color }: { label: string; value: number; icon: React.ElementType; color: string }) {
  return (
    <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
      <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-lg ${color}`}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{value}</p>
      <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{label}</p>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export function ProfilePage() {
  const { setUser } = useAuthStore()
  const queryClient = useQueryClient()
  const [editingProfile, setEditingProfile] = useState(false)

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: profileApi.get,
  })

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    values: { full_name: profile?.full_name ?? '' },
  })

  const passwordForm = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema) })

  const updateProfileMutation = useMutation({
    mutationFn: profileApi.update,
    onSuccess: (data) => {
      setUser({ id: data.id, full_name: data.full_name, email: data.email, is_active: data.is_active, created_at: data.created_at })
      queryClient.setQueryData(['profile'], data)
      toast.success('Profile updated')
      setEditingProfile(false)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const changePasswordMutation = useMutation({
    mutationFn: profileApi.changePassword,
    onSuccess: () => {
      toast.success('Password changed successfully')
      passwordForm.reset()
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm p-6">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="space-y-2">
              <div className="h-4 w-36 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-48 rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!profile) return null

  return (
    <div className="max-w-3xl space-y-6 animate-fade-in text-slate-900 dark:text-slate-100">
      {/* Profile Card */}
      <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
        <div className="h-20 bg-gradient-to-r from-violet-600 to-indigo-600" />
        <div className="px-6 pb-6">
          <div className="-mt-8 flex items-end gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-600 text-xl font-bold text-white shadow-md ring-4 ring-white dark:ring-slate-900">
              {getInitials(profile.full_name)}
            </div>
            <div className="pb-1">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">{profile.full_name}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">{profile.email}</p>
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-400 dark:text-slate-500">
            Member since {formatDate(profile.created_at)}
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Documents" value={profile.stats.total_documents} icon={FileText} color="bg-violet-600" />
        <StatCard label="Chat Sessions" value={profile.stats.total_chats} icon={MessageSquare} color="bg-blue-600" />
        <StatCard label="Questions Asked" value={profile.stats.total_questions} icon={HelpCircle} color="bg-emerald-600" />
      </div>

      {/* Edit Profile */}
      <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">Profile Information</h3>
          </div>
          {!editingProfile && (
            <button
              onClick={() => setEditingProfile(true)}
              className="flex items-center gap-1.5 text-sm font-medium text-violet-600 dark:text-violet-400 hover:text-violet-755 dark:hover:text-violet-300"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit
            </button>
          )}
        </div>
        <div className="p-6">
          {editingProfile ? (
            <form
              onSubmit={profileForm.handleSubmit((d) => updateProfileMutation.mutate(d))}
              className="space-y-4"
            >
              <div>
                <label htmlFor="full_name" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Full name</label>
                <input
                  id="full_name"
                  {...profileForm.register('full_name')}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-violet-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-violet-500/20"
                />
                {profileForm.formState.errors.full_name && (
                  <p className="mt-1.5 text-xs text-red-500">{profileForm.formState.errors.full_name.message}</p>
                )}
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateProfileMutation.isPending}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 transition-colors disabled:opacity-60"
                >
                  {updateProfileMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">Full Name</p>
                <p className="mt-1 text-sm text-slate-900 dark:text-slate-100 font-medium">{profile.full_name}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">Email</p>
                <p className="mt-1 text-sm text-slate-900 dark:text-slate-200">{profile.email}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Change Password */}
      <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 px-6 py-4">
          <Lock className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">Change Password</h3>
        </div>
        <form
          onSubmit={passwordForm.handleSubmit((d) => changePasswordMutation.mutate(d))}
          className="space-y-4 p-6"
        >
          {[
            { id: 'current_password', label: 'Current password', key: 'current_password' as const },
            { id: 'new_password', label: 'New password', key: 'new_password' as const },
            { id: 'confirm_password', label: 'Confirm new password', key: 'confirm_password' as const },
          ].map(({ id, label, key }) => (
            <div key={id}>
              <label htmlFor={id} className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{label}</label>
              <input
                id={id}
                type="password"
                {...passwordForm.register(key)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-violet-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-violet-500/20"
              />
              {passwordForm.formState.errors[key] && (
                <p className="mt-1.5 text-xs text-red-500">{passwordForm.formState.errors[key]!.message}</p>
              )}
            </div>
          ))}
          <button
            type="submit"
            disabled={changePasswordMutation.isPending}
            className="flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-800 px-5 py-2.5 text-sm font-semibold text-white dark:text-slate-200 hover:bg-slate-700 dark:hover:bg-slate-700 transition-colors disabled:opacity-60 border border-transparent dark:border-slate-700"
          >
            {changePasswordMutation.isPending
              ? <><Loader2 className="h-4 w-4 animate-spin" />Changing…</>
              : <><CheckCircle2 className="h-4 w-4" />Update Password</>
            }
          </button>
        </form>
      </div>
    </div>
  )
}

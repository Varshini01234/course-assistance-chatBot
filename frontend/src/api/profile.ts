import { api } from './client'
import type { Profile, ProfileStats } from '@/types'

export const profileApi = {
  get: async (): Promise<Profile> => {
    const res = await api.get<Profile>('/profile/')
    return res.data
  },

  update: async (data: { full_name: string }): Promise<Profile> => {
    const res = await api.put<Profile>('/profile/', data)
    return res.data
  },

  changePassword: async (data: {
    current_password: string
    new_password: string
    confirm_password: string
  }): Promise<void> => {
    await api.put('/profile/password', data)
  },
}

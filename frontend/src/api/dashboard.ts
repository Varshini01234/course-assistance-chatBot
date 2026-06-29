import { api } from './client'
import type { DashboardResponse } from '@/types'

export const dashboardApi = {
  getStats: async (): Promise<DashboardResponse> => {
    const res = await api.get<DashboardResponse>('/dashboard/stats')
    return res.data
  },
}

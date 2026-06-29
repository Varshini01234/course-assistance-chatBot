import { api } from './client'
import type { DocumentSummary } from '@/types'

export const summariesApi = {
  getSummary: async (documentId: string): Promise<DocumentSummary> => {
    const res = await api.get<DocumentSummary>(`/summaries/${documentId}`)
    return res.data
  },

  regenerateSummary: async (documentId: string): Promise<DocumentSummary> => {
    const res = await api.post<DocumentSummary>(`/summaries/${documentId}`)
    return res.data
  },
}

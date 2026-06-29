import { api } from './client'
import type { Document, DocumentListResponse, DocumentStatusResponse } from '@/types'

export const documentsApi = {
  upload: async (file: File, onProgress?: (pct: number) => void): Promise<Document> => {
    const form = new FormData()
    form.append('file', file)
    const res = await api.post<Document>('/documents/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) {
          onProgress(Math.round((e.loaded * 100) / e.total))
        }
      },
    })
    return res.data
  },

  list: async (): Promise<DocumentListResponse> => {
    const res = await api.get<DocumentListResponse>('/documents/')
    return res.data
  },

  get: async (id: string): Promise<Document> => {
    const res = await api.get<Document>(`/documents/${id}`)
    return res.data
  },

  getStatus: async (id: string): Promise<DocumentStatusResponse> => {
    const res = await api.get<DocumentStatusResponse>(`/documents/${id}/status`)
    return res.data
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/documents/${id}`)
  },
}

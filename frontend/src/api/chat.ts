import { api } from './client'
import type { ChatSession, ChatSessionListItem } from '@/types'

export const chatApi = {
  listSessions: async (): Promise<ChatSessionListItem[]> => {
    const res = await api.get<ChatSessionListItem[]>('/chat/sessions')
    return res.data
  },

  createSession: async (documentId: string, title?: string): Promise<ChatSession> => {
    const res = await api.post<ChatSession>('/chat/sessions', {
      document_id: documentId,
      title: title || 'New Chat',
    })
    return res.data
  },

  getSession: async (id: string): Promise<ChatSession> => {
    const res = await api.get<ChatSession>(`/chat/sessions/${id}`)
    return res.data
  },

  deleteSession: async (id: string): Promise<void> => {
    await api.delete(`/chat/sessions/${id}`)
  },

  getSuggestions: async (id: string): Promise<{ questions: string[] }> => {
    const res = await api.get<{ questions: string[] }>(`/chat/sessions/${id}/suggestions`)
    return res.data
  },
}

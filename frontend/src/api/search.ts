import { api } from './client'

export interface SearchResult {
  chunk_index: number
  page_number: number
  content: string
  highlight: string
}

export interface SearchResponse {
  query: string
  document_id: string
  search_type: 'vector' | 'substring'
  results: SearchResult[]
  total: number
}

export const searchApi = {
  searchInsideDocument: async (documentId: string, query: string): Promise<SearchResponse> => {
    const res = await api.get<SearchResponse>(`/search/${documentId}`, {
      params: { q: query },
    })
    return res.data
  },
}

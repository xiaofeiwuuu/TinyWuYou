/**
 * 数据分析 Hook
 */

import { useState } from 'react'

export interface AnalyticsData {
  totalNotes: number
  totalUsers: number
  totalComments: number
  totalLikes: number
  notesByType: { type: string; count: number }[]
  topNotes: {
    noteId: string
    title: string | null
    nickname: string | null
    likedCount: string | null
  }[]
  topUsers: {
    userId: string
    nickname: string | null
    avatar: string | null
    noteCount: number
    totalLikes: number
  }[]
  recentTrend: { date: string; count: number }[]
}

export function useAnalytics() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  /**
   * 获取分析数据
   */
  const fetchAnalytics = async () => {
    setIsLoading(true)
    try {
      const result = await window.electron.ipcRenderer.invoke('data:getAnalytics')

      if (result.success) {
        setAnalytics(result.data)
        return result.data
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      console.error('Failed to fetch analytics:', error)
      throw error
    } finally {
      setIsLoading(false)
    }
  }

  return {
    analytics,
    isLoading,
    fetchAnalytics,
  }
}

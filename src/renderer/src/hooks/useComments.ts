/**
 * 评论数据管理 Hook
 */

import { useState } from 'react'

export interface Comment {
  id: number
  commentId: string
  noteId: string
  userId: string
  nickname: string | null
  avatar: string | null
  ipLocation: string | null
  content: string | null
  createTime: bigint | null
  subCommentCount: number | null
  likeCount: string | null
  pictures: string | null
  parentCommentId: string | null
  createdAt: Date
  updatedAt: Date
  note?: {
    title: string | null
    noteId: string
  }
}

export function useComments() {
  const [comments, setComments] = useState<Comment[]>([])
  const [isLoading, setIsLoading] = useState(false)

  /**
   * 获取评论列表
   */
  const fetchComments = async (
    noteId?: string,
    limit = 100,
    offset = 0,
    sortBy = 'createTime',
    sortOrder: 'asc' | 'desc' = 'desc',
  ) => {
    setIsLoading(true)
    try {
      const result = await window.electron.ipcRenderer.invoke(
        'data:getAllComments',
        noteId,
        limit,
        offset,
        sortBy,
        sortOrder,
      )

      if (result.success) {
        setComments(result.data)
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      console.error('Failed to fetch comments:', error)
      throw error
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * 获取评论总数
   */
  const fetchCommentsCount = async (noteId?: string): Promise<number> => {
    try {
      const result = await window.electron.ipcRenderer.invoke('data:getCommentsCount', noteId)

      if (result.success) {
        return result.data
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      console.error('Failed to fetch comments count:', error)
      throw error
    }
  }

  return {
    comments,
    isLoading,
    fetchComments,
    fetchCommentsCount,
  }
}

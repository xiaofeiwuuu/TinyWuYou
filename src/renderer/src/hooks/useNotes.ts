/**
 * 笔记数据相关的自定义 Hook
 */

import { useState, useCallback } from 'react'
import { useAppStore } from '../store'
import type { DbXhsNote, DbXhsComment } from '../../../shared/types'

export function useNotes() {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [comments, setComments] = useState<DbXhsComment[]>([])

  const { notes, setNotes, selectedNote, setSelectedNote } = useAppStore()

  // 获取笔记列表
  const fetchNotes = useCallback(
    async (keyword?: string, limit = 20, offset = 0, sortBy?: string, sortOrder?: 'asc' | 'desc') => {
      setIsLoading(true)
      setError(null)

      try {
        const result = await window.electron.ipcRenderer.invoke('db:getNotes', keyword, limit, offset, sortBy, sortOrder)

        if (result.success && result.data) {
          setNotes(result.data as DbXhsNote[])
          return result.data as DbXhsNote[]
        } else {
          setError(result.error || '获取笔记列表失败')
          return []
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : '未知错误')
        return []
      } finally {
        setIsLoading(false)
      }
    },
    [setNotes],
  )

  // 获取笔记总数
  const fetchNotesCount = useCallback(async (keyword?: string) => {
    try {
      const result = await window.electron.ipcRenderer.invoke('db:getNotesCount', keyword)

      if (result.success && typeof result.data === 'number') {
        return result.data
      } else {
        setError(result.error || '获取笔记总数失败')
        return 0
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误')
      return 0
    }
  }, [])

  // 获取笔记详情
  const fetchNoteById = useCallback(
    async (noteId: string) => {
      setIsLoading(true)
      setError(null)

      try {
        const result = await window.electron.ipcRenderer.invoke('db:getNoteById', noteId)

        if (result.success && result.data) {
          setSelectedNote(result.data as DbXhsNote)
          return result.data as DbXhsNote
        } else {
          setError(result.error || '获取笔记详情失败')
          return null
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : '未知错误')
        return null
      } finally {
        setIsLoading(false)
      }
    },
    [setSelectedNote],
  )

  // 获取笔记的评论
  const fetchComments = useCallback(async (noteId: string) => {
    setIsLoading(true)
    setError(null)

    try {
      const result = await window.electron.ipcRenderer.invoke('db:getComments', noteId)

      if (result.success && result.data) {
        setComments(result.data as DbXhsComment[])
        return result.data as DbXhsComment[]
      } else {
        setError(result.error || '获取评论列表失败')
        return []
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误')
      return []
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 导出数据
  const exportData = useCallback(async (format: 'csv' | 'json', noteIds?: string[]) => {
    setIsLoading(true)
    setError(null)

    try {
      const result = await window.electron.ipcRenderer.invoke('db:exportData', format, noteIds)

      if (result.success && result.data) {
        return result.data as string
      } else {
        setError(result.error || '导出数据失败')
        return null
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误')
      return null
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 删除选中的笔记
  const deleteNotes = useCallback(async (noteIds: string[]) => {
    setIsLoading(true)
    setError(null)

    try {
      const result = await window.electron.ipcRenderer.invoke('db:deleteNotes', noteIds)

      if (result.success) {
        return result.data as number
      } else {
        setError(result.error || '删除笔记失败')
        return 0
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误')
      return 0
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 清空数据
  const clearData = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const result = await window.electron.ipcRenderer.invoke('db:clearData')

      if (result.success) {
        setNotes([])
        setSelectedNote(null)
        setComments([])
        return true
      } else {
        setError(result.error || '清空数据失败')
        return false
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误')
      return false
    } finally {
      setIsLoading(false)
    }
  }, [setNotes, setSelectedNote])

  return {
    isLoading,
    error,
    notes,
    selectedNote,
    comments,
    fetchNotes,
    fetchNotesCount,
    fetchNoteById,
    fetchComments,
    exportData,
    deleteNotes,
    clearData,
  }
}

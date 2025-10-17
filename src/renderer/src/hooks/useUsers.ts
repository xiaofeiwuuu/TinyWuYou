/**
 * 用户数据管理 Hook
 */

import { useState } from 'react'

export interface User {
  id: number
  userId: string
  nickname: string | null
  avatar: string | null
  ipLocation: string | null
  desc: string | null
  noteCount: number
  followCount: string | null
  fansCount: string | null
  interactionCount: string | null
  totalLikes: number
  totalComments: number
  createdAt: Date
  updatedAt: Date
  notes?: any[]
}

export function useUsers() {
  const [users, setUsers] = useState<User[]>([])
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  /**
   * 获取用户列表
   */
  const fetchUsers = async (
    limit = 100,
    offset = 0,
    sortBy = 'noteCount',
    sortOrder: 'asc' | 'desc' = 'desc',
  ) => {
    setIsLoading(true)
    try {
      const result = await window.electron.ipcRenderer.invoke(
        'data:getAllUsers',
        limit,
        offset,
        sortBy,
        sortOrder,
      )

      if (result.success) {
        setUsers(result.data)
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      console.error('Failed to fetch users:', error)
      throw error
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * 获取用户总数
   */
  const fetchUsersCount = async (): Promise<number> => {
    try {
      const result = await window.electron.ipcRenderer.invoke('data:getUsersCount')

      if (result.success) {
        return result.data
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      console.error('Failed to fetch users count:', error)
      throw error
    }
  }

  /**
   * 获取用户详情（包含笔记）
   */
  const fetchUserDetail = async (userId: string) => {
    setIsLoading(true)
    try {
      const result = await window.electron.ipcRenderer.invoke('data:getUserDetail', userId)

      if (result.success) {
        setSelectedUser(result.data)
        return result.data
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      console.error('Failed to fetch user detail:', error)
      throw error
    } finally {
      setIsLoading(false)
    }
  }

  return {
    users,
    selectedUser,
    isLoading,
    fetchUsers,
    fetchUsersCount,
    fetchUserDetail,
    setSelectedUser,
  }
}

/**
 * 全局状态管理
 * 使用 Zustand 管理应用状态
 */

import { create } from 'zustand'
import type {
  LoginStatus,
  CrawlerProgress,
  CrawlerConfig,
  DbXhsNote,
} from '../../../shared/types'

interface AppState {
  // 登录状态
  loginStatus: LoginStatus
  qrcodeUrl: string | null

  // 爬虫状态
  crawlerRunning: boolean
  crawlerPaused: boolean
  crawlerProgress: CrawlerProgress | null
  crawlerConfig: CrawlerConfig | null

  // 日志
  logs: Array<{ message: string; level: 'info' | 'warn' | 'error'; timestamp: Date }>

  // 数据列表
  notes: DbXhsNote[]
  selectedNote: DbXhsNote | null

  // Actions
  setLoginStatus: (status: LoginStatus) => void
  setQrcodeUrl: (url: string | null) => void
  setCrawlerRunning: (running: boolean) => void
  setCrawlerPaused: (paused: boolean) => void
  setCrawlerProgress: (progress: CrawlerProgress | null) => void
  setCrawlerConfig: (config: CrawlerConfig | null) => void
  addLog: (message: string, level?: 'info' | 'warn' | 'error') => void
  clearLogs: () => void
  setNotes: (notes: DbXhsNote[]) => void
  setSelectedNote: (note: DbXhsNote | null) => void
  reset: () => void
}

// 初始状态
const initialState = {
  loginStatus: { loggedIn: false },
  qrcodeUrl: null,
  crawlerRunning: false,
  crawlerPaused: false,
  crawlerProgress: null,
  crawlerConfig: null,
  logs: [],
  notes: [],
  selectedNote: null,
}

export const useAppStore = create<AppState>()((set) => ({
  ...initialState,

  setLoginStatus: (status) => set({ loginStatus: status }),

  setQrcodeUrl: (url) => set({ qrcodeUrl: url }),

  setCrawlerRunning: (running) => set({ crawlerRunning: running }),

  setCrawlerPaused: (paused) => set({ crawlerPaused: paused }),

  setCrawlerProgress: (progress) => set({ crawlerProgress: progress }),

  setCrawlerConfig: (config) => set({ crawlerConfig: config }),

  addLog: (message, level = 'info') =>
    set((state) => ({
      logs: [
        ...state.logs,
        {
          message,
          level,
          timestamp: new Date(),
        },
      ].slice(-100), // 只保留最近 100 条日志
    })),

  clearLogs: () => set({ logs: [] }),

  setNotes: (notes) => set({ notes }),

  setSelectedNote: (note) => set({ selectedNote: note }),

  reset: () => set(initialState),
}))

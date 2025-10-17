/**
 * 爬虫相关的自定义 Hook
 */

import { useState, useEffect, useCallback } from 'react'
import { useAppStore } from '../store'
import type { CrawlerConfig } from '../../../shared/types'

export function useCrawler() {
  const [isStarting, setIsStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    crawlerRunning,
    crawlerPaused,
    crawlerProgress,
    setCrawlerRunning,
    setCrawlerPaused,
    setCrawlerProgress,
    addLog,
  } = useAppStore()

  // 监听爬虫事件
  useEffect(() => {
    // 监听进度更新
    const unsubscribeProgress = window.electron.ipcRenderer.on(
      'crawler:progress',
      (progress) => {
        setCrawlerProgress(progress)

        if (progress.status === 'running') {
          setCrawlerRunning(true)
          setCrawlerPaused(false)
        } else if (progress.status === 'paused') {
          setCrawlerPaused(true)
        } else if (progress.status === 'completed' || progress.status === 'error') {
          setCrawlerRunning(false)
          setCrawlerPaused(false)
        }
      },
    )

    // 监听日志
    const unsubscribeLog = window.electron.ipcRenderer.on(
      'crawler:log',
      (message: string, level: 'info' | 'warn' | 'error') => {
        addLog(message, level)
      },
    )

    return () => {
      unsubscribeProgress()
      unsubscribeLog()
    }
  }, [setCrawlerRunning, setCrawlerPaused, setCrawlerProgress, addLog])

  // 启动爬虫
  const startCrawler = useCallback(
    async (config: CrawlerConfig) => {
      setIsStarting(true)
      setError(null)

      try {
        const result = await window.electron.ipcRenderer.invoke('crawler:start', config)

        if (result.success) {
          setCrawlerRunning(true)
          addLog('爬虫已启动', 'info')
          return true
        } else {
          setError(result.error || '启动爬虫失败')
          addLog(`启动失败: ${result.error}`, 'error')
          return false
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : '未知错误'
        setError(message)
        addLog(`启动失败: ${message}`, 'error')
        return false
      } finally {
        setIsStarting(false)
      }
    },
    [setCrawlerRunning, addLog],
  )

  // 停止爬虫
  const stopCrawler = useCallback(async () => {
    try {
      const result = await window.electron.ipcRenderer.invoke('crawler:stop')

      if (result.success) {
        setCrawlerRunning(false)
        setCrawlerPaused(false)
        addLog('爬虫已停止', 'info')
        return true
      } else {
        setError(result.error || '停止爬虫失败')
        return false
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误')
      return false
    }
  }, [setCrawlerRunning, setCrawlerPaused, addLog])

  // 暂停爬虫
  const pauseCrawler = useCallback(async () => {
    try {
      const result = await window.electron.ipcRenderer.invoke('crawler:pause')

      if (result.success) {
        setCrawlerPaused(true)
        addLog('爬虫已暂停', 'info')
        return true
      } else {
        setError(result.error || '暂停爬虫失败')
        return false
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误')
      return false
    }
  }, [setCrawlerPaused, addLog])

  // 恢复爬虫
  const resumeCrawler = useCallback(async () => {
    try {
      const result = await window.electron.ipcRenderer.invoke('crawler:resume')

      if (result.success) {
        setCrawlerPaused(false)
        addLog('爬虫已恢复', 'info')
        return true
      } else {
        setError(result.error || '恢复爬虫失败')
        return false
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误')
      return false
    }
  }, [setCrawlerPaused, addLog])

  return {
    isStarting,
    error,
    crawlerRunning,
    crawlerPaused,
    crawlerProgress,
    startCrawler,
    stopCrawler,
    pauseCrawler,
    resumeCrawler,
  }
}

/**
 * 登录相关的自定义 Hook
 */

import { useState, useCallback } from 'react'
import { useAppStore } from '../store'
import type { LoginStatus } from '../../../shared/types'

export function useLogin() {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { loginStatus, setLoginStatus, setQrcodeUrl } = useAppStore()

  // 检查登录状态
  const checkLogin = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const result = await window.electron.ipcRenderer.invoke('crawler:checkLogin')

      if (result.success && result.data) {
        setLoginStatus(result.data as LoginStatus)
      } else {
        setError(result.error || '检查登录状态失败')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误')
    } finally {
      setIsLoading(false)
    }
  }, [setLoginStatus])

  // 二维码登录
  const loginByQrcode = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    setQrcodeUrl(null)

    try {
      // 监听二维码
      const unsubscribe = window.electron.ipcRenderer.on('crawler:qrcode', (url: string) => {
        setQrcodeUrl(url)
      })

      const result = await window.electron.ipcRenderer.invoke('crawler:login', 'qrcode')

      unsubscribe()

      if (result.success && result.data) {
        setLoginStatus(result.data as LoginStatus)
        setQrcodeUrl(null)
        return true
      } else {
        setError(result.error || '二维码登录失败')
        return false
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误')
      return false
    } finally {
      setIsLoading(false)
    }
  }, [setLoginStatus, setQrcodeUrl])

  // Cookie 登录
  const loginByCookie = useCallback(
    async (cookieStr: string) => {
      if (!cookieStr.trim()) {
        setError('请输入 Cookie')
        return false
      }

      setIsLoading(true)
      setError(null)

      try {
        const result = await window.electron.ipcRenderer.invoke(
          'crawler:login',
          'cookie',
          cookieStr,
        )

        if (result.success && result.data) {
          setLoginStatus(result.data as LoginStatus)
          return true
        } else {
          setError(result.error || 'Cookie 登录失败')
          return false
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : '未知错误')
        return false
      } finally {
        setIsLoading(false)
      }
    },
    [setLoginStatus],
  )

  // 注意：登录状态检查已移至 App.tsx 的启动逻辑中
  // 应用启动时会自动调用 checkLogin() 读取本地保存的登录信息
  // 这样用户打开应用就能看到正确的登录状态，无需手动点击登录按钮

  return {
    isLoading,
    error,
    loginStatus,
    checkLogin,
    loginByQrcode,
    loginByCookie,
  }
}

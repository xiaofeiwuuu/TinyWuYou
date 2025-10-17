/**
 * 主应用组件
 */

import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { MainLayout } from './components/Layout/MainLayout'
import { LoginPage } from './pages/Login'
import { CrawlerPage } from './pages/Crawler'
import { DataPage } from './pages/Data'
import { DashboardPage } from './pages/Dashboard'
import { UsersPage } from './pages/Users'
import { CommentsPage } from './pages/Comments'
import { AnalyticsPage } from './pages/Analytics'
import { useAppStore } from './store'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { loginStatus } = useAppStore()

  if (!loginStatus.loggedIn) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

function DefaultRoute() {
  const { loginStatus } = useAppStore()

  // 根据登录状态智能跳转：已登录 → 爬虫页面，未登录 → 数据页面
  return <Navigate to={loginStatus.loggedIn ? '/crawler' : '/data'} replace />
}

function App() {
  const { setLoginStatus } = useAppStore()

  // 应用启动时检查本地是否有保存的登录状态
  useEffect(() => {
    const checkSavedLogin = async () => {
      try {
        console.log('[App] Checking saved login status...')
        const result = await window.electron.ipcRenderer.invoke('crawler:checkLogin')

        if (result.success && result.data?.loggedIn) {
          console.log('[App] Found saved login, auto-restoring...')
          setLoginStatus(result.data)
        } else {
          console.log('[App] No saved login found')
        }
      } catch (error) {
        console.error('[App] Failed to check saved login:', error)
      }
    }

    checkSavedLogin()
  }, [setLoginStatus])

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<DefaultRoute />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/crawler"
            element={
              <ProtectedRoute>
                <CrawlerPage />
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/data" element={<DataPage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/comments" element={<CommentsPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App

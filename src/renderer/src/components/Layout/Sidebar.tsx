/**
 * 侧边栏导航组件
 */

import { NavLink } from 'react-router-dom'
import { Home, Database, LogIn, LogOut, LayoutDashboard, Users, MessageSquare, BarChart3, FileText } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAppStore } from '../../store'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

interface NavItemProps {
  to: string
  icon: React.ReactNode
  label: string
}

function NavItem({ to, icon, label }: NavItemProps) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 px-4 py-3 text-sm font-medium transition-all rounded-lg',
          'hover:bg-accent hover:text-accent-foreground',
          isActive ?
            'bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm font-semibold' :
            'text-muted-foreground',
        )
      }
    >
      {icon}
      <span>{label}</span>
    </NavLink>
  )
}

export function Sidebar() {
  const { loginStatus, setLoginStatus } = useAppStore()

  const handleLogout = async () => {
    try {
      const result = await window.electron.ipcRenderer.invoke('crawler:logout')

      if (result.success) {
        setLoginStatus({ loggedIn: false })
        toast.success('已退出登录')
      } else {
        toast.error(result.error || '退出登录失败')
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '退出登录失败')
    }
  }

  return (
    <aside className="w-64 h-screen bg-card border-r flex flex-col">
      {/* Logo */}
      <div className="p-6 border-b">
        <h1 className="text-xl font-bold">小红书爬虫</h1>
        <p className="text-sm text-muted-foreground mt-1">Xiaohongshu Crawler</p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
        {!loginStatus.loggedIn && (
          <NavItem to="/login" icon={<LogIn className="w-5 h-5" />} label="登录" />
        )}
        {loginStatus.loggedIn && (
          <NavItem to="/crawler" icon={<Home className="w-5 h-5" />} label="爬虫配置" />
        )}

        {/* 数据管理分组 */}
        <div className="pt-4">
          <div className="px-4 pb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            数据管理
          </div>
          <div className="space-y-1">
            <NavItem to="/dashboard" icon={<LayoutDashboard className="w-5 h-5" />} label="数据概览" />
            <NavItem to="/data" icon={<FileText className="w-5 h-5" />} label="笔记管理" />
            <NavItem to="/users" icon={<Users className="w-5 h-5" />} label="用户管理" />
            <NavItem to="/comments" icon={<MessageSquare className="w-5 h-5" />} label="评论管理" />
            <NavItem to="/analytics" icon={<BarChart3 className="w-5 h-5" />} label="数据分析" />
          </div>
        </div>
      </nav>

      {/* Footer */}
      <div className="p-4 border-t space-y-3">
        <div className="text-xs text-muted-foreground">
          <div>状态: {loginStatus.loggedIn ? '已登录' : '未登录'}</div>
        </div>

        {/* 退出登录按钮 */}
        {loginStatus.loggedIn && (
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={handleLogout}
          >
            <LogOut className="w-4 h-4 mr-2" />
            退出登录
          </Button>
        )}
      </div>
    </aside>
  )
}

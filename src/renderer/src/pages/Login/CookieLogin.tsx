/**
 * Cookie 登录组件
 */

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Loader2, Key } from 'lucide-react'

interface CookieLoginProps {
  onLogin: (cookie: string) => Promise<boolean>
  isLoading: boolean
  error: string | null
}

export function CookieLogin({ onLogin, isLoading, error }: CookieLoginProps) {
  const [cookieValue, setCookieValue] = useState('')

  const handleLogin = async () => {
    if (!cookieValue.trim()) return
    const success = await onLogin(cookieValue)
    if (success) {
      setCookieValue('')
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Key className="w-5 h-5" />
          Cookie 登录
        </CardTitle>
        <CardDescription>粘贴从浏览器获取的 Cookie 登录</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="cookie">Cookie 字符串</Label>
          <Textarea
            id="cookie"
            placeholder="a1=...; webId=...; web_session=..."
            value={cookieValue}
            onChange={(e) => setCookieValue(e.target.value)}
            rows={6}
            className="font-mono text-sm"
          />
        </div>

        <Alert>
          <AlertDescription className="text-xs space-y-2">
            <p className="font-medium">如何获取 Cookie：</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>打开浏览器，访问 xiaohongshu.com 并登录</li>
              <li>按 F12 打开开发者工具</li>
              <li>切换到「Network」标签页</li>
              <li>刷新页面，找到任意请求</li>
              <li>在请求头中找到「Cookie」并复制完整内容</li>
            </ol>
          </AlertDescription>
        </Alert>

        <Button onClick={handleLogin} disabled={isLoading || !cookieValue.trim()} className="w-full">
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              登录中...
            </>
          ) : (
            '登录'
          )}
        </Button>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}

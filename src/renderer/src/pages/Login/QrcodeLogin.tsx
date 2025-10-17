/**
 * 二维码登录组件
 */

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Loader2, QrCode } from 'lucide-react'
import { useAppStore } from '../../store'

interface QrcodeLoginProps {
  onLogin: () => Promise<boolean>
  isLoading: boolean
  error: string | null
}

export function QrcodeLogin({ onLogin, isLoading, error }: QrcodeLoginProps) {
  const { qrcodeUrl } = useAppStore()
  const [isScanning, setIsScanning] = useState(false)

  const handleLogin = async () => {
    setIsScanning(true)
    await onLogin()
    setIsScanning(false)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <QrCode className="w-5 h-5" />
          二维码登录
        </CardTitle>
        <CardDescription>使用小红书 App 扫描二维码登录</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!qrcodeUrl && !isScanning ? (
          <Button onClick={handleLogin} disabled={isLoading} className="w-full">
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                初始化中...
              </>
            ) : (
              '获取二维码'
            )}
          </Button>
        ) : (
          <div className="space-y-4">
            {/* 二维码显示区域 */}
            <div className="flex justify-center p-6 bg-muted rounded-lg">
              {qrcodeUrl ? (
                <img src={qrcodeUrl} alt="登录二维码" className="w-64 h-64" />
              ) : (
                <div className="w-64 h-64 flex items-center justify-center">
                  <Loader2 className="w-12 h-12 animate-spin text-muted-foreground" />
                </div>
              )}
            </div>

            {/* 提示信息 */}
            {qrcodeUrl && (
              <Alert>
                <AlertDescription>
                  <ol className="list-decimal list-inside space-y-1 text-sm">
                    <li>打开小红书 App</li>
                    <li>点击「我的」→ 右上角扫一扫</li>
                    <li>扫描上方二维码</li>
                    <li>在 App 中确认登录</li>
                  </ol>
                </AlertDescription>
              </Alert>
            )}

            {isScanning && (
              <div className="text-center text-sm text-muted-foreground">
                等待扫码登录中...
              </div>
            )}
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}

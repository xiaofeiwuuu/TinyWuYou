/**
 * 登录页面
 */

import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { QrcodeLogin } from './QrcodeLogin'
import { CookieLogin } from './CookieLogin'
import { useLogin } from '../../hooks/useLogin'
import { toast } from 'sonner'

export function LoginPage() {
  const navigate = useNavigate()
  const { isLoading, error, loginStatus, loginByQrcode, loginByCookie } = useLogin()

  // 登录成功后跳转到爬虫配置页面
  useEffect(() => {
    if (loginStatus.loggedIn) {
      toast.success('登录成功')
      navigate('/crawler')
    }
  }, [loginStatus.loggedIn, navigate])

  return (
    <div className="h-full flex items-center justify-center p-8">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">登录小红书</h1>
          <p className="text-muted-foreground">请选择登录方式开始使用爬虫功能</p>
        </div>

        <Tabs defaultValue="qrcode" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="qrcode">二维码登录</TabsTrigger>
            <TabsTrigger value="cookie">Cookie 登录</TabsTrigger>
          </TabsList>

          <TabsContent value="qrcode">
            <QrcodeLogin onLogin={loginByQrcode} isLoading={isLoading} error={error} />
          </TabsContent>

          <TabsContent value="cookie">
            <CookieLogin onLogin={loginByCookie} isLoading={isLoading} error={error} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}

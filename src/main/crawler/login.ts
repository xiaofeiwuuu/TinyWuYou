/**
 * 登录模块
 * 处理二维码登录和 Cookie 登录
 */

import { BrowserManager } from './browser'
import type { LoginStatus } from '../../shared/types'
import { parseCookieString, delay } from './sign'
import {
  saveLoginInfo,
  clearLoginInfo,
  loadLoginInfo,
  getAutoRestoreLogin,
} from '../utils/cookieStore'

export class LoginManager {
  private browserManager: BrowserManager

  constructor(browserManager: BrowserManager) {
    this.browserManager = browserManager
  }

  /**
   * 二维码登录
   * @param onQrcodeUrl 二维码 URL 回调
   * @returns 登录状态
   */
  async loginByQrcode(onQrcodeUrl?: (url: string) => void): Promise<LoginStatus> {
    try {
      console.log('[LoginManager] Starting QR code login...')

      // 登录前先清除可能残留的 cookies，确保是干净的登录流程
      try {
        await this.browserManager.clearCookies()
        console.log('[LoginManager] Cleared any existing cookies before login')
      } catch (error) {
        console.warn('[LoginManager] Failed to clear cookies before login:', error)
      }

      const page = this.browserManager.getPage()

      // 获取清除后的初始 session（应该为空）
      const cookies = await this.browserManager.getCookies()
      const beforeLoginSession = cookies['web_session'] || ''
      console.log('[LoginManager] Before login session:', beforeLoginSession || '(empty)')

      // 查找登录按钮并点击
      try {
        const loginButton = await page.waitForSelector(
          'xpath=//*[@id="app"]/div[1]/div[2]/div[1]/ul/div[1]/button',
          { timeout: 5000 },
        )

        if (loginButton) {
          await loginButton.click()
          await delay(1000)
        }
      } catch (error) {
        console.log('[LoginManager] Login button not found or already logged in')
      }

      // 等待二维码出现
      await delay(2000)

      // 查找二维码图片
      const qrcodeImage = await page
        .locator('xpath=//img[@class="qrcode-img"]')
        .first()
        .getAttribute('src')

      if (qrcodeImage) {
        console.log('[LoginManager] QR code found:', qrcodeImage.substring(0, 50) + '...')
        if (onQrcodeUrl) {
          onQrcodeUrl(qrcodeImage)
        }
      }

      // 轮询检查登录状态
      const loggedIn = await this.checkLoginState(beforeLoginSession)

      if (loggedIn) {
        const newCookies = await this.browserManager.getCookies()
        const localStorage = await this.browserManager.getLocalStorage()

        // 保存登录信息到本地（兼容旧版）
        saveLoginInfo(newCookies, localStorage)

        // 使用 Playwright 的 storageState 保存完整的浏览器状态
        await this.browserManager.saveStorageState()

        console.log('[LoginManager] Login successful')
        return {
          loggedIn: true,
          cookies: newCookies,
        }
      } else {
        console.log('[LoginManager] Login timeout or failed')
        return {
          loggedIn: false,
        }
      }
    } catch (error) {
      console.error('[LoginManager] QR code login error:', error)
      throw error
    }
  }

  /**
   * Cookie 登录
   * @param cookieStr Cookie 字符串
   * @returns 登录状态
   */
  async loginByCookie(cookieStr: string): Promise<LoginStatus> {
    try {
      console.log('[LoginManager] Starting cookie login...')

      // 解析 Cookie 字符串
      const cookieDict = parseCookieString(cookieStr)

      // 设置 Cookie
      await this.browserManager.setCookies(cookieDict)

      // 刷新页面
      await this.browserManager.refresh()
      await delay(2000)

      // 检查登录状态
      const loggedIn = await this.checkIfLoggedIn()

      if (loggedIn) {
        const cookies = await this.browserManager.getCookies()
        const localStorage = await this.browserManager.getLocalStorage()

        // 保存登录信息到本地（兼容旧版）
        saveLoginInfo(cookies, localStorage)

        // 使用 Playwright 的 storageState 保存完整的浏览器状态
        await this.browserManager.saveStorageState()

        console.log('[LoginManager] Cookie login successful')
        return {
          loggedIn: true,
          cookies,
        }
      } else {
        console.log('[LoginManager] Cookie login failed - invalid cookies')
        return {
          loggedIn: false,
        }
      }
    } catch (error) {
      console.error('[LoginManager] Cookie login error:', error)
      throw error
    }
  }

  /**
   * 检查是否已登录
   * @returns 是否已登录
   */
  async checkIfLoggedIn(): Promise<boolean> {
    try {
      const cookies = await this.browserManager.getCookies()
      const webSession = cookies['web_session']

      // 如果有 web_session cookie 且不为空，认为已登录
      return !!webSession && webSession !== ''
    } catch (error) {
      console.error('[LoginManager] Check login error:', error)
      return false
    }
  }

  /**
   * 轮询检查登录状态
   * @param beforeLoginSession 登录前的 session
   * @param maxAttempts 最大尝试次数（默认 600 次，约 10 分钟）
   * @returns 是否登录成功
   */
  private async checkLoginState(
    beforeLoginSession: string,
    maxAttempts = 600,
  ): Promise<boolean> {
    console.log('[LoginManager] Waiting for login...')

    for (let i = 0; i < maxAttempts; i++) {
      await delay(1000) // 每秒检查一次

      try {
        // 检查页面是否有验证码提示
        const page = this.browserManager.getPage()
        const content = await page.content()

        if (content.includes('请通过验证')) {
          console.log('[LoginManager] Verification required, please complete manually')
        }

        // 获取当前 cookies
        const cookies = await this.browserManager.getCookies()
        const currentSession = cookies['web_session']

        // 如果 session 改变且不为空，说明登录成功
        if (currentSession && currentSession !== beforeLoginSession) {
          console.log('[LoginManager] Login state changed - success!')
          return true
        }
      } catch (error) {
        console.error('[LoginManager] Error checking login state:', error)
      }

      // 每30秒输出一次等待日志
      if (i % 30 === 0 && i > 0) {
        console.log(`[LoginManager] Still waiting for login... (${i}s)`)
      }
    }

    console.log('[LoginManager] Login timeout')
    return false
  }

  /**
   * 检查本地登录状态（只读取文件，不打开浏览器）
   * @returns 登录状态
   */
  async checkLocalLoginStatus(): Promise<LoginStatus> {
    console.log('[LoginManager] Checking local login status...')

    // 从本地读取保存的登录信息
    const savedAuth = loadLoginInfo()

    if (savedAuth && savedAuth.cookies && Object.keys(savedAuth.cookies).length > 0) {
      console.log('[LoginManager] Found saved login info')
      return {
        loggedIn: true,
        cookies: savedAuth.cookies,
      }
    } else {
      console.log('[LoginManager] No saved login info found')
      return {
        loggedIn: false,
      }
    }
  }

  /**
   * 获取当前登录状态（需要浏览器已启动）
   * @returns 登录状态
   */
  async getLoginStatus(): Promise<LoginStatus> {
    const loggedIn = await this.checkIfLoggedIn()

    if (loggedIn) {
      const cookies = await this.browserManager.getCookies()
      return {
        loggedIn: true,
        cookies,
      }
    } else {
      return {
        loggedIn: false,
      }
    }
  }

  /**
   * 从应用本地恢复登录状态
   * 浏览器启动时是干净的，由应用决定是否恢复登录
   * @returns 登录状态
   */
  async restoreLogin(): Promise<LoginStatus> {
    try {
      // 检查是否启用自动恢复登录
      if (!getAutoRestoreLogin()) {
        console.log('[LoginManager] Auto restore login is disabled')
        return { loggedIn: false }
      }

      console.log('[LoginManager] Attempting to restore login from local storage...')

      // 检查浏览器是否启动
      if (!this.browserManager.isLaunched()) {
        console.log('[LoginManager] Browser not launched, skipping restore')
        return { loggedIn: false }
      }

      // 从本地读取保存的登录信息
      const savedAuth = loadLoginInfo()
      if (!savedAuth) {
        console.log('[LoginManager] No saved login info found')
        return { loggedIn: false }
      }

      console.log('[LoginManager] Found saved login info, restoring...')

      // 手动恢复 cookies 和 localStorage
      await this.browserManager.setCookies(savedAuth.cookies)
      await this.browserManager.setLocalStorage(savedAuth.localStorage)

      // 刷新页面使状态生效
      await this.browserManager.refresh()
      await delay(1000)

      // 验证登录是否仍然有效
      const loggedIn = await this.checkIfLoggedIn()

      if (loggedIn) {
        const cookies = await this.browserManager.getCookies()
        console.log('[LoginManager] Login restored successfully')
        return {
          loggedIn: true,
          cookies,
        }
      } else {
        console.log('[LoginManager] Saved login expired, clearing...')
        clearLoginInfo()
        this.browserManager.clearStorageState()
        return { loggedIn: false }
      }
    } catch (error) {
      console.error('[LoginManager] Failed to restore login:', error)
      return { loggedIn: false }
    }
  }

  /**
   * 清理登录状态（清除本地文件并关闭浏览器）
   */
  async logout(): Promise<void> {
    try {
      console.log('[LoginManager] Logging out...')

      // 如果浏览器正在运行，先清除浏览器内存中的 cookies
      if (this.browserManager.isLaunched()) {
        console.log('[LoginManager] Clearing browser cookies and state...')
        try {
          // 清除浏览器内存中的 cookies（必须在浏览器运行时执行）
          await this.browserManager.clearCookies()
        } catch (error) {
          console.warn('[LoginManager] Failed to clear browser cookies:', error)
        }

        // 然后关闭浏览器
        console.log('[LoginManager] Closing browser...')
        await this.browserManager.close()
        console.log('[LoginManager] Browser closed')
      }

      // 最后清除本地保存的登录信息文件
      clearLoginInfo()
      this.browserManager.clearStorageState()

      console.log('[LoginManager] Logged out successfully - all state cleared')
    } catch (error) {
      console.error('[LoginManager] Logout error:', error)
      throw error
    }
  }
}

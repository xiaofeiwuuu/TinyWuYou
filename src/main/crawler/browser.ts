/**
 * 浏览器管理器
 * 负责启动、管理 Playwright 浏览器实例
 */

import { chromium, Browser, BrowserContext, Page, Cookie } from 'playwright'
import { readFileSync, existsSync, writeFileSync, unlinkSync } from 'fs'
import { join } from 'path'
import { app } from 'electron'
import type { CookieDict, LocalStorageData, EncryptParams } from '../../shared/types'

// 存储浏览器状态的文件路径
const STORAGE_STATE_FILE = join(app.getPath('userData'), 'playwright-state.json')

export class BrowserManager {
  private browser: Browser | null = null
  private context: BrowserContext | null = null
  private page: Page | null = null
  private readonly indexUrl = 'https://www.xiaohongshu.com'
  private readonly userAgent =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'

  /**
   * 启动浏览器
   * @param headless 是否无头模式
   */
  async launch(headless = false): Promise<void> {
    // 如果浏览器和页面都存在，直接返回
    if (this.browser && this.page && !this.page.isClosed()) {
      console.log('[BrowserManager] Browser already launched')
      return
    }

    // 如果浏览器存在但页面不存在，只需要重新创建页面
    if (this.browser && this.context && (!this.page || this.page.isClosed())) {
      console.log('[BrowserManager] Browser exists but page is closed, creating new page...')
      this.page = await this.context.newPage()
      this.setupPageListeners()
      await this.page.goto(this.indexUrl, { waitUntil: 'domcontentloaded' })
      console.log('[BrowserManager] New page created successfully')
      return
    }

    console.log('[BrowserManager] Launching browser...')

    // 启动浏览器
    this.browser = await chromium.launch({
      headless,
      args: [
        '--disable-blink-features=AutomationControlled',
        '--disable-dev-shm-usage',
        '--no-sandbox',
      ],
    })

    // 创建浏览器上下文（每次都是全新的，不自动恢复）
    const contextOptions: any = {
      userAgent: this.userAgent,
      viewport: { width: 1920, height: 1080 },
      locale: 'zh-CN',
    }

    // 注意：不在这里自动恢复状态，让应用决定何时恢复
    this.context = await this.browser.newContext(contextOptions)

    // 注入反检测脚本
    await this.injectStealthScript()

    // 创建页面
    this.page = await this.context.newPage()

    // 设置页面监听器
    this.setupPageListeners()

    // 监听浏览器关闭事件
    this.browser.on('disconnected', () => {
      console.log('[BrowserManager] Browser disconnected')
      this.browser = null
      this.context = null
      this.page = null
    })

    // 访问首页
    await this.page.goto(this.indexUrl, { waitUntil: 'domcontentloaded' })

    console.log('[BrowserManager] Browser launched successfully')
  }

  /**
   * 设置页面监听器
   */
  private setupPageListeners(): void {
    if (!this.page) return

    // 监听控制台输出（调试用）
    this.page.on('console', (msg) => {
      if (msg.type() === 'error') {
        console.error('[Browser Console Error]', msg.text())
      }
    })

    // 监听页面关闭事件
    this.page.on('close', () => {
      console.log('[BrowserManager] Page closed by user')
      this.page = null
    })
  }

  /**
   * 注入反检测脚本
   */
  private async injectStealthScript(): Promise<void> {
    if (!this.context) throw new Error('Browser context not available')

    try {
      // 读取 stealth.min.js 文件
      // 使用 app.getAppPath() 获取应用根目录，在开发和生产环境都能正确工作
      const stealthScriptPath = join(app.getAppPath(), 'resources/libs/stealth.min.js')
      const stealthScript = readFileSync(stealthScriptPath, 'utf-8')

      // 注入到每个新页面
      await this.context.addInitScript(stealthScript)

      console.log('[BrowserManager] Stealth script injected')
    } catch (error) {
      console.error('[BrowserManager] Failed to inject stealth script:', error)
    }
  }

  /**
   * 关闭浏览器
   */
  async close(): Promise<void> {
    if (this.page) {
      await this.page.close()
      this.page = null
    }

    if (this.context) {
      await this.context.close()
      this.context = null
    }

    if (this.browser) {
      await this.browser.close()
      this.browser = null
    }

    console.log('[BrowserManager] Browser closed')
  }

  /**
   * 获取当前页面
   */
  getPage(): Page {
    if (!this.page) {
      throw new Error('Browser page not available. Call launch() first.')
    }
    // 检查页面是否已关闭
    if (this.page.isClosed()) {
      console.log('[BrowserManager] Page is closed, clearing references')
      this.page = null
      throw new Error('Browser page has been closed.')
    }
    return this.page
  }

  /**
   * 获取浏览器上下文
   */
  getContext(): BrowserContext {
    if (!this.context) {
      throw new Error('Browser context not available. Call launch() first.')
    }
    return this.context
  }

  /**
   * 检查浏览器是否已启动
   */
  isLaunched(): boolean {
    return this.browser !== null && this.page !== null
  }

  /**
   * 获取加密参数（通过执行 JS）
   * @param url API URL
   * @param data 请求数据
   * @returns 加密参数
   */
  async getEncryptParams(url: string, data?: any): Promise<EncryptParams> {
    const page = this.getPage()

    try {
      // 执行页面中的 window._webmsxyw 函数
      const result = await page.evaluate(
        ([url, data]) => {
          // @ts-ignore
          if (typeof window._webmsxyw === 'function') {
            // @ts-ignore
            return window._webmsxyw(url, data)
          }
          throw new Error('window._webmsxyw is not available')
        },
        [url, data],
      )

      return result as EncryptParams
    } catch (error) {
      console.error('[BrowserManager] Failed to get encrypt params:', error)
      throw new Error(`Failed to get encrypt params: ${error}`)
    }
  }

  /**
   * 获取 Cookie
   * @returns Cookie 字典
   */
  async getCookies(): Promise<CookieDict> {
    const context = this.getContext()
    const cookies = await context.cookies()

    const cookieDict: CookieDict = {}
    cookies.forEach((cookie: Cookie) => {
      cookieDict[cookie.name] = cookie.value
    })

    return cookieDict
  }

  /**
   * 设置 Cookie
   * @param cookies Cookie 数组或字典
   */
  async setCookies(cookies: Cookie[] | CookieDict): Promise<void> {
    const context = this.getContext()

    if (Array.isArray(cookies)) {
      await context.addCookies(cookies)
    } else {
      // 将字典格式转换为 Cookie 数组
      const cookieArray: Cookie[] = Object.entries(cookies).map(([name, value]) => ({
        name,
        value,
        domain: '.xiaohongshu.com',
        path: '/',
        expires: -1,
        httpOnly: false,
        secure: false,
        sameSite: 'Lax' as const,
      }))
      await context.addCookies(cookieArray)
    }

    console.log('[BrowserManager] Cookies set successfully')
  }

  /**
   * 获取 localStorage 数据
   * @returns localStorage 数据
   */
  async getLocalStorage(): Promise<LocalStorageData> {
    const page = this.getPage()

    const localStorage = await page.evaluate(() => {
      const data: Record<string, string> = {}
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i)
        if (key) {
          data[key] = window.localStorage.getItem(key) || ''
        }
      }
      return data
    })

    return localStorage
  }

  /**
   * 设置 localStorage 数据
   * @param data localStorage 数据
   */
  async setLocalStorage(data: LocalStorageData): Promise<void> {
    const page = this.getPage()

    await page.evaluate((data) => {
      Object.entries(data).forEach(([key, value]) => {
        window.localStorage.setItem(key, value)
      })
    }, data)

    console.log('[BrowserManager] LocalStorage set successfully')
  }

  /**
   * 保存浏览器状态到本地
   */
  async saveStorageState(): Promise<void> {
    try {
      const context = this.getContext()
      const storageState = await context.storageState()
      writeFileSync(STORAGE_STATE_FILE, JSON.stringify(storageState, null, 2), 'utf-8')
      console.log('[BrowserManager] Browser state saved to file')
    } catch (error) {
      console.error('[BrowserManager] Failed to save storage state:', error)
    }
  }

  /**
   * 清除浏览器状态文件
   */
  clearStorageState(): void {
    try {
      if (existsSync(STORAGE_STATE_FILE)) {
        unlinkSync(STORAGE_STATE_FILE)
        console.log('[BrowserManager] Storage state file deleted')
      }
    } catch (error) {
      console.error('[BrowserManager] Failed to delete storage state file:', error)
    }
  }

  /**
   * 清除 Cookie 和浏览器状态
   */
  async clearCookies(): Promise<void> {
    try {
      const context = this.getContext()

      // 清除浏览器内存中的 cookies
      await context.clearCookies()

      // 删除保存的状态文件
      this.clearStorageState()

      console.log('[BrowserManager] Cookies and storage state cleared')
    } catch (error) {
      console.error('[BrowserManager] Failed to clear cookies:', error)
    }
  }

  /**
   * 重新创建浏览器 Context（用于彻底清除登录状态）
   */
  async recreateContext(): Promise<void> {
    if (!this.browser) {
      throw new Error('Browser not launched')
    }

    console.log('[BrowserManager] Recreating browser context...')

    // 关闭旧的 page 和 context
    if (this.page) {
      await this.page.close()
      this.page = null
    }

    if (this.context) {
      await this.context.close()
      this.context = null
    }

    // 创建新的 context（不使用 storageState，确保是全新的）
    const contextOptions: any = {
      userAgent: this.userAgent,
      viewport: { width: 1920, height: 1080 },
      locale: 'zh-CN',
    }

    this.context = await this.browser.newContext(contextOptions)

    // 注入反检测脚本
    await this.injectStealthScript()

    // 创建新页面
    this.page = await this.context.newPage()

    // 设置页面监听器
    this.setupPageListeners()

    // 访问首页
    await this.page.goto(this.indexUrl, { waitUntil: 'domcontentloaded' })

    console.log('[BrowserManager] Browser context recreated successfully')
  }

  /**
   * 刷新页面
   */
  async refresh(): Promise<void> {
    const page = this.getPage()
    await page.reload({ waitUntil: 'domcontentloaded' })
    console.log('[BrowserManager] Page refreshed')
  }

  /**
   * 导航到指定 URL
   * @param url 目标 URL
   */
  async goto(url: string): Promise<void> {
    const page = this.getPage()
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    console.log(`[BrowserManager] Navigated to ${url}`)
  }

  /**
   * 等待指定选择器出现
   * @param selector CSS 选择器
   * @param timeout 超时时间（毫秒）
   */
  async waitForSelector(selector: string, timeout = 30000): Promise<void> {
    const page = this.getPage()
    await page.waitForSelector(selector, { timeout })
  }

  /**
   * 截图（调试用）
   * @param path 保存路径
   */
  async screenshot(path: string): Promise<void> {
    const page = this.getPage()
    await page.screenshot({ path, fullPage: true })
    console.log(`[BrowserManager] Screenshot saved to ${path}`)
  }

  /**
   * 执行 JavaScript 代码
   * @param script JS 代码
   * @param args 参数
   * @returns 执行结果
   */
  async evaluate<T>(script: string | ((arg: any) => T), args?: any): Promise<T> {
    const page = this.getPage()
    return await page.evaluate(script as any, args)
  }
}

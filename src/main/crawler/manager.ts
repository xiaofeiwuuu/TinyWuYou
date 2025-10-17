/**
 * 爬虫管理器
 * 协调所有组件，执行爬取任务
 */

import { BrowserWindow } from 'electron'
import { BrowserManager } from './browser'
import { LoginManager } from './login'
import { XHSClient } from './client'
import { Database } from '../database/db'
import { delay } from './sign'
import type {
  CrawlerConfig,
  CrawlerProgress,
  LoginStatus,
  SearchNotesResponse,
  NoteDetail,
  CommentsResponse,
} from '../../shared/types'

export class CrawlerManager {
  private browserManager: BrowserManager
  private loginManager: LoginManager
  private client: XHSClient
  private database: Database
  private mainWindow: BrowserWindow | null = null

  // 状态管理
  private isRunning = false
  private isPaused = false
  private shouldStop = false
  private currentConfig: CrawlerConfig | null = null

  // 浏览器初始化锁，防止并发初始化
  private initializingPromise: Promise<void> | null = null

  constructor(database: Database) {
    this.database = database
    this.browserManager = new BrowserManager()
    this.loginManager = new LoginManager(this.browserManager)
    this.client = new XHSClient(this.browserManager)

    console.log('[CrawlerManager] Crawler manager initialized')
  }

  /**
   * 设置主窗口（用于发送事件）
   */
  setMainWindow(window: BrowserWindow): void {
    this.mainWindow = window
  }

  /**
   * 发送日志到渲染进程
   */
  private sendLog(message: string, level: 'info' | 'warn' | 'error' = 'info'): void {
    console.log(`[CrawlerManager] ${message}`)
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('crawler:log', message, level)
    }
  }

  /**
   * 发送进度到渲染进程
   */
  private sendProgress(progress: CrawlerProgress): void {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('crawler:progress', progress)
    }
  }

  /**
   * 发送二维码到渲染进程
   */
  private sendQrcode(qrcodeUrl: string): void {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('crawler:qrcode', qrcodeUrl)
    }
  }

  /**
   * 初始化浏览器
   * @param headless 是否无头模式
   * @param autoRestore 是否自动恢复登录状态（默认 false）
   */
  async initialize(headless = false, autoRestore = false): Promise<void> {
    // 如果浏览器已经启动，直接返回
    if (this.browserManager.isLaunched()) {
      this.sendLog('Browser already launched')
      return
    }

    // 如果正在初始化中，等待初始化完成
    if (this.initializingPromise) {
      this.sendLog('Browser is initializing, waiting...')
      await this.initializingPromise
      return
    }

    // 开始初始化
    this.initializingPromise = (async () => {
      try {
        this.sendLog('Launching browser...')
        await this.browserManager.launch(headless)
        this.sendLog('Browser launched successfully')

        // 只有在明确要求时才自动恢复登录
        if (autoRestore) {
          try {
            this.sendLog('Attempting to restore login from saved data...')
            const result = await this.loginManager.restoreLogin()
            if (result.loggedIn) {
              this.sendLog('Login restored successfully', 'info')
            } else {
              this.sendLog('No saved login found or login expired')
            }
          } catch (error) {
            this.sendLog('Failed to restore login, you can login manually', 'warn')
            console.error('[CrawlerManager] Restore login error:', error)
          }
        }
      } finally {
        this.initializingPromise = null
      }
    })()

    await this.initializingPromise
  }

  /**
   * 关闭浏览器
   */
  async close(): Promise<void> {
    this.sendLog('Closing browser...')
    await this.browserManager.close()
    this.sendLog('Browser closed')
  }

  /**
   * 检查登录状态（只读取本地文件，不打开浏览器）
   */
  async checkLogin(): Promise<LoginStatus> {
    return await this.loginManager.checkLocalLoginStatus()
  }

  /**
   * 二维码登录
   */
  async loginByQrcode(): Promise<LoginStatus> {
    this.sendLog('Starting QR code login...')

    // 确保浏览器已启动
    if (!this.browserManager.isLaunched()) {
      this.sendLog('Launching browser for login...')
      await this.browserManager.launch(false) // 使用可见模式
    }

    const result = await this.loginManager.loginByQrcode((qrcodeUrl) => {
      this.sendLog('QR code received')
      this.sendQrcode(qrcodeUrl)
    })

    if (result.loggedIn) {
      this.sendLog('Login successful', 'info')
    } else {
      this.sendLog('Login failed', 'error')
    }

    return result
  }

  /**
   * Cookie 登录
   */
  async loginByCookie(cookieStr: string): Promise<LoginStatus> {
    this.sendLog('Starting cookie login...')

    const result = await this.loginManager.loginByCookie(cookieStr)

    if (result.loggedIn) {
      this.sendLog('Cookie login successful', 'info')
    } else {
      this.sendLog('Cookie login failed', 'error')
    }

    return result
  }

  /**
   * 退出登录
   */
  async logout(): Promise<void> {
    await this.loginManager.logout()
    this.sendLog('Logged out')
  }

  /**
   * 搜索笔记（单次）
   */
  async searchNotes(
    keyword: string,
    page = 1,
    sortType = 'general' as any,
    noteType = 0 as any,
  ): Promise<SearchNotesResponse> {
    return await this.client.searchNotes(keyword, page, sortType, noteType)
  }

  /**
   * 获取笔记详情
   */
  async getNoteDetail(noteId: string, xsecToken?: string): Promise<NoteDetail> {
    return await this.client.getNoteById(noteId, xsecToken)
  }

  /**
   * 获取笔记评论
   */
  async getNoteComments(noteId: string, xsecToken?: string, cursor = ''): Promise<CommentsResponse> {
    return await this.client.getNoteComments(noteId, xsecToken, cursor)
  }

  /**
   * 启动爬虫
   */
  async start(config: CrawlerConfig): Promise<void> {
    if (this.isRunning) {
      throw new Error('Crawler is already running')
    }

    this.currentConfig = config
    this.isRunning = true
    this.isPaused = false
    this.shouldStop = false

    this.sendLog(`Starting crawler with config: ${JSON.stringify(config)}`)

    try {
      // 检查本地登录状态
      const loginStatus = await this.checkLogin()
      if (!loginStatus.loggedIn) {
        throw new Error('Not logged in. Please login first.')
      }

      // 确保浏览器已启动并恢复登录状态
      if (!this.browserManager.isLaunched()) {
        this.sendLog('Launching browser...')
        await this.initialize(config.headless || false, true) // autoRestore = true
        this.sendLog('Browser initialized successfully')
      }

      // 即使浏览器已启动，也确保登录状态有效
      const currentLogin = await this.loginManager.getLoginStatus()
      if (!currentLogin.loggedIn) {
        this.sendLog('No valid login session found, attempting to restore...')
        const restored = await this.loginManager.restoreLogin()
        if (!restored.loggedIn) {
          throw new Error('Failed to restore login state. Please login again.')
        }
        this.sendLog('Login state restored successfully')
      }

      // 根据爬取类型执行不同的任务
      if (config.crawlerType === 'search') {
        await this.crawlBySearch(config)
      } else if (config.crawlerType === 'detail') {
        await this.crawlSpecifiedNotes(config)
      } else if (config.crawlerType === 'creator') {
        await this.crawlCreatorNotes(config)
      } else {
        throw new Error(`Unsupported crawler type: ${config.crawlerType}`)
      }

      this.sendLog('Crawler completed successfully', 'info')
      this.sendProgress({
        current: 0,
        total: 0,
        status: 'completed',
        message: 'Crawling completed',
      })
    } catch (error) {
      this.sendLog(`Crawler error: ${error}`, 'error')
      this.sendProgress({
        current: 0,
        total: 0,
        status: 'error',
        message: String(error),
      })
      throw error
    } finally {
      this.isRunning = false
      this.isPaused = false
    }
  }

  /**
   * 按搜索关键词爬取
   */
  private async crawlBySearch(config: CrawlerConfig): Promise<void> {
    const keywords = config.keywords || []
    if (keywords.length === 0) {
      throw new Error('No keywords provided')
    }

    this.sendLog(`Crawling ${keywords.length} keywords`)

    for (const keyword of keywords) {
      if (this.shouldStop) {
        this.sendLog('Crawler stopped by user')
        break
      }

      this.sendLog(`Processing keyword: ${keyword}`)

      try {
        await this.crawlKeyword(keyword, config)
      } catch (error) {
        this.sendLog(`Failed to crawl keyword "${keyword}": ${error}`, 'error')
      }

      // 关键词之间延迟
      await delay(3000)
    }
  }

  /**
   * 爬取单个关键词
   */
  private async crawlKeyword(keyword: string, config: CrawlerConfig): Promise<void> {
    let page = 1
    let totalNotes = 0
    const maxNotes = config.maxNotesCount || 100

    while (totalNotes < maxNotes) {
      if (this.shouldStop) break

      // 处理暂停
      while (this.isPaused && !this.shouldStop) {
        await delay(1000)
      }

      this.sendLog(`Searching keyword "${keyword}" - page ${page}`)

      try {
        // 搜索笔记
        const searchResult = await this.client.searchNotes(
          keyword,
          page,
          config.sortType,
          config.noteType,
        )

        if (!searchResult.items || searchResult.items.length === 0) {
          this.sendLog(`No more notes found for keyword "${keyword}"`)
          break
        }

        // 处理每个笔记
        for (const item of searchResult.items) {
          if (this.shouldStop) break
          if (totalNotes >= maxNotes) break

          // 处理暂停
          while (this.isPaused && !this.shouldStop) {
            await delay(1000)
          }

          // 提取笔记信息 - 修复：Python版本中直接使用 item.id 而不是 item.note_card.note_id
          const noteId = (item as any).id || item.note_card?.note_id
          const xsecToken = item.xsec_token
          const xsecSource = (item as any).xsec_source || 'pc_search'

          if (!noteId) {
            this.sendLog(`Skipping item: no note ID found`, 'warn')
            continue
          }

          try {
            // 获取笔记详情
            this.sendLog(`Getting note detail: ${noteId}`)
            const noteDetail = await this.client.getNoteById(noteId, xsecToken)

            // 保存笔记
            await this.database.saveNote(noteDetail, keyword, xsecToken)
            totalNotes++

            // 发送进度
            this.sendProgress({
              current: totalNotes,
              total: maxNotes,
              status: 'running',
              message: `Processing: ${noteDetail.title}`,
            })

            // 是否爬取评论
            if (config.enableComments) {
              await this.crawlComments(noteId, noteDetail.title, xsecToken, config)
            }

            // 笔记之间延迟
            await delay(2000)
          } catch (error) {
            this.sendLog(`Failed to process note ${noteId}: ${error}`, 'warn')
          }
        }

        // 检查是否还有更多
        if (!searchResult.has_more) {
          this.sendLog(`No more pages for keyword "${keyword}"`)
          break
        }

        page++
        await delay(3000) // 页面之间延迟
      } catch (error) {
        this.sendLog(`Search error on page ${page}: ${error}`, 'error')
        break
      }
    }

    this.sendLog(`Finished crawling keyword "${keyword}": ${totalNotes} notes`)
  }

  /**
   * 按笔记 ID 列表爬取
   */
  private async crawlByNoteIds(config: CrawlerConfig): Promise<void> {
    const noteIds = config.noteIds || []
    if (noteIds.length === 0) {
      throw new Error('No note IDs provided')
    }

    this.sendLog(`Crawling ${noteIds.length} notes`)

    let current = 0

    for (const noteId of noteIds) {
      if (this.shouldStop) break

      // 处理暂停
      while (this.isPaused && !this.shouldStop) {
        await delay(1000)
      }

      try {
        this.sendLog(`Getting note: ${noteId}`)

        // 获取笔记详情
        const noteDetail = await this.client.getNoteById(noteId)

        // 保存笔记
        await this.database.saveNote(noteDetail)

        current++

        // 发送进度
        this.sendProgress({
          current,
          total: noteIds.length,
          status: 'running',
          message: `Processing: ${noteDetail.title}`,
        })

        // 是否爬取评论
        if (config.enableComments) {
          await this.crawlComments(noteId, noteDetail.title, undefined, config)
        }

        // 笔记之间延迟
        await delay(2000)
      } catch (error) {
        this.sendLog(`Failed to process note ${noteId}: ${error}`, 'warn')
      }
    }

    this.sendLog(`Finished crawling notes: ${current}/${noteIds.length}`)
  }

  /**
   * 根据指定笔记 URL 列表爬取
   */
  private async crawlSpecifiedNotes(config: CrawlerConfig): Promise<void> {
    const noteUrls = config.noteUrls || []
    if (noteUrls.length === 0) {
      throw new Error('No note URLs provided')
    }

    this.sendLog(`Crawling ${noteUrls.length} specified notes`)

    let current = 0

    for (const noteUrl of noteUrls) {
      if (this.shouldStop) break

      // 处理暂停
      while (this.isPaused && !this.shouldStop) {
        await delay(1000)
      }

      try {
        // 从 URL 中解析 note_id, xsec_token, xsec_source
        const noteInfo = this.parseNoteUrl(noteUrl)
        this.sendLog(`Getting note: ${noteInfo.noteId}`)

        // 获取笔记详情
        const noteDetail = await this.client.getNoteById(noteInfo.noteId, noteInfo.xsecToken)

        // 保存笔记
        await this.database.saveNote(noteDetail)

        current++

        // 发送进度
        this.sendProgress({
          current,
          total: noteUrls.length,
          status: 'running',
          message: `Processing note ${current}/${noteUrls.length}`,
        })

        // 是否爬取评论
        if (config.enableComments) {
          await this.crawlComments(noteInfo.noteId, noteDetail.title, noteInfo.xsecToken, config)
        }

        // 笔记之间延迟
        await delay(2000)
      } catch (error) {
        this.sendLog(`Failed to process note URL ${noteUrl}: ${error}`, 'warn')
      }
    }

    this.sendLog(`Finished crawling specified notes: ${current}/${noteUrls.length}`)
  }

  /**
   * 根据用户 ID 列表爬取用户的所有笔记
   */
  private async crawlCreatorNotes(config: CrawlerConfig): Promise<void> {
    const creatorIds = config.creatorIds || []
    if (creatorIds.length === 0) {
      throw new Error('No creator IDs provided')
    }

    this.sendLog(`Crawling notes from ${creatorIds.length} creators`)

    for (const userId of creatorIds) {
      if (this.shouldStop) break

      try {
        this.sendLog(`Getting creator info: ${userId}`)

        // 获取用户信息（可选，用于展示）
        try {
          const creatorInfo = await this.client.getCreatorInfo(userId)
          this.sendLog(
            `Processing creator: ${creatorInfo?.basicInfo?.nickname || 'unknown'} (${userId})`,
          )
        } catch (error) {
          this.sendLog(`Failed to get creator info, continue crawling notes: ${error}`, 'warn')
        }

        // 🚀 性能优化：先加载该用户已有的所有笔记ID到内存
        const existingNoteIds = await this.database.getUserNoteIds(userId)
        this.sendLog(`Found ${existingNoteIds.size} existing notes for user ${userId}`)

        // 获取用户的所有笔记
        let cursor = ''
        let totalNotes = 0
        let skippedNotes = 0
        const maxNotes = config.maxNotesCount || 50

        while (totalNotes < maxNotes) {
          if (this.shouldStop) break

          // 处理暂停
          while (this.isPaused && !this.shouldStop) {
            await delay(1000)
          }

          try {
            this.sendLog(`Getting notes for creator ${userId}, page cursor: ${cursor || 'first'}`)

            const result = await this.client.getNotesByCreator(userId, cursor, 30)

            if (!result.notes || result.notes.length === 0) {
              this.sendLog(`No more notes for creator ${userId}`)
              break
            }

            // 处理每个笔记
            for (const note of result.notes) {
              if (this.shouldStop || totalNotes >= maxNotes) break

              try {
                const noteId = note.note_id
                const xsecToken = note.xsec_token || ''

                // 🚀 性能优化：在内存中检查是否已存在（无需查询数据库）
                if (existingNoteIds.has(noteId)) {
                  this.sendLog(`Note ${noteId} already exists, skipping`)
                  skippedNotes++
                  continue
                }

                this.sendLog(`Getting note detail: ${noteId}`)

                // 获取笔记详情
                const noteDetail = await this.client.getNoteById(noteId, xsecToken)

                // 保存笔记
                await this.database.saveNote(noteDetail)

                // 更新内存缓存
                existingNoteIds.add(noteId)

                totalNotes++

                // 发送进度
                this.sendProgress({
                  current: totalNotes,
                  total: maxNotes,
                  status: 'running',
                  message: `Processing creator ${userId}: ${totalNotes} notes`,
                })

                // 是否爬取评论
                if (config.enableComments) {
                  await this.crawlComments(noteId, noteDetail.title, xsecToken, config)
                }

                // 笔记之间延迟
                await delay(2000)
              } catch (error) {
                this.sendLog(`Failed to process note ${note.note_id}: ${error}`, 'warn')
              }
            }

            // 检查是否还有更多
            if (!result.has_more) {
              this.sendLog(`No more notes for creator ${userId}`)
              break
            }

            cursor = result.cursor
            await delay(1500) // 页面之间延迟
          } catch (error) {
            this.sendLog(`Failed to get notes for creator ${userId}: ${error}`, 'warn')
            break
          }
        }

        this.sendLog(
          `Finished crawling creator ${userId}: ${totalNotes} new notes saved, ${skippedNotes} skipped (already exists)`,
        )

        // 用户之间延迟
        await delay(3000)
      } catch (error) {
        this.sendLog(`Failed to process creator ${userId}: ${error}`, 'warn')
      }
    }

    this.sendLog(`Finished crawling all creators`)
  }

  /**
   * 从笔记 URL 中解析信息
   * 例如: https://www.xiaohongshu.com/explore/66fad51c000000001b0224b8?xsec_token=AB3rO-QopW5sgrJ41GwN01WCXh6yWPxjSoFI9D5JIMgKw=&xsec_source=pc_search
   */
  private parseNoteUrl(url: string): { noteId: string; xsecToken?: string; xsecSource?: string } {
    try {
      const urlObj = new URL(url)

      // 从路径中提取 note_id
      const pathParts = urlObj.pathname.split('/')
      const noteId = pathParts[pathParts.length - 1]

      // 从查询参数中提取 xsec_token 和 xsec_source
      const xsecToken = urlObj.searchParams.get('xsec_token') || undefined
      const xsecSource = urlObj.searchParams.get('xsec_source') || undefined

      return { noteId, xsecToken, xsecSource }
    } catch (error) {
      throw new Error(`Invalid note URL: ${url}`)
    }
  }

  /**
   * 爬取笔记的评论
   */
  private async crawlComments(
    noteId: string,
    noteTitle: string,
    xsecToken?: string,
    config?: CrawlerConfig,
  ): Promise<void> {
    this.sendLog(`Crawling comments for note: ${noteTitle}`)

    let cursor = ''
    let totalComments = 0
    const maxComments = config?.maxCommentsPerNote || 100

    while (totalComments < maxComments) {
      if (this.shouldStop) break

      try {
        // 获取评论
        const commentsResult = await this.client.getNoteComments(noteId, xsecToken, cursor)

        if (!commentsResult.comments || commentsResult.comments.length === 0) {
          break
        }

        // 保存评论
        for (const comment of commentsResult.comments) {
          await this.database.saveComment(comment, noteId)
          totalComments++

          // 是否爬取子评论
          if (config?.enableSubComments && comment.sub_comment_count > 0) {
            await this.crawlSubComments(noteId, comment.id, xsecToken)
          }
        }

        // 检查是否还有更多
        if (!commentsResult.has_more) {
          break
        }

        cursor = commentsResult.cursor
        await delay(1500) // 评论页面之间延迟
      } catch (error) {
        this.sendLog(`Failed to get comments: ${error}`, 'warn')
        break
      }
    }

    this.sendLog(`Got ${totalComments} comments for note: ${noteTitle}`)
  }

  /**
   * 爬取子评论
   */
  private async crawlSubComments(
    noteId: string,
    rootCommentId: string,
    xsecToken?: string,
  ): Promise<void> {
    let cursor = ''
    let totalSubComments = 0

    while (totalSubComments < 30) {
      // 限制子评论数量
      if (this.shouldStop) break

      try {
        const subCommentsResult = await this.client.getSubComments(
          noteId,
          rootCommentId,
          xsecToken,
          cursor,
        )

        if (!subCommentsResult.comments || subCommentsResult.comments.length === 0) {
          break
        }

        // 保存子评论
        for (const comment of subCommentsResult.comments) {
          await this.database.saveComment(comment, noteId)
          totalSubComments++
        }

        if (!subCommentsResult.has_more) {
          break
        }

        cursor = subCommentsResult.cursor
        await delay(1000)
      } catch (error) {
        this.sendLog(`Failed to get sub comments: ${error}`, 'warn')
        break
      }
    }
  }

  /**
   * 停止爬虫
   */
  stop(): void {
    this.sendLog('Stopping crawler...')
    this.shouldStop = true
    this.isPaused = false
  }

  /**
   * 暂停爬虫
   */
  pause(): void {
    this.sendLog('Pausing crawler...')
    this.isPaused = true
    this.sendProgress({
      current: 0,
      total: 0,
      status: 'paused',
      message: 'Crawler paused',
    })
  }

  /**
   * 恢复爬虫
   */
  resume(): void {
    this.sendLog('Resuming crawler...')
    this.isPaused = false
    this.sendProgress({
      current: 0,
      total: 0,
      status: 'running',
      message: 'Crawler resumed',
    })
  }

  /**
   * 获取当前状态
   */
  getStatus(): {
    isRunning: boolean
    isPaused: boolean
    config: CrawlerConfig | null
  } {
    return {
      isRunning: this.isRunning,
      isPaused: this.isPaused,
      config: this.currentConfig,
    }
  }
}

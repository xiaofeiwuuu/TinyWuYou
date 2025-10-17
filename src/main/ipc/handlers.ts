/**
 * IPC 通信处理器
 * 处理渲染进程和主进程之间的通信
 */

import { ipcMain, BrowserWindow, dialog } from 'electron'
import { CrawlerManager } from '../crawler/manager'
import { Database } from '../database/db'
import type { IpcResponse, CrawlerConfig } from '../../shared/types'
import * as fs from 'fs'
import * as path from 'path'
import * as https from 'https'
import * as http from 'http'

let crawlerManager: CrawlerManager | null = null
let database: Database | null = null

/**
 * 初始化 IPC 处理器
 */
export function setupIpcHandlers(mainWindow: BrowserWindow, db: Database): void {
  database = db
  crawlerManager = new CrawlerManager(db)
  crawlerManager.setMainWindow(mainWindow)

  console.log('[IPC] Setting up IPC handlers...')

  // ============ Crawler 相关 ============

  /**
   * 启动爬虫
   */
  ipcMain.handle('crawler:start', async (_, config: CrawlerConfig): Promise<IpcResponse> => {
    try {
      if (!crawlerManager) {
        throw new Error('Crawler manager not initialized')
      }

      // 启动爬虫（异步执行，不等待完成）
      // initialize 和登录恢复由 start() 方法内部处理
      crawlerManager.start(config).catch((error) => {
        console.error('[IPC] Crawler error:', error)
      })

      return {
        success: true,
        message: 'Crawler started',
      }
    } catch (error) {
      console.error('[IPC] Failed to start crawler:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 停止爬虫
   */
  ipcMain.handle('crawler:stop', async (): Promise<IpcResponse> => {
    try {
      if (!crawlerManager) {
        throw new Error('Crawler manager not initialized')
      }

      crawlerManager.stop()

      return {
        success: true,
        message: 'Crawler stopped',
      }
    } catch (error) {
      console.error('[IPC] Failed to stop crawler:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 暂停爬虫
   */
  ipcMain.handle('crawler:pause', async (): Promise<IpcResponse> => {
    try {
      if (!crawlerManager) {
        throw new Error('Crawler manager not initialized')
      }

      crawlerManager.pause()

      return {
        success: true,
        message: 'Crawler paused',
      }
    } catch (error) {
      console.error('[IPC] Failed to pause crawler:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 恢复爬虫
   */
  ipcMain.handle('crawler:resume', async (): Promise<IpcResponse> => {
    try {
      if (!crawlerManager) {
        throw new Error('Crawler manager not initialized')
      }

      crawlerManager.resume()

      return {
        success: true,
        message: 'Crawler resumed',
      }
    } catch (error) {
      console.error('[IPC] Failed to resume crawler:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 检查登录状态（只读取本地文件，不启动浏览器）
   */
  ipcMain.handle('crawler:checkLogin', async (): Promise<IpcResponse> => {
    try {
      if (!crawlerManager) {
        throw new Error('Crawler manager not initialized')
      }

      // 只检查本地登录状态，不启动浏览器
      const loginStatus = await crawlerManager.checkLogin()

      return {
        success: true,
        data: loginStatus,
      }
    } catch (error) {
      console.error('[IPC] Failed to check login:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 登录（确保在干净的浏览器环境中执行）
   */
  ipcMain.handle(
    'crawler:login',
    async (_, type: 'qrcode' | 'cookie', cookies?: string): Promise<IpcResponse> => {
      try {
        if (!crawlerManager) {
          throw new Error('Crawler manager not initialized')
        }

        // 启动浏览器但不自动恢复登录状态（autoRestore = false）
        await crawlerManager.initialize(false, false)

        let loginStatus

        try {
          if (type === 'qrcode') {
            loginStatus = await crawlerManager.loginByQrcode()
          } else if (type === 'cookie') {
            if (!cookies) {
              throw new Error('Cookies parameter is required for cookie login')
            }
            loginStatus = await crawlerManager.loginByCookie(cookies)
          } else {
            throw new Error(`Unsupported login type: ${type}`)
          }
        } catch (error) {
          const errorMessage = String(error)

          // 如果浏览器已关闭,重新启动浏览器后重试一次
          if (errorMessage.includes('browser has been closed') || errorMessage.includes('Target page, context or browser has been closed')) {
            console.log('[IPC] Browser closed detected, restarting browser and retrying login...')

            // 先关闭可能残留的浏览器实例
            await crawlerManager.close()

            // 重新初始化浏览器（不恢复登录）
            await crawlerManager.initialize(false, false)

            // 重试登录
            if (type === 'qrcode') {
              loginStatus = await crawlerManager.loginByQrcode()
            } else if (type === 'cookie') {
              loginStatus = await crawlerManager.loginByCookie(cookies!)
            }
          } else {
            throw error
          }
        }

        return {
          success: loginStatus.loggedIn,
          data: loginStatus,
          message: loginStatus.loggedIn ? 'Login successful' : 'Login failed',
        }
      } catch (error) {
        console.error('[IPC] Login failed:', error)
        return {
          success: false,
          error: String(error),
        }
      }
    },
  )

  /**
   * 退出登录
   */
  ipcMain.handle('crawler:logout', async (): Promise<IpcResponse> => {
    try {
      if (!crawlerManager) {
        throw new Error('Crawler manager not initialized')
      }

      await crawlerManager.logout()

      return {
        success: true,
        message: 'Logout successful',
      }
    } catch (error) {
      console.error('[IPC] Logout failed:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 搜索笔记
   */
  ipcMain.handle('crawler:searchNotes', async (_, keyword: string, page = 1): Promise<IpcResponse> => {
    try {
      if (!crawlerManager) {
        throw new Error('Crawler manager not initialized')
      }

      const result = await crawlerManager.searchNotes(keyword, page)

      return {
        success: true,
        data: result,
      }
    } catch (error) {
      console.error('[IPC] Search notes failed:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 获取笔记详情
   */
  ipcMain.handle(
    'crawler:getNoteDetail',
    async (_, noteId: string, xsecToken: string): Promise<IpcResponse> => {
      try {
        if (!crawlerManager) {
          throw new Error('Crawler manager not initialized')
        }

        const result = await crawlerManager.getNoteDetail(noteId, xsecToken)

        return {
          success: true,
          data: result,
        }
      } catch (error) {
        console.error('[IPC] Get note detail failed:', error)
        return {
          success: false,
          error: String(error),
        }
      }
    },
  )

  /**
   * 获取笔记评论
   */
  ipcMain.handle(
    'crawler:getNoteComments',
    async (_, noteId: string, xsecToken: string, cursor = ''): Promise<IpcResponse> => {
      try {
        if (!crawlerManager) {
          throw new Error('Crawler manager not initialized')
        }

        const result = await crawlerManager.getNoteComments(noteId, xsecToken, cursor)

        return {
          success: true,
          data: result,
        }
      } catch (error) {
        console.error('[IPC] Get note comments failed:', error)
        return {
          success: false,
          error: String(error),
        }
      }
    },
  )

  // ============ Database 相关 ============

  /**
   * 获取笔记列表
   */
  ipcMain.handle('db:getNotes', async (_, keyword?: string, limit = 20, offset = 0, sortBy?: string, sortOrder: 'asc' | 'desc' = 'desc'): Promise<IpcResponse> => {
    try {
      if (!database) {
        throw new Error('Database not initialized')
      }

      const notes = await database.getNotes(keyword, limit, offset, sortBy, sortOrder)

      return {
        success: true,
        data: notes,
      }
    } catch (error) {
      console.error('[IPC] Get notes failed:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 获取笔记总数
   */
  ipcMain.handle('db:getNotesCount', async (_, keyword?: string): Promise<IpcResponse> => {
    try {
      if (!database) {
        throw new Error('Database not initialized')
      }

      const count = await database.getNotesCount(keyword)

      return {
        success: true,
        data: count,
      }
    } catch (error) {
      console.error('[IPC] Get notes count failed:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 根据 ID 获取笔记
   */
  ipcMain.handle('db:getNoteById', async (_, noteId: string): Promise<IpcResponse> => {
    try {
      if (!database) {
        throw new Error('Database not initialized')
      }

      const note = await database.getNoteById(noteId)

      return {
        success: true,
        data: note,
      }
    } catch (error) {
      console.error('[IPC] Get note by id failed:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 获取评论列表
   */
  ipcMain.handle('db:getComments', async (_, noteId: string): Promise<IpcResponse> => {
    try {
      if (!database) {
        throw new Error('Database not initialized')
      }

      const comments = await database.getComments(noteId)

      return {
        success: true,
        data: comments,
      }
    } catch (error) {
      console.error('[IPC] Get comments failed:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 导出数据
   */
  ipcMain.handle(
    'db:exportData',
    async (_, format: 'csv' | 'json', noteIds?: string[]): Promise<IpcResponse> => {
      try {
        if (!database) {
          throw new Error('Database not initialized')
        }

        let filepath: string

        if (format === 'csv') {
          filepath = await database.exportToCSV(noteIds)
        } else if (format === 'json') {
          filepath = await database.exportToJSON(noteIds)
        } else {
          throw new Error(`Unsupported export format: ${format}`)
        }

        return {
          success: true,
          data: filepath,
          message: `Data exported to ${filepath}`,
        }
      } catch (error) {
        console.error('[IPC] Export data failed:', error)
        return {
          success: false,
          error: String(error),
        }
      }
    },
  )

  /**
   * 删除选中的笔记
   */
  ipcMain.handle('db:deleteNotes', async (_, noteIds: string[]): Promise<IpcResponse> => {
    try {
      if (!database) {
        throw new Error('Database not initialized')
      }

      const deletedCount = await database.deleteNotes(noteIds)

      return {
        success: true,
        data: deletedCount,
        message: `Successfully deleted ${deletedCount} notes`,
      }
    } catch (error) {
      console.error('[IPC] Delete notes failed:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 清空数据
   */
  ipcMain.handle('db:clearData', async (): Promise<IpcResponse> => {
    try {
      if (!database) {
        throw new Error('Database not initialized')
      }

      await database.clearAllData()

      return {
        success: true,
        message: 'All data cleared',
      }
    } catch (error) {
      console.error('[IPC] Clear data failed:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 选择保存目录
   */
  ipcMain.handle('download:selectDirectory', async (): Promise<IpcResponse> => {
    try {
      const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory', 'createDirectory'],
        title: '选择图片保存位置',
      })

      if (result.canceled || !result.filePaths[0]) {
        return {
          success: false,
          error: 'User canceled',
        }
      }

      return {
        success: true,
        data: result.filePaths[0],
      }
    } catch (error) {
      console.error('[IPC] Select directory failed:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 下载图片
   */
  ipcMain.handle(
    'download:images',
    async (_, images: Array<{ url: string; index: number }>, noteTitle: string, baseDir?: string): Promise<IpcResponse> => {
      try {
        let saveDir: string

        // 如果没有提供 baseDir，则弹出对话框选择
        if (!baseDir) {
          const result = await dialog.showOpenDialog(mainWindow, {
            properties: ['openDirectory', 'createDirectory'],
            title: '选择图片保存位置',
          })

          if (result.canceled || !result.filePaths[0]) {
            return {
              success: false,
              error: 'User canceled',
            }
          }

          saveDir = result.filePaths[0]
        } else {
          saveDir = baseDir
        }

        // 创建以笔记标题命名的子文件夹（移除非法字符）
        const safeFolderName = noteTitle.replace(/[<>:"/\\|?*]/g, '_').substring(0, 100)
        const noteDir = path.join(saveDir, safeFolderName)

        if (!fs.existsSync(noteDir)) {
          fs.mkdirSync(noteDir, { recursive: true })
        }

        console.log(`[Download] Downloading ${images.length} images to ${noteDir}`)

        // 下载所有图片
        const downloadPromises = images.map(({ url, index }) => {
          return new Promise<void>((resolve, reject) => {
            // 从URL获取文件扩展名
            const urlParts = url.split('?')[0].split('/')
            const fileName = urlParts[urlParts.length - 1]
            const ext = path.extname(fileName) || '.jpg'
            const filePath = path.join(noteDir, `image_${index + 1}${ext}`)

            const protocol = url.startsWith('https') ? https : http

            protocol.get(url, (response) => {
              if (response.statusCode === 200) {
                const fileStream = fs.createWriteStream(filePath)
                response.pipe(fileStream)

                fileStream.on('finish', () => {
                  fileStream.close()
                  console.log(`[Download] Saved image ${index + 1}`)
                  resolve()
                })

                fileStream.on('error', (err) => {
                  fs.unlink(filePath, () => {}) // 删除不完整的文件
                  reject(err)
                })
              } else {
                reject(new Error(`HTTP ${response.statusCode}`))
              }
            }).on('error', reject)
          })
        })

        await Promise.all(downloadPromises)

        return {
          success: true,
          data: noteDir,
          message: `成功下载 ${images.length} 张图片到 ${noteDir}`,
        }
      } catch (error) {
        console.error('[IPC] Download images failed:', error)
        return {
          success: false,
          error: String(error),
        }
      }
    },
  )

  /**
   * 获取所有用户
   */
  ipcMain.handle(
    'data:getAllUsers',
    async (_, limit: number, offset: number, sortBy: string, sortOrder: 'asc' | 'desc'): Promise<IpcResponse> => {
      try {
        const users = await database.getAllUsers(limit, offset, sortBy, sortOrder)
        return {
          success: true,
          data: users,
        }
      } catch (error) {
        console.error('[IPC] Get all users failed:', error)
        return {
          success: false,
          error: String(error),
        }
      }
    },
  )

  /**
   * 获取用户总数
   */
  ipcMain.handle('data:getUsersCount', async (): Promise<IpcResponse> => {
    try {
      const count = await database.getUsersCount()
      return {
        success: true,
        data: count,
      }
    } catch (error) {
      console.error('[IPC] Get users count failed:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 获取用户详情（包含笔记）
   */
  ipcMain.handle('data:getUserDetail', async (_, userId: string): Promise<IpcResponse> => {
    try {
      const user = await database.getUserDetailWithNotes(userId)
      return {
        success: true,
        data: user,
      }
    } catch (error) {
      console.error('[IPC] Get user detail failed:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 获取所有评论
   */
  ipcMain.handle(
    'data:getAllComments',
    async (
      _,
      noteId: string | undefined,
      limit: number,
      offset: number,
      sortBy: string,
      sortOrder: 'asc' | 'desc',
    ): Promise<IpcResponse> => {
      try {
        const comments = await database.getAllComments(noteId, limit, offset, sortBy, sortOrder)
        return {
          success: true,
          data: comments,
        }
      } catch (error) {
        console.error('[IPC] Get all comments failed:', error)
        return {
          success: false,
          error: String(error),
        }
      }
    },
  )

  /**
   * 获取评论总数
   */
  ipcMain.handle('data:getCommentsCount', async (_, noteId?: string): Promise<IpcResponse> => {
    try {
      const count = await database.getCommentsCount(noteId)
      return {
        success: true,
        data: count,
      }
    } catch (error) {
      console.error('[IPC] Get comments count failed:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 获取分析数据
   */
  ipcMain.handle('data:getAnalytics', async (): Promise<IpcResponse> => {
    try {
      const analytics = await database.getAnalyticsData()
      return {
        success: true,
        data: analytics,
      }
    } catch (error) {
      console.error('[IPC] Get analytics data failed:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  /**
   * 获取标签统计数据（用于词云图）
   */
  ipcMain.handle('data:getTagStats', async (): Promise<IpcResponse> => {
    try {
      const tagStats = await database.getTagStatistics()
      return {
        success: true,
        data: tagStats,
      }
    } catch (error) {
      console.error('[IPC] Get tag statistics failed:', error)
      return {
        success: false,
        error: String(error),
      }
    }
  })

  console.log('[IPC] IPC handlers setup complete')
}

/**
 * 清理资源
 */
export async function cleanupResources(): Promise<void> {
  console.log('[IPC] Cleaning up resources...')

  if (crawlerManager) {
    try {
      await crawlerManager.close()
    } catch (error) {
      console.error('[IPC] Failed to close crawler manager:', error)
    }
  }

  if (database) {
    try {
      await database.close()
    } catch (error) {
      console.error('[IPC] Failed to close database:', error)
    }
  }

  console.log('[IPC] Resources cleaned up')
}

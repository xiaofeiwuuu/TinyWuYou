/**
 * Cookie 持久化存储管理器
 */

import { app } from 'electron'
import { join } from 'path'
import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'fs'

const COOKIE_FILE = join(app.getPath('userData'), 'cookies.json')
const SETTINGS_FILE = join(app.getPath('userData'), 'settings.json')

interface StoredAuth {
  cookies: Record<string, string>
  localStorage: Record<string, string>
  savedAt: number
}

/**
 * 保存登录信息
 */
export function saveLoginInfo(cookies: Record<string, string>, localStorage: Record<string, string>): void {
  try {
    const data: StoredAuth = {
      cookies,
      localStorage,
      savedAt: Date.now(),
    }

    // 确保目录存在
    const dir = join(app.getPath('userData'))
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true })
    }

    writeFileSync(COOKIE_FILE, JSON.stringify(data, null, 2), 'utf-8')
    console.log('[CookieStore] Login info saved')
  } catch (error) {
    console.error('[CookieStore] Failed to save login info:', error)
  }
}

/**
 * 读取登录信息
 */
export function loadLoginInfo(): StoredAuth | null {
  try {
    if (!existsSync(COOKIE_FILE)) {
      console.log('[CookieStore] No saved login info found')
      return null
    }

    const data = readFileSync(COOKIE_FILE, 'utf-8')
    const auth = JSON.parse(data) as StoredAuth

    // 检查是否过期（30天）
    const thirtyDays = 30 * 24 * 60 * 60 * 1000
    if (Date.now() - auth.savedAt > thirtyDays) {
      console.log('[CookieStore] Saved login info expired')
      return null
    }

    console.log('[CookieStore] Login info loaded')
    return auth
  } catch (error) {
    console.error('[CookieStore] Failed to load login info:', error)
    return null
  }
}

/**
 * 清除登录信息
 */
export function clearLoginInfo(): void {
  try {
    if (existsSync(COOKIE_FILE)) {
      unlinkSync(COOKIE_FILE) // 直接删除文件，而不是写入空对象
      console.log('[CookieStore] Login info cleared')
    }
  } catch (error) {
    console.error('[CookieStore] Failed to clear login info:', error)
  }
}

/**
 * 设置是否启用自动登录恢复
 */
export function setAutoRestoreLogin(enabled: boolean): void {
  try {
    const settings = { autoRestoreLogin: enabled }
    const dir = join(app.getPath('userData'))
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true })
    }
    writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf-8')
    console.log('[CookieStore] Auto restore login set to:', enabled)
  } catch (error) {
    console.error('[CookieStore] Failed to save settings:', error)
  }
}

/**
 * 获取是否启用自动登录恢复（默认启用）
 */
export function getAutoRestoreLogin(): boolean {
  try {
    if (!existsSync(SETTINGS_FILE)) {
      return true // 默认启用
    }
    const data = readFileSync(SETTINGS_FILE, 'utf-8')
    const settings = JSON.parse(data)
    return settings.autoRestoreLogin !== false // 只有明确设置为 false 才禁用
  } catch (error) {
    console.error('[CookieStore] Failed to load settings:', error)
    return true // 出错时默认启用
  }
}

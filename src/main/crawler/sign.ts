/**
 * 小红书签名算法实现
 * 移植自 Python 版本的 help.py
 */

import crc32 from 'crc-32'
import type { SignResult } from '../../shared/types'

/**
 * 生成 x-b3-traceid
 * 16位随机十六进制字符串
 */
export function getB3TraceId(): string {
  const chars = 'abcdef0123456789'
  let result = ''
  for (let i = 0; i < 16; i++) {
    result += chars[Math.floor(Math.random() * 16)]
  }
  return result
}

/**
 * CRC32 计算
 * @param input 输入字符串
 * @returns 无符号32位整数
 */
export function mrc(input: string): number {
  // crc-32 库返回的是有符号整数，需要转换为无符号整数
  return crc32.str(input) >>> 0
}

/**
 * Base64 编码
 * @param str 输入字符串
 * @returns Base64 编码后的字符串
 */
export function b64Encode(str: string): string {
  return Buffer.from(str, 'utf-8').toString('base64')
}

/**
 * 生成签名
 * @param a1 Cookie 中的 a1 值
 * @param b1 localStorage 中的 b1 值
 * @param xS X-s 参数（从 window._webmsxyw 获取）
 * @param xT X-t 参数（从 window._webmsxyw 获取）
 * @returns 签名结果对象
 */
export function sign(a1: string, b1: string, xS: string, xT: string): SignResult {
  // 构建 common 对象
  const common = {
    s0: 3, // getPlatformCode
    s1: '',
    x0: '1', // localStorage.getItem("b1b1")
    x1: '3.7.8-2', // version
    x2: 'Mac OS',
    x3: 'xhs-pc-web',
    x4: '4.27.2',
    x5: a1, // cookie of a1
    x6: xT,
    x7: xS,
    x8: b1, // localStorage.getItem("b1")
    x9: mrc(xT + xS + b1), // CRC32 计算
    x10: 154, // getSigCount
  }

  // 将 common 对象转换为 JSON 字符串（无空格，紧凑格式）
  const jsonStr = JSON.stringify(common, null, 0).replace(/\s/g, '')

  // Base64 编码
  const xSCommon = b64Encode(jsonStr)

  // 生成 traceid
  const xB3Traceid = getB3TraceId()

  return {
    'x-s': xS,
    'x-t': xT,
    'x-s-common': xSCommon,
    'x-b3-traceid': xB3Traceid,
  }
}

/**
 * 生成搜索 ID
 * 用于搜索请求的唯一标识
 */
export function generateSearchId(): string {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).substring(2, 11)
  return timestamp + random
}

/**
 * 格式化 URL 参数
 * @param params 参数对象
 * @returns URL 查询字符串
 */
export function formatUrlParams(params: Record<string, any>): string {
  return Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== null)
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
    .join('&')
}

/**
 * 解析 URL 中的参数
 * @param url URL 字符串
 * @returns 参数对象
 */
export function parseUrlParams(url: string): Record<string, string> {
  const params: Record<string, string> = {}
  const queryString = url.split('?')[1]

  if (!queryString) return params

  queryString.split('&').forEach((param) => {
    const [key, value] = param.split('=')
    if (key) {
      params[decodeURIComponent(key)] = decodeURIComponent(value || '')
    }
  })

  return params
}

/**
 * 延迟函数
 * @param ms 延迟毫秒数
 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * 随机延迟
 * @param min 最小延迟（毫秒）
 * @param max 最大延迟（毫秒）
 */
export function randomDelay(min: number, max: number): Promise<void> {
  const ms = Math.floor(Math.random() * (max - min + 1)) + min
  return delay(ms)
}

/**
 * 格式化 Cookie 对象为字符串
 * @param cookies Cookie 对象
 * @returns Cookie 字符串
 */
export function formatCookieString(cookies: Record<string, string>): string {
  return Object.entries(cookies)
    .map(([key, value]) => `${key}=${value}`)
    .join('; ')
}

/**
 * 解析 Cookie 字符串为对象
 * @param cookieStr Cookie 字符串
 * @returns Cookie 对象
 */
export function parseCookieString(cookieStr: string): Record<string, string> {
  const cookies: Record<string, string> = {}

  cookieStr.split(';').forEach((cookie) => {
    const [key, ...valueParts] = cookie.trim().split('=')
    if (key) {
      cookies[key] = valueParts.join('=')
    }
  })

  return cookies
}

/**
 * 重试函数
 * @param fn 要执行的函数
 * @param maxRetries 最大重试次数
 * @param delayMs 重试间隔（毫秒）
 * @returns 函数执行结果
 */
export async function retry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  delayMs = 1000,
): Promise<T> {
  let lastError: Error | null = null

  for (let i = 0; i <= maxRetries; i++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error as Error
      if (i < maxRetries) {
        await delay(delayMs)
      }
    }
  }

  throw lastError
}

/**
 * 格式化时间戳
 * @param timestamp 时间戳（秒或毫秒）
 * @returns 格式化的日期字符串
 */
export function formatTimestamp(timestamp: number): string {
  // 如果是秒级时间戳，转换为毫秒
  const ms = timestamp < 10000000000 ? timestamp * 1000 : timestamp
  return new Date(ms).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

/**
 * 生成当前时间戳（秒）
 */
export function getCurrentTimestamp(): number {
  return Math.floor(Date.now() / 1000)
}

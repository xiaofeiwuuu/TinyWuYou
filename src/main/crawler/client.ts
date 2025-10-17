/**
 * 小红书 API 客户端
 * 负责所有 API 请求的签名和发送
 */

import axios, { AxiosInstance } from 'axios'
import { BrowserManager } from './browser'
import { sign, retry, generateSearchId } from './sign'
import type {
  SearchNotesResponse,
  SearchNoteItem,
  NoteDetail,
  CommentsResponse,
  CommentDetail,
  SearchSortType,
  SearchNoteType,
  EncryptParams,
  SignResult,
} from '../../shared/types'

export class XHSClient {
  private browserManager: BrowserManager
  private axiosInstance: AxiosInstance
  private readonly apiBaseUrl = 'https://edith.xiaohongshu.com'  // API 接口域名
  private readonly webBaseUrl = 'https://www.xiaohongshu.com'    // 网页域名
  private readonly timeout = 30000

  constructor(browserManager: BrowserManager) {
    this.browserManager = browserManager

    // 创建 axios 实例（默认使用 API 域名）
    // ⚠️ 关键：使用与 Python 版本一致的完整请求头，以绕过反爬机制
    this.axiosInstance = axios.create({
      baseURL: this.apiBaseUrl,
      timeout: this.timeout,
      headers: {
        'accept': 'application/json, text/plain, */*',
        'accept-language': 'zh-CN,zh;q=0.9',
        'cache-control': 'no-cache',
        'content-type': 'application/json;charset=UTF-8',
        'origin': 'https://www.xiaohongshu.com',
        'pragma': 'no-cache',
        'priority': 'u=1, i',
        'referer': 'https://www.xiaohongshu.com/',
        'sec-ch-ua': '"Chromium";v="136", "Google Chrome";v="136", "Not.A/Brand";v="99"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"macOS"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-site',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
      },
    })
  }

  /**
   * 生成签名请求头
   * @param uri API URI（相对路径）
   * @param data 请求数据
   * @returns 签名请求头
   */
  private async getSignedHeaders(uri: string, data?: any): Promise<Record<string, string>> {
    try {
      // 获取 cookies
      const cookies = await this.browserManager.getCookies()
      const a1 = cookies['a1'] || ''

      // 获取 localStorage
      const localStorage = await this.browserManager.getLocalStorage()
      const b1 = localStorage['b1'] || ''

      // 获取加密参数
      const encryptParams: EncryptParams = await this.browserManager.getEncryptParams(uri, data)
      const xS = encryptParams['X-s']
      const xT = String(encryptParams['X-t'])

      // 生成签名
      const signResult: SignResult = sign(a1, b1, xS, xT)

      // 构建请求头
      const headers: Record<string, string> = {
        'x-s': signResult['x-s'],
        'x-t': signResult['x-t'],
        'x-s-common': signResult['x-s-common'],
        'x-b3-traceid': signResult['x-b3-traceid'],
      }

      // 添加 Cookie
      const cookieStr = Object.entries(cookies)
        .map(([key, value]) => `${key}=${value}`)
        .join('; ')
      headers['Cookie'] = cookieStr

      return headers
    } catch (error) {
      console.error('[XHSClient] Failed to generate signed headers:', error)
      throw new Error(`Failed to generate signed headers: ${error}`)
    }
  }

  /**
   * 搜索笔记
   * @param keyword 关键词
   * @param page 页码（从1开始）
   * @param sortType 排序类型
   * @param noteType 笔记类型
   * @returns 搜索结果
   */
  async searchNotes(
    keyword: string,
    page = 1,
    sortType: SearchSortType = 'general' as SearchSortType,
    noteType: SearchNoteType = 0 as SearchNoteType,
  ): Promise<SearchNotesResponse> {
    const uri = '/api/sns/web/v1/search/notes'

    try {
      console.log(`[XHSClient] Searching notes: keyword="${keyword}", page=${page}`)

      // 构建请求数据
      const searchId = generateSearchId()
      const data = {
        keyword,
        page,
        page_size: 20,
        search_id: searchId,
        sort: sortType,
        note_type: noteType,
        ext_flags: [],
        image_formats: ['jpg', 'webp', 'avif'],
      }

      // 获取签名请求头
      const headers = await this.getSignedHeaders(uri, data)

      // 发送请求
      const response = await retry(async () => {
        return await this.axiosInstance.post(uri, data, { headers })
      })

      // 检查响应
      if (response.data.code !== 0) {
        if (response.data.code === 300012) {
          throw new Error('IP restricted - please change IP or wait')
        }
        throw new Error(`API error: ${response.data.msg || 'Unknown error'}`)
      }

      const items: SearchNoteItem[] = response.data.data?.items || []
      const hasMore = response.data.data?.has_more || false
      const cursor = response.data.data?.cursor || ''

      console.log(`[XHSClient] Found ${items.length} notes, has_more=${hasMore}`)

      // 调试：打印第一个笔记的结构
      if (items.length > 0) {
        console.log('[XHSClient] First item structure:', JSON.stringify(items[0], null, 2).substring(0, 500))
      }

      return {
        items,
        has_more: hasMore,
        cursor,
      }
    } catch (error) {
      console.error('[XHSClient] Search notes error:', error)
      throw error
    }
  }

  /**
   * 获取笔记详情
   * @param noteId 笔记 ID
   * @param xsecToken 安全令牌（从搜索结果中获取）
   * @returns 笔记详情
   */
  async getNoteById(noteId: string, xsecToken?: string): Promise<NoteDetail> {
    const uri = '/api/sns/web/v1/feed'

    try {
      console.log(`[XHSClient] Getting note detail: noteId=${noteId}`)

      // 构建请求数据
      const data: any = {
        source_note_id: noteId,
        image_formats: ['jpg', 'webp', 'avif'],
        extra: {
          need_body_topic: 1,
        },
        xsec_source: 'pc_search',
      }

      // 如果有 xsec_token，添加到请求中
      if (xsecToken) {
        data.xsec_token = xsecToken
      }

      // 获取签名请求头
      const headers = await this.getSignedHeaders(uri, data)

      // 发送请求
      const response = await retry(async () => {
        return await this.axiosInstance.post(uri, data, { headers })
      })

      // 检查响应
      if (response.data.code !== 0) {
        if (response.data.code === -510001) {
          console.warn(`[XHSClient] Note ${noteId} is abnormal or deleted`)
          throw new Error('Note is abnormal or deleted')
        }
        throw new Error(`API error: ${response.data.msg || 'Unknown error'}`)
      }

      const noteData = response.data.data?.items?.[0]?.note_card
      if (!noteData) {
        throw new Error('Note data not found')
      }

      // 转换为 NoteDetail 格式
      const noteDetail: NoteDetail = {
        note_id: noteData.note_id,
        type: noteData.type,
        title: noteData.title || '',
        desc: noteData.desc || '',
        time: noteData.time || 0,
        last_update_time: noteData.last_update_time || 0,
        user: {
          user_id: noteData.user?.user_id || '',
          nickname: noteData.user?.nickname || '',
          avatar: noteData.user?.avatar || '',
        },
        interact_info: {
          liked: noteData.interact_info?.liked || false,
          liked_count: noteData.interact_info?.liked_count || '0',
          collected: noteData.interact_info?.collected || false,
          collected_count: noteData.interact_info?.collected_count || '0',
          comment_count: noteData.interact_info?.comment_count || '0',
          share_count: noteData.interact_info?.share_count || '0',
        },
        ip_location: noteData.ip_location || '',
        note_url: `https://www.xiaohongshu.com/explore/${noteId}`,
      }

      // 处理图片列表
      if (noteData.image_list && noteData.image_list.length > 0) {
        noteDetail.image_list = noteData.image_list.map((img: any) => ({
          url: img.url_default || img.url || '',
          height: img.height || 0,
          width: img.width || 0,
        }))
      }

      // 处理视频
      if (noteData.video) {
        noteDetail.video = {
          url: noteData.video.media?.stream?.h264?.[0]?.master_url || '',
          duration: noteData.video.consumer?.origin_duration || 0,
          thumbnail: noteData.video.consumer?.origin_cover?.url || '',
        }
      }

      // 处理标签
      if (noteData.tag_list && noteData.tag_list.length > 0) {
        noteDetail.tag_list = noteData.tag_list.map((tag: any) => ({
          id: tag.id || '',
          name: tag.name || '',
          type: tag.type || '',
        }))
      }

      console.log(`[XHSClient] Got note detail: ${noteDetail.title}`)

      return noteDetail
    } catch (error) {
      console.error('[XHSClient] Get note detail error:', error)
      throw error
    }
  }

  /**
   * 获取笔记评论
   * @param noteId 笔记 ID
   * @param xsecToken 安全令牌
   * @param cursor 游标（用于分页）
   * @returns 评论列表
   */
  async getNoteComments(
    noteId: string,
    xsecToken?: string,
    cursor = '',
  ): Promise<CommentsResponse> {
    const uri = '/api/sns/web/v2/comment/page'

    try {
      console.log(`[XHSClient] Getting comments: noteId=${noteId}, cursor=${cursor}`)

      // 构建请求参数（GET 请求使用 params）
      const params: any = {
        note_id: noteId,
        cursor,
        top_comment_id: '',
        image_formats: 'jpg,webp,avif',  // 字符串格式
      }

      if (xsecToken) {
        params.xsec_token = xsecToken
      }

      // ⚠️ 关键修复：构建完整的 URI（包含查询参数）进行签名
      const queryString = new URLSearchParams(params).toString()
      const fullUri = `${uri}?${queryString}`

      // 获取签名请求头
      const headers = await this.getSignedHeaders(fullUri, null)

      // ⚠️ 关键：直接请求完整 URI，不要再传 params（查询参数已在 URI 中）
      // 发送 GET 请求
      const response = await retry(async () => {
        return await this.axiosInstance.get(fullUri, { headers })
      })

      // 检查响应
      if (response.data.code !== 0) {
        throw new Error(`API error: ${response.data.msg || 'Unknown error'}`)
      }

      const commentsData = response.data.data?.comments || []
      const hasMore = response.data.data?.has_more || false
      const nextCursor = response.data.data?.cursor || ''

      // 转换评论格式
      const comments: CommentDetail[] = commentsData.map((comment: any) => ({
        id: comment.id,
        create_time: comment.create_time || 0,
        content: comment.content || '',
        user_info: {
          user_id: comment.user_info?.user_id || '',
          nickname: comment.user_info?.nickname || '',
          avatar: comment.user_info?.image || '',
          ip_location: comment.ip_location || '',
        },
        sub_comment_count: parseInt(comment.sub_comment_count, 10) || 0,
        like_count: comment.like_count || '0',
        pictures: comment.pictures || [],
        parent_comment: comment.target_comment
          ? {
              id: comment.target_comment.id,
            }
          : undefined,
      }))

      console.log(`[XHSClient] Got ${comments.length} comments, has_more=${hasMore}`)

      return {
        comments,
        has_more: hasMore,
        cursor: nextCursor,
      }
    } catch (error) {
      console.error('[XHSClient] Get comments error:', error)
      throw error
    }
  }

  /**
   * 获取子评论
   * @param noteId 笔记 ID
   * @param rootCommentId 根评论 ID
   * @param xsecToken 安全令牌
   * @param cursor 游标
   * @returns 子评论列表
   */
  async getSubComments(
    noteId: string,
    rootCommentId: string,
    xsecToken?: string,
    cursor = '',
  ): Promise<CommentsResponse> {
    const uri = '/api/sns/web/v2/comment/sub/page'

    try {
      console.log(
        `[XHSClient] Getting sub comments: noteId=${noteId}, rootCommentId=${rootCommentId}`,
      )

      // 构建请求参数（GET 请求使用 params）
      const params: any = {
        note_id: noteId,
        root_comment_id: rootCommentId,
        num: 30,
        cursor,
        image_formats: 'jpg,webp,avif',  // 字符串格式
        top_comment_id: '',
      }

      if (xsecToken) {
        params.xsec_token = xsecToken
      }

      // ⚠️ 关键修复：构建完整的 URI（包含查询参数）进行签名
      const queryString = new URLSearchParams(params).toString()
      const fullUri = `${uri}?${queryString}`

      // 获取签名请求头
      const headers = await this.getSignedHeaders(fullUri, null)

      // ⚠️ 关键：直接请求完整 URI，不要再传 params（查询参数已在 URI 中）
      // 发送 GET 请求
      const response = await retry(async () => {
        return await this.axiosInstance.get(fullUri, { headers })
      })

      // 检查响应
      if (response.data.code !== 0) {
        throw new Error(`API error: ${response.data.msg || 'Unknown error'}`)
      }

      const commentsData = response.data.data?.comments || []
      const hasMore = response.data.data?.has_more || false
      const nextCursor = response.data.data?.cursor || ''

      // 转换评论格式
      const comments: CommentDetail[] = commentsData.map((comment: any) => ({
        id: comment.id,
        create_time: comment.create_time || 0,
        content: comment.content || '',
        user_info: {
          user_id: comment.user_info?.user_id || '',
          nickname: comment.user_info?.nickname || '',
          avatar: comment.user_info?.image || '',
          ip_location: comment.ip_location || '',
        },
        sub_comment_count: 0,
        like_count: comment.like_count || '0',
        pictures: comment.pictures || [],
        parent_comment: {
          id: rootCommentId,
        },
      }))

      console.log(`[XHSClient] Got ${comments.length} sub comments, has_more=${hasMore}`)

      return {
        comments,
        has_more: hasMore,
        cursor: nextCursor,
      }
    } catch (error) {
      console.error('[XHSClient] Get sub comments error:', error)
      throw error
    }
  }

  /**
   * 获取用户发布的笔记列表
   * @param userId 用户ID
   * @param cursor 游标（用于分页）
   * @param pageSize 每页数量
   * @returns 笔记列表和分页信息
   */
  async getNotesByCreator(
    userId: string,
    cursor = '',
    pageSize = 30,
  ): Promise<{ notes: any[]; has_more: boolean; cursor: string }> {
    const uri = '/api/sns/web/v1/user_posted'

    try {
      console.log(`[XHSClient] Getting notes by creator: userId=${userId}, cursor=${cursor}`)

      const params: any = {
        user_id: userId,
        cursor,
        num: pageSize,
        image_formats: 'jpg,webp,avif',
      }

      // ⚠️ 关键修复：像 Python 版本一样，构建完整的 URI（包含查询参数）进行签名
      const queryString = new URLSearchParams(params).toString()
      const fullUri = `${uri}?${queryString}`

      console.log(`[XHSClient] Signing full URI: ${fullUri}`)

      const headers = await this.getSignedHeaders(fullUri, null)  // 传入完整 URI，data 为 null

      // ⚠️ 关键：直接请求完整 URI，不要再传 params（查询参数已在 URI 中）
      const response = await retry(async () => {
        return await this.axiosInstance.get(fullUri, { headers })
      })

      if (response.data.code !== 0) {
        throw new Error(`API error: ${response.data.msg || 'Unknown error'}`)
      }

      const notes = response.data.data?.notes || []
      const hasMore = response.data.data?.has_more || false
      const nextCursor = response.data.data?.cursor || ''

      console.log(`[XHSClient] Got ${notes.length} notes, has_more=${hasMore}`)

      return {
        notes,
        has_more: hasMore,
        cursor: nextCursor,
      }
    } catch (error) {
      console.error('[XHSClient] Get notes by creator error:', error)
      throw error
    }
  }

  /**
   * 获取用户信息
   * @param userId 用户ID
   * @returns 用户信息
   */
  async getCreatorInfo(userId: string): Promise<any> {
    const uri = `/user/profile/${userId}`
    const fullUrl = `${this.webBaseUrl}${uri}`  // 使用网页域名，不是 API 域名

    try {
      console.log(`[XHSClient] Getting creator info: userId=${userId}, url=${fullUrl}`)

      // 获取 cookies 用于请求
      const cookies = await this.browserManager.getCookies()
      const cookieStr = Object.entries(cookies)
        .map(([key, value]) => `${key}=${value}`)
        .join('; ')

      // 直接请求用户主页 HTML（使用网页域名）
      const response = await retry(async () => {
        return await axios.get(fullUrl, {
          timeout: this.timeout,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            'Cookie': cookieStr,
            'Referer': 'https://www.xiaohongshu.com/',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
            'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
          },
        })
      })

      // 解析 HTML 中的 window.__INITIAL_STATE__
      const html = response.data
      const match = html.match(/window\.__INITIAL_STATE__\s*=\s*({.+?})<\/script>/)

      if (!match) {
        throw new Error('Failed to extract user info from HTML')
      }

      const initialState = JSON.parse(match[1].replace(/undefined/g, 'null'))
      const userInfo = initialState?.user?.userPageData

      console.log(`[XHSClient] Got creator info for user: ${userInfo?.basicInfo?.nickname || 'unknown'}`)

      return userInfo
    } catch (error) {
      console.error('[XHSClient] Get creator info error:', error)
      throw error
    }
  }

  /**
   * 测试连接
   * @returns 是否连接成功
   */
  async testConnection(): Promise<boolean> {
    try {
      const result = await this.searchNotes('测试', 1)
      return result.items.length >= 0
    } catch (error) {
      console.error('[XHSClient] Connection test failed:', error)
      return false
    }
  }
}

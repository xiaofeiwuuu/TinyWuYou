// 小红书爬虫相关类型定义

// ============ 基础类型 ============

export interface SignResult {
  'x-s': string
  'x-t': string
  'x-s-common': string
  'x-b3-traceid': string
}

export interface EncryptParams {
  'X-s': string
  'X-t': string | number
}

export interface CookieDict {
  [key: string]: string
}

export interface LocalStorageData {
  [key: string]: string
}

// ============ 搜索相关 ============

export enum SearchSortType {
  GENERAL = 'general',
  MOST_POPULAR = 'popularity_descending',
  MOST_RECENT = 'time_descending',
}

export enum SearchNoteType {
  ALL = 0,
  VIDEO = 1,
  IMAGE = 2,
}

// ============ 笔记相关 ============

export interface NoteImage {
  url: string
  height: number
  width: number
}

export interface NoteVideo {
  url: string
  duration: number
  thumbnail: string
}

export interface NoteInteractInfo {
  liked: boolean
  liked_count: string
  collected: boolean
  collected_count: string
  comment_count: string
  share_count: string
}

export interface NoteUser {
  user_id: string
  nickname: string
  avatar: string
}

export interface NoteTag {
  id: string
  name: string
  type: string
}

export interface NoteDetail {
  note_id: string
  type: string // 'normal' | 'video'
  title: string
  desc: string
  time: number
  last_update_time: number
  user: NoteUser
  interact_info: NoteInteractInfo
  image_list?: NoteImage[]
  video?: NoteVideo
  tag_list?: NoteTag[]
  ip_location?: string
  note_url: string
}

// ============ 搜索结果 ============

export interface SearchNoteItem {
  id: string
  model_type: string
  note_card?: {
    note_id: string
    type: string
    title: string
    user: NoteUser
    interact_info: NoteInteractInfo
    cover: {
      url: string
    }
  }
  xsec_token?: string
  xsec_source?: string
}

export interface SearchNotesResponse {
  items: SearchNoteItem[]
  has_more: boolean
  cursor: string
}

// ============ 评论相关 ============

export interface CommentUser {
  user_id: string
  nickname: string
  avatar: string
  ip_location?: string
}

export interface CommentDetail {
  id: string
  create_time: number
  content: string
  user_info: CommentUser
  sub_comment_count: number
  like_count: string
  pictures?: Array<{ url: string }>
  parent_comment?: {
    id: string
  }
}

export interface CommentsResponse {
  comments: CommentDetail[]
  has_more: boolean
  cursor: string
}

// ============ 数据库模型 ============

export interface DbXhsNote {
  id?: number
  noteId: string
  userId: string
  nickname?: string
  avatar?: string
  ipLocation?: string
  type?: string
  title?: string
  desc?: string
  videoUrl?: string
  time?: number
  lastUpdateTime?: number
  likedCount?: string
  collectedCount?: string
  commentCount?: string
  shareCount?: string
  imageList?: string // JSON string
  tagList?: string // JSON string
  noteUrl?: string
  sourceKeyword?: string
  xsecToken?: string
  addTs?: number
  lastModifyTs?: number
  createdAt?: Date
  updatedAt?: Date
}

export interface DbXhsComment {
  id?: number
  commentId: string
  noteId: string
  userId: string
  nickname?: string
  avatar?: string
  ipLocation?: string
  content?: string
  createTime?: number
  subCommentCount?: number
  likeCount?: string
  pictures?: string // JSON string
  parentCommentId?: string
  addTs?: number
  lastModifyTs?: number
  createdAt?: Date
  updatedAt?: Date
}

// ============ 配置相关 ============

export interface CrawlerConfig {
  platform: 'xhs'
  loginType: 'qrcode' | 'cookie'
  crawlerType: 'search' | 'detail' | 'creator'
  keywords?: string[]
  noteUrls?: string[]  // 指定笔记 URL 列表（必须包含 xsec_token 参数）
  creatorIds?: string[] // 指定用户 ID 列表
  maxNotesCount?: number
  enableComments?: boolean
  enableSubComments?: boolean
  maxCommentsPerNote?: number
  sortType?: SearchSortType
  noteType?: SearchNoteType
  headless?: boolean
}

// ============ IPC 通信相关 ============

export interface IpcResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

export interface CrawlerProgress {
  current: number
  total: number
  status: 'running' | 'paused' | 'completed' | 'error'
  message?: string
}

export interface LoginStatus {
  loggedIn: boolean
  qrcodeUrl?: string
  cookies?: CookieDict
}

// ============ IPC 事件类型 ============

export interface IpcEvents {
  // Crawler
  'crawler:start': (config: CrawlerConfig) => Promise<IpcResponse>
  'crawler:stop': () => Promise<IpcResponse>
  'crawler:pause': () => Promise<IpcResponse>
  'crawler:resume': () => Promise<IpcResponse>
  'crawler:checkLogin': () => Promise<IpcResponse<LoginStatus>>
  'crawler:login': (type: 'qrcode' | 'cookie', cookies?: string) => Promise<IpcResponse<LoginStatus>>
  'crawler:searchNotes': (keyword: string, page?: number) => Promise<IpcResponse<SearchNotesResponse>>
  'crawler:getNoteDetail': (noteId: string, xsecToken: string) => Promise<IpcResponse<NoteDetail>>
  'crawler:getNoteComments': (noteId: string, xsecToken: string, cursor?: string) => Promise<IpcResponse<CommentsResponse>>

  // Database
  'db:getNotes': (keyword?: string, limit?: number, offset?: number, sortBy?: string, sortOrder?: 'asc' | 'desc') => Promise<IpcResponse<DbXhsNote[]>>
  'db:getNotesCount': (keyword?: string) => Promise<IpcResponse<number>>
  'db:getNoteById': (noteId: string) => Promise<IpcResponse<DbXhsNote | null>>
  'db:getComments': (noteId: string) => Promise<IpcResponse<DbXhsComment[]>>
  'db:exportData': (format: 'csv' | 'json', noteIds?: string[]) => Promise<IpcResponse<string>>
  'db:deleteNotes': (noteIds: string[]) => Promise<IpcResponse<number>>
  'db:clearData': () => Promise<IpcResponse>

  // Download
  'download:selectDirectory': () => Promise<IpcResponse<string>>
  'download:images': (images: Array<{ url: string; index: number }>, noteTitle: string, baseDir?: string) => Promise<IpcResponse<string>>

  // Events (main -> renderer)
  'crawler:progress': (progress: CrawlerProgress) => void
  'crawler:log': (message: string, level: 'info' | 'warn' | 'error') => void
  'crawler:qrcode': (qrcodeUrl: string) => void
}

// ============ Preload API ============

export interface ElectronAPI {
  ipcRenderer: {
    invoke<K extends keyof IpcEvents>(
      channel: K,
      ...args: Parameters<IpcEvents[K]>
    ): ReturnType<IpcEvents[K]>
    on(channel: string, listener: (...args: any[]) => void): () => void
    send(channel: string, ...args: any[]): void
  }
  process: {
    versions: {
      electron: string
      chrome: string
      node: string
      v8?: string
    }
  }
}

declare global {
  interface Window {
    electron: ElectronAPI
  }
}

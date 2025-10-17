/**
 * 数据库操作模块
 * 使用 Prisma 进行数据持久化
 */

import { PrismaClient } from '@prisma/client'
import type { DbXhsNote, DbXhsComment, NoteDetail, CommentDetail } from '../../shared/types'
import { getCurrentTimestamp } from '../crawler/sign'
import { writeFileSync } from 'fs'
import { join } from 'path'
import { app } from 'electron'

export class Database {
  private prisma: PrismaClient

  constructor() {
    // 初始化 Prisma Client
    this.prisma = new PrismaClient({
      log: ['error', 'warn'],
    })

    console.log('[Database] Prisma client initialized')
  }

  /**
   * 初始化数据库
   * 确保数据库文件存在并已迁移
   */
  async initialize(): Promise<void> {
    try {
      // 测试数据库连接
      await this.prisma.$connect()
      console.log('[Database] Database connected successfully')

      // 这里可以添加数据库迁移逻辑
      // 在生产环境中，应该在应用启动前运行 prisma migrate deploy
    } catch (error) {
      console.error('[Database] Failed to initialize database:', error)
      throw error
    }
  }

  /**
   * 关闭数据库连接
   */
  async close(): Promise<void> {
    await this.prisma.$disconnect()
    console.log('[Database] Database connection closed')
  }

  /**
   * 保存用户信息
   * @param user 用户信息
   * @returns 保存的用户
   */
  async saveUser(user: {
    user_id: string
    nickname?: string
    avatar?: string
    ip_location?: string
    desc?: string
    [key: string]: any
  }): Promise<any> {
    try {
      const now = getCurrentTimestamp()

      const userData = {
        userId: user.user_id,
        nickname: user.nickname,
        avatar: user.avatar,
        ipLocation: user.ip_location,
        desc: user.desc,
        followCount: user.follow_count,
        fansCount: user.fans_count,
        interactionCount: user.interaction_count,
        addTs: now,
        lastModifyTs: now,
      }

      // 使用 upsert 避免重复插入
      const savedUser = await this.prisma.xhsUser.upsert({
        where: { userId: user.user_id },
        update: {
          ...userData,
          addTs: undefined, // 不更新创建时间
        },
        create: userData,
      })

      return savedUser
    } catch (error) {
      console.error('[Database] Failed to save user:', error)
      throw error
    }
  }

  /**
   * 获取某个用户的所有笔记ID（用于去重）
   * @param userId 用户ID
   * @returns 笔记ID集合
   */
  async getUserNoteIds(userId: string): Promise<Set<string>> {
    try {
      const notes = await this.prisma.xhsNote.findMany({
        where: { userId },
        select: { noteId: true },
      })

      return new Set(notes.map((n) => n.noteId))
    } catch (error) {
      console.error('[Database] Failed to get user note ids:', error)
      throw error
    }
  }

  /**
   * 根据 userId 获取用户信息
   * @param userId 用户ID
   * @returns 用户信息
   */
  async getUserByUserId(userId: string): Promise<any | null> {
    try {
      const user = await this.prisma.xhsUser.findUnique({
        where: { userId },
        include: {
          _count: {
            select: { notes: true },
          },
        },
      })

      return user
    } catch (error) {
      console.error('[Database] Failed to get user by userId:', error)
      throw error
    }
  }

  /**
   * 保存笔记到数据库
   * @param note 笔记详情
   * @param sourceKeyword 来源关键词
   * @param xsecToken 安全令牌
   * @returns 保存的笔记
   */
  async saveNote(
    note: NoteDetail,
    sourceKeyword?: string,
    xsecToken?: string,
  ): Promise<DbXhsNote> {
    try {
      const now = getCurrentTimestamp()

      // 先保存用户信息
      await this.saveUser(note.user)

      // 准备笔记数据（不再包含用户昵称、头像等）
      const noteData = {
        noteId: note.note_id,
        userId: note.user.user_id,
        ipLocation: note.ip_location,
        type: note.type,
        title: note.title,
        desc: note.desc,
        videoUrl: note.video?.url,
        time: note.time,
        lastUpdateTime: note.last_update_time,
        likedCount: note.interact_info.liked_count,
        collectedCount: note.interact_info.collected_count,
        commentCount: note.interact_info.comment_count,
        shareCount: note.interact_info.share_count,
        imageList: note.image_list ? JSON.stringify(note.image_list) : null,
        tagList: note.tag_list ? JSON.stringify(note.tag_list) : null,
        noteUrl: note.note_url,
        sourceKeyword,
        xsecToken,
        addTs: now,
        lastModifyTs: now,
      }

      // 使用 upsert 避免重复插入
      const savedNote = await this.prisma.xhsNote.upsert({
        where: { noteId: note.note_id },
        update: {
          ...noteData,
          addTs: undefined, // 不更新创建时间
        },
        create: noteData,
      })

      console.log(`[Database] Saved note: ${note.note_id} - ${note.title}`)

      return savedNote as DbXhsNote
    } catch (error) {
      console.error('[Database] Failed to save note:', error)
      throw error
    }
  }

  /**
   * 批量保存笔记
   * @param notes 笔记列表
   * @param sourceKeyword 来源关键词
   * @returns 保存的笔记数量
   */
  async saveNotes(notes: NoteDetail[], sourceKeyword?: string): Promise<number> {
    let count = 0
    for (const note of notes) {
      try {
        await this.saveNote(note, sourceKeyword)
        count++
      } catch (error) {
        console.error(`[Database] Failed to save note ${note.note_id}:`, error)
      }
    }
    return count
  }

  /**
   * 保存评论到数据库
   * @param comment 评论详情
   * @param noteId 笔记 ID
   * @returns 保存的评论
   */
  async saveComment(comment: CommentDetail, noteId: string): Promise<DbXhsComment> {
    try {
      const now = getCurrentTimestamp()

      // 准备数据
      const commentData = {
        commentId: comment.id,
        noteId,
        userId: comment.user_info.user_id,
        nickname: comment.user_info.nickname,
        avatar: comment.user_info.avatar,
        ipLocation: comment.user_info.ip_location,
        content: comment.content,
        createTime: comment.create_time,
        subCommentCount: comment.sub_comment_count,
        likeCount: comment.like_count,
        pictures: comment.pictures ? JSON.stringify(comment.pictures) : null,
        parentCommentId: comment.parent_comment?.id,
        addTs: now,
        lastModifyTs: now,
      }

      // 使用 upsert 避免重复插入
      const savedComment = await this.prisma.xhsNoteComment.upsert({
        where: { commentId: comment.id },
        update: {
          ...commentData,
          addTs: undefined, // 不更新创建时间
        },
        create: commentData,
      })

      console.log(`[Database] Saved comment: ${comment.id}`)

      return savedComment as DbXhsComment
    } catch (error) {
      console.error('[Database] Failed to save comment:', error)
      throw error
    }
  }

  /**
   * 批量保存评论
   * @param comments 评论列表
   * @param noteId 笔记 ID
   * @returns 保存的评论数量
   */
  async saveComments(comments: CommentDetail[], noteId: string): Promise<number> {
    let count = 0
    for (const comment of comments) {
      try {
        await this.saveComment(comment, noteId)
        count++
      } catch (error) {
        console.error(`[Database] Failed to save comment ${comment.id}:`, error)
      }
    }
    return count
  }

  /**
   * 查询笔记列表
   * @param keyword 关键词过滤
   * @param limit 限制数量
   * @param offset 偏移量
   * @param sortBy 排序字段
   * @param sortOrder 排序方向
   * @returns 笔记列表
   */
  async getNotes(keyword?: string, limit = 100, offset = 0, sortBy?: string, sortOrder: 'asc' | 'desc' = 'desc'): Promise<DbXhsNote[]> {
    try {
      // 如果按点赞、评论、收藏、分享数排序，需要使用原始SQL进行数字排序
      const numericSortFields = ['likedCount', 'collectedCount', 'commentCount', 'shareCount']

      if (sortBy && numericSortFields.includes(sortBy)) {
        // 映射字段名到数据库列名
        const fieldMap: Record<string, string> = {
          likedCount: 'liked_count',
          collectedCount: 'collected_count',
          commentCount: 'comment_count',
          shareCount: 'share_count',
        }
        const dbFieldName = fieldMap[sortBy]

        // 构建 WHERE 子句
        let whereClause = ''
        if (keyword) {
          whereClause = `WHERE (title LIKE '%${keyword}%' OR description LIKE '%${keyword}%' OR source_keyword LIKE '%${keyword}%')`
        }

        // 使用原始SQL查询，将字符串字段转换为数字进行排序
        // 处理"万"字：如果包含"万"，将数字乘以10000
        const sql = `
          SELECT * FROM xhs_note
          ${whereClause}
          ORDER BY
            CASE
              WHEN ${dbFieldName} LIKE '%万%' THEN
                CAST(REPLACE(${dbFieldName}, '万', '') AS REAL) * 10000
              ELSE
                CAST(COALESCE(${dbFieldName}, '0') AS REAL)
            END ${sortOrder.toUpperCase()}
          LIMIT ${limit} OFFSET ${offset}
        `

        const rawNotes = await this.prisma.$queryRawUnsafe(sql)

        // 将数据库字段名（snake_case）转换为 camelCase
        const notes = Array.isArray(rawNotes) ? rawNotes.map((note: any) => ({
          id: note.id,
          noteId: note.note_id,
          userId: note.user_id,
          nickname: note.nickname,
          avatar: note.avatar,
          ipLocation: note.ip_location,
          type: note.type,
          title: note.title,
          desc: note.description,
          videoUrl: note.video_url,
          time: note.time,
          lastUpdateTime: note.last_update_time,
          likedCount: note.liked_count,
          collectedCount: note.collected_count,
          commentCount: note.comment_count,
          shareCount: note.share_count,
          imageList: note.image_list,
          tagList: note.tag_list,
          noteUrl: note.note_url,
          sourceKeyword: note.source_keyword,
          xsecToken: note.xsec_token,
          addTs: note.add_ts,
          lastModifyTs: note.last_modify_ts,
          createdAt: note.created_at,
          updatedAt: note.updated_at,
        })) : []

        console.log(`[Database] Found ${notes.length} notes (sortBy: ${sortBy} [numeric], order: ${sortOrder})`)

        return notes as DbXhsNote[]
      }

      // 普通字段排序
      const where: any = {}

      if (keyword) {
        where.OR = [
          { title: { contains: keyword } },
          { desc: { contains: keyword } },
          { sourceKeyword: { contains: keyword } },
        ]
      }

      // 构建排序选项
      let orderBy: any = { lastModifyTs: 'desc' }
      if (sortBy) {
        orderBy = { [sortBy]: sortOrder }
      }

      const notes = await this.prisma.xhsNote.findMany({
        where,
        orderBy,
        take: limit,
        skip: offset,
        include: {
          user: {
            select: {
              nickname: true,
              avatar: true,
            },
          },
        },
      })

      console.log(`[Database] Found ${notes.length} notes (sortBy: ${sortBy || 'lastModifyTs'}, order: ${sortOrder})`)

      return notes as any[]
    } catch (error) {
      console.error('[Database] Failed to get notes:', error)
      throw error
    }
  }

  /**
   * 获取笔记总数
   * @param keyword 关键词过滤
   * @returns 笔记总数
   */
  async getNotesCount(keyword?: string): Promise<number> {
    try {
      const where: any = {}

      if (keyword) {
        where.OR = [
          { title: { contains: keyword } },
          { desc: { contains: keyword } },
          { sourceKeyword: { contains: keyword } },
        ]
      }

      const count = await this.prisma.xhsNote.count({ where })

      console.log(`[Database] Total notes count: ${count}`)

      return count
    } catch (error) {
      console.error('[Database] Failed to get notes count:', error)
      throw error
    }
  }

  /**
   * 根据 ID 查询笔记
   * @param noteId 笔记 ID
   * @returns 笔记详情
   */
  async getNoteById(noteId: string): Promise<DbXhsNote | null> {
    try {
      const note = await this.prisma.xhsNote.findUnique({
        where: { noteId },
      })

      return note as DbXhsNote | null
    } catch (error) {
      console.error('[Database] Failed to get note by id:', error)
      throw error
    }
  }

  /**
   * 查询笔记的评论列表
   * @param noteId 笔记 ID
   * @param limit 限制数量
   * @param offset 偏移量
   * @returns 评论列表
   */
  async getComments(noteId: string, limit = 100, offset = 0): Promise<DbXhsComment[]> {
    try {
      const comments = await this.prisma.xhsNoteComment.findMany({
        where: { noteId },
        orderBy: { createTime: 'desc' },
        take: limit,
        skip: offset,
      })

      console.log(`[Database] Found ${comments.length} comments for note ${noteId}`)

      return comments as DbXhsComment[]
    } catch (error) {
      console.error('[Database] Failed to get comments:', error)
      throw error
    }
  }

  /**
   * 获取数据统计
   * @returns 统计信息
   */
  async getStats(): Promise<{
    totalNotes: number
    totalComments: number
    notesByKeyword: Record<string, number>
  }> {
    try {
      // 统计笔记总数
      const totalNotes = await this.prisma.xhsNote.count()

      // 统计评论总数
      const totalComments = await this.prisma.xhsNoteComment.count()

      // 按关键词统计笔记数
      const notesByKeywordData = await this.prisma.xhsNote.groupBy({
        by: ['sourceKeyword'],
        _count: true,
      })

      const notesByKeyword: Record<string, number> = {}
      notesByKeywordData.forEach((item) => {
        if (item.sourceKeyword) {
          notesByKeyword[item.sourceKeyword] = item._count
        }
      })

      return {
        totalNotes,
        totalComments,
        notesByKeyword,
      }
    } catch (error) {
      console.error('[Database] Failed to get stats:', error)
      throw error
    }
  }

  /**
   * 导出数据为 JSON
   * @param noteIds 要导出的笔记 ID 列表（如果为空则导出全部）
   * @returns JSON 文件路径
   */
  async exportToJSON(noteIds?: string[]): Promise<string> {
    try {
      // 查询笔记
      const where = noteIds ? { noteId: { in: noteIds } } : {}
      const notes = await this.prisma.xhsNote.findMany({
        where,
        include: {
          comments: true,
        },
      })

      // 生成文件路径
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      const filename = `xhs_export_${timestamp}.json`
      const filepath = join(app.getPath('downloads'), filename)

      // 写入文件
      const data = {
        export_time: new Date().toISOString(),
        total_notes: notes.length,
        notes: notes.map((note) => ({
          ...note,
          imageList: note.imageList ? JSON.parse(note.imageList) : null,
          tagList: note.tagList ? JSON.parse(note.tagList) : null,
          comments: note.comments.map((comment) => ({
            ...comment,
            pictures: comment.pictures ? JSON.parse(comment.pictures) : null,
          })),
        })),
      }

      writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf-8')

      console.log(`[Database] Exported ${notes.length} notes to ${filepath}`)

      return filepath
    } catch (error) {
      console.error('[Database] Failed to export to JSON:', error)
      throw error
    }
  }

  /**
   * 导出数据为 CSV
   * @param noteIds 要导出的笔记 ID 列表（如果为空则导出全部）
   * @returns CSV 文件路径
   */
  async exportToCSV(noteIds?: string[]): Promise<string> {
    try {
      // 查询笔记
      const where = noteIds ? { noteId: { in: noteIds } } : {}
      const notes = await this.prisma.xhsNote.findMany({
        where,
        include: {
          user: {
            select: {
              nickname: true
            }
          }
        }
      })

      // 生成文件路径
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      const filename = `xhs_export_${timestamp}.csv`
      const filepath = join(app.getPath('downloads'), filename)

      // 生成 CSV 内容
      const headers = [
        'noteId',
        'userId',
        'nickname',
        'title',
        'desc',
        'type',
        'videoUrl',
        'likedCount',
        'collectedCount',
        'commentCount',
        'shareCount',
        'ipLocation',
        'noteUrl',
        'sourceKeyword',
        'createTime',
      ]

      const rows = notes.map((note) => [
        note.noteId,
        note.userId,
        note.user?.nickname || '',
        note.title || '',
        (note.desc || '').replace(/\n/g, ' '),
        note.type || '',
        note.videoUrl || '',
        note.likedCount || '0',
        note.collectedCount || '0',
        note.commentCount || '0',
        note.shareCount || '0',
        note.ipLocation || '',
        note.noteUrl || '',
        note.sourceKeyword || '',
        note.createdAt ? note.createdAt.toISOString() : '',
      ])

      // 转义 CSV 字段
      const escapeCsvField = (field: string): string => {
        if (field.includes(',') || field.includes('"') || field.includes('\n')) {
          return `"${field.replace(/"/g, '""')}"`
        }
        return field
      }

      const csvContent =
        headers.join(',') +
        '\n' +
        rows.map((row) => row.map(escapeCsvField).join(',')).join('\n')

      writeFileSync(filepath, '\ufeff' + csvContent, 'utf-8') // 添加 BOM 以支持 Excel

      console.log(`[Database] Exported ${notes.length} notes to ${filepath}`)

      return filepath
    } catch (error) {
      console.error('[Database] Failed to export to CSV:', error)
      throw error
    }
  }

  /**
   * 删除指定的笔记
   */
  async deleteNotes(noteIds: string[]): Promise<number> {
    try {
      // 先删除这些笔记的评论
      const deletedComments = await this.prisma.xhsNoteComment.deleteMany({
        where: {
          noteId: {
            in: noteIds,
          },
        },
      })
      console.log(`[Database] Deleted ${deletedComments.count} comments`)

      // 再删除笔记
      const deletedNotes = await this.prisma.xhsNote.deleteMany({
        where: {
          noteId: {
            in: noteIds,
          },
        },
      })
      console.log(`[Database] Deleted ${deletedNotes.count} notes`)

      return deletedNotes.count
    } catch (error) {
      console.error('[Database] Failed to delete notes:', error)
      throw error
    }
  }

  /**
   * 清空所有数据
   */
  async clearAllData(): Promise<void> {
    try {
      // 先删除评论（由于外键约束）
      await this.prisma.xhsNoteComment.deleteMany()
      console.log('[Database] All comments deleted')

      // 再删除笔记
      await this.prisma.xhsNote.deleteMany()
      console.log('[Database] All notes deleted')
    } catch (error) {
      console.error('[Database] Failed to clear data:', error)
      throw error
    }
  }

  /**
   * 删除指定关键词的数据
   * @param keyword 关键词
   */
  async deleteByKeyword(keyword: string): Promise<void> {
    try {
      // 先删除相关笔记的评论
      const notes = await this.prisma.xhsNote.findMany({
        where: { sourceKeyword: keyword },
        select: { noteId: true },
      })

      const noteIds = notes.map((n) => n.noteId)

      await this.prisma.xhsNoteComment.deleteMany({
        where: { noteId: { in: noteIds } },
      })

      // 再删除笔记
      await this.prisma.xhsNote.deleteMany({
        where: { sourceKeyword: keyword },
      })

      console.log(`[Database] Deleted all data for keyword: ${keyword}`)
    } catch (error) {
      console.error('[Database] Failed to delete by keyword:', error)
      throw error
    }
  }

  /**
   * 搜索笔记（全文搜索）
   * @param query 搜索关键词
   * @param limit 限制数量
   * @returns 笔记列表
   */
  async searchNotes(query: string, limit = 50): Promise<DbXhsNote[]> {
    try {
      const notes = await this.prisma.xhsNote.findMany({
        where: {
          OR: [
            { title: { contains: query } },
            { desc: { contains: query } },
            { user: { nickname: { contains: query } } },
            { sourceKeyword: { contains: query } },
          ],
        },
        orderBy: { lastModifyTs: 'desc' },
        take: limit,
      })

      console.log(`[Database] Search found ${notes.length} notes for query: ${query}`)

      return notes as DbXhsNote[]
    } catch (error) {
      console.error('[Database] Failed to search notes:', error)
      throw error
    }
  }

  /**
   * 获取所有用户（带分页）
   */
  async getAllUsers(limit = 100, offset = 0, sortBy = 'noteCount', sortOrder: 'asc' | 'desc' = 'desc'): Promise<any[]> {
    try {
      const orderByField = sortBy === 'noteCount' ? 'noteCount' : sortBy === 'createdAt' ? 'createdAt' : 'noteCount'

      const users = await this.prisma.xhsUser.findMany({
        include: {
          notes: {
            select: {
              noteId: true,
              likedCount: true,
              commentCount: true,
            },
          },
        },
        orderBy: { [orderByField]: sortOrder },
        take: limit,
        skip: offset,
      })

      // 计算每个用户的总点赞数和评论数
      const usersWithStats = users.map(user => {
        const totalLikes = user.notes.reduce((sum, note) => sum + parseInt(note.likedCount || '0'), 0)
        const totalComments = user.notes.reduce((sum, note) => sum + parseInt(note.commentCount || '0'), 0)

        return {
          ...user,
          noteCount: user.notes.length,
          totalLikes,
          totalComments,
        }
      })

      return usersWithStats
    } catch (error) {
      console.error('[Database] Failed to get all users:', error)
      throw error
    }
  }

  /**
   * 获取用户总数
   */
  async getUsersCount(): Promise<number> {
    try {
      return await this.prisma.xhsUser.count()
    } catch (error) {
      console.error('[Database] Failed to get users count:', error)
      throw error
    }
  }

  /**
   * 获取用户详情（包含笔记）
   */
  async getUserDetailWithNotes(userId: string): Promise<any> {
    try {
      const user = await this.prisma.xhsUser.findUnique({
        where: { userId },
        include: {
          notes: {
            orderBy: { createdAt: 'desc' },
            take: 50,
          },
        },
      })

      if (!user) return null

      // 计算统计数据
      const totalLikes = user.notes.reduce((sum, note) => sum + parseInt(note.likedCount || '0'), 0)
      const totalComments = user.notes.reduce((sum, note) => sum + parseInt(note.commentCount || '0'), 0)

      return {
        ...user,
        noteCount: user.notes.length,
        totalLikes,
        totalComments,
      }
    } catch (error) {
      console.error('[Database] Failed to get user detail:', error)
      throw error
    }
  }

  /**
   * 获取所有评论（带分页和筛选）
   */
  async getAllComments(
    noteId?: string,
    limit = 100,
    offset = 0,
    sortBy = 'createTime',
    sortOrder: 'asc' | 'desc' = 'desc'
  ): Promise<any[]> {
    try {
      const where = noteId ? { noteId } : {}
      const orderByField = sortBy === 'likeCount' ? 'likeCount' : 'createTime'

      const comments = await this.prisma.xhsNoteComment.findMany({
        where,
        include: {
          note: {
            select: {
              title: true,
              noteId: true,
            },
          },
        },
        orderBy: { [orderByField]: sortOrder },
        take: limit,
        skip: offset,
      })

      return comments
    } catch (error) {
      console.error('[Database] Failed to get all comments:', error)
      throw error
    }
  }

  /**
   * 获取评论总数
   */
  async getCommentsCount(noteId?: string): Promise<number> {
    try {
      const where = noteId ? { noteId } : {}
      return await this.prisma.xhsNoteComment.count({ where })
    } catch (error) {
      console.error('[Database] Failed to get comments count:', error)
      throw error
    }
  }

  /**
   * 获取分析数据
   */
  async getAnalyticsData(): Promise<{
    totalNotes: number
    totalUsers: number
    totalComments: number
    totalLikes: number
    notesByType: { type: string; count: number }[]
    topNotes: any[]
    topUsers: any[]
    recentTrend: { date: string; count: number }[]
  }> {
    try {
      const [totalNotes, totalUsers, totalComments] = await Promise.all([
        this.prisma.xhsNote.count(),
        this.prisma.xhsUser.count(),
        this.prisma.xhsNoteComment.count(),
      ])

      // 获取所有笔记的点赞数
      const allNotes = await this.prisma.xhsNote.findMany({
        select: {
          likedCount: true,
          type: true,
          createdAt: true,
          title: true,
          noteId: true,
          user: {
            select: {
              nickname: true
            }
          }
        },
      })

      const totalLikes = allNotes.reduce((sum, note) => sum + parseInt(note.likedCount || '0'), 0)

      // 按类型统计
      const notesByType = allNotes.reduce((acc, note) => {
        const type = note.type || 'normal'
        const existing = acc.find(item => item.type === type)
        if (existing) {
          existing.count++
        } else {
          acc.push({ type, count: 1 })
        }
        return acc
      }, [] as { type: string; count: number }[])

      // 热门笔记 TOP 5
      const topNotes = allNotes
        .sort((a, b) => parseInt(b.likedCount || '0') - parseInt(a.likedCount || '0'))
        .slice(0, 5)
        .map(note => ({
          noteId: note.noteId,
          title: note.title,
          nickname: note.user?.nickname,
          likedCount: note.likedCount,
        }))

      // 活跃用户 TOP 5
      const users = await this.prisma.xhsUser.findMany({
        include: {
          notes: {
            select: { likedCount: true },
          },
        },
      })

      const topUsers = users
        .map(user => ({
          userId: user.userId,
          nickname: user.nickname,
          avatar: user.avatar,
          noteCount: user.notes.length,
          totalLikes: user.notes.reduce((sum, note) => sum + parseInt(note.likedCount || '0'), 0),
        }))
        .sort((a, b) => b.totalLikes - a.totalLikes)
        .slice(0, 5)

      // 近7天趋势
      const sevenDaysAgo = new Date()
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

      const recentNotes = await this.prisma.xhsNote.findMany({
        where: {
          createdAt: {
            gte: sevenDaysAgo,
          },
        },
        select: { createdAt: true },
      })

      const recentTrend = Array.from({ length: 7 }, (_, i) => {
        const date = new Date()
        date.setDate(date.getDate() - (6 - i))
        const dateStr = date.toISOString().split('T')[0]
        const count = recentNotes.filter(note => {
          const noteDate = new Date(note.createdAt).toISOString().split('T')[0]
          return noteDate === dateStr
        }).length
        return { date: dateStr, count }
      })

      return {
        totalNotes,
        totalUsers,
        totalComments,
        totalLikes,
        notesByType,
        topNotes,
        topUsers,
        recentTrend,
      }
    } catch (error) {
      console.error('[Database] Failed to get analytics data:', error)
      throw error
    }
  }

  /**
   * 获取标签统计数据（用于词云图）
   */
  async getTagStatistics(): Promise<{ text: string; value: number }[]> {
    try {
      // 获取所有笔记的标签
      const notes = await this.prisma.xhsNote.findMany({
        select: {
          tagList: true,
        },
        where: {
          tagList: {
            not: null,
          },
        },
      })

      // 统计标签出现次数
      const tagCountMap = new Map<string, number>()

      notes.forEach((note) => {
        if (!note.tagList) return

        try {
          const tags = JSON.parse(note.tagList)
          if (Array.isArray(tags)) {
            tags.forEach((tag: any) => {
              const tagName = typeof tag === 'string' ? tag : tag.name || tag.tag
              if (tagName) {
                tagCountMap.set(tagName, (tagCountMap.get(tagName) || 0) + 1)
              }
            })
          }
        } catch (error) {
          console.error('[Database] Failed to parse tag list:', error)
        }
      })

      // 转换为词云图需要的格式，按频率排序，取前100个
      const tagStats = Array.from(tagCountMap.entries())
        .map(([text, value]) => ({ text, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 100)

      return tagStats
    } catch (error) {
      console.error('[Database] Failed to get tag statistics:', error)
      throw error
    }
  }
}

// 导出单例实例
export const database = new Database()

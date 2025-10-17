/**
 * 评论管理页面
 */

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { MessageSquare, ChevronLeft, ChevronRight, Users } from 'lucide-react'
import { useComments, type Comment } from '../../hooks/useComments'

export function CommentsPage() {
  const { comments, isLoading, fetchComments, fetchCommentsCount } = useComments()

  const [totalCount, setTotalCount] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize] = useState(50)
  const [sortBy, setSortBy] = useState('createTime')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')

  // 加载评论列表
  useEffect(() => {
    loadComments()
  }, [currentPage, sortBy, sortOrder])

  // 加载评论总数
  useEffect(() => {
    loadTotalCount()
  }, [])

  const loadComments = async () => {
    const offset = (currentPage - 1) * pageSize
    await fetchComments(undefined, pageSize, offset, sortBy, sortOrder)
  }

  const loadTotalCount = async () => {
    const count = await fetchCommentsCount()
    setTotalCount(count)
  }

  const totalPages = Math.ceil(totalCount / pageSize)

  // 格式化数字
  const formatNumber = (num: number | string | null) => {
    if (num === null || num === undefined) return '0'
    const n = typeof num === 'string' ? parseInt(num) : num
    if (n >= 10000) {
      return (n / 10000).toFixed(1) + 'w'
    }
    return n.toLocaleString()
  }

  // 格式化时间
  const formatTime = (time: bigint | null) => {
    if (!time) return '-'
    try {
      const timestamp = Number(time)
      const date = new Date(timestamp)
      return date.toLocaleString('zh-CN')
    } catch {
      return '-'
    }
  }

  return (
    <div className="h-full p-8 space-y-6 overflow-y-auto">
      {/* 页面标题 */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight">评论管理</h2>
        <p className="text-muted-foreground">查看和管理已收集的评论数据</p>
      </div>

      {/* 统计卡片 */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">总评论数</CardTitle>
          <MessageSquare className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{formatNumber(totalCount)}</div>
          <p className="text-xs text-muted-foreground mt-1">已收集的评论总数</p>
        </CardContent>
      </Card>

      {/* 评论列表 */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>评论列表</CardTitle>
              <CardDescription>所有已收集的评论信息</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="排序方式" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="createTime">按时间</SelectItem>
                  <SelectItem value="likeCount">按点赞数</SelectItem>
                  <SelectItem value="subCommentCount">按回复数</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={sortOrder}
                onValueChange={(value) => setSortOrder(value as 'asc' | 'desc')}
              >
                <SelectTrigger className="w-[100px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="desc">降序</SelectItem>
                  <SelectItem value="asc">升序</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading && comments.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">加载中...</div>
          ) : comments.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">暂无评论数据</div>
          ) : (
            <>
              <div className="space-y-4">
                {comments.map((comment, index) => (
                  <div
                    key={comment.commentId}
                    className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
                  >
                    {/* 评论头部 */}
                    <div className="flex items-start gap-3 mb-3">
                      {comment.avatar ? (
                        <img
                          src={comment.avatar}
                          alt={comment.nickname || ''}
                          className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                          <Users className="w-5 h-5 text-muted-foreground" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{comment.nickname || '未知用户'}</span>
                          {comment.ipLocation && (
                            <span className="text-xs text-muted-foreground">
                              {comment.ipLocation}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {formatTime(comment.createTime)}
                        </div>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        #{(currentPage - 1) * pageSize + index + 1}
                      </div>
                    </div>

                    {/* 评论内容 */}
                    <div className="pl-13">
                      <p className="text-sm whitespace-pre-wrap break-words">
                        {comment.content || '(无内容)'}
                      </p>

                      {/* 评论图片 */}
                      {comment.pictures && (
                        <div className="flex gap-2 mt-2">
                          {JSON.parse(comment.pictures).map((pic: string, idx: number) => (
                            <img
                              key={idx}
                              src={pic}
                              alt="评论图片"
                              className="w-20 h-20 rounded object-cover"
                            />
                          ))}
                        </div>
                      )}

                      {/* 所属笔记 */}
                      {comment.note && (
                        <div className="mt-3 p-2 bg-muted/50 rounded text-xs">
                          <span className="text-muted-foreground">评论于笔记: </span>
                          <span className="font-medium">
                            {comment.note.title || '无标题'}
                          </span>
                        </div>
                      )}

                      {/* 评论统计 */}
                      <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                        <span>点赞: {formatNumber(comment.likeCount)}</span>
                        <span>回复: {formatNumber(comment.subCommentCount)}</span>
                        {comment.parentCommentId && (
                          <span className="text-primary">这是回复评论</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* 分页 */}
              <div className="flex items-center justify-between mt-6">
                <div className="text-sm text-muted-foreground">
                  共 {totalCount} 条评论，第 {currentPage} / {totalPages} 页
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1 || isLoading}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    上一页
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages || isLoading}
                  >
                    下一页
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

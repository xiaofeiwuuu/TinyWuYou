/**
 * 用户管理页面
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Users as UsersIcon, ChevronLeft, ChevronRight, Eye } from 'lucide-react'
import { useUsers, type User } from '../../hooks/useUsers'
import { useNotes } from '../../hooks/useNotes'
import { NoteDetailDialog } from '../../components/NoteDetailDialog'
import { format } from 'date-fns'

export function UsersPage() {
  const { users, selectedUser, isLoading, fetchUsers, fetchUsersCount, fetchUserDetail } =
    useUsers()
  const { selectedNote, comments, fetchNoteById, fetchComments } = useNotes()

  const [totalCount, setTotalCount] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize] = useState(20)
  const [sortBy, setSortBy] = useState('noteCount')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const [detailDialogOpen, setDetailDialogOpen] = useState(false)
  const [noteDetailDialogOpen, setNoteDetailDialogOpen] = useState(false)

  // 加载用户列表
  useEffect(() => {
    loadUsers()
  }, [currentPage, sortBy, sortOrder])

  // 加载用户总数
  useEffect(() => {
    loadTotalCount()
  }, [])

  const loadUsers = async () => {
    const offset = (currentPage - 1) * pageSize
    await fetchUsers(pageSize, offset, sortBy, sortOrder)
  }

  const loadTotalCount = async () => {
    const count = await fetchUsersCount()
    setTotalCount(count)
  }

  const handleViewDetail = async (userId: string) => {
    await fetchUserDetail(userId)
    setDetailDialogOpen(true)
  }

  const handleViewNoteDetail = async (noteId: string) => {
    await fetchNoteById(noteId)
    await fetchComments(noteId)
    setNoteDetailDialogOpen(true)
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

  return (
    <div className="h-full p-8 space-y-6 overflow-y-auto">
      {/* 页面标题 */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight">用户管理</h2>
        <p className="text-muted-foreground">查看和管理已收录的用户数据</p>
      </div>

      {/* 统计卡片 */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">总用户数</CardTitle>
          <UsersIcon className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{formatNumber(totalCount)}</div>
          <p className="text-xs text-muted-foreground mt-1">已收录的用户总数</p>
        </CardContent>
      </Card>

      {/* 用户列表 */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>用户列表</CardTitle>
              <CardDescription>所有已收录的用户信息</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="排序方式" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="noteCount">按笔记数</SelectItem>
                  <SelectItem value="totalLikes">按总点赞</SelectItem>
                  <SelectItem value="totalComments">按总评论</SelectItem>
                  <SelectItem value="fansCount">按粉丝数</SelectItem>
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
          {isLoading && users.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">加载中...</div>
          ) : users.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">暂无用户数据</div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[60px]">序号</TableHead>
                    <TableHead className="w-[80px]">头像</TableHead>
                    <TableHead>昵称</TableHead>
                    <TableHead>地区</TableHead>
                    <TableHead className="text-right">笔记数</TableHead>
                    <TableHead className="text-right">总点赞</TableHead>
                    <TableHead className="text-right">总评论</TableHead>
                    <TableHead className="text-right">粉丝数</TableHead>
                    <TableHead className="text-center w-[100px]">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user, index) => (
                    <TableRow key={user.userId}>
                      <TableCell>{(currentPage - 1) * pageSize + index + 1}</TableCell>
                      <TableCell>
                        {user.avatar ? (
                          <img
                            src={user.avatar}
                            alt={user.nickname || ''}
                            className="w-10 h-10 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                            <UsersIcon className="w-5 h-5 text-muted-foreground" />
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">
                        {user.nickname || '未知用户'}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {user.ipLocation || '-'}
                      </TableCell>
                      <TableCell className="text-right">{user.noteCount}</TableCell>
                      <TableCell className="text-right">
                        {formatNumber(user.totalLikes)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatNumber(user.totalComments)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatNumber(user.fansCount)}
                      </TableCell>
                      <TableCell className="text-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleViewDetail(user.userId)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* 分页 */}
              <div className="flex items-center justify-between mt-4">
                <div className="text-sm text-muted-foreground">
                  共 {totalCount} 个用户，第 {currentPage} / {totalPages} 页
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

      {/* 用户详情对话框 */}
      <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto bg-white dark:bg-gray-900">
          <DialogHeader>
            <DialogTitle>用户详情</DialogTitle>
            <DialogDescription>查看用户的详细信息和笔记列表</DialogDescription>
          </DialogHeader>

          {selectedUser && (
            <div className="space-y-6">
              {/* 用户基本信息 */}
              <div className="flex items-start gap-4 p-4 bg-muted/50 rounded-lg">
                {selectedUser.avatar ? (
                  <img
                    src={selectedUser.avatar}
                    alt={selectedUser.nickname || ''}
                    className="w-20 h-20 rounded-full object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                    <UsersIcon className="w-10 h-10 text-muted-foreground" />
                  </div>
                )}
                <div className="flex-1 space-y-2">
                  <h3 className="text-xl font-bold">{selectedUser.nickname || '未知用户'}</h3>
                  {selectedUser.desc && (
                    <p className="text-sm text-muted-foreground">{selectedUser.desc}</p>
                  )}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                    <div>
                      <div className="text-xs text-muted-foreground">笔记数</div>
                      <div className="text-lg font-semibold">{selectedUser.noteCount}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">总点赞</div>
                      <div className="text-lg font-semibold">
                        {formatNumber(selectedUser.totalLikes)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">总评论</div>
                      <div className="text-lg font-semibold">
                        {formatNumber(selectedUser.totalComments)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">粉丝数</div>
                      <div className="text-lg font-semibold">
                        {formatNumber(selectedUser.fansCount)}
                      </div>
                    </div>
                  </div>
                  {selectedUser.ipLocation && (
                    <div className="text-sm text-muted-foreground">
                      地区: {selectedUser.ipLocation}
                    </div>
                  )}
                </div>
              </div>

              {/* 用户笔记列表 */}
              <div>
                <h4 className="font-semibold mb-3">该用户的笔记 ({selectedUser.notes?.length || 0})</h4>
                {selectedUser.notes && selectedUser.notes.length > 0 ? (
                  <div className="space-y-2">
                    {selectedUser.notes.map((note: any) => {
                      // 解析图片列表获取封面
                      let coverUrl = ''
                      if (note.imageList) {
                        try {
                          const images = JSON.parse(note.imageList)
                          if (images && images.length > 0) {
                            coverUrl = images[0].url || images[0]
                          }
                        } catch (e) {
                          console.error('解析图片失败:', e)
                        }
                      }

                      return (
                        <div
                          key={note.noteId}
                          className="flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                          onClick={() => handleViewNoteDetail(note.noteId)}
                        >
                          {coverUrl ? (
                            <img
                              src={coverUrl}
                              alt={note.title || ''}
                              className="w-16 h-16 rounded object-cover flex-shrink-0"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded bg-muted flex items-center justify-center flex-shrink-0">
                              <span className="text-xs text-muted-foreground">无图</span>
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="font-medium line-clamp-1">
                              {note.title || '无标题'}
                            </div>
                            <div className="text-sm text-muted-foreground line-clamp-2 mt-1">
                              {note.desc || '无描述'}
                            </div>
                            <div className="flex items-center gap-4 text-xs text-muted-foreground mt-2">
                              <span>
                                {note.type === 'video' ? '视频' : '图文'}
                              </span>
                              <span>点赞: {formatNumber(note.likedCount)}</span>
                              <span>收藏: {formatNumber(note.collectedCount)}</span>
                              <span>评论: {formatNumber(note.commentCount)}</span>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">该用户暂无笔记</div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 笔记详情对话框 */}
      <NoteDetailDialog
        note={selectedNote}
        comments={comments}
        open={noteDetailDialogOpen}
        onOpenChange={setNoteDetailDialogOpen}
        authorInfo={
          selectedUser
            ? {
                nickname: selectedUser.nickname,
                avatar: selectedUser.avatar,
              }
            : undefined
        }
      />
    </div>
  )
}

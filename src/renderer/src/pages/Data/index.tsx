/**
 * 数据管理页面
 */

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Database, Download, Trash2, Search, Eye, ChevronLeft, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown, Filter, X, ImageDown } from 'lucide-react'
import { useNotes } from '../../hooks/useNotes'
import { NoteDetailDialog } from '../../components/NoteDetailDialog'
import { toast } from 'sonner'
import { format } from 'date-fns'
import type { DbXhsNote } from '../../../../shared/types'

export function DataPage() {
  const { notes, selectedNote, comments, isLoading, fetchNotes, fetchNotesCount, fetchNoteById, fetchComments, exportData, deleteNotes, clearData } = useNotes()
  const [searchKeyword, setSearchKeyword] = useState('')
  const [showDetailDialog, setShowDetailDialog] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)

  // 分页状态
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(() => {
    // 从 localStorage 读取保存的页面大小，默认 20
    const saved = localStorage.getItem('dataPageSize')
    return saved ? parseInt(saved, 10) : 20
  })
  const [totalCount, setTotalCount] = useState(0)

  // 多选状态
  const [selectedNoteIds, setSelectedNoteIds] = useState<Set<string>>(new Set())

  // 排序状态
  const [sortBy, setSortBy] = useState(() => {
    const saved = localStorage.getItem('dataSortBy')
    return saved || undefined
  })
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(() => {
    const saved = localStorage.getItem('dataSortOrder')
    return (saved as 'asc' | 'desc') || 'desc'
  })

  // 高级筛选状态
  const [showAdvancedFilter, setShowAdvancedFilter] = useState(false)
  const [filterType, setFilterType] = useState<string>('all')
  const [filterMinLikes, setFilterMinLikes] = useState<string>('')
  const [filterMaxLikes, setFilterMaxLikes] = useState<string>('')
  const [filterUserId, setFilterUserId] = useState<string>('')
  const [filterUserNickname, setFilterUserNickname] = useState<string>('')

  // 用户详情对话框
  const [showUserDialog, setShowUserDialog] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)

  // 加载数据
  const loadData = async (page: number, keyword?: string, size?: number, sort?: string, order?: 'asc' | 'desc') => {
    const actualPageSize = size || pageSize
    const actualSortBy = sort !== undefined ? sort : sortBy
    const actualSortOrder = order || sortOrder
    const offset = (page - 1) * actualPageSize
    await fetchNotes(keyword, actualPageSize, offset, actualSortBy, actualSortOrder)
    const count = await fetchNotesCount(keyword)
    setTotalCount(count)
  }

  useEffect(() => {
    loadData(currentPage, searchKeyword || undefined, pageSize, sortBy, sortOrder)
  }, [currentPage, pageSize, sortBy, sortOrder])

  const handleSearch = () => {
    setCurrentPage(1)
    setSelectedNoteIds(new Set())
    loadData(1, searchKeyword || undefined)
  }

  // 分页处理
  const totalPages = Math.ceil(totalCount / pageSize)

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1)
    }
  }

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1)
    }
  }

  // 页面大小变化处理
  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize)
    setCurrentPage(1)
    setSelectedNoteIds(new Set())
    localStorage.setItem('dataPageSize', newSize.toString())
    loadData(1, searchKeyword || undefined, newSize)
  }

  // 排序处理
  const handleSort = (field: string) => {
    let newSortOrder: 'asc' | 'desc' = 'desc'

    if (sortBy === field) {
      // 如果点击同一列，切换排序方向
      newSortOrder = sortOrder === 'desc' ? 'asc' : 'desc'
    }

    setSortBy(field)
    setSortOrder(newSortOrder)
    localStorage.setItem('dataSortBy', field)
    localStorage.setItem('dataSortOrder', newSortOrder)
    setCurrentPage(1)
    loadData(1, searchKeyword || undefined, pageSize, field, newSortOrder)
  }

  // 多选处理
  const handleToggleSelect = (noteId: string) => {
    const newSelected = new Set(selectedNoteIds)
    if (newSelected.has(noteId)) {
      newSelected.delete(noteId)
    } else {
      newSelected.add(noteId)
    }
    setSelectedNoteIds(newSelected)
  }

  const handleToggleSelectAll = () => {
    if (selectedNoteIds.size === notes.length && notes.length > 0) {
      setSelectedNoteIds(new Set())
    } else {
      setSelectedNoteIds(new Set(notes.map(note => note.noteId)))
    }
  }

  const isAllSelected = notes.length > 0 && selectedNoteIds.size === notes.length

  const handleViewDetail = async (note: DbXhsNote) => {
    await fetchNoteById(note.noteId)
    await fetchComments(note.noteId)
    setShowDetailDialog(true)
  }

  const handleExport = async (format: 'csv' | 'json') => {
    const filepath = await exportData(format)
    if (filepath) {
      toast.success(`数据已导出到: ${filepath}`)
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedNoteIds.size === 0) {
      toast.error('请先选择要删除的笔记')
      return
    }

    if (!confirm(`确定要删除选中的 ${selectedNoteIds.size} 篇笔记吗？此操作不可恢复！`)) {
      return
    }

    try {
      const deletedCount = await deleteNotes(Array.from(selectedNoteIds))
      if (deletedCount > 0) {
        toast.success(`成功删除 ${deletedCount} 篇笔记`)
        setSelectedNoteIds(new Set())
        // 重新加载当前页数据
        await loadData(currentPage, searchKeyword || undefined)
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '删除失败')
    }
  }

  const handleClearData = async () => {
    if (confirm('确定要清空所有数据吗？此操作不可恢复！')) {
      const success = await clearData()
      if (success) {
        toast.success('数据已清空')
      }
    }
  }

  const handleDownloadImages = async () => {
    if (!selectedNote || !selectedNote.imageList) {
      toast.error('没有可下载的图片')
      return
    }

    try {
      const images = JSON.parse(selectedNote.imageList)

      if (!images || images.length === 0) {
        toast.error('没有可下载的图片')
        return
      }

      const imageData = images.map((img: any, index: number) => ({
        url: img.url,
        index
      }))

      const result = await window.electron.ipcRenderer.invoke(
        'download:images',
        imageData,
        selectedNote.title || '未命名笔记'
      )

      if (result.success) {
        toast.success(result.message || '图片下载成功')
      } else {
        if (result.error !== 'User canceled') {
          toast.error(result.error || '图片下载失败')
        }
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '图片下载失败')
    }
  }

  // 批量下载选中笔记的图片
  const handleBatchDownloadImages = async () => {
    if (selectedNoteIds.size === 0) {
      toast.error('请先选择要下载的笔记')
      return
    }

    const selectedNotes = notes.filter(note => selectedNoteIds.has(note.noteId))
    let totalImages = 0

    // 统计总图片数
    for (const note of selectedNotes) {
      if (note.imageList) {
        try {
          const images = JSON.parse(note.imageList)
          totalImages += images.length
        } catch (e) {
          console.error('解析图片列表失败:', e)
        }
      }
    }

    if (totalImages === 0) {
      toast.error('选中的笔记没有图片')
      return
    }

    if (!confirm(`将下载 ${selectedNoteIds.size} 篇笔记共 ${totalImages} 张图片，是否继续？`)) {
      return
    }

    try {
      setIsDownloading(true)

      // 先选择一次保存目录
      const dirResult = await window.electron.ipcRenderer.invoke('download:selectDirectory')

      if (!dirResult.success || !dirResult.data) {
        if (dirResult.error !== 'User canceled') {
          toast.error('选择保存目录失败')
        }
        return
      }

      const baseDir = dirResult.data as string
      let successCount = 0
      let failCount = 0

      // 使用选择的目录批量下载
      for (const note of selectedNotes) {
        if (!note.imageList) continue

        try {
          const images = JSON.parse(note.imageList)
          if (images.length === 0) continue

          const imageData = images.map((img: any, index: number) => ({
            url: img.url,
            index
          }))

          const result = await window.electron.ipcRenderer.invoke(
            'download:images',
            imageData,
            note.title || '未命名笔记',
            baseDir
          )

          if (result.success) {
            successCount++
          } else {
            failCount++
            console.error(`下载笔记 ${note.title} 失败:`, result.error)
          }
        } catch (error) {
          failCount++
          console.error(`下载笔记 ${note.title} 的图片失败:`, error)
        }
      }

      if (successCount > 0) {
        toast.success(`成功下载 ${successCount} 篇笔记的图片${failCount > 0 ? `, ${failCount} 篇失败` : ''}`)
      } else if (failCount > 0) {
        toast.error(`下载失败 ${failCount} 篇笔记`)
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '批量下载失败')
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <div className="h-full p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">数据管理</h2>
          <p className="text-muted-foreground">查看和管理已爬取的笔记数据</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="default"
            onClick={handleBatchDownloadImages}
            disabled={selectedNoteIds.size === 0 || isDownloading}
          >
            <ImageDown className="w-4 h-4 mr-2" />
            {isDownloading ? '下载中...' : `批量下载图片 (${selectedNoteIds.size})`}
          </Button>
          <Button variant="outline" onClick={() => handleExport('csv')} disabled={notes.length === 0}>
            <Download className="w-4 h-4 mr-2" />
            导出 CSV
          </Button>
          <Button
            variant="destructive"
            onClick={handleDeleteSelected}
            disabled={selectedNoteIds.size === 0 || isLoading}
          >
            <Trash2 className="w-4 h-4 mr-2" />
            删除选中 ({selectedNoteIds.size})
          </Button>
          <Button variant="destructive" onClick={handleClearData} disabled={notes.length === 0}>
            <Trash2 className="w-4 h-4 mr-2" />
            清空数据
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Database className="w-5 h-5" />
                笔记列表
              </CardTitle>
              <CardDescription>
                共 {totalCount} 条笔记，第 {currentPage}/{totalPages} 页
                {selectedNoteIds.size > 0 && ` · 已选 ${selectedNoteIds.size} 条`}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="搜索关键词..."
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="w-64"
              />
              <Button onClick={handleSearch} disabled={isLoading}>
                <Search className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[600px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={handleToggleSelectAll}
                      className="w-4 h-4 cursor-pointer"
                    />
                  </TableHead>
                  <TableHead className="w-[80px]">封面</TableHead>
                  <TableHead className="w-[80px]">类型</TableHead>
                  <TableHead>标题</TableHead>
                  <TableHead className="w-[100px]">
                    <button
                      onClick={() => handleSort('likedCount')}
                      className="flex items-center gap-1 hover:text-foreground transition-colors"
                    >
                      点赞
                      {sortBy === 'likedCount' ? (
                        sortOrder === 'desc' ? (
                          <ArrowDown className="w-4 h-4" />
                        ) : (
                          <ArrowUp className="w-4 h-4" />
                        )
                      ) : (
                        <ArrowUpDown className="w-4 h-4 opacity-50" />
                      )}
                    </button>
                  </TableHead>
                  <TableHead className="w-[100px]">评论</TableHead>
                  <TableHead className="w-[150px]">
                    <button
                      onClick={() => handleSort('createdAt')}
                      className="flex items-center gap-1 hover:text-foreground transition-colors"
                    >
                      时间
                      {sortBy === 'createdAt' ? (
                        sortOrder === 'desc' ? (
                          <ArrowDown className="w-4 h-4" />
                        ) : (
                          <ArrowUp className="w-4 h-4" />
                        )
                      ) : (
                        <ArrowUpDown className="w-4 h-4 opacity-50" />
                      )}
                    </button>
                  </TableHead>
                  <TableHead className="w-[100px]">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {notes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                      {isLoading ? '加载中...' : '暂无数据'}
                    </TableCell>
                  </TableRow>
                ) : (
                  notes.map((note) => {
                    // 解析图片列表获取第一张图片作为封面
                    let coverUrl = ''
                    if (note.imageList) {
                      try {
                        const images = JSON.parse(note.imageList)
                        if (images && images.length > 0) {
                          coverUrl = images[0].url
                        }
                      } catch (e) {
                        console.error('解析图片失败:', e)
                      }
                    }

                    return (
                      <TableRow key={note.noteId} className={selectedNoteIds.has(note.noteId) ? 'bg-muted/50' : ''}>
                        <TableCell>
                          <input
                            type="checkbox"
                            checked={selectedNoteIds.has(note.noteId)}
                            onChange={() => handleToggleSelect(note.noteId)}
                            className="w-4 h-4 cursor-pointer"
                          />
                        </TableCell>
                        <TableCell>
                          {coverUrl ? (
                            <div className="w-12 h-12 rounded overflow-hidden border">
                              <img
                                src={coverUrl}
                                alt="封面"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : (
                            <div className="w-12 h-12 rounded bg-muted flex items-center justify-center text-xs text-muted-foreground">
                              无图
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={note.type === 'video' ? 'default' : 'secondary'}>
                            {note.type === 'video' ? '视频' : '图文'}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium max-w-[300px] truncate">
                          {note.title || '无标题'}
                        </TableCell>
                        <TableCell>{note.likedCount || 0}</TableCell>
                        <TableCell>{note.commentCount || 0}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {note.createdAt ? format(new Date(note.createdAt), 'yyyy-MM-dd HH:mm') : '-'}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" onClick={() => handleViewDetail(note)}>
                            <Eye className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </ScrollArea>

          {/* 分页 */}
          {totalCount > 0 && (
            <div className="flex items-center justify-between px-4 py-4 border-t">
              <div className="flex items-center gap-4">
                <div className="text-sm text-muted-foreground">
                  显示第 {(currentPage - 1) * pageSize + 1} 到 {Math.min(currentPage * pageSize, totalCount)} 条，共 {totalCount} 条
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">每页显示</span>
                  <Select
                    value={pageSize.toString()}
                    onValueChange={(value) => handlePageSizeChange(parseInt(value, 10))}
                  >
                    <SelectTrigger className="w-[80px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="20">20</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                      <SelectItem value="200">200</SelectItem>
                    </SelectContent>
                  </Select>
                  <span className="text-sm text-muted-foreground">条</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePrevPage}
                  disabled={currentPage === 1 || isLoading}
                >
                  <ChevronLeft className="w-4 h-4" />
                  上一页
                </Button>
                <div className="text-sm">
                  第 {currentPage} / {totalPages} 页
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleNextPage}
                  disabled={currentPage === totalPages || isLoading}
                >
                  下一页
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 笔记详情对话框 */}
      <NoteDetailDialog
        note={selectedNote}
        comments={comments}
        open={showDetailDialog}
        onOpenChange={setShowDetailDialog}
        onDownloadImages={handleDownloadImages}
      />
    </div>
  )
}

/**
 * 笔记详情对话框组件
 * 在笔记管理和用户管理页面中复用
 */

import { useState } from 'react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Heart,
  Bookmark,
  MessageCircle,
  Share2,
  Tag,
  Copy,
  Check,
  ImageDown,
  Calendar,
  Users as UsersIcon,
} from 'lucide-react'
import { format } from 'date-fns'
import { toast } from 'sonner'

interface Note {
  noteId: string
  title?: string | null
  desc?: string | null
  type?: string | null
  imageList?: string | null
  videoUrl?: string | null
  tagList?: string | null
  likedCount?: number | null
  collectedCount?: number | null
  commentCount?: number | null
  shareCount?: number | null
  createdAt?: string | null
}

interface Comment {
  commentId: string
  nickname?: string | null
  avatar?: string | null
  content?: string | null
  createTime?: string | null
  likeCount?: number | null
  ipLocation?: string | null
  subCommentCount?: number | null
}

interface NoteDetailDialogProps {
  note: Note | null
  comments: Comment[]
  open: boolean
  onOpenChange: (open: boolean) => void
  authorInfo?: {
    nickname?: string | null
    avatar?: string | null
  }
  onDownloadImages?: () => Promise<void>
}

export function NoteDetailDialog({
  note,
  comments,
  open,
  onOpenChange,
  authorInfo,
  onDownloadImages,
}: NoteDetailDialogProps) {
  const [tagsCopied, setTagsCopied] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)

  const handleCopyTags = () => {
    if (!note?.tagList) return
    try {
      const tags = JSON.parse(note.tagList)
      if (tags && tags.length > 0) {
        const tagsText = tags.map((tag: any) => `#${tag.name || tag}`).join(' ')
        navigator.clipboard.writeText(tagsText)
        setTagsCopied(true)
        toast.success('标签已复制到剪贴板')
        setTimeout(() => setTagsCopied(false), 2000)
      }
    } catch (e) {
      toast.error('复制失败')
    }
  }

  const handleDownload = async () => {
    if (!onDownloadImages) return
    setIsDownloading(true)
    try {
      await onDownloadImages()
    } finally {
      setIsDownloading(false)
    }
  }

  if (!note) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden bg-white dark:bg-gray-900 p-0">
        <div className="flex flex-col h-full max-h-[90vh]">
          {/* 顶部标题栏 */}
          <div className="px-6 py-4 border-b bg-muted/30">
            <div className="flex items-start justify-between gap-4 mb-4">
              <h2 className="text-xl font-bold line-clamp-2 flex-1">{note.title || '无标题'}</h2>
            </div>

            {/* 作者信息（如果提供） */}
            {authorInfo && (
              <div className="flex items-center gap-2 mb-4 text-sm text-muted-foreground">
                {authorInfo.avatar && (
                  <img
                    src={authorInfo.avatar}
                    alt={authorInfo.nickname || ''}
                    className="w-6 h-6 rounded-full"
                  />
                )}
                <span>作者: {authorInfo.nickname || '未知用户'}</span>
                <span className="mx-1">·</span>
                <Badge variant={note.type === 'video' ? 'default' : 'secondary'} className="text-xs">
                  {note.type === 'video' ? '视频' : '图文'}
                </Badge>
              </div>
            )}

            {/* 数据统计卡片 */}
            <div className="grid grid-cols-4 gap-3">
              <div className="flex items-center gap-2 px-3 py-2 bg-background rounded-lg border">
                <Heart className="w-4 h-4 text-red-500" />
                <div>
                  <div className="text-xs text-muted-foreground">点赞</div>
                  <div className="text-sm font-semibold">{note.likedCount || 0}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 bg-background rounded-lg border">
                <Bookmark className="w-4 h-4 text-yellow-500" />
                <div>
                  <div className="text-xs text-muted-foreground">收藏</div>
                  <div className="text-sm font-semibold">{note.collectedCount || 0}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 bg-background rounded-lg border">
                <MessageCircle className="w-4 h-4 text-blue-500" />
                <div>
                  <div className="text-xs text-muted-foreground">评论</div>
                  <div className="text-sm font-semibold">{note.commentCount || 0}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 bg-background rounded-lg border">
                <Share2 className="w-4 h-4 text-green-500" />
                <div>
                  <div className="text-xs text-muted-foreground">分享</div>
                  <div className="text-sm font-semibold">{note.shareCount || 0}</div>
                </div>
              </div>
            </div>
          </div>

          {/* 可滚动内容区域 */}
          <ScrollArea className="flex-1 px-6 py-4">
            <div className="space-y-6">
              {/* 笔记内容 */}
              <div className="bg-muted/50 rounded-lg p-4">
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <span className="w-1 h-4 bg-primary rounded"></span>
                  笔记内容
                </h3>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
                  {note.desc || '无描述'}
                </p>
              </div>

              {/* 标签 */}
              {note.tagList && (() => {
                try {
                  const tags = JSON.parse(note.tagList)
                  if (tags && tags.length > 0) {
                    return (
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="text-sm font-semibold flex items-center gap-2">
                            <Tag className="w-4 h-4" />
                            标签
                          </h3>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleCopyTags}
                            className="h-7 text-xs"
                          >
                            {tagsCopied ? (
                              <>
                                <Check className="w-3 h-3 mr-1" />
                                已复制
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3 mr-1" />
                                复制标签
                              </>
                            )}
                          </Button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {tags.map((tag: any, idx: number) => (
                            <Badge key={idx} variant="outline" className="text-xs">
                              #{tag.name || tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )
                  }
                } catch (e) {
                  console.error('解析标签失败:', e)
                }
                return null
              })()}

              {/* 图片展示 */}
              {note.imageList && (() => {
                try {
                  const images = JSON.parse(note.imageList)
                  if (images && images.length > 0) {
                    return (
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="text-sm font-semibold flex items-center gap-2">
                            <span className="w-1 h-4 bg-primary rounded"></span>
                            图片 ({images.length})
                          </h3>
                          {onDownloadImages && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleDownload}
                              disabled={isDownloading}
                              className="h-7 text-xs"
                            >
                              <ImageDown className="w-3 h-3 mr-1" />
                              {isDownloading ? '下载中...' : '下载全部'}
                            </Button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                          {images.map((img: any, idx: number) => (
                            <div
                              key={idx}
                              className="relative aspect-square overflow-hidden rounded-lg border-2 border-muted group cursor-pointer hover:border-primary transition-colors"
                            >
                              <img
                                src={img.url || img}
                                alt={`图片 ${idx + 1}`}
                                className="w-full h-full object-cover transition-transform group-hover:scale-105"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center pb-3">
                                <span className="text-white text-sm font-medium">
                                  图片 {idx + 1}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  }
                } catch (e) {
                  console.error('解析图片列表失败:', e)
                }
                return null
              })()}

              {/* 视频展示 */}
              {note.videoUrl && (
                <div>
                  <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                    <span className="w-1 h-4 bg-primary rounded"></span>
                    视频
                  </h3>
                  <div className="relative aspect-video overflow-hidden rounded-lg border-2 border-muted bg-black">
                    <video
                      src={note.videoUrl}
                      controls
                      className="w-full h-full"
                      poster={note.videoUrl.replace(/\.mp4$/, '.jpg')}
                    >
                      您的浏览器不支持视频播放
                    </video>
                  </div>
                </div>
              )}

              {/* 评论区域 */}
              <div>
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <MessageCircle className="w-4 h-4" />
                  评论 ({comments.length})
                </h3>
                {comments.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground bg-muted/30 rounded-lg">
                    暂无评论
                  </div>
                ) : (
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {comments.map((comment) => (
                      <div
                        key={comment.commentId}
                        className="bg-muted/30 rounded-lg p-4 hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          {comment.avatar ? (
                            <img
                              src={comment.avatar}
                              alt={comment.nickname || ''}
                              className="w-10 h-10 rounded-full flex-shrink-0 border-2 border-background"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                              <UsersIcon className="w-5 h-5 text-muted-foreground" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium text-sm">
                                {comment.nickname || '未知用户'}
                              </span>
                              {comment.ipLocation && (
                                <span className="text-xs text-muted-foreground">
                                  {comment.ipLocation}
                                </span>
                              )}
                            </div>
                            <p className="text-sm leading-relaxed mb-2">{comment.content}</p>
                            <div className="flex items-center gap-4 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {comment.createTime
                                  ? format(new Date(Number(comment.createTime)), 'yyyy-MM-dd HH:mm')
                                  : '-'}
                              </span>
                              <span className="flex items-center gap-1">
                                <Heart className="w-3 h-3" />
                                {comment.likeCount || 0}
                              </span>
                              {comment.subCommentCount ? (
                                <span className="flex items-center gap-1">
                                  <MessageCircle className="w-3 h-3" />
                                  {comment.subCommentCount} 回复
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  )
}

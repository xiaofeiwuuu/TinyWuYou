/**
 * 爬虫配置面板组件
 */

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Settings, Play, Square, Pause, PlayCircle, X, Trash2, Save } from 'lucide-react'
import { toast } from 'sonner'
import type { CrawlerConfig, SearchSortType, SearchNoteType } from '../../../../shared/types'

// 配置存储的键名
const CONFIG_STORAGE_KEY = 'xhs_crawler_config'

// 配置类型定义
interface SavedConfig {
  crawlerType: 'search' | 'detail' | 'creator'
  keywords: string[]
  sortType: SearchSortType
  noteType: SearchNoteType
  noteUrls: string
  creatorIds: string
  maxNotes: number
  enableComments: boolean
  enableSubComments: boolean
  maxComments: number
}

interface ConfigPanelProps {
  onStart: (config: CrawlerConfig) => Promise<boolean>
  onStop: () => Promise<boolean>
  onPause: () => Promise<boolean>
  onResume: () => Promise<boolean>
  isRunning: boolean
  isPaused: boolean
  isStarting: boolean
}

export function ConfigPanel({
  onStart,
  onStop,
  onPause,
  onResume,
  isRunning,
  isPaused,
  isStarting,
}: ConfigPanelProps) {
  // 从 localStorage 加载配置
  const loadConfig = (): SavedConfig | null => {
    try {
      const saved = localStorage.getItem(CONFIG_STORAGE_KEY)
      if (saved) {
        return JSON.parse(saved) as SavedConfig
      }
    } catch (error) {
      console.error('Failed to load config from localStorage:', error)
    }
    return null
  }

  // 保存配置到 localStorage
  const saveConfig = (config: SavedConfig) => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config))
      console.log('Config saved to localStorage')
    } catch (error) {
      console.error('Failed to save config to localStorage:', error)
    }
  }

  // 初始化配置（从 localStorage 加载或使用默认值）
  const savedConfig = loadConfig()

  // 爬取类型选择
  const [crawlerType, setCrawlerType] = useState<'search' | 'detail' | 'creator'>(
    savedConfig?.crawlerType || 'search'
  )

  // 关键词搜索相关
  const [keywords, setKeywords] = useState<string[]>(savedConfig?.keywords || [])
  const [keywordInput, setKeywordInput] = useState('')
  const [sortType, setSortType] = useState<SearchSortType>(
    savedConfig?.sortType || ('general' as SearchSortType)
  )
  const [noteType, setNoteType] = useState<SearchNoteType>(
    savedConfig?.noteType !== undefined ? savedConfig.noteType : (0 as SearchNoteType)
  )

  // 指定笔记 URL 列表
  const [noteUrls, setNoteUrls] = useState(savedConfig?.noteUrls || '')

  // 用户 ID 列表
  const [creatorIds, setCreatorIds] = useState(savedConfig?.creatorIds || '')

  // 通用配置
  const [maxNotes, setMaxNotes] = useState(savedConfig?.maxNotes || 100)
  const [enableComments, setEnableComments] = useState(
    savedConfig?.enableComments !== undefined ? savedConfig.enableComments : true
  )
  const [enableSubComments, setEnableSubComments] = useState(
    savedConfig?.enableSubComments || false
  )
  const [maxComments, setMaxComments] = useState(savedConfig?.maxComments || 50)

  // 当配置变更时自动保存
  useEffect(() => {
    const config: SavedConfig = {
      crawlerType,
      keywords,
      sortType,
      noteType,
      noteUrls,
      creatorIds,
      maxNotes,
      enableComments,
      enableSubComments,
      maxComments,
    }
    saveConfig(config)
  }, [
    crawlerType,
    keywords,
    sortType,
    noteType,
    noteUrls,
    creatorIds,
    maxNotes,
    enableComments,
    enableSubComments,
    maxComments,
  ])

  const addKeyword = () => {
    if (keywordInput.trim() && !keywords.includes(keywordInput.trim())) {
      setKeywords([...keywords, keywordInput.trim()])
      setKeywordInput('')
    }
  }

  const removeKeyword = (keyword: string) => {
    setKeywords(keywords.filter((k) => k !== keyword))
  }

  // 清除所有配置并重置为默认值
  const handleClearConfig = () => {
    if (confirm('确定要清除所有已保存的配置吗？此操作不可恢复！')) {
      // 清除 localStorage
      localStorage.removeItem(CONFIG_STORAGE_KEY)

      // 重置所有状态为默认值
      setCrawlerType('search')
      setKeywords([])
      setSortType('general' as SearchSortType)
      setNoteType(0 as SearchNoteType)
      setNoteUrls('')
      setCreatorIds('')
      setMaxNotes(100)
      setEnableComments(true)
      setEnableSubComments(false)
      setMaxComments(50)

      toast.success('配置已清除并重置为默认值')
    }
  }

  const handleStart = async () => {
    let config: CrawlerConfig = {
      platform: 'xhs',
      loginType: 'qrcode',
      crawlerType,
      maxNotesCount: maxNotes,
      enableComments,
      enableSubComments,
      maxCommentsPerNote: maxComments,
      headless: false,
    }

    // 根据爬取类型添加特定配置
    if (crawlerType === 'search') {
      if (keywords.length === 0) {
        return
      }
      config.keywords = keywords
      config.sortType = sortType
      config.noteType = noteType
    } else if (crawlerType === 'detail') {
      // 解析 URL 列表，支持 # 注释
      const urls = noteUrls
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#')) // 过滤空行和注释行
      if (urls.length === 0) {
        toast.error('请至少输入一个有效的笔记 URL（未注释的行）')
        return
      }
      config.noteUrls = urls
    } else if (crawlerType === 'creator') {
      // 解析用户 ID 列表，支持 # 注释
      const ids = creatorIds
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#')) // 过滤空行和注释行
      if (ids.length === 0) {
        toast.error('请至少输入一个有效的用户 ID（未注释的行）')
        return
      }
      config.creatorIds = ids
    }

    await onStart(config)
  }

  // 根据爬取类型判断是否可以启动
  const canStart = () => {
    if (crawlerType === 'search') {
      return keywords.length > 0
    } else if (crawlerType === 'detail') {
      // 检查是否有未注释的有效行
      const validUrls = noteUrls
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#'))
      return validUrls.length > 0
    } else if (crawlerType === 'creator') {
      // 检查是否有未注释的有效行
      const validIds = creatorIds
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#'))
      return validIds.length > 0
    }
    return false
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Settings className="w-5 h-5" />
              爬虫配置
            </CardTitle>
            <CardDescription>配置爬虫参数并启动任务（配置已自动保存）</CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClearConfig}
            disabled={isRunning}
            className="text-muted-foreground hover:text-destructive"
            title="清除配置"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* 爬取类型选择 */}
        <div className="space-y-2">
          <Label>爬取类型</Label>
          <Select
            value={crawlerType}
            onValueChange={(value) => setCrawlerType(value as 'search' | 'detail' | 'creator')}
            disabled={isRunning}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="search">关键词搜索</SelectItem>
              <SelectItem value="detail">指定笔记 URL</SelectItem>
              <SelectItem value="creator">用户主页</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* 关键词搜索配置 */}
        {crawlerType === 'search' && (
          <>
            <div className="space-y-3">
              <Label>搜索关键词</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="输入关键词后回车添加"
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addKeyword()
                    }
                  }}
                  disabled={isRunning}
                />
                <Button onClick={addKeyword} disabled={isRunning || !keywordInput.trim()}>
                  添加
                </Button>
              </div>
              {keywords.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {keywords.map((keyword) => (
                    <Badge key={keyword} variant="secondary" className="gap-1">
                      {keyword}
                      <X
                        className="w-3 h-3 cursor-pointer hover:text-destructive"
                        onClick={() => !isRunning && removeKeyword(keyword)}
                      />
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>排序方式</Label>
                <Select
                  value={sortType}
                  onValueChange={(value) => setSortType(value as SearchSortType)}
                  disabled={isRunning}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">综合</SelectItem>
                    <SelectItem value="popularity_descending">最热</SelectItem>
                    <SelectItem value="time_descending">最新</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>笔记类型</Label>
                <Select
                  value={String(noteType)}
                  onValueChange={(value) => setNoteType(Number(value) as SearchNoteType)}
                  disabled={isRunning}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">全部</SelectItem>
                    <SelectItem value="1">视频</SelectItem>
                    <SelectItem value="2">图文</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </>
        )}

        {/* 指定笔记 URL 配置 */}
        {crawlerType === 'detail' && (
          <div className="space-y-2">
            <Label>笔记 URL 列表（每行一个，支持 # 注释）</Label>
            <Textarea
              placeholder={`每行输入一个笔记 URL，必须包含 xsec_token 参数
支持使用 # 注释临时禁用某些行，例如：
https://www.xiaohongshu.com/explore/xxxxx?xsec_token=xxxxx&xsec_source=pc_search
# https://www.xiaohongshu.com/explore/yyyyy?xsec_token=yyyyy&xsec_source=pc_note
https://www.xiaohongshu.com/explore/zzzzz?xsec_token=zzzzz&xsec_source=pc_note`}
              value={noteUrls}
              onChange={(e) => setNoteUrls(e.target.value)}
              disabled={isRunning}
              rows={6}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              💡 提示：使用 <code className="px-1 py-0.5 bg-muted rounded">#</code> 开头可以注释某行，临时禁用而不删除
            </p>
          </div>
        )}

        {/* 用户主页配置 */}
        {crawlerType === 'creator' && (
          <div className="space-y-2">
            <Label>用户 ID 列表（每行一个，支持 # 注释）</Label>
            <Textarea
              placeholder={`每行输入一个用户 ID
支持使用 # 注释临时禁用某些行，例如：
63e36c9a000000002703502b
# 674d9a6e000000001d02dfea
5c1e6bbf0000000005001932
# 6201fe100000000010008129
5befeffff671100001d22461`}
              value={creatorIds}
              onChange={(e) => setCreatorIds(e.target.value)}
              disabled={isRunning}
              rows={8}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              💡 提示：使用 <code className="px-1 py-0.5 bg-muted rounded">#</code> 开头可以注释某行，临时禁用而不删除。用户 ID 可从用户主页 URL 中获取
            </p>
          </div>
        )}

        {/* 基础配置 */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>最大笔记数量</Label>
            <Input
              type="number"
              value={maxNotes}
              onChange={(e) => setMaxNotes(Number(e.target.value))}
              min={1}
              max={1000}
              disabled={isRunning}
            />
          </div>

          <div className="space-y-2">
            <Label>每篇笔记最大评论数</Label>
            <Input
              type="number"
              value={maxComments}
              onChange={(e) => setMaxComments(Number(e.target.value))}
              min={0}
              max={500}
              disabled={isRunning || !enableComments}
            />
          </div>
        </div>

        {/* 评论配置 */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="enableComments"
              checked={enableComments}
              onChange={(e) => setEnableComments(e.target.checked)}
              disabled={isRunning}
              className="w-4 h-4"
            />
            <Label htmlFor="enableComments" className="cursor-pointer">
              爬取评论
            </Label>
          </div>

          {enableComments && (
            <div className="flex items-center gap-2 ml-6">
              <input
                type="checkbox"
                id="enableSubComments"
                checked={enableSubComments}
                onChange={(e) => setEnableSubComments(e.target.checked)}
                disabled={isRunning}
                className="w-4 h-4"
              />
              <Label htmlFor="enableSubComments" className="cursor-pointer">
                爬取子评论（回复）
              </Label>
            </div>
          )}
        </div>

        {/* 控制按钮 */}
        <div className="flex gap-2">
          {!isRunning ? (
            <Button onClick={handleStart} disabled={!canStart() || isStarting} className="flex-1">
              <Play className="w-4 h-4 mr-2" />
              {isStarting ? '启动中...' : '启动爬虫'}
            </Button>
          ) : (
            <>
              {!isPaused ? (
                <Button onClick={onPause} variant="outline" className="flex-1">
                  <Pause className="w-4 h-4 mr-2" />
                  暂停
                </Button>
              ) : (
                <Button onClick={onResume} variant="outline" className="flex-1">
                  <PlayCircle className="w-4 h-4 mr-2" />
                  恢复
                </Button>
              )}
              <Button onClick={onStop} variant="destructive" className="flex-1">
                <Square className="w-4 h-4 mr-2" />
                停止
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

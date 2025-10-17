/**
 * 标签词云组件
 * 根据标签出现频率显示词云图
 */

import { useEffect, useState } from 'react'
import ReactWordcloud from 'react-wordcloud'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Cloud, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

interface TagData {
  text: string
  value: number
}

export function TagCloud() {
  const [tags, setTags] = useState<TagData[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    loadTagData()
  }, [])

  const loadTagData = async () => {
    try {
      setIsLoading(true)
      const result = await window.electron.ipcRenderer.invoke('data:getTagStats')

      if (result.success && result.data) {
        setTags(result.data)
      } else {
        toast.error(result.error || '加载标签数据失败')
      }
    } catch (error) {
      console.error('Failed to load tag data:', error)
      toast.error('加载标签数据失败')
    } finally {
      setIsLoading(false)
    }
  }

  // 词云配置
  const options = {
    colors: [
      '#3b82f6', // blue-500
      '#8b5cf6', // violet-500
      '#ec4899', // pink-500
      '#f59e0b', // amber-500
      '#10b981', // emerald-500
      '#06b6d4', // cyan-500
      '#ef4444', // red-500
    ],
    enableTooltip: true,
    deterministic: false,
    fontFamily: 'system-ui, -apple-system, sans-serif',
    fontSizes: [16, 80] as [number, number],
    fontStyle: 'normal',
    fontWeight: 'bold',
    padding: 2,
    rotations: 3,
    rotationAngles: [-90, 0, 90] as [number, number],
    scale: 'sqrt',
    spiral: 'archimedean',
    transitionDuration: 1000,
  }

  // 词云回调
  const callbacks = {
    onWordClick: (word: any) => {
      toast.info(`标签 "${word.text}" 出现 ${word.value} 次`)
    },
    onWordMouseOver: () => {
      // console.log('Mouse over:', word)
    },
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Cloud className="w-5 h-5" />
          标签词云
        </CardTitle>
        <CardDescription>
          {tags.length > 0
            ? `共 ${tags.length} 个标签，点击标签查看出现次数`
            : '暂无标签数据'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="h-[500px] flex items-center justify-center">
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">加载中...</p>
            </div>
          </div>
        ) : tags.length === 0 ? (
          <div className="h-[500px] flex items-center justify-center">
            <div className="text-center text-muted-foreground">
              <Cloud className="w-16 h-16 mx-auto mb-2 opacity-20" />
              <p>暂无标签数据</p>
              <p className="text-xs mt-1">爬取笔记后将自动生成标签词云</p>
            </div>
          </div>
        ) : (
          <div className="h-[500px] w-full border rounded-lg bg-muted/20">
            <ReactWordcloud
              words={tags}
              options={options}
              callbacks={callbacks}
            />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

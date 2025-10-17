/**
 * 爬虫进度面板组件
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { TrendingUp } from 'lucide-react'
import type { CrawlerProgress } from '../../../../shared/types'

interface ProgressPanelProps {
  progress: CrawlerProgress | null
}

export function ProgressPanel({ progress }: ProgressPanelProps) {
  if (!progress) {
    return null
  }

  const percentage = progress.total > 0 ? (progress.current / progress.total) * 100 : 0

  const getStatusBadge = () => {
    switch (progress.status) {
      case 'running':
        return <Badge className="bg-green-500">运行中</Badge>
      case 'paused':
        return <Badge className="bg-yellow-500">已暂停</Badge>
      case 'completed':
        return <Badge className="bg-blue-500">已完成</Badge>
      case 'error':
        return <Badge variant="destructive">错误</Badge>
      default:
        return null
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            爬取进度
          </span>
          {getStatusBadge()}
        </CardTitle>
        <CardDescription>{progress.message || '正在处理...'}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">进度</span>
            <span className="font-medium">
              {progress.current} / {progress.total}
            </span>
          </div>
          <Progress value={percentage} className="h-2" />
          <div className="text-right text-xs text-muted-foreground">{percentage.toFixed(1)}%</div>
        </div>
      </CardContent>
    </Card>
  )
}

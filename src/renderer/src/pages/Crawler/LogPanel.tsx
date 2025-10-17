/**
 * 爬虫日志面板组件
 */

import { useEffect, useRef } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { FileText, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAppStore } from '../../store'
import { format } from 'date-fns'

export function LogPanel() {
  const { logs, clearLogs } = useAppStore()
  const scrollRef = useRef<HTMLDivElement>(null)

  // 自动滚动到底部
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [logs])

  const getLevelColor = (level: 'info' | 'warn' | 'error') => {
    switch (level) {
      case 'info':
        return 'text-blue-600'
      case 'warn':
        return 'text-yellow-600'
      case 'error':
        return 'text-red-600'
      default:
        return ''
    }
  }

  const getLevelLabel = (level: 'info' | 'warn' | 'error') => {
    switch (level) {
      case 'info':
        return 'INFO'
      case 'warn':
        return 'WARN'
      case 'error':
        return 'ERROR'
      default:
        return ''
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              运行日志
            </CardTitle>
            <CardDescription>共 {logs.length} 条日志</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={clearLogs} disabled={logs.length === 0}>
            <Trash2 className="w-4 h-4 mr-2" />
            清空
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-96 w-full rounded-md border">
          <div ref={scrollRef} className="p-4 space-y-2 font-mono text-xs">
            {logs.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">暂无日志</div>
            ) : (
              logs.map((log, index) => (
                <div key={index} className="flex gap-2">
                  <span className="text-muted-foreground shrink-0">
                    {format(log.timestamp, 'HH:mm:ss')}
                  </span>
                  <span className={cn('shrink-0 font-bold', getLevelColor(log.level))}>
                    [{getLevelLabel(log.level)}]
                  </span>
                  <span className="break-all">{log.message}</span>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}

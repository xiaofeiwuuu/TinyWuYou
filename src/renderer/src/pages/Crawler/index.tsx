/**
 * 爬虫配置页面
 */

import { ConfigPanel } from './ConfigPanel'
import { ProgressPanel } from './ProgressPanel'
import { LogPanel } from './LogPanel'
import { useCrawler } from '../../hooks/useCrawler'

export function CrawlerPage() {
  const {
    isStarting,
    crawlerRunning,
    crawlerPaused,
    crawlerProgress,
    startCrawler,
    stopCrawler,
    pauseCrawler,
    resumeCrawler,
  } = useCrawler()

  return (
    <div className="h-full p-8 space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">爬虫配置</h2>
        <p className="text-muted-foreground">配置并启动小红书数据爬取任务</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 左侧：配置面板 */}
        <div className="lg:col-span-2">
          <ConfigPanel
            onStart={startCrawler}
            onStop={stopCrawler}
            onPause={pauseCrawler}
            onResume={resumeCrawler}
            isRunning={crawlerRunning}
            isPaused={crawlerPaused}
            isStarting={isStarting}
          />
        </div>

        {/* 右侧：进度面板 */}
        <div>{crawlerProgress && <ProgressPanel progress={crawlerProgress} />}</div>
      </div>

      {/* 日志面板 */}
      <LogPanel />
    </div>
  )
}

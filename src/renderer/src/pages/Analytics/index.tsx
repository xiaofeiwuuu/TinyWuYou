/**
 * 数据分析页面
 */

import { TagCloud } from '../../components/TagCloud'

export function AnalyticsPage() {
  return (
    <div className="h-full p-8 space-y-6 overflow-y-auto">
      {/* 页面标题 */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight">数据分析</h2>
        <p className="text-muted-foreground">基于标签的热门趋势分析</p>
      </div>

      {/* 标签词云 */}
      <TagCloud />
    </div>
  )
}

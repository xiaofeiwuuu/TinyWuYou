/**
 * 数据概览页面
 */

import { useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { TrendingUp, Users, FileText, MessageSquare, ThumbsUp } from 'lucide-react'
import { useAnalytics } from '../../hooks/useAnalytics'
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8']

export function DashboardPage() {
  const { analytics, isLoading, fetchAnalytics } = useAnalytics()

  useEffect(() => {
    fetchAnalytics()
  }, [])

  if (isLoading && !analytics) {
    return (
      <div className="h-full p-8 flex items-center justify-center">
        <div className="text-center">
          <div className="text-lg">加载中...</div>
          <div className="text-sm text-muted-foreground mt-2">正在获取数据概览</div>
        </div>
      </div>
    )
  }

  if (!analytics) {
    return (
      <div className="h-full p-8 flex items-center justify-center">
        <div className="text-center text-muted-foreground">
          暂无数据
        </div>
      </div>
    )
  }

  // 格式化数字
  const formatNumber = (num: number) => {
    if (num >= 10000) {
      return (num / 10000).toFixed(1) + 'w'
    }
    return num.toLocaleString()
  }

  // 准备图表数据
  const typeChartData = analytics.notesByType.map(item => ({
    name: item.type === 'video' ? '视频' : '图文',
    value: item.count,
  }))

  return (
    <div className="h-full p-8 space-y-6 overflow-y-auto">
      {/* 页面标题 */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight">数据概览</h2>
        <p className="text-muted-foreground">查看爬取数据的整体统计和趋势</p>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总笔记数</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(analytics.totalNotes)}</div>
            <p className="text-xs text-muted-foreground mt-1">已爬取的笔记总数</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总用户数</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(analytics.totalUsers)}</div>
            <p className="text-xs text-muted-foreground mt-1">已收录的用户数</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总评论数</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(analytics.totalComments)}</div>
            <p className="text-xs text-muted-foreground mt-1">已收集的评论数</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总点赞数</CardTitle>
            <ThumbsUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(analytics.totalLikes)}</div>
            <p className="text-xs text-muted-foreground mt-1">所有笔记的点赞总数</p>
          </CardContent>
        </Card>
      </div>

      {/* 趋势图表 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              近7天爬取趋势
            </CardTitle>
            <CardDescription>每日爬取的笔记数量</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={analytics.recentTrend}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value) => {
                    const date = new Date(value)
                    return `${date.getMonth() + 1}/${date.getDate()}`
                  }}
                />
                <YAxis />
                <Tooltip
                  labelFormatter={(value) => new Date(value).toLocaleDateString('zh-CN')}
                />
                <Legend />
                <Line type="monotone" dataKey="count" name="笔记数" stroke="#8884d8" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>笔记类型分布</CardTitle>
            <CardDescription>图文和视频笔记的占比</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={typeChartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {typeChartData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* 热门内容 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>🔥 热门笔记 TOP 5</CardTitle>
            <CardDescription>点赞数最多的笔记</CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.topNotes.length === 0 ? (
              <div className="text-center text-muted-foreground py-4">暂无数据</div>
            ) : (
              <div className="space-y-3">
                {analytics.topNotes.map((note, index) => (
                  <div
                    key={note.noteId}
                    className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">
                      {index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{note.title || '无标题'}</div>
                      <div className="text-sm text-muted-foreground">
                        作者: {note.nickname || '未知'} · 点赞: {formatNumber(parseInt(note.likedCount || '0'))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>🔥 活跃用户 TOP 5</CardTitle>
            <CardDescription>获赞最多的用户</CardDescription>
          </CardHeader>
          <CardContent>
            {analytics.topUsers.length === 0 ? (
              <div className="text-center text-muted-foreground py-4">暂无数据</div>
            ) : (
              <div className="space-y-3">
                {analytics.topUsers.map((user, index) => (
                  <div
                    key={user.userId}
                    className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">
                      {index + 1}
                    </div>
                    {user.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.nickname || ''}
                        className="w-10 h-10 rounded-full flex-shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                        <Users className="w-5 h-5 text-muted-foreground" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{user.nickname || '未知用户'}</div>
                      <div className="text-sm text-muted-foreground">
                        {user.noteCount} 篇笔记 · {formatNumber(user.totalLikes)} 点赞
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

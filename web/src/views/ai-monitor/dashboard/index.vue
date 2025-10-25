<template>
  <div v-permission="{ action: 'read', resource: 'ai_monitor_dashboard' }" class="ai-dashboard">
    <!-- 页面标题 -->
    <n-page-header title="AI监测总览" subtitle="设备智能监测与分析平台">
      <template #extra>
        <n-space>
          <n-button type="primary" @click="refreshData">
            <template #icon>
              <n-icon><RefreshOutline /></n-icon>
            </template>
            刷新数据
          </n-button>
          <n-button
            v-permission="{ action: 'export', resource: 'ai_monitor_dashboard' }"
            @click="exportReport"
          >
            <template #icon>
              <n-icon><DownloadOutline /></n-icon>
            </template>
            导出报告
          </n-button>
        </n-space>
      </template>
    </n-page-header>

    <!-- 设备健康状态总览 -->
    <n-card title="设备健康状态" class="mb-4" hoverable>
      <HealthOverview :data="healthData" @device-click="handleDeviceClick" />
    </n-card>

    <!-- 数据统计卡片 -->
    <n-grid :cols="4" :x-gap="16" class="mb-4">
      <n-grid-item>
        <n-card hoverable>
          <n-statistic label="总设备数" :value="dashboardStats.totalDevices" tabular-nums>
            <template #prefix>
              <n-icon color="#18a058"><HardwareChipOutline /></n-icon>
            </template>
          </n-statistic>
        </n-card>
      </n-grid-item>
      <n-grid-item>
        <n-card hoverable>
          <n-statistic label="在线率" :value="dashboardStats.onlineRate" suffix="%" tabular-nums>
            <template #prefix>
              <n-icon color="#2080f0"><WifiOutline /></n-icon>
            </template>
          </n-statistic>
        </n-card>
      </n-grid-item>
      <n-grid-item>
        <n-card hoverable>
          <n-statistic label="异常检测" :value="dashboardStats.anomalyCount" tabular-nums>
            <template #prefix>
              <n-icon color="#f0a020"><WarningOutline /></n-icon>
            </template>
          </n-statistic>
        </n-card>
      </n-grid-item>
      <n-grid-item>
        <n-card hoverable>
          <n-statistic label="AI模型" :value="dashboardStats.activeModels" tabular-nums>
            <template #prefix>
              <n-icon color="#d03050"><BulbOutline /></n-icon>
            </template>
          </n-statistic>
        </n-card>
      </n-grid-item>
    </n-grid>

    <!-- 图表区域 -->
    <n-grid :cols="2" :x-gap="16" class="mb-4">
      <n-grid-item>
        <n-card title="异常趋势分析" hoverable>
          <AnomalyChart :data="anomalyTrendData" height="300" />
        </n-card>
      </n-grid-item>
      <n-grid-item>
        <n-card title="设备健康趋势" hoverable>
          <TrendChart :data="healthTrendData" height="300" />
        </n-card>
      </n-grid-item>
    </n-grid>

    <!-- AI洞察报告 -->
    <n-card title="AI智能洞察" hoverable>
      <template #header-extra>
        <n-tag type="info">
          <template #icon>
            <n-icon><BulbOutline /></n-icon>
          </template>
          实时分析
        </n-tag>
      </template>
      <n-space vertical>
        <n-alert
          v-for="insight in aiInsights"
          :key="insight.id"
          :type="insight.type"
          :title="insight.title"
          :show-icon="false"
        >
          <template #icon>
            <n-icon><BulbOutline /></n-icon>
          </template>
          {{ insight.content }}
        </n-alert>
      </n-space>
    </n-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useMessage } from 'naive-ui'
import {
  RefreshOutline,
  DownloadOutline,
  HardwareChipOutline,
  WifiOutline,
  WarningOutline,
  BulbOutline,
} from '@vicons/ionicons5'
import HealthOverview from './components/HealthOverview.vue'
import AnomalyChart from './components/AnomalyChart.vue'
import TrendChart from './components/TrendChart.vue'
import aiMonitorV2Api from '@/api/ai-monitor-v2'

const message = useMessage()

// 响应式数据
const dashboardStats = ref({
  totalDevices: 156,
  onlineRate: 94.2,
  anomalyCount: 8,
  activeModels: 12,
})

const healthData = ref({
  healthy: 142,
  warning: 6,
  error: 8,
})

const anomalyTrendData = ref([
  { time: '00:00', value: 2 },
  { time: '04:00', value: 1 },
  { time: '08:00', value: 5 },
  { time: '12:00', value: 3 },
  { time: '16:00', value: 8 },
  { time: '20:00', value: 4 },
])

const healthTrendData = ref([
  { time: '00:00', healthy: 140, warning: 8, error: 8 },
  { time: '04:00', healthy: 142, warning: 6, error: 8 },
  { time: '08:00', healthy: 138, warning: 10, error: 8 },
  { time: '12:00', healthy: 141, warning: 7, error: 8 },
  { time: '16:00', healthy: 142, warning: 6, error: 8 },
  { time: '20:00', healthy: 144, warning: 4, error: 8 },
])

const aiInsights = ref([
  {
    id: 1,
    type: 'warning',
    title: '设备异常预警',
    content: '检测到设备 WLD-001 温度持续上升，建议立即检查冷却系统。',
  },
  {
    id: 2,
    type: 'info',
    title: '性能优化建议',
    content: '基于历史数据分析，建议在14:00-16:00期间调整设备运行参数以提高效率。',
  },
  {
    id: 3,
    type: 'success',
    title: '维护提醒',
    content: '设备 WLD-005 运行状态良好，预计下次维护时间为2024年2月15日。',
  },
])

// 方法
const refreshData = async () => {
  try {
    message.info('正在刷新数据...')

    // 获取仪表板概览数据
    const overviewResponse = await aiMonitorV2Api.dashboard.getOverview()
    if (overviewResponse.data) {
      dashboardStats.value = overviewResponse.data
    }

    // 获取健康数据
    const healthResponse = await aiMonitorV2Api.dashboard.getHealthData()
    if (healthResponse.data) {
      healthData.value = healthResponse.data
    }

    // 获取异常趋势数据
    const anomalyTrendResponse = await aiMonitorV2Api.dashboard.getAnomalyTrend()
    if (anomalyTrendResponse.data) {
      anomalyTrendData.value = anomalyTrendResponse.data
    }

    // 获取健康趋势数据
    const healthTrendResponse = await aiMonitorV2Api.dashboard.getHealthTrend()
    if (healthTrendResponse.data) {
      healthTrendData.value = healthTrendResponse.data
    }

    // 获取AI洞察
    const insightsResponse = await aiMonitorV2Api.dashboard.getInsights()
    if (insightsResponse.data) {
      aiInsights.value = insightsResponse.data
    }

    message.success('数据刷新完成')
  } catch (error) {
    console.error('刷新数据失败:', error)
    message.error('数据刷新失败')
  }
}

const exportReport = () => {
  message.info('正在生成报告...')
  // 模拟报告导出
  setTimeout(() => {
    message.success('报告导出完成')
  }, 2000)
}

const handleDeviceClick = (deviceInfo) => {
  message.info(`查看设备详情: ${deviceInfo.name}`)
}

// 生命周期
onMounted(() => {
  // 初始化数据加载
  refreshData()
})
</script>

<style scoped>
.ai-dashboard {
  padding: 16px;
}

.mb-4 {
  margin-bottom: 16px;
}
</style>

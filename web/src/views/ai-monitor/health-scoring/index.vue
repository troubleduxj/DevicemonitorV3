<template>
  <div v-permission="{ action: 'read', resource: 'health_scoring' }" class="health-scoring">
    <!-- 页面头部 -->
    <n-page-header @back="$router.go(-1)">
      <template #title>
        <n-space align="center">
          <n-icon size="20" color="#18a058">
            <HeartOutline />
          </n-icon>
          <span>设备健康评分</span>
        </n-space>
      </template>
      <template #subtitle> 基于AI算法的设备健康状态综合评估 </template>
      <template #extra>
        <n-space>
          <PermissionButton permission="GET /api/v2/ai-monitor/health-scores" @click="refreshData">
            <template #icon>
              <n-icon><RefreshOutline /></n-icon>
            </template>
            刷新数据
          </PermissionButton>
          <PermissionButton
            permission="GET /api/v2/ai-monitor/health-scores/export"
            type="primary"
            @click="exportReport"
          >
            <template #icon>
              <n-icon><DocumentTextOutline /></n-icon>
            </template>
            导出报告
          </PermissionButton>
          <PermissionButton permission="PUT /api/v2/ai-monitor/health-score-config" @click="showScoreConfig = true">
            <template #icon>
              <n-icon><SettingsOutline /></n-icon>
            </template>
            评分配置
          </PermissionButton>
        </n-space>
      </template>
    </n-page-header>

    <!-- 总体健康概览 -->
    <div class="overview-section">
      <n-grid :cols="4" :x-gap="16">
        <n-grid-item>
          <n-card>
            <n-statistic label="平均健康评分" :value="overviewStats.averageScore" tabular-nums>
              <template #suffix>/100</template>
              <template #prefix>
                <n-icon :color="getScoreColor(overviewStats.averageScore)">
                  <HeartOutline />
                </n-icon>
              </template>
            </n-statistic>
          </n-card>
        </n-grid-item>
        <n-grid-item>
          <n-card>
            <n-statistic label="健康设备" :value="overviewStats.healthyDevices" tabular-nums>
              <template #suffix>台</template>
              <template #prefix>
                <n-icon color="#18a058">
                  <CheckmarkCircleOutline />
                </n-icon>
              </template>
            </n-statistic>
          </n-card>
        </n-grid-item>
        <n-grid-item>
          <n-card>
            <n-statistic label="预警设备" :value="overviewStats.warningDevices" tabular-nums>
              <template #suffix>台</template>
              <template #prefix>
                <n-icon color="#f0a020">
                  <WarningOutline />
                </n-icon>
              </template>
            </n-statistic>
          </n-card>
        </n-grid-item>
        <n-grid-item>
          <n-card>
            <n-statistic label="异常设备" :value="overviewStats.errorDevices" tabular-nums>
              <template #suffix>台</template>
              <template #prefix>
                <n-icon color="#d03050">
                  <CloseCircleOutline />
                </n-icon>
              </template>
            </n-statistic>
          </n-card>
        </n-grid-item>
      </n-grid>
    </div>

    <!-- 健康评分分布 -->
    <div class="distribution-section">
      <n-grid :cols="2" :x-gap="16">
        <n-grid-item>
          <ScoreDistribution :data="scoreDistributionData" />
        </n-grid-item>
        <n-grid-item>
          <HealthTrend :data="healthTrendData" />
        </n-grid-item>
      </n-grid>
    </div>

    <!-- 设备健康列表 -->
    <div class="device-list-section">
      <n-card title="设备健康详情">
        <template #header-extra>
          <n-space>
            <n-input
              v-model:value="searchKeyword"
              placeholder="搜索设备"
              clearable
              style="width: 200px"
            >
              <template #prefix>
                <n-icon><SearchOutline /></n-icon>
              </template>
            </n-input>
            <n-select
              v-model:value="healthFilter"
              :options="healthFilterOptions"
              placeholder="健康状态"
              clearable
              style="width: 120px"
            />
            <n-select
              v-model:value="scoreRangeFilter"
              :options="scoreRangeOptions"
              placeholder="评分范围"
              clearable
              style="width: 120px"
            />
          </n-space>
        </template>

        <DeviceHealthList
          :data="filteredDeviceList"
          :loading="loading"
          @view-detail="handleViewDetail"
          @update-score="handleUpdateScore"
        />
      </n-card>
    </div>

    <!-- 健康评分详情抽屉 -->
    <n-drawer v-model:show="showHealthDetail" :width="800" placement="right">
      <n-drawer-content :title="selectedDevice?.name + ' 健康详情'">
        <HealthDetail v-if="selectedDevice" :device="selectedDevice" />
      </n-drawer-content>
    </n-drawer>

    <!-- 评分配置模态框 -->
    <n-modal v-model:show="showScoreConfig" preset="card" title="健康评分配置" style="width: 800px">
      <ScoreConfig @save="handleSaveConfig" @cancel="showScoreConfig = false" />
    </n-modal>

    <!-- AI洞察提示 -->
    <div class="ai-insights">
      <n-alert type="info" :show-icon="false">
        <template #icon>
          <n-icon color="#2080f0">
            <BulbOutline />
          </n-icon>
        </template>
        <template #header>AI智能洞察</template>
        <div class="insights-content">
          <div v-for="insight in aiInsights" :key="insight.id" class="insight-item">
            <n-tag :type="insight.type" size="small">{{ insight.category }}</n-tag>
            <span class="insight-text">{{ insight.content }}</span>
          </div>
        </div>
      </n-alert>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useMessage } from 'naive-ui'
import {
  HeartOutline,
  RefreshOutline,
  DocumentTextOutline,
  SettingsOutline,
  CheckmarkCircleOutline,
  WarningOutline,
  CloseCircleOutline,
  SearchOutline,
  BulbOutline,
} from '@vicons/ionicons5'
import PermissionButton from '@/components/common/PermissionButton.vue'
import ScoreDistribution from './components/ScoreDistribution.vue'
import HealthTrend from './components/HealthTrend.vue'
import DeviceHealthList from './components/DeviceHealthList.vue'
import HealthDetail from './components/HealthDetail.vue'
import ScoreConfig from './components/ScoreConfig.vue'

const message = useMessage()

// 响应式数据
const loading = ref(false)
const searchKeyword = ref('')
const healthFilter = ref(null)
const scoreRangeFilter = ref(null)
const showHealthDetail = ref(false)
const showScoreConfig = ref(false)
const selectedDevice = ref(null)

// 总体统计数据
const overviewStats = ref({
  averageScore: 78.5,
  healthyDevices: 45,
  warningDevices: 12,
  errorDevices: 3,
})

// 健康状态过滤选项
const healthFilterOptions = [
  { label: '健康', value: 'healthy' },
  { label: '预警', value: 'warning' },
  { label: '异常', value: 'error' },
]

// 评分范围过滤选项
const scoreRangeOptions = [
  { label: '90-100分', value: '90-100' },
  { label: '80-89分', value: '80-89' },
  { label: '70-79分', value: '70-79' },
  { label: '60-69分', value: '60-69' },
  { label: '60分以下', value: '0-59' },
]

// 评分分布数据
const scoreDistributionData = ref([
  { range: '90-100', count: 15, percentage: 25 },
  { range: '80-89', count: 20, percentage: 33.3 },
  { range: '70-79', count: 15, percentage: 25 },
  { range: '60-69', count: 7, percentage: 11.7 },
  { range: '0-59', count: 3, percentage: 5 },
])

// 健康趋势数据
const healthTrendData = ref({
  dates: [],
  scores: [],
  predictions: [],
})

// 设备健康列表数据
const deviceList = ref([
  {
    id: 1,
    name: '生产线A-设备001',
    type: '注塑机',
    location: '车间A-01',
    healthScore: 92,
    healthLevel: 'healthy',
    lastUpdate: '2024-01-15 14:30:25',
    factors: {
      temperature: { score: 95, status: 'normal', value: '65°C' },
      vibration: { score: 88, status: 'normal', value: '2.1mm/s' },
      pressure: { score: 94, status: 'normal', value: '8.5MPa' },
      efficiency: { score: 91, status: 'normal', value: '91%' },
    },
    trend: 'stable',
    riskLevel: 'low',
    nextMaintenance: '2024-02-15',
    operatingHours: 1250,
  },
  {
    id: 2,
    name: '生产线B-设备002',
    type: '冲压机',
    location: '车间B-02',
    healthScore: 76,
    healthLevel: 'warning',
    lastUpdate: '2024-01-15 14:28:15',
    factors: {
      temperature: { score: 82, status: 'warning', value: '78°C' },
      vibration: { score: 75, status: 'warning', value: '3.8mm/s' },
      pressure: { score: 88, status: 'normal', value: '7.2MPa' },
      efficiency: { score: 69, status: 'warning', value: '69%' },
    },
    trend: 'declining',
    riskLevel: 'medium',
    nextMaintenance: '2024-01-25',
    operatingHours: 2100,
  },
  {
    id: 3,
    name: '生产线C-设备003',
    type: '焊接机',
    location: '车间C-03',
    healthScore: 45,
    healthLevel: 'error',
    lastUpdate: '2024-01-15 14:25:40',
    factors: {
      temperature: { score: 35, status: 'error', value: '95°C' },
      vibration: { score: 42, status: 'error', value: '5.2mm/s' },
      pressure: { score: 58, status: 'warning', value: '6.8MPa' },
      efficiency: { score: 45, status: 'error', value: '45%' },
    },
    trend: 'declining',
    riskLevel: 'high',
    nextMaintenance: '立即维护',
    operatingHours: 3200,
  },
  {
    id: 4,
    name: '生产线A-设备004',
    type: '包装机',
    location: '车间A-04',
    healthScore: 85,
    healthLevel: 'healthy',
    lastUpdate: '2024-01-15 14:32:10',
    factors: {
      temperature: { score: 88, status: 'normal', value: '55°C' },
      vibration: { score: 82, status: 'normal', value: '1.8mm/s' },
      pressure: { score: 87, status: 'normal', value: '5.5MPa' },
      efficiency: { score: 83, status: 'normal', value: '83%' },
    },
    trend: 'improving',
    riskLevel: 'low',
    nextMaintenance: '2024-03-01',
    operatingHours: 980,
  },
  {
    id: 5,
    name: '生产线B-设备005',
    type: '切割机',
    location: '车间B-05',
    healthScore: 68,
    healthLevel: 'warning',
    lastUpdate: '2024-01-15 14:29:55',
    factors: {
      temperature: { score: 72, status: 'warning', value: '82°C' },
      vibration: { score: 65, status: 'warning', value: '4.1mm/s' },
      pressure: { score: 75, status: 'normal', value: '6.2MPa' },
      efficiency: { score: 60, status: 'warning', value: '60%' },
    },
    trend: 'stable',
    riskLevel: 'medium',
    nextMaintenance: '2024-02-05',
    operatingHours: 1800,
  },
])

// AI洞察数据
const aiInsights = ref([
  {
    id: 1,
    category: '趋势预警',
    type: 'warning',
    content: '生产线B的设备整体健康评分呈下降趋势，建议加强维护频次',
  },
  {
    id: 2,
    category: '效率优化',
    type: 'info',
    content: '通过调整工艺参数，预计可提升整体设备效率8-12%',
  },
  {
    id: 3,
    category: '维护建议',
    type: 'success',
    content: '设备003需要立即维护，预计维护后健康评分可提升至75分以上',
  },
])

// 计算属性
const filteredDeviceList = computed(() => {
  let filtered = deviceList.value

  // 关键词搜索
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase()
    filtered = filtered.filter(
      (device) =>
        device.name.toLowerCase().includes(keyword) ||
        device.type.toLowerCase().includes(keyword) ||
        device.location.toLowerCase().includes(keyword)
    )
  }

  // 健康状态过滤
  if (healthFilter.value) {
    filtered = filtered.filter((device) => device.healthLevel === healthFilter.value)
  }

  // 评分范围过滤
  if (scoreRangeFilter.value) {
    const [min, max] = scoreRangeFilter.value.split('-').map(Number)
    filtered = filtered.filter((device) => {
      if (max) {
        return device.healthScore >= min && device.healthScore <= max
      } else {
        return device.healthScore >= min
      }
    })
  }

  return filtered
})

// 方法
const getScoreColor = (score) => {
  if (score >= 80) return '#18a058'
  if (score >= 60) return '#f0a020'
  return '#d03050'
}

const refreshData = async () => {
  loading.value = true
  try {
    // 模拟数据刷新
    await new Promise((resolve) => setTimeout(resolve, 1000))

    // 更新统计数据
    overviewStats.value = {
      averageScore: Math.floor(Math.random() * 20) + 70,
      healthyDevices: Math.floor(Math.random() * 10) + 40,
      warningDevices: Math.floor(Math.random() * 8) + 8,
      errorDevices: Math.floor(Math.random() * 5) + 1,
    }

    message.success('数据已刷新')
  } catch (error) {
    message.error('数据刷新失败')
  } finally {
    loading.value = false
  }
}

const exportReport = () => {
  message.info('正在生成健康评分报告...')
  // 模拟报告生成
  setTimeout(() => {
    message.success('报告已生成并下载')
  }, 2000)
}

const handleViewDetail = (device) => {
  selectedDevice.value = device
  showHealthDetail.value = true
}

const handleUpdateScore = (device) => {
  message.info(`正在重新计算 ${device.name} 的健康评分...`)
  // 模拟评分更新
  setTimeout(() => {
    const index = deviceList.value.findIndex((d) => d.id === device.id)
    if (index !== -1) {
      deviceList.value[index].healthScore = Math.floor(Math.random() * 30) + 60
      deviceList.value[index].lastUpdate = new Date().toLocaleString('zh-CN')
    }
    message.success('健康评分已更新')
  }, 1500)
}

const handleSaveConfig = (config) => {
  message.success('评分配置已保存')
  showScoreConfig.value = false
}

// 生成健康趋势数据
const generateHealthTrendData = () => {
  const dates = []
  const scores = []
  const predictions = []
  const now = new Date()

  // 历史数据（30天）
  for (let i = 29; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
    dates.push(date.toISOString().split('T')[0])
    scores.push(Math.floor(Math.random() * 20) + 70)
  }

  // 预测数据（7天）
  for (let i = 1; i <= 7; i++) {
    const date = new Date(now.getTime() + i * 24 * 60 * 60 * 1000)
    dates.push(date.toISOString().split('T')[0])
    predictions.push(Math.floor(Math.random() * 15) + 75)
  }

  healthTrendData.value = { dates, scores, predictions }
}

// 生命周期
onMounted(() => {
  generateHealthTrendData()
})
</script>

<style scoped>
.health-scoring {
  padding: 0;
}

.overview-section {
  margin-bottom: 24px;
}

.distribution-section {
  margin-bottom: 24px;
}

.device-list-section {
  margin-bottom: 24px;
}

.ai-insights {
  margin-top: 24px;
}

.insights-content {
  margin-top: 12px;
}

.insight-item {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.insight-text {
  font-size: 13px;
  color: #666;
}
</style>

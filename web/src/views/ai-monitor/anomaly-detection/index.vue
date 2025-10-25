<template>
  <div v-permission="{ action: 'read', resource: 'anomaly_detection' }" class="anomaly-detection">
    <!-- 页面标题 -->
    <n-page-header title="异常检测" subtitle="基于AI算法的设备异常智能识别">
      <template #extra>
        <n-space>
          <n-button
            v-permission="{ action: 'control', resource: 'anomaly_detection' }"
            type="primary"
            @click="startDetection"
          >
            <template #icon>
              <n-icon><PlayOutline /></n-icon>
            </template>
            开始检测
          </n-button>
          <n-button
            v-permission="{ action: 'control', resource: 'anomaly_detection' }"
            :disabled="!isDetecting"
            @click="stopDetection"
          >
            <template #icon>
              <n-icon><StopOutline /></n-icon>
            </template>
            停止检测
          </n-button>
          <n-button
            v-permission="{ action: 'export', resource: 'anomaly_detection' }"
            @click="exportAnomalies"
          >
            <template #icon>
              <n-icon><DownloadOutline /></n-icon>
            </template>
            导出异常
          </n-button>
        </n-space>
      </template>
    </n-page-header>

    <!-- 检测状态卡片 -->
    <n-grid :cols="4" :x-gap="16" class="mb-4">
      <n-grid-item>
        <n-card hoverable>
          <n-statistic label="检测状态" :value="detectionStatus" tabular-nums>
            <template #prefix>
              <n-icon :color="isDetecting ? '#18a058' : '#d03050'">
                <component :is="isDetecting ? PlayCircleOutline : PauseCircleOutline" />
              </n-icon>
            </template>
          </n-statistic>
        </n-card>
      </n-grid-item>
      <n-grid-item>
        <n-card hoverable>
          <n-statistic label="今日异常" :value="todayAnomalies" tabular-nums>
            <template #prefix>
              <n-icon color="#f0a020"><WarningOutline /></n-icon>
            </template>
          </n-statistic>
        </n-card>
      </n-grid-item>
      <n-grid-item>
        <n-card hoverable>
          <n-statistic label="检测精度" :value="detectionAccuracy" suffix="%" tabular-nums>
            <template #prefix>
              <n-icon color="#2080f0"><CheckmarkCircleOutline /></n-icon>
            </template>
          </n-statistic>
        </n-card>
      </n-grid-item>
      <n-grid-item>
        <n-card hoverable>
          <n-statistic label="处理中" :value="processingCount" tabular-nums>
            <template #prefix>
              <n-icon color="#722ed1"><TimeOutline /></n-icon>
            </template>
          </n-statistic>
        </n-card>
      </n-grid-item>
    </n-grid>

    <!-- 异常检测配置 -->
    <n-card title="检测配置" class="mb-4" hoverable>
      <ThresholdConfig
        :config="thresholdConfig"
        @update="updateThresholdConfig"
        @reset="resetThresholdConfig"
      />
    </n-card>

    <!-- 实时异常监控 -->
    <n-grid :cols="2" :x-gap="16" class="mb-4">
      <n-grid-item>
        <n-card title="实时异常趋势" hoverable>
          <AnomalyChart :data="realtimeAnomalyData" :height="300" />
        </n-card>
      </n-grid-item>
      <n-grid-item>
        <n-card title="异常类型分布" hoverable>
          <div ref="pieChartRef" style="height: 300px"></div>
        </n-card>
      </n-grid-item>
    </n-grid>

    <!-- 异常列表 -->
    <n-card title="异常记录" hoverable>
      <template #header-extra>
        <n-space>
          <n-select
            v-model:value="filterStatus"
            :options="statusOptions"
            placeholder="筛选状态"
            style="width: 120px"
            clearable
          />
          <n-select
            v-model:value="filterSeverity"
            :options="severityOptions"
            placeholder="筛选严重程度"
            style="width: 120px"
            clearable
          />
          <n-button @click="refreshAnomalyList">
            <template #icon>
              <n-icon><RefreshOutline /></n-icon>
            </template>
            刷新
          </n-button>
        </n-space>
      </template>
      <AnomalyList
        :data="filteredAnomalyList"
        :loading="loading"
        @view-detail="viewAnomalyDetail"
        @handle-anomaly="handleAnomaly"
        @ignore-anomaly="ignoreAnomaly"
      />
    </n-card>

    <!-- 异常详情抽屉 -->
    <n-drawer v-model:show="showDetailDrawer" :width="600" placement="right">
      <n-drawer-content title="异常详情">
        <div v-if="selectedAnomaly">
          <n-descriptions :column="1" bordered>
            <n-descriptions-item label="异常ID">{{ selectedAnomaly.id }}</n-descriptions-item>
            <n-descriptions-item label="设备名称">{{
              selectedAnomaly.deviceName
            }}</n-descriptions-item>
            <n-descriptions-item label="异常类型">
              <n-tag :type="getAnomalyTypeColor(selectedAnomaly.type)">
                {{ selectedAnomaly.typeName }}
              </n-tag>
            </n-descriptions-item>
            <n-descriptions-item label="严重程度">
              <n-tag :type="getSeverityColor(selectedAnomaly.severity)">
                {{ selectedAnomaly.severityName }}
              </n-tag>
            </n-descriptions-item>
            <n-descriptions-item label="检测时间">{{
              selectedAnomaly.detectedAt
            }}</n-descriptions-item>
            <n-descriptions-item label="异常描述">{{
              selectedAnomaly.description
            }}</n-descriptions-item>
            <n-descriptions-item label="AI置信度"
              >{{ selectedAnomaly.confidence }}%</n-descriptions-item
            >
          </n-descriptions>

          <div class="mt-4">
            <h4>处理建议</h4>
            <n-alert type="info" :show-icon="false">
              <template #icon>
                <n-icon><BulbOutline /></n-icon>
              </template>
              {{ selectedAnomaly.suggestion }}
            </n-alert>
          </div>

          <div class="mt-4">
            <n-space>
              <n-button type="primary" @click="handleSelectedAnomaly"> 标记已处理 </n-button>
              <n-button @click="ignoreSelectedAnomaly"> 忽略异常 </n-button>
              <n-button @click="exportAnomalyDetail"> 导出详情 </n-button>
            </n-space>
          </div>
        </div>
      </n-drawer-content>
    </n-drawer>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useMessage } from 'naive-ui'
import * as echarts from 'echarts'
import {
  PlayOutline,
  StopOutline,
  DownloadOutline,
  PlayCircleOutline,
  PauseCircleOutline,
  WarningOutline,
  CheckmarkCircleOutline,
  TimeOutline,
  RefreshOutline,
  BulbOutline,
} from '@vicons/ionicons5'
import ThresholdConfig from './components/ThresholdConfig.vue'
import AnomalyChart from './components/AnomalyChart.vue'
import AnomalyList from './components/AnomalyList.vue'
import aiMonitorV2Api from '@/api/ai-monitor-v2'

const message = useMessage()

// 响应式数据
const isDetecting = ref(false)
const loading = ref(false)
const showDetailDrawer = ref(false)
const selectedAnomaly = ref(null)
const filterStatus = ref(null)
const filterSeverity = ref(null)
const pieChartRef = ref(null)
let pieChartInstance = null

// 检测状态
const detectionStatus = computed(() => (isDetecting.value ? '运行中' : '已停止'))
const todayAnomalies = ref(23)
const detectionAccuracy = ref(94.8)
const processingCount = ref(5)

// 阈值配置
const thresholdConfig = ref({
  temperature: { min: 20, max: 80, enabled: true },
  pressure: { min: 0.5, max: 2.0, enabled: true },
  vibration: { min: 0, max: 10, enabled: true },
  current: { min: 5, max: 50, enabled: true },
})

// 实时异常数据
const realtimeAnomalyData = ref([
  { time: '14:00', value: 2 },
  { time: '14:15', value: 1 },
  { time: '14:30', value: 4 },
  { time: '14:45', value: 3 },
  { time: '15:00', value: 6 },
  { time: '15:15', value: 2 },
])

// 异常类型分布数据
const anomalyTypeData = ref([
  { name: '温度异常', value: 35, color: '#ff6b6b' },
  { name: '压力异常', value: 28, color: '#ffa726' },
  { name: '振动异常', value: 22, color: '#42a5f5' },
  { name: '电流异常', value: 15, color: '#ab47bc' },
])

// 异常列表数据
const anomalyList = ref([
  {
    id: 'ANO-001',
    deviceId: 'WLD-001',
    deviceName: '焊接设备01',
    type: 'temperature',
    typeName: '温度异常',
    severity: 'high',
    severityName: '高',
    status: 'pending',
    statusName: '待处理',
    detectedAt: '2024-01-15 15:23:45',
    description: '设备温度超过安全阈值，当前温度85°C',
    confidence: 96.5,
    suggestion: '立即检查冷却系统，确认冷却液是否充足，检查散热风扇是否正常工作。',
  },
  {
    id: 'ANO-002',
    deviceId: 'WLD-002',
    deviceName: '焊接设备02',
    type: 'vibration',
    typeName: '振动异常',
    severity: 'medium',
    severityName: '中',
    status: 'processing',
    statusName: '处理中',
    detectedAt: '2024-01-15 15:18:32',
    description: '设备振动频率异常，超出正常范围',
    confidence: 89.2,
    suggestion: '检查设备固定螺栓是否松动，确认设备基础是否稳固。',
  },
  {
    id: 'ANO-003',
    deviceId: 'WLD-003',
    deviceName: '焊接设备03',
    type: 'pressure',
    typeName: '压力异常',
    severity: 'low',
    severityName: '低',
    status: 'resolved',
    statusName: '已解决',
    detectedAt: '2024-01-15 15:10:15',
    description: '气压略低于标准值',
    confidence: 78.9,
    suggestion: '检查气压调节阀，适当调整气压至标准范围。',
  },
])

// 筛选选项
const statusOptions = [
  { label: '待处理', value: 'pending' },
  { label: '处理中', value: 'processing' },
  { label: '已解决', value: 'resolved' },
  { label: '已忽略', value: 'ignored' },
]

const severityOptions = [
  { label: '高', value: 'high' },
  { label: '中', value: 'medium' },
  { label: '低', value: 'low' },
]

// 计算属性
const filteredAnomalyList = computed(() => {
  let filtered = anomalyList.value

  if (filterStatus.value) {
    filtered = filtered.filter((item) => item.status === filterStatus.value)
  }

  if (filterSeverity.value) {
    filtered = filtered.filter((item) => item.severity === filterSeverity.value)
  }

  return filtered
})

// 方法
const startDetection = async () => {
  try {
    await aiMonitorV2Api.anomalyDetection.startDetection()
    isDetecting.value = true
    message.success('异常检测已启动')
  } catch (error) {
    console.error('启动异常检测失败:', error)
    message.error('启动异常检测失败')
  }
}

const stopDetection = async () => {
  try {
    await aiMonitorV2Api.anomalyDetection.stopDetection()
    isDetecting.value = false
    message.info('异常检测已停止')
  } catch (error) {
    console.error('停止异常检测失败:', error)
    message.error('停止异常检测失败')
  }
}

const exportAnomalies = () => {
  message.info('正在导出异常数据...')
  setTimeout(() => {
    message.success('异常数据导出完成')
  }, 2000)
}

const updateThresholdConfig = (config) => {
  thresholdConfig.value = { ...config }
  message.success('阈值配置已更新')
}

const resetThresholdConfig = () => {
  thresholdConfig.value = {
    temperature: { min: 20, max: 80, enabled: true },
    pressure: { min: 0.5, max: 2.0, enabled: true },
    vibration: { min: 0, max: 10, enabled: true },
    current: { min: 5, max: 50, enabled: true },
  }
  message.info('阈值配置已重置')
}

const refreshAnomalyList = async () => {
  try {
    loading.value = true
    const response = await aiMonitorV2Api.anomalyDetection.getAnomalies({
      status: filterStatus.value,
      severity: filterSeverity.value,
    })

    if (response.data) {
      anomalyList.value = response.data
    }

    message.success('异常列表已刷新')
  } catch (error) {
    console.error('刷新异常列表失败:', error)
    message.error('刷新异常列表失败')
  } finally {
    loading.value = false
  }
}

const viewAnomalyDetail = (anomaly) => {
  selectedAnomaly.value = anomaly
  showDetailDrawer.value = true
}

const handleAnomaly = (anomaly) => {
  const index = anomalyList.value.findIndex((item) => item.id === anomaly.id)
  if (index !== -1) {
    anomalyList.value[index].status = 'processing'
    anomalyList.value[index].statusName = '处理中'
  }
  message.success(`异常 ${anomaly.id} 已标记为处理中`)
}

const ignoreAnomaly = (anomaly) => {
  const index = anomalyList.value.findIndex((item) => item.id === anomaly.id)
  if (index !== -1) {
    anomalyList.value[index].status = 'ignored'
    anomalyList.value[index].statusName = '已忽略'
  }
  message.info(`异常 ${anomaly.id} 已忽略`)
}

const handleSelectedAnomaly = () => {
  if (selectedAnomaly.value) {
    handleAnomaly(selectedAnomaly.value)
    showDetailDrawer.value = false
  }
}

const ignoreSelectedAnomaly = () => {
  if (selectedAnomaly.value) {
    ignoreAnomaly(selectedAnomaly.value)
    showDetailDrawer.value = false
  }
}

const exportAnomalyDetail = () => {
  message.info('正在导出异常详情...')
  setTimeout(() => {
    message.success('异常详情导出完成')
  }, 1500)
}

const getAnomalyTypeColor = (type) => {
  const colorMap = {
    temperature: 'error',
    pressure: 'warning',
    vibration: 'info',
    current: 'success',
  }
  return colorMap[type] || 'default'
}

const getSeverityColor = (severity) => {
  const colorMap = {
    high: 'error',
    medium: 'warning',
    low: 'info',
  }
  return colorMap[severity] || 'default'
}

// 初始化饼图
const initPieChart = () => {
  if (!pieChartRef.value) return

  pieChartInstance = echarts.init(pieChartRef.value)
  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{a} <br/>{b}: {c} ({d}%)',
    },
    legend: {
      orient: 'vertical',
      left: 'left',
      textStyle: {
        fontSize: 12,
      },
    },
    series: [
      {
        name: '异常类型',
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['60%', '50%'],
        data: anomalyTypeData.value,
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowOffsetX: 0,
            shadowColor: 'rgba(0, 0, 0, 0.5)',
          },
        },
        label: {
          show: true,
          formatter: '{b}: {d}%',
        },
      },
    ],
  }
  pieChartInstance.setOption(option)
}

// 生命周期
onMounted(() => {
  initPieChart()

  // 模拟实时数据更新
  const interval = setInterval(() => {
    if (isDetecting.value) {
      // 更新实时数据
      const now = new Date()
      const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now
        .getMinutes()
        .toString()
        .padStart(2, '0')}`
      const newValue = Math.floor(Math.random() * 8)

      realtimeAnomalyData.value.push({ time: timeStr, value: newValue })
      if (realtimeAnomalyData.value.length > 10) {
        realtimeAnomalyData.value.shift()
      }
    }
  }, 30000) // 30秒更新一次

  onBeforeUnmount(() => {
    clearInterval(interval)
    if (pieChartInstance) {
      pieChartInstance.dispose()
    }
  })
})
</script>

<style scoped>
.anomaly-detection {
  padding: 16px;
}

.mb-4 {
  margin-bottom: 16px;
}

.mt-4 {
  margin-top: 16px;
}
</style>

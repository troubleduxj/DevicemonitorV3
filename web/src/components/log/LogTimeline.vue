<template>
  <div class="log-timeline">
    <div class="timeline-header">
      <h3>执行时间线</h3>
      <div class="timeline-stats">
        <n-tag type="info" size="small">总步骤: {{ totalSteps }}</n-tag>
        <n-tag :type="getStatusType(mainLog.status)" size="small">{{
          getStatusText(mainLog.status)
        }}</n-tag>
        <n-tag type="default" size="small">总耗时: {{ formatDuration(totalDuration) }}</n-tag>
      </div>
    </div>

    <div class="timeline-container">
      <!-- 主日志 -->
      <div class="timeline-item main-log">
        <div class="timeline-marker main">
          <n-icon
            :component="getStatusIcon(mainLog.status)"
            :color="getStatusColor(mainLog.status)"
          />
        </div>
        <div class="timeline-content">
          <div class="log-header">
            <h4>{{ mainLog.job_name }}</h4>
            <div class="log-meta">
              <span class="time">{{ formatDateTime(mainLog.run_time) }}</span>
              <n-tag :type="getStatusType(mainLog.status)" size="small">{{
                getStatusText(mainLog.status)
              }}</n-tag>
            </div>
          </div>
          <div class="log-details">
            <div class="detail-row">
              <span class="label">执行阶段:</span>
              <span class="value">{{ mainLog.execution_phase || '主执行' }}</span>
            </div>
            <div v-if="mainLog.data_count" class="detail-row">
              <span class="label">处理数据:</span>
              <span class="value">{{ formatNumber(mainLog.data_count) }} 条</span>
            </div>
            <div v-if="mainLog.duration_ms" class="detail-row">
              <span class="label">执行耗时:</span>
              <span class="value">{{ formatDuration(mainLog.duration_ms) }}</span>
            </div>
            <div v-if="mainLog.api_url" class="detail-row">
              <span class="label">API地址:</span>
              <span class="value api-url">{{ mainLog.api_url }}</span>
            </div>
          </div>
          <div v-if="mainLog.message" class="log-message">
            <div class="message-header">执行信息:</div>
            <div class="message-content">{{ mainLog.message }}</div>
          </div>
          <div v-if="mainLog.error_details" class="log-error">
            <div class="error-header">错误详情:</div>
            <div class="error-content">{{ mainLog.error_details }}</div>
          </div>
        </div>
      </div>

      <!-- 子日志 -->
      <div v-for="(subLog, index) in subLogs" :key="subLog.id" class="timeline-item sub-log">
        <div class="timeline-marker sub">
          <n-icon
            :component="getStatusIcon(subLog.status)"
            :color="getStatusColor(subLog.status)"
          />
        </div>
        <div class="timeline-content">
          <div class="log-header">
            <h5>{{ getSubLogTitle(subLog) }}</h5>
            <div class="log-meta">
              <span class="time">{{ formatDateTime(subLog.run_time) }}</span>
              <n-tag :type="getStatusType(subLog.status)" size="small">{{
                getStatusText(subLog.status)
              }}</n-tag>
            </div>
          </div>
          <div class="log-details">
            <div v-if="subLog.execution_phase" class="detail-row">
              <span class="label">执行阶段:</span>
              <span class="value">{{ subLog.execution_phase }}</span>
            </div>
            <div v-if="subLog.log_type" class="detail-row">
              <span class="label">日志类型:</span>
              <span class="value">{{ getLogTypeText(subLog.log_type) }}</span>
            </div>
            <div v-if="subLog.retry_attempt > 0" class="detail-row">
              <span class="label">重试次数:</span>
              <span class="value">第 {{ subLog.retry_attempt }} 次</span>
            </div>
            <div v-if="subLog.duration_ms" class="detail-row">
              <span class="label">执行耗时:</span>
              <span class="value">{{ formatDuration(subLog.duration_ms) }}</span>
            </div>
            <div v-if="subLog.performance_metrics" class="detail-row">
              <span class="label">性能指标:</span>
              <span class="value">{{ formatPerformanceMetrics(subLog.performance_metrics) }}</span>
            </div>
          </div>
          <div v-if="subLog.message" class="log-message">
            <div class="message-content">{{ subLog.message }}</div>
          </div>
          <div v-if="subLog.error_details" class="log-error">
            <div class="error-content">{{ subLog.error_details }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { NIcon, NTag } from 'naive-ui'
import {
  CheckmarkCircle,
  CloseCircle,
  Time,
  HourglassOutline,
  PlayCircle,
  RefreshCircle,
  WarningOutline,
} from '@vicons/ionicons5'
import { formatDateTime, getLogStatusType, getLogStatusText } from '@/utils/logFormatter'

// Props
const props = defineProps({
  mainLog: {
    type: Object,
    required: true,
  },
  subLogs: {
    type: Array,
    default: () => [],
  },
})

// 计算属性
const totalSteps = computed(() => {
  return 1 + props.subLogs.length
})

const totalDuration = computed(() => {
  const mainDuration = props.mainLog.duration_ms || 0
  const subDuration = props.subLogs.reduce((sum, log) => sum + (log.duration_ms || 0), 0)
  return mainDuration + subDuration
})

// 状态相关方法
const getStatusType = (status) => {
  return getLogStatusType(status)
}

const getStatusText = (status) => {
  return getLogStatusText(status)
}

const getStatusIcon = (status) => {
  const iconMap = {
    success: CheckmarkCircle,
    failed: CloseCircle,
    running: PlayCircle,
    pending: HourglassOutline,
    retry: RefreshCircle,
    warning: WarningOutline,
  }
  return iconMap[status] || Time
}

const getStatusColor = (status) => {
  const colorMap = {
    success: '#52c41a',
    failed: '#ff4d4f',
    running: '#1890ff',
    pending: '#faad14',
    retry: '#722ed1',
    warning: '#fa8c16',
  }
  return colorMap[status] || '#d9d9d9'
}

// 子日志标题
const getSubLogTitle = (subLog) => {
  if (subLog.log_type === 'retry') {
    return `重试执行 (第${subLog.retry_attempt}次)`
  }
  if (subLog.execution_phase) {
    return subLog.execution_phase
  }
  return `子步骤 ${subLog.id}`
}

// 日志类型文本
const getLogTypeText = (logType) => {
  const typeMap = {
    main: '主执行',
    retry: '重试执行',
    sub: '子步骤',
    performance: '性能监控',
    error: '错误处理',
  }
  return typeMap[logType] || logType
}

// 格式化方法
const formatNumber = (num) => {
  if (num === null || num === undefined) return '-'
  return num.toLocaleString()
}

const formatDuration = (ms) => {
  if (ms === null || ms === undefined) return '-'
  if (ms < 1000) return `${ms}ms`
  if (ms < 60000) return `${(ms / 1000).toFixed(2)}s`
  return `${(ms / 60000).toFixed(2)}min`
}

const formatPerformanceMetrics = (metrics) => {
  if (!metrics) return '-'
  try {
    const parsed = typeof metrics === 'string' ? JSON.parse(metrics) : metrics
    const parts = []
    if (parsed.cpu_usage) parts.push(`CPU: ${parsed.cpu_usage}%`)
    if (parsed.memory_usage) parts.push(`内存: ${parsed.memory_usage}MB`)
    if (parsed.network_io) parts.push(`网络: ${parsed.network_io}KB`)
    return parts.join(', ') || '-'
  } catch {
    return metrics.toString()
  }
}
</script>

<style scoped>
.log-timeline {
  width: 100%;
  max-height: 600px;
  overflow-y: auto;
}

.timeline-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f0f0f0;
}

.timeline-header h3 {
  margin: 0;
  color: #262626;
}

.timeline-stats {
  display: flex;
  gap: 8px;
}

.timeline-container {
  position: relative;
  padding-left: 30px;
}

.timeline-container::before {
  content: '';
  position: absolute;
  left: 15px;
  top: 0;
  bottom: 0;
  width: 2px;
  background: #f0f0f0;
}

.timeline-item {
  position: relative;
  margin-bottom: 24px;
}

.timeline-marker {
  position: absolute;
  left: -22px;
  top: 8px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: white;
  border: 2px solid #f0f0f0;
  z-index: 1;
}

.timeline-marker.main {
  width: 32px;
  height: 32px;
  left: -26px;
  border-width: 3px;
}

.timeline-content {
  background: white;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.02);
}

.main-log .timeline-content {
  border-left: 4px solid #1890ff;
}

.sub-log .timeline-content {
  border-left: 4px solid #d9d9d9;
}

.log-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12px;
}

.log-header h4,
.log-header h5 {
  margin: 0;
  color: #262626;
}

.log-header h4 {
  font-size: 16px;
  font-weight: 600;
}

.log-header h5 {
  font-size: 14px;
  font-weight: 500;
}

.log-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.log-meta .time {
  font-size: 12px;
  color: #8c8c8c;
}

.log-details {
  margin-bottom: 12px;
}

.detail-row {
  display: flex;
  margin-bottom: 4px;
}

.detail-row .label {
  min-width: 80px;
  font-size: 12px;
  color: #8c8c8c;
  margin-right: 8px;
}

.detail-row .value {
  font-size: 12px;
  color: #262626;
  flex: 1;
}

.detail-row .api-url {
  font-family: 'Courier New', monospace;
  word-break: break-all;
}

.log-message,
.log-error {
  margin-top: 12px;
}

.message-header,
.error-header {
  font-size: 12px;
  font-weight: 500;
  margin-bottom: 4px;
}

.message-header {
  color: #1890ff;
}

.error-header {
  color: #ff4d4f;
}

.message-content,
.error-content {
  font-size: 12px;
  line-height: 1.5;
  padding: 8px;
  border-radius: 4px;
  font-family: 'Courier New', monospace;
  white-space: pre-wrap;
  word-break: break-word;
}

.message-content {
  background: #f6ffed;
  border: 1px solid #b7eb8f;
  color: #389e0d;
}

.error-content {
  background: #fff2f0;
  border: 1px solid #ffccc7;
  color: #cf1322;
}

/* 滚动条样式 */
.log-timeline::-webkit-scrollbar {
  width: 6px;
}

.log-timeline::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 3px;
}

.log-timeline::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.log-timeline::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}
</style>

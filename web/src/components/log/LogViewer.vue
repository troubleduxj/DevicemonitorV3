<template>
  <div class="log-viewer-container">
    <!-- 工具栏 -->
    <div class="log-toolbar">
      <div class="log-toolbar-left">
        <n-space>
          <!-- 日志级别过滤 -->
          <n-select
            v-model:value="filters.level"
            :options="levelOptions"
            placeholder="日志级别"
            clearable
            style="width: 120px"
            @update:value="applyFilters"
          />

          <!-- 时间范围 -->
          <n-date-picker
            v-model:value="filters.timeRange"
            type="datetimerange"
            clearable
            @update:value="applyFilters"
          />

          <!-- 搜索框 -->
          <n-input
            v-model:value="filters.keyword"
            placeholder="搜索日志内容"
            clearable
            style="width: 200px"
            @input="debounceSearch"
          >
            <template #prefix>
              <n-icon><SearchOutline /></n-icon>
            </template>
          </n-input>
        </n-space>
      </div>

      <div class="log-toolbar-right">
        <n-space>
          <!-- 自动滚动 -->
          <n-switch v-model:value="autoScroll" @update:value="toggleAutoScroll">
            <template #checked>自动滚动</template>
            <template #unchecked>手动滚动</template>
          </n-switch>

          <!-- 实时更新 -->
          <n-switch v-model:value="realtime" @update:value="toggleRealtime">
            <template #checked>实时</template>
            <template #unchecked>静态</template>
          </n-switch>

          <!-- 清空日志 -->
          <n-button quaternary :disabled="logs.length === 0" @click="clearLogs">
            <template #icon>
              <n-icon><TrashOutline /></n-icon>
            </template>
            清空
          </n-button>

          <!-- 下载日志 -->
          <n-button quaternary :disabled="filteredLogs.length === 0" @click="downloadLogs">
            <template #icon>
              <n-icon><DownloadOutline /></n-icon>
            </template>
            下载
          </n-button>

          <!-- 刷新 -->
          <n-button quaternary :loading="loading" @click="refreshLogs">
            <template #icon>
              <n-icon><RefreshOutline /></n-icon>
            </template>
            刷新
          </n-button>

          <!-- 设置 -->
          <n-button quaternary @click="showSettings = true">
            <template #icon>
              <n-icon><SettingsOutline /></n-icon>
            </template>
          </n-button>
        </n-space>
      </div>
    </div>

    <!-- 日志统计 -->
    <div v-if="showStats" class="log-stats">
      <n-space>
        <n-tag type="info" size="small"> 总计: {{ logs.length }} </n-tag>
        <n-tag type="success" size="small"> INFO: {{ getLogCountByLevel('INFO') }} </n-tag>
        <n-tag type="warning" size="small"> WARN: {{ getLogCountByLevel('WARN') }} </n-tag>
        <n-tag type="error" size="small"> ERROR: {{ getLogCountByLevel('ERROR') }} </n-tag>
        <n-tag type="default" size="small"> DEBUG: {{ getLogCountByLevel('DEBUG') }} </n-tag>
        <n-tag v-if="filteredLogs.length !== logs.length" type="primary" size="small">
          过滤后: {{ filteredLogs.length }}
        </n-tag>
      </n-space>
    </div>

    <!-- 日志内容 -->
    <div ref="logContentRef" class="log-content">
      <!-- 加载状态 -->
      <div v-if="loading && logs.length === 0" class="log-loading">
        <n-spin size="large">
          <template #description>加载日志中...</template>
        </n-spin>
      </div>

      <!-- 空状态 -->
      <div v-else-if="filteredLogs.length === 0" class="log-empty">
        <n-empty description="暂无日志数据">
          <template #icon>
            <n-icon size="48"><DocumentTextOutline /></n-icon>
          </template>
        </n-empty>
      </div>

      <!-- 日志列表 -->
      <div v-else class="log-list">
        <div
          v-for="(log, index) in paginatedLogs"
          :key="log.id || index"
          :class="getLogItemClass(log)"
          @click="selectLog(log)"
        >
          <div class="log-item-header">
            <span class="log-timestamp">{{ formatTimestamp(log.timestamp) }}</span>
            <n-tag :type="getLevelTagType(log.level)" size="small">
              {{ log.level }}
            </n-tag>
            <span v-if="log.source" class="log-source">{{ log.source }}</span>
          </div>

          <div class="log-item-content">
            <div class="log-message" v-html="highlightKeyword(log.message)"></div>

            <!-- 展开的详细信息 -->
            <div v-if="log.expanded" class="log-details">
              <div v-if="log.stack" class="log-stack">
                <strong>堆栈信息:</strong>
                <pre>{{ log.stack }}</pre>
              </div>

              <div v-if="log.context" class="log-context">
                <strong>上下文:</strong>
                <pre>{{ JSON.stringify(log.context, null, 2) }}</pre>
              </div>

              <div v-if="log.metadata" class="log-metadata">
                <strong>元数据:</strong>
                <pre>{{ JSON.stringify(log.metadata, null, 2) }}</pre>
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="log-item-actions">
            <n-button text size="small" @click.stop="toggleLogExpand(log)">
              {{ log.expanded ? '收起' : '展开' }}
            </n-button>

            <n-button text size="small" @click.stop="copyLog(log)"> 复制 </n-button>
          </div>
        </div>
      </div>

      <!-- 分页 -->
      <div v-if="filteredLogs.length > pageSize" class="log-pagination">
        <n-pagination
          v-model:page="currentPage"
          :page-count="totalPages"
          :page-size="pageSize"
          :page-sizes="[50, 100, 200, 500]"
          show-size-picker
          @update:page-size="updatePageSize"
        />
      </div>
    </div>

    <!-- 设置弹窗 -->
    <n-modal v-model:show="showSettings" preset="card" title="日志查看器设置" style="width: 500px">
      <n-form :model="settings" label-placement="left" label-width="120px">
        <n-form-item label="显示统计">
          <n-switch v-model:value="settings.showStats" />
        </n-form-item>

        <n-form-item label="显示时间戳">
          <n-switch v-model:value="settings.showTimestamp" />
        </n-form-item>

        <n-form-item label="显示来源">
          <n-switch v-model:value="settings.showSource" />
        </n-form-item>

        <n-form-item label="自动换行">
          <n-switch v-model:value="settings.wordWrap" />
        </n-form-item>

        <n-form-item label="字体大小">
          <n-slider
            v-model:value="settings.fontSize"
            :min="12"
            :max="20"
            :step="1"
            :marks="{ 12: '12px', 14: '14px', 16: '16px', 18: '18px', 20: '20px' }"
          />
        </n-form-item>

        <n-form-item label="每页条数">
          <n-input-number v-model:value="settings.pageSize" :min="10" :max="1000" :step="10" />
        </n-form-item>

        <n-form-item label="更新间隔(秒)">
          <n-input-number v-model:value="settings.updateInterval" :min="1" :max="60" :step="1" />
        </n-form-item>
      </n-form>

      <template #footer>
        <n-space justify="end">
          <n-button @click="resetSettings">重置</n-button>
          <n-button type="primary" @click="applySettings">应用</n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import {
  NSelect,
  NDatePicker,
  NInput,
  NSwitch,
  NButton,
  NIcon,
  NSpace,
  NTag,
  NSpin,
  NEmpty,
  NPagination,
  NModal,
  NForm,
  NFormItem,
  NSlider,
  NInputNumber,
  useMessage,
} from 'naive-ui'
import {
  SearchOutline,
  TrashOutline,
  DownloadOutline,
  RefreshOutline,
  SettingsOutline,
  DocumentTextOutline,
} from '@vicons/ionicons5'
import { debounce } from 'lodash-es'

/**
 * 日志查看器组件
 * 支持实时日志显示、过滤、搜索、下载等功能
 */
const props = defineProps({
  // 日志数据
  logs: {
    type: Array,
    default: () => [],
  },
  // 加载状态
  loading: {
    type: Boolean,
    default: false,
  },
  // 是否实时更新
  realtime: {
    type: Boolean,
    default: false,
  },
  // 自动滚动
  autoScroll: {
    type: Boolean,
    default: true,
  },
  // 高度
  height: {
    type: [String, Number],
    default: '500px',
  },
})

const emit = defineEmits(['refresh', 'clear', 'download'])
const message = useMessage()

// 引用
const logContentRef = ref(null)

// 状态
const autoScroll = ref(props.autoScroll)
const realtime = ref(props.realtime)
const showSettings = ref(false)
const selectedLog = ref(null)
const currentPage = ref(1)
const pageSize = ref(100)

// 过滤条件
const filters = reactive({
  level: null,
  timeRange: null,
  keyword: '',
})

// 设置
const settings = reactive({
  showStats: true,
  showTimestamp: true,
  showSource: true,
  wordWrap: true,
  fontSize: 14,
  pageSize: 100,
  updateInterval: 5,
})

// 日志级别选项
const levelOptions = [
  { label: 'DEBUG', value: 'DEBUG' },
  { label: 'INFO', value: 'INFO' },
  { label: 'WARN', value: 'WARN' },
  { label: 'ERROR', value: 'ERROR' },
]

// 计算属性
const showStats = computed(() => settings.showStats)

const filteredLogs = computed(() => {
  let result = [...props.logs]

  // 级别过滤
  if (filters.level) {
    result = result.filter((log) => log.level === filters.level)
  }

  // 时间范围过滤
  if (filters.timeRange && filters.timeRange.length === 2) {
    const [start, end] = filters.timeRange
    result = result.filter((log) => {
      const timestamp = new Date(log.timestamp).getTime()
      return timestamp >= start && timestamp <= end
    })
  }

  // 关键词过滤
  if (filters.keyword) {
    const keyword = filters.keyword.toLowerCase()
    result = result.filter(
      (log) =>
        log.message.toLowerCase().includes(keyword) ||
        (log.source && log.source.toLowerCase().includes(keyword))
    )
  }

  return result
})

const totalPages = computed(() => Math.ceil(filteredLogs.value.length / pageSize.value))

const paginatedLogs = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  const end = start + pageSize.value
  return filteredLogs.value.slice(start, end)
})

// 防抖搜索
const debounceSearch = debounce(() => {
  applyFilters()
}, 300)

// 获取日志级别标签类型
const getLevelTagType = (level) => {
  const typeMap = {
    DEBUG: 'default',
    INFO: 'success',
    WARN: 'warning',
    ERROR: 'error',
  }
  return typeMap[level] || 'default'
}

// 获取日志项样式类
const getLogItemClass = (log) => {
  const classes = ['log-item', `log-level-${log.level.toLowerCase()}`]
  if (log.expanded) classes.push('expanded')
  if (selectedLog.value === log) classes.push('selected')
  return classes.join(' ')
}

// 格式化时间戳
const formatTimestamp = (timestamp) => {
  if (!settings.showTimestamp) return ''
  return new Date(timestamp).toLocaleString()
}

// 高亮关键词
const highlightKeyword = (text) => {
  if (!filters.keyword) return text
  const regex = new RegExp(`(${filters.keyword})`, 'gi')
  return text.replace(regex, '<mark>$1</mark>')
}

// 获取指定级别的日志数量
const getLogCountByLevel = (level) => {
  return props.logs.filter((log) => log.level === level).length
}

// 应用过滤
const applyFilters = () => {
  currentPage.value = 1
}

// 切换自动滚动
const toggleAutoScroll = (value) => {
  autoScroll.value = value
  if (value) {
    scrollToBottom()
  }
}

// 切换实时更新
const toggleRealtime = (value) => {
  realtime.value = value
  emit('realtime-change', value)
}

// 选择日志
const selectLog = (log) => {
  selectedLog.value = log
}

// 切换日志展开
const toggleLogExpand = (log) => {
  log.expanded = !log.expanded
}

// 复制日志
const copyLog = async (log) => {
  try {
    const text = `[${formatTimestamp(log.timestamp)}] [${log.level}] ${
      log.source ? `[${log.source}] ` : ''
    }${log.message}`
    await navigator.clipboard.writeText(text)
    message.success('日志已复制到剪贴板')
  } catch (error) {
    message.error('复制失败')
  }
}

// 清空日志
const clearLogs = () => {
  emit('clear')
  selectedLog.value = null
  currentPage.value = 1
}

// 下载日志
const downloadLogs = () => {
  const content = filteredLogs.value
    .map(
      (log) =>
        `[${formatTimestamp(log.timestamp)}] [${log.level}] ${
          log.source ? `[${log.source}] ` : ''
        }${log.message}`
    )
    .join('\n')

  const blob = new Blob([content], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = `logs_${new Date().getTime()}.txt`
  link.href = url
  link.click()
  URL.revokeObjectURL(url)

  emit('download', content)
  message.success('日志下载成功')
}

// 刷新日志
const refreshLogs = () => {
  emit('refresh')
}

// 更新页面大小
const updatePageSize = (size) => {
  pageSize.value = size
  currentPage.value = 1
}

// 滚动到底部
const scrollToBottom = () => {
  if (logContentRef.value) {
    nextTick(() => {
      logContentRef.value.scrollTop = logContentRef.value.scrollHeight
    })
  }
}

// 应用设置
const applySettings = () => {
  pageSize.value = settings.pageSize
  showSettings.value = false
  message.success('设置已应用')
}

// 重置设置
const resetSettings = () => {
  Object.assign(settings, {
    showStats: true,
    showTimestamp: true,
    showSource: true,
    wordWrap: true,
    fontSize: 14,
    pageSize: 100,
    updateInterval: 5,
  })
}

// 监听日志变化
watch(
  () => props.logs,
  () => {
    if (autoScroll.value) {
      scrollToBottom()
    }
  },
  { deep: true }
)

// 监听设置变化
watch(
  () => settings.fontSize,
  (fontSize) => {
    if (logContentRef.value) {
      logContentRef.value.style.fontSize = `${fontSize}px`
    }
  }
)

// 生命周期
onMounted(() => {
  if (autoScroll.value) {
    scrollToBottom()
  }
})

// 暴露方法
defineExpose({
  refresh: refreshLogs,
  clear: clearLogs,
  download: downloadLogs,
  scrollToBottom,
})
</script>

<style scoped>
.log-viewer-container {
  display: flex;
  flex-direction: column;
  height: v-bind('typeof props.height === "number" ? props.height + "px" : props.height');
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 8px;
  overflow: hidden;
}

.log-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: #fafafa;
  border-bottom: 1px solid #e8e8e8;
}

.log-stats {
  padding: 8px 16px;
  background: #f5f5f5;
  border-bottom: 1px solid #e8e8e8;
}

.log-content {
  flex: 1;
  overflow: auto;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  font-size: v-bind('settings.fontSize + "px"');
}

.log-loading,
.log-empty {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
}

.log-list {
  padding: 8px;
}

.log-item {
  position: relative;
  padding: 8px 12px;
  margin-bottom: 4px;
  border-radius: 4px;
  border-left: 3px solid transparent;
  cursor: pointer;
  transition: all 0.2s ease;
}

.log-item:hover {
  background: #f5f5f5;
}

.log-item.selected {
  background: #e6f7ff;
  border-left-color: #1890ff;
}

.log-item.log-level-debug {
  border-left-color: #8c8c8c;
}

.log-item.log-level-info {
  border-left-color: #52c41a;
}

.log-item.log-level-warn {
  border-left-color: #faad14;
}

.log-item.log-level-error {
  border-left-color: #ff4d4f;
}

.log-item-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.log-timestamp {
  font-size: 12px;
  color: #8c8c8c;
  font-family: monospace;
}

.log-source {
  font-size: 12px;
  color: #1890ff;
  font-weight: 500;
}

.log-item-content {
  margin-bottom: 4px;
}

.log-message {
  word-wrap: v-bind('settings.wordWrap ? "break-word" : "normal"');
  white-space: v-bind('settings.wordWrap ? "pre-wrap" : "pre"');
  line-height: 1.4;
}

.log-message :deep(mark) {
  background: #fff566;
  padding: 0 2px;
  border-radius: 2px;
}

.log-details {
  margin-top: 8px;
  padding: 8px;
  background: #f8f8f8;
  border-radius: 4px;
  font-size: 12px;
}

.log-stack,
.log-context,
.log-metadata {
  margin-bottom: 8px;
}

.log-stack pre,
.log-context pre,
.log-metadata pre {
  margin: 4px 0 0 0;
  padding: 8px;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  overflow-x: auto;
  font-size: 11px;
  line-height: 1.3;
}

.log-item-actions {
  position: absolute;
  top: 8px;
  right: 8px;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.log-item:hover .log-item-actions {
  opacity: 1;
}

.log-pagination {
  padding: 16px;
  text-align: center;
  border-top: 1px solid #e8e8e8;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .log-toolbar {
    flex-direction: column;
    gap: 12px;
    align-items: stretch;
  }

  .log-toolbar-left,
  .log-toolbar-right {
    justify-content: center;
  }

  .log-item-header {
    flex-wrap: wrap;
  }

  .log-timestamp {
    order: 3;
    width: 100%;
  }
}
</style>

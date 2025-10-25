<template>
  <CommonPage show-footer>
    <!-- 页面标题和操作区 -->
    <template #action>
      <div class="w-full flex items-center justify-end">
        <!-- 右侧操作区域：连接状态 + 视图切换 + 刷新数据按钮 -->
        <div class="flex items-center gap-10">
          <!-- WebSocket连接状态 -->
          <div class="flex items-center gap-5">
            <NTooltip trigger="hover">
              <template #trigger>
                <div
                  class="connection-indicator"
                  :class="{
                    'connection-indicator--connected': isConnected,
                    'connection-indicator--connecting': isConnecting,
                    'connection-indicator--disconnected': !isConnected && !isConnecting,
                  }"
                ></div>
              </template>
              <span>{{ getWebSocketStatusText() }}</span>
            </NTooltip>
          </div>

          <ViewToggle
            v-model="viewMode"
            :options="viewOptions"
            size="small"
            :show-label="false"
            :icon-size="16"
            align="right"
          />
          <PermissionButton
            permission="GET /api/v2/devices"
            type="primary"
            :loading="loading"
            @click="refreshData"
          >
            <TheIcon icon="material-symbols:refresh" :size="18" class="mr-5" />刷新数据
          </PermissionButton>

          <!-- API连接状态指示器 -->
          <div class="flex items-center gap-5">
            <NTooltip trigger="hover">
              <template #trigger>
                <div
                  class="connection-indicator"
                  :class="{
                    'connection-indicator--connected': connectionStatus === 'connected',
                    'connection-indicator--connecting': connectionStatus === 'connecting',
                    'connection-indicator--disconnected': connectionStatus === 'disconnected',
                  }"
                ></div>
              </template>
              <span>{{ getConnectionStatusText() }}</span>
            </NTooltip>
            <PermissionButton
              v-if="connectionStatus === 'disconnected'"
              permission="GET /api/v2/devices/connection"
              size="small"
              type="primary"
              :loading="loading"
              style="margin-left: 8px"
              @click="retryConnection"
            >
              重试连接
            </PermissionButton>
          </div>
        </div>
      </div>
    </template>

    <!-- 筛选条件 -->
    <NCard class="mb-15" rounded-10>
      <div flex flex-wrap items-center gap-15>
        <QueryBarItem label="设备类型" :label-width="70">
          <NSelect
            v-model:value="filterType"
            style="width: 180px"
            :options="deviceTypeOptions"
            clearable
            placeholder="全部类型"
            @update:value="handleFilterChange"
          />
        </QueryBarItem>
        <QueryBarItem label="状态" :label-width="40">
          <NSelect
            v-model:value="filterStatus"
            style="width: 120px"
            :options="statusOptions"
            clearable
            placeholder="全部状态"
            @update:value="handleFilterChange"
          />
        </QueryBarItem>
        <QueryBarItem label="设备编码" :label-width="70">
          <NInput
            v-model:value="filterDeviceCode"
            clearable
            type="text"
            placeholder="请输入设备编码"
            style="width: 150px"
            @keypress.enter="handleFilterChange"
          />
        </QueryBarItem>
        <QueryBarItem label="设备名称" :label-width="70">
          <NInput
            v-model:value="filterDeviceName"
            clearable
            type="text"
            placeholder="请输入设备名称"
            style="width: 150px"
            @keypress.enter="handleFilterChange"
          />
        </QueryBarItem>
        <QueryBarItem label="位置" :label-width="40">
          <NInput
            v-model:value="filterLocation"
            clearable
            type="text"
            placeholder="请输入位置"
            style="width: 150px"
            @keypress.enter="handleFilterChange"
          />
        </QueryBarItem>

        <!-- 查询操作按钮 -->
        <div class="ml-20 flex items-center gap-10">
          <PermissionButton
            permission="GET /api/v2/devices"
            type="primary"
            @click="handleFilterChange"
          >
            <TheIcon icon="material-symbols:search" :size="16" class="mr-5" />查询
          </PermissionButton>
          <PermissionButton permission="GET /api/v2/devices" @click="resetFilters">
            <TheIcon icon="material-symbols:refresh" :size="16" class="mr-5" />重置
          </PermissionButton>
        </div>
      </div>
    </NCard>

    <!-- 卡片视图 -->
    <div v-if="viewMode === 'card'" class="device-grid">
      <FastPermissionWrapper
        :data="filteredDevices"
        :loading="loading"
        permission="GET /api/v2/devices"
        permission-name="设备监测数据"
        empty-description="当前没有设备监测数据，请检查设备连接状态或联系管理员"
        loading-text="正在加载设备监测数据..."
        @refresh="refreshData"
        @contact="handleContactAdmin"
      >
        <template #default="{ data, loading: dataLoading }">
          <!-- 骨架屏加载状态 -->
          <template v-if="dataLoading">
            <!-- 加载进度提示 -->
            <div v-if="loadingProgress" class="col-span-full mb-4 text-center">
              <NSpin size="small" class="mr-2" />
              <span class="text-gray-600">{{ loadingProgress }}</span>
            </div>
            <DeviceCardSkeleton v-for="n in 20" :key="n" />
          </template>

          <!-- 真实设备卡片 -->
          <template v-else>
        <NCard
          v-for="device in filteredDevices"
          :key="device.id"
          class="device-card"
          :class="getDeviceCardClass(device.device_status)"
          hoverable
          @click="showDeviceDetails(device)"
        >
          <!-- 设备状态指示器 -->
          <div class="status-indicator" :class="getStatusClass(device.device_status)"></div>

          <!-- 设备基本信息 -->
          <div class="device-header">
            <div class="device-info">
              <h3 class="device-name">{{ device.name || device.id }}</h3>
              <p class="device-id">{{ device.id }}</p>
            </div>
            <div class="device-type">
              <NTag :type="getDeviceTypeTagType(device.device_type)" size="small">
                {{ getDeviceTypeText(device.device_type) }}
              </NTag>
            </div>
          </div>

          <!-- 设备状态 -->
          <div class="device-status">
            <template v-if="realtimeDataLoading">
              <NSkeleton text :repeat="1" style="width: 80px; height: 24px; border-radius: 12px" />
            </template>
            <template v-else>
              <NTag :type="getStatusTagType(device.device_status)" size="medium">
                {{ getStatusText(device.device_status) }}
              </NTag>
            </template>
          </div>

          <!-- 设备监控数据 -->
          <div class="monitoring-data">
            <!-- 实时数据加载状态 -->
            <template v-if="realtimeDataLoading">
              <div class="data-row">
                <span class="data-label">⚡ 预设电流:</span>
                <NSkeleton text :repeat="1" style="width: 60px; height: 16px" />
                <span class="data-label ml-20">🔌 预设电压:</span>
                <NSkeleton text :repeat="1" style="width: 60px; height: 16px" />
              </div>
              <div class="data-row">
                <span class="data-label">⚡ 焊接电流:</span>
                <NSkeleton text :repeat="1" style="width: 60px; height: 16px" />
                <span class="data-label ml-20">🔌 焊接电压:</span>
                <NSkeleton text :repeat="1" style="width: 60px; height: 16px" />
              </div>
            </template>
            <!-- 实时数据已加载 -->
            <template v-else>
              <div class="data-row">
                <span class="data-label">⚡ 预设电流:</span>
                <span class="data-value">{{ device.preset_current ?? '--' }} A</span>
                <span class="data-label ml-20">🔌 预设电压:</span>
                <span class="data-value">{{ device.preset_voltage ?? '--' }} V</span>
              </div>
              <div class="data-row">
                <span class="data-label">⚡ 焊接电流:</span>
                <span class="data-value">{{ device.welding_current ?? '--' }} A</span>
                <span class="data-label ml-20">🔌 焊接电压:</span>
                <span class="data-value">{{ device.welding_voltage ?? '--' }} V</span>
              </div>
            </template>
          </div>

          <!-- 设备位置 -->
          <div class="device-location">
            <TheIcon icon="material-symbols:location-on" :size="14" class="mr-5" />
            {{ device.location || '未设置' }}
          </div>

          <!-- 操作按钮区域 -->
          <div class="device-actions mt-4 flex flex-col gap-2 px-4">
            <PermissionButton
              permission="GET /api/v2/devices/{device_id}/charts"
              class="w-full"
              type="default"
              size="small"
              @click.stop="showDeviceCharts(device)"
            >
              <TheIcon icon="material-symbols:monitoring" :size="14" class="mr-5" />
              查看图表
            </PermissionButton>
            <PermissionButton
              permission="GET /api/v2/devices/{device_id}"
              class="w-full"
              type="primary"
              size="small"
              secondary
              @click.stop="showDeviceDetails(device)"
            >
              <TheIcon icon="material-symbols:analytics" :size="14" class="mr-5" />
              分析设备
            </PermissionButton>
          </div>
        </NCard>
          </template>
        </template>
      </FastPermissionWrapper>
    </div>

    <!-- 表格视图 -->
    <div v-else-if="viewMode === 'table'">
      <FastPermissionWrapper
        :data="filteredDevices"
        :loading="loading"
        permission="GET /api/v2/devices"
        permission-name="设备监测数据"
        empty-description="当前没有设备监测数据，请检查设备连接状态或联系管理员"
        loading-text="正在加载设备监测数据..."
        @refresh="refreshData"
        @contact="handleContactAdmin"
      >
        <template #default="{ data, loading: dataLoading }">
          <!-- 表格加载状态 -->
          <div v-if="dataLoading" class="py-20 text-center">
            <NSpin size="large" />
            <p class="mt-10 text-gray-500">{{ loadingProgress || '正在加载设备数据...' }}</p>
          </div>

          <!-- 数据表格 -->
          <NDataTable
            v-else
            :columns="tableColumns"
            :data="data"
            :pagination="false"
            :bordered="false"
            striped
            size="medium"
            @row-click="showDeviceDetails"
          />
        </template>
      </FastPermissionWrapper>
    </div>

    <!-- 设备详情弹窗 -->
    <NModal
      v-model:show="detailModalVisible"
      preset="card"
      :title="
        selectedDevice ? `${selectedDevice.name || selectedDevice.id} - 设备详情` : '设备详情'
      "
      size="huge"
      :mask-closable="false"
      class="device-detail-modal"
    >
      <div v-if="selectedDevice" class="device-detail">
        <!-- 设备状态概览卡片 -->
        <div class="device-overview mb-16">
          <div class="overview-header">
            <div class="device-title">
              <TheIcon
                icon="material-symbols:precision-manufacturing"
                :size="24"
                class="device-icon"
              />
              <div class="title-info">
                <h3 class="device-name">{{ selectedDevice.name || selectedDevice.id }}</h3>
                <p class="device-subtitle">
                  {{ getDeviceTypeText(selectedDevice.device_type) }} · ID: {{ selectedDevice.id }}
                </p>
              </div>
            </div>
            <div class="header-right">
              <div class="status-badge">
                <NTag
                  :type="getStatusTagType(selectedDevice.device_status)"
                  size="large"
                  :bordered="false"
                >
                  <template #icon>
                    <TheIcon
                      :icon="
                        selectedDevice.device_status === 1
                          ? 'material-symbols:play-circle'
                          : 'material-symbols:pause-circle'
                      "
                    />
                  </template>
                  {{ getStatusText(selectedDevice.device_status) }}
                </NTag>
              </div>
            </div>
          </div>
        </div>

        <div class="detail-content">
          <!-- 2x2 网格布局 -->
          <div class="detail-grid">
            <!-- 基本信息 -->
            <NCard title="基本信息" class="info-card basic-info">
              <template #header-extra>
                <TheIcon icon="material-symbols:info" :size="16" class="text-blue-500" />
              </template>
              <div class="info-grid">
                <div class="info-item">
                  <div class="info-label">
                    <TheIcon icon="material-symbols:badge" :size="14" />
                    设备名称
                  </div>
                  <div class="info-value">{{ selectedDevice.name || selectedDevice.id }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    <TheIcon icon="material-symbols:tag" :size="14" />
                    设备编码
                  </div>
                  <div class="info-value">{{ selectedDevice.id }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    <TheIcon icon="material-symbols:category" :size="14" />
                    设备类型
                  </div>
                  <div class="info-value">
                    <NTag :type="getDeviceTypeTagType(selectedDevice.device_type)" size="small">
                      {{ getDeviceTypeText(selectedDevice.device_type) }}
                    </NTag>
                  </div>
                </div>
              </div>
            </NCard>

            <!-- 设备状态 -->
            <NCard title="设备状态" class="info-card status-info">
              <template #header-extra>
                <TheIcon icon="material-symbols:timeline" :size="16" class="text-orange-500" />
              </template>
              <div class="status-content">
                <div class="status-main">
                  <div class="status-indicator">
                    <div
                      class="status-dot"
                      :class="getStatusClass(selectedDevice.device_status)"
                    ></div>
                    <div class="status-info">
                      <div class="status-time">{{ formatDate(new Date()) }}</div>
                      <NTag :type="getStatusTagType(selectedDevice.device_status)" size="medium">
                        {{ getStatusText(selectedDevice.device_status) }}
                      </NTag>
                      <div class="status-description">
                        {{ getDeviceStatusDescription(selectedDevice.device_status) }}
                      </div>
                    </div>
                  </div>
                </div>
                <!-- 实时监控数据 -->
                <div class="status-metrics">
                  <div class="status-metric current">
                    <div class="metric-label">
                      <TheIcon icon="material-symbols:electric-bolt" :size="14" />
                      电流
                    </div>
                    <div class="metric-values">
                      <span class="preset">{{ selectedDevice.preset_current ?? '--' }}A</span>
                      <span class="separator">/</span>
                      <span class="actual">{{ selectedDevice.welding_current ?? '--' }}A</span>
                    </div>
                  </div>
                  <div class="status-metric voltage">
                    <div class="metric-label">
                      <TheIcon icon="material-symbols:flash-on" :size="14" />
                      电压
                    </div>
                    <div class="metric-values">
                      <span class="preset">{{ selectedDevice.preset_voltage ?? '--' }}V</span>
                      <span class="separator">/</span>
                      <span class="actual">{{ selectedDevice.welding_voltage ?? '--' }}V</span>
                    </div>
                  </div>
                </div>
                <div class="status-meta">
                  <div class="update-time">
                    <TheIcon icon="material-symbols:schedule" :size="14" />
                    <span
                      >数据更新：{{
                        selectedDevice.timestamp ? formatDate(selectedDevice.timestamp) : '暂无数据'
                      }}</span
                    >
                  </div>
                </div>
              </div>
            </NCard>

            <!-- 工作信息 -->
            <NCard title="工作信息" class="info-card work-info">
              <template #header-extra>
                <TheIcon icon="material-symbols:work" :size="16" class="text-green-500" />
              </template>
              <div class="info-grid">
                <div class="info-item">
                  <div class="info-label">
                    <TheIcon icon="material-symbols:group" :size="14" />
                    所属班组
                  </div>
                  <div class="info-value">{{ selectedDevice.team_name || '--' }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    <TheIcon icon="material-symbols:person" :size="14" />
                    操作员
                  </div>
                  <div class="info-value">{{ selectedDevice.operator || '--' }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    <TheIcon icon="material-symbols:badge" :size="14" />
                    员工ID
                  </div>
                  <div class="info-value">{{ selectedDevice.staff_id || '--' }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    <TheIcon icon="material-symbols:inventory-2" :size="14" />
                    工件ID
                  </div>
                  <div class="info-value">{{ selectedDevice.workpiece_id || '--' }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    <TheIcon icon="material-symbols:lock" :size="14" />
                    锁定状态
                  </div>
                  <div class="info-value">
                    <NTag
                      :type="selectedDevice.lock_status === 1 ? 'error' : 'success'"
                      size="small"
                    >
                      <template #icon>
                        <TheIcon
                          :icon="
                            selectedDevice.lock_status === 1
                              ? 'material-symbols:lock'
                              : 'material-symbols:lock-open'
                          "
                        />
                      </template>
                      {{ selectedDevice.lock_status === 1 ? '已锁定' : '未锁定' }}
                    </NTag>
                  </div>
                </div>
              </div>
            </NCard>

            <!-- 工艺参数 -->
            <NCard title="工艺参数" class="info-card process-info">
              <template #header-extra>
                <TheIcon icon="material-symbols:settings" :size="16" class="text-purple-500" />
              </template>
              <div class="info-grid">
                <div class="info-item">
                  <div class="info-label">
                    <TheIcon icon="material-symbols:science" :size="14" />
                    材料
                  </div>
                  <div class="info-value">{{ selectedDevice.material || '--' }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    <TheIcon icon="material-symbols:linear-scale" :size="14" />
                    焊丝直径
                  </div>
                  <div class="info-value">
                    {{ selectedDevice.wire_diameter ? `${selectedDevice.wire_diameter} mm` : '--' }}
                  </div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    <TheIcon icon="material-symbols:air" :size="14" />
                    气体类型
                  </div>
                  <div class="info-value">{{ selectedDevice.gas_type || '--' }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    <TheIcon icon="material-symbols:build" :size="14" />
                    焊接方法
                  </div>
                  <div class="info-value">{{ selectedDevice.weld_method || '--' }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">
                    <TheIcon icon="material-symbols:tune" :size="14" />
                    焊接控制
                  </div>
                  <div class="info-value">{{ selectedDevice.weld_control || '--' }}</div>
                </div>
              </div>
            </NCard>
          </div>
        </div>
      </div>

      <template #action>
        <div class="modal-actions">
          <NButton quaternary @click="detailModalVisible = false">
            <template #icon>
              <TheIcon icon="material-symbols:close" />
            </template>
            关闭
          </NButton>
          <PermissionButton
            permission="GET /api/v2/devices/{device_id}"
            type="primary"
            @click="refreshDeviceDetail"
          >
            <template #icon>
              <TheIcon icon="material-symbols:refresh" />
            </template>
            刷新数据
          </PermissionButton>
        </div>
      </template>
    </NModal>

    <!-- 分页组件 -->
    <div v-if="filteredDevices.length > 0" class="pagination-container">
      <NPagination
        v-model:page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :item-count="pagination.itemCount"
        :page-sizes="pagination.pageSizes"
        :show-size-picker="pagination.showSizePicker"
        :show-quick-jumper="pagination.showQuickJumper"
        :prefix="pagination.prefix"
        :suffix="pagination.suffix"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </div>
  </CommonPage>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, h } from 'vue'
import {
  NButton,
  NCard,
  NSelect,
  NInput,
  NTag,
  NModal,
  NSpin,
  NDataTable,
  NPagination,
  NSkeleton,
  useMessage,
} from 'naive-ui'
import { useRouter } from 'vue-router'
import { useUserStore, usePermissionStore } from '@/store'

import PermissionButton from '@/components/common/PermissionButton.vue'
import CommonPage from '@/components/page/CommonPage.vue'
import QueryBarItem from '@/components/page/QueryBarItem.vue'
import TheIcon from '@/components/icon/TheIcon.vue'
import ViewToggle from '@/components/common/ViewToggle.vue'
import DeviceCardSkeleton from '@/components/card/DeviceCardSkeleton.vue'
import FastPermissionWrapper from '@/components/Permission/FastPermissionWrapper.vue'
import { useDeviceWebSocket } from '@/composables/useWebSocket'
import {
  statusOptions,
  viewOptions,
  getDeviceTypeText,
  getDeviceTypeTagType,
  normalizeDeviceStatus,
  getStatusText,
  getStatusTagType,
  getDeviceCardClass,
  getStatusClass,
} from '@/utils/device-helpers'

import { formatDate } from '@/utils'
import api, { deviceApi } from '@/api'
import deviceV2Api from '@/api/device-v2'

defineOptions({ name: '设备实时监测' })

// 消息提示
const message = useMessage()

// 路由
const router = useRouter()

// Store
const userStore = useUserStore()
const permissionStore = usePermissionStore()

// 响应式数据
const devices = ref([])
const allDevices = ref([]) // 存储所有设备数据
const loading = ref(false)
const loadingProgress = ref('') // 加载进度提示
// 移除设备列表缓存相关变量 - 现在直接从WebSocket数据构建设备对象
const REALTIME_CACHE_DURATION = 2 * 60 * 1000 // 实时数据缓存2分钟
const realtimeDataCache = ref(new Map()) // 实时数据缓存
const realtimeCacheTimestamps = ref(new Map()) // 实时数据缓存时间戳
const preloadedPages = ref(new Set()) // 已预加载的页面
const realtimeDataLoading = ref(false) // 实时数据加载状态
const filterType = ref('welding') // 默认选择焊机类型
const filterStatus = ref(null)
const filterLocation = ref('')
const filterDeviceCode = ref('') // 设备编码筛选
const filterDeviceName = ref('') // 设备名称筛选
const searchKeyword = ref('')
const detailModalVisible = ref(false)
const selectedDevice = ref(null)
const viewMode = ref('card') // 视图模式：'card' 或 'table'
const deviceTypes = ref([]) // 设备类型列表
const deviceSummary = ref({}) // 设备状态汇总
const error = ref(null) // 错误信息
const connectionStatus = ref('unknown') // 连接状态: 'connected', 'disconnected', 'unknown'
const retryCount = ref(0) // 重试次数
const maxRetries = 3 // 最大重试次数

// 分页数据
const pagination = ref({
  page: 1,
  pageSize: 20, // 每页显示20条记录
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [20, 24, 48, 96],
  showQuickJumper: true,
  prefix: ({ itemCount }) => `共 ${itemCount} 条`,
  suffix: ({ startIndex, endIndex }) => `显示 ${startIndex}-${endIndex} 条`,
})

// 设备类型选项 - 只从API获取，不使用硬编码
const deviceTypeOptions = computed(() => {
  return deviceTypes.value.map((type) => ({
    label: type.type_name,
    value: type.type_code,
  }))
})

// 过滤后的设备列表（用于分页计算）
const filteredAllDevices = computed(() => {
  return allDevices.value.filter((device) => {
    if (filterType.value && device.device_type !== filterType.value) return false
    if (filterStatus.value && normalizeDeviceStatus(device.device_status) !== filterStatus.value)
      return false
    if (filterLocation.value && !device.location?.includes(filterLocation.value)) return false
    if (filterDeviceCode.value && !device.id?.toString().includes(filterDeviceCode.value))
      return false
    if (filterDeviceName.value && !device.name?.includes(filterDeviceName.value)) return false
    return true
  })
})

// 当前页显示的设备列表
const filteredDevices = computed(() => {
  const filtered = filteredAllDevices.value
  // pagination.value.itemCount = filtered.length // 注释掉，避免覆盖真实设备总数

  const start = (pagination.value.page - 1) * pagination.value.pageSize
  const end = start + pagination.value.pageSize
  return filtered.slice(start, end)
})

// 表格列配置
const tableColumns = [
  {
    title: '设备名称',
    key: 'name',
    width: 150,
    ellipsis: {
      tooltip: true,
    },
  },
  {
    title: '设备ID',
    key: 'id',
    width: 120,
  },
  {
    title: '设备类型',
    key: 'device_type',
    width: 120,
    render(row) {
      return h(
        NTag,
        {
          type: getDeviceTypeTagType(row.device_type),
          size: 'small',
        },
        {
          default: () => getDeviceTypeText(row.device_type),
        }
      )
    },
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render(row) {
      return h(
        NTag,
        {
          type: getStatusTagType(row.device_status),
          size: 'small',
        },
        {
          default: () => getStatusText(row.device_status),
        }
      )
    },
  },
  {
    title: '预设电流',
    key: 'preset_current',
    width: 100,
    render(row) {
      return `${row.preset_current ?? '--'} A`
    },
  },
  {
    title: '预设电压',
    key: 'preset_voltage',
    width: 100,
    render(row) {
      return `${row.preset_voltage ?? '--'} V`
    },
  },
  {
    title: '焊接电流',
    key: 'welding_current',
    width: 100,
    render(row) {
      return `${row.welding_current ?? '--'} A`
    },
  },
  {
    title: '焊接电压',
    key: 'welding_voltage',
    width: 100,
    render(row) {
      return `${row.welding_voltage ?? '--'} V`
    },
  },
  {
    title: '车间班组',
    key: 'team_name',
    width: 120,
    ellipsis: {
      tooltip: true,
    },
    render(row) {
      return row.team_name || '--'
    },
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render(row) {
      return h(
        PermissionButton,
        {
          resource: 'device',
          action: 'read',
          size: 'small',
          type: 'primary',
          secondary: true,
          onClick: (e) => {
            e.stopPropagation()
            showDeviceDetails(row)
          },
        },
        {
          default: () => '查看详情',
        }
      )
    },
  },
]

// 计算当前页设备编码列表（用于WebSocket订阅）
const currentPageDeviceCodes = computed(() => {
  // 确保设备编码始终为字符串类型，并过滤掉无效值
  return devices.value
    .map((device) => {
      const deviceCode = device.id || device.device_code
      return deviceCode ? String(deviceCode) : null
    })
    .filter((code) => code !== null)
})

// 缓存WebSocket数据，用于设备列表加载完成后处理
let cachedWebSocketData = null

// 处理WebSocket数据的核心逻辑 - 重构版本：直接从实时数据构建设备对象
function processWebSocketData(data) {
  // 调试：检查WebSocket数据的字段结构
  if (data.length > 0) {
    console.log('WebSocket数据样本:', data[0])
    console.log('WebSocket数据字段:', Object.keys(data[0]))
  }

  // 直接从WebSocket数据构建设备对象数组
  const deviceList = data
    .map((item) => {
      // 调试：检查每个WebSocket数据项的关键字段
      console.log('WebSocket原始数据项:', item)
      console.log('设备名称相关字段:', {
        device_name: item.device_name,
        name: item.name,
        device_code: item.device_code,
      })
      console.log('关键字段检查:', {
        device_code: item.device_code,
        preset_current: item.preset_current,
        preset_voltage: item.preset_voltage,
        weld_current: item.weld_current,
        weld_voltage: item.weld_voltage,
        device_status: item.device_status,
        team_name: item.team_name,
        operator: item.operator,
        material: item.material,
      })

      if (!item.device_code) {
        console.warn('WebSocket数据项缺少device_code字段:', item)
        return null
      }

      // 从实时数据构建完整的设备对象
      const device = {
        // 基础标识信息
        id: item.device_code, // 使用设备编码作为主要标识符
        name: item.device_name || item.name || '', // 优先使用device_name，其次使用name，如果都为空则显示空字符串
        device_type: item.device_type || item.type_code || 'welding', // 设备类型，优先使用device_type，其次使用type_code
        ip_address: item.ip_address || '未知', // IP地址
        location: item.location || item.team_name || '未设置', // 位置信息，优先使用location，其次使用team_name

        // 实时监控数据 - 包含TDengine中的所有数值字段
        preset_current: item.preset_current,
        preset_voltage: item.preset_voltage,
        welding_current: item.weld_current,
        welding_voltage: item.weld_voltage,
        device_status: item.device_status,

        // 扩展的TDengine字段
        team_name: item.team_name,
        lock_status: item.lock_status,
        material: item.material,
        wire_diameter: item.wire_diameter,
        gas_type: item.gas_type,
        weld_method: item.weld_method,
        weld_control: item.weld_control,
        staff_id: item.staff_id,
        workpiece_id: item.workpiece_id,
        ip_quality: item.ip_quality,
        operator: item.operator,
        timestamp: item.ts,

        // 时间戳
        created_at: item.ts || new Date().toISOString(),
        updated_at: item.ts || new Date().toISOString(),
      }

      // 设置设备状态
      device.status = getDeviceStatus(device)
      if (!device.device_status) {
        device.device_status = device.status
      }

      return device
    })
    .filter((device) => device !== null) // 过滤掉无效的设备对象

  console.log(`从WebSocket数据构建了 ${deviceList.length} 个设备对象`)

  // 更新allDevices数组
  allDevices.value = deviceList

  // 调试：检查构建的设备数据
  if (allDevices.value.length > 0) {
    const sampleDevice = allDevices.value[0]
    console.log('构建的设备样本:', sampleDevice)
    console.log('设备样本的基本信息:', {
      id: sampleDevice.id,
      name: sampleDevice.name,
      device_type: sampleDevice.device_type,
      location: sampleDevice.location,
    })
    console.log('设备样本的实时数据字段:', {
      preset_current: sampleDevice.preset_current,
      welding_current: sampleDevice.welding_current,
      device_status: sampleDevice.device_status,
      status: sampleDevice.status,
      team_name: sampleDevice.team_name,
      operator: sampleDevice.operator,
      material: sampleDevice.material,
    })
  }

  // 重新应用筛选和分页，更新devices.value
  applyFilters()

  // 调试：检查当前页显示的设备数据
  console.log('filteredDevices数量:', filteredDevices.value.length)
  if (filteredDevices.value.length > 0) {
    const currentPageSample = filteredDevices.value[0]
    console.log('当前页设备样本(filteredDevices):', currentPageSample)
    console.log('当前页设备完整信息:', {
      name: currentPageSample.name,
      id: currentPageSample.id,
      device_type: currentPageSample.device_type,
      location: currentPageSample.location,
      preset_current: currentPageSample.preset_current,
      welding_current: currentPageSample.welding_current,
      device_status: currentPageSample.device_status,
      status: currentPageSample.status,
      team_name: currentPageSample.team_name,
      operator: currentPageSample.operator,
    })
  } else {
    console.warn('filteredDevices为空，检查筛选逻辑')
  }
}

// WebSocket连接
const {
  isConnected,
  isConnecting,
  error: wsError,
  deviceData,
  deviceSummary: wsSummary,
  subscribeDeviceType,
  unsubscribeDeviceType,
  requestRefresh,
} = useDeviceWebSocket({
  deviceCodes: currentPageDeviceCodes,
  onDataUpdate: (data) => {
    console.log('WebSocket数据更新:', data)
    console.log('WebSocket数据数量:', Array.isArray(data) ? data.length : 0)

    // 确保数据格式正确
    if (Array.isArray(data)) {
      processWebSocketData(data)
    } else {
      console.warn('WebSocket数据格式不正确:', data)
    }
  },
  onError: (err) => {
    console.error('WebSocket错误:', err)
    message.error('实时数据连接异常，请检查网络连接')
  },
  onOpen: () => {
    console.log('实时数据连接已建立')
    message.success('实时数据连接已建立')
  },
})

// 设备类型缓存
let deviceTypesCache = null
let deviceTypesCacheTime = 0
const DEVICE_TYPES_CACHE_DURATION = 5 * 60 * 1000 // 5分钟缓存

/**
 * 加载设备类型列表 - 性能优化版本
 */
async function loadDeviceTypes() {
  const startTime = performance.now()

  try {
    // 检查缓存
    const now = Date.now()
    if (deviceTypesCache && now - deviceTypesCacheTime < DEVICE_TYPES_CACHE_DURATION) {
      console.log('使用缓存的设备类型数据')
      deviceTypes.value = deviceTypesCache
      return
    }

    console.log('开始加载设备类型...')

    // 移除不必要的延迟，直接调用API
    // 调用API（使用Promise.race实现超时控制）
    // 不包含统计数据以提高响应速度
    const apiPromise = deviceV2Api.deviceTypes.list({ include_counts: false })
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error('API调用超时'))
      }, 15000) // 增加超时时间到15秒，避免网络延迟导致的超时
    })

    const response = await Promise.race([apiPromise, timeoutPromise])

    if (response && response.data && Array.isArray(response.data)) {
      deviceTypes.value = response.data
      // 更新缓存
      deviceTypesCache = response.data
      deviceTypesCacheTime = now

      const loadTime = performance.now() - startTime
      console.log(
        `设备类型加载成功，耗时: ${loadTime.toFixed(2)}ms，获取到 ${
          response.data.length
        } 个设备类型`
      )
    } else {
      throw new Error('API返回数据格式不正确')
    }
  } catch (err) {
    const loadTime = performance.now() - startTime
    console.error(`设备类型加载失败，耗时: ${loadTime.toFixed(2)}ms`, err)

    // 提供更详细的错误信息
    let errorMsg = '获取设备类型失败'
    if (err.message === 'API调用超时') {
      errorMsg = '设备类型加载超时，正在使用默认配置'
      console.warn('设备类型API调用超时，可能存在网络问题或后端性能问题')
      message.info('设备类型加载较慢，已切换到默认配置')
    } else if (err.code === 'ECONNABORTED') {
      errorMsg = '网络连接超时，使用默认配置'
      message.warning(errorMsg)
    } else if (err.message) {
      errorMsg = `获取设备类型失败: ${err.message}`
      message.error(errorMsg)
    } else {
      message.warning(errorMsg)
    }

    // 使用默认类型选项作为降级处理
    const defaultTypes = [
      { type_code: 'welding', type_name: '焊接设备' },
      { type_code: 'cutting', type_name: '切割设备' },
      { type_code: 'assembly', type_name: '装配设备' },
    ]

    deviceTypes.value = defaultTypes

    // 缓存默认类型，避免重复失败
    if (!deviceTypesCache) {
      deviceTypesCache = defaultTypes
      deviceTypesCacheTime = Date.now()
    }
  }
}

/**
 * 检查网络连接状态
 */
async function checkNetworkConnection() {
  try {
    // 尝试访问设备类型接口作为健康检查
    const response = await deviceV2Api.deviceTypes.list()
    return response && response.data
  } catch (error) {
    console.warn('网络连接检查失败:', error)
    return false
  }
}

// 移除设备列表缓存相关函数 - 现在直接从WebSocket数据构建设备对象

/**
 * 清除实时数据缓存
 */
function clearRealtimeCache() {
  realtimeDataCache.value.clear()
  realtimeCacheTimestamps.value.clear()
  preloadedPages.value.clear()
  console.log('实时数据缓存已清除')
}

/**
 * 清理过期的实时数据缓存
 */
function cleanExpiredRealtimeCache() {
  const now = Date.now()
  const expiredKeys = []

  realtimeCacheTimestamps.value.forEach((timestamp, key) => {
    if (now - timestamp > REALTIME_CACHE_DURATION) {
      expiredKeys.push(key)
    }
  })

  expiredKeys.forEach((key) => {
    realtimeDataCache.value.delete(key)
    realtimeCacheTimestamps.value.delete(key)
  })

  if (expiredKeys.length > 0) {
    console.log(`清理了 ${expiredKeys.length} 个过期的实时数据缓存`)
  }
}

/**
 * 预加载下一页数据
 */
async function preloadNextPageData() {
  const currentPage = pagination.value.page
  const nextPage = currentPage + 1
  const totalPages = Math.ceil(pagination.value.itemCount / pagination.value.pageSize)

  // 如果下一页不存在或已预加载，则跳过
  if (nextPage > totalPages || preloadedPages.value.has(nextPage)) {
    return
  }

  try {
    console.log(`预加载第${nextPage}页数据`)

    // 获取下一页的设备列表
    const filteredDevices = getFilteredDevices()
    const startIndex = (nextPage - 1) * pagination.value.pageSize
    const endIndex = startIndex + pagination.value.pageSize
    const nextPageDevices = filteredDevices.slice(startIndex, endIndex)

    if (nextPageDevices.length === 0) {
      return
    }

    // 获取设备编码
    const deviceCodes = nextPageDevices
      .map((device) => {
        const deviceCode = device.id || device.device_code
        return deviceCode ? String(deviceCode) : null
      })
      .filter((code) => code !== null)

    // 预加载实时数据
    const typeCode = filterType.value || 'welding'
    const batchSize = 30
    const batches = []
    for (let i = 0; i < deviceCodes.length; i += batchSize) {
      batches.push(deviceCodes.slice(i, i + batchSize))
    }

    const batchPromises = batches.map(async (batch) => {
      const params = {
        type_code: typeCode,
        device_codes: batch,
      }
      return await deviceV2Api.devices.getRealtimeMonitoring(params)
    })

    const batchResponses = await Promise.all(batchPromises)

    // 缓存预加载的数据
    const cacheTime = Date.now()
    for (const response of batchResponses) {
      if (response.data && Array.isArray(response.data)) {
        response.data.forEach((item) => {
          if (item.device_code) {
            realtimeDataCache.value.set(item.device_code, item)
            realtimeCacheTimestamps.value.set(item.device_code, cacheTime)
          }
        })
      }
    }

    // 标记该页已预加载
    preloadedPages.value.add(nextPage)
    console.log(`第${nextPage}页数据预加载完成`)
  } catch (error) {
    console.warn('预加载下一页数据失败:', error)
  }
}

// 移除loadDeviceList函数 - 现在直接从WebSocket数据构建设备对象

/**
 * 加载设备实时数据 (已废弃)
 * 现在设备数据完全通过WebSocket实时推送，此函数仅保留用于向后兼容
 */
async function loadDevices() {
  console.warn('loadDevices函数已废弃，现在完全依赖WebSocket数据构建设备列表')

  // 如果没有设备数据，应用筛选显示空结果
  if (allDevices.value.length === 0) {
    applyFilters()
  }

  loading.value = false
}

/**
 * 根据设备数据判断设备状态
 */
function getDeviceStatus(deviceData) {
  // 根据实际业务逻辑判断设备状态
  if (!deviceData.timestamp && !deviceData.ts) {
    return 'inactive'
  }

  const timestamp = deviceData.timestamp || deviceData.ts
  const lastUpdate = new Date(timestamp)
  const now = new Date()
  const diffMinutes = (now - lastUpdate) / (1000 * 60)

  // 如果超过5分钟没有数据更新，认为离线
  if (diffMinutes > 5) {
    return 'inactive'
  }

  // 根据TDengine中的device_status字段判断设备状态
  if (deviceData.device_status) {
    const status = deviceData.device_status.toLowerCase()
    switch (status) {
      case '焊接':
      case 'welding':
      case '待机':
      case 'standby':
        return 'active'
      case '报警':
      case 'alarm':
      case '故障':
      case 'fault':
        return 'fault'
      case '关机':
      case 'shutdown':
      case '离线':
      case 'offline':
        return 'inactive'
      case '维护':
      case 'maintenance':
        return 'maintenance'
      default:
        return 'active'
    }
  }

  // 根据设备数据判断是否故障（兼容旧逻辑）
  if (deviceData.alarm_status || deviceData.error_code) {
    return 'fault'
  }

  // 检查是否处于维护模式（兼容旧逻辑）
  if (deviceData.maintenance_mode) {
    return 'maintenance'
  }

  return 'active'
}

/**
 * 生成模拟设备数据
 */
function generateMockDevices() {
  return [
    {
      id: 'WD001',
      name: '焊接机器人-01',
      ip_address: '192.168.1.101',
      device_type: 'welding',
      status: 'active',
      device_status: 'active',
      location: '生产线A-工位1',
      preset_current: '275.0',
      preset_voltage: '26.5',
      welding_current: '273.2',
      welding_voltage: '26.1',
      created_at: new Date().toISOString(),
    },
    {
      id: 'WD002',
      name: '焊接机器人-02',
      ip_address: '192.168.1.102',
      device_type: 'welding',
      status: 'active',
      device_status: 'active',
      location: '生产线A-工位2',
      preset_current: '280.0',
      preset_voltage: '27.0',
      welding_current: '278.5',
      welding_voltage: '26.8',
      created_at: new Date().toISOString(),
    },
    {
      id: 'WD003',
      name: '焊接工作站-01',
      ip_address: '192.168.1.103',
      device_type: 'welding',
      status: 'maintenance',
      device_status: 'maintenance',
      location: '生产线B-工位1',
      preset_current: '270.0',
      preset_voltage: '26.0',
      welding_current: '0.0',
      welding_voltage: '0.0',
      created_at: new Date().toISOString(),
    },
  ]
}
/**
 * 刷新数据
 */
function refreshData(forceReload = false) {
  // 如果强制重新加载，清除缓存
  if (forceReload) {
    clearRealtimeCache()
  }

  // 重构后的刷新逻辑：仅依赖WebSocket数据
  if (forceReload || allDevices.value.length === 0) {
    console.log('执行完整数据重新加载 - 等待WebSocket数据')
    // 清空当前设备列表，等待WebSocket数据重新构建
    allDevices.value = []
    devices.value = []
    // WebSocket会自动推送数据并通过processWebSocketData重新构建设备列表
  } else {
    console.log('数据刷新 - 依赖WebSocket实时推送')
    // 现在完全依赖WebSocket数据，无需手动调用API
  }
}

/**
 * 获取筛选后的设备列表
 */
function getFilteredDevices() {
  let filtered = [...allDevices.value]

  // 按设备类型筛选
  if (filterType.value) {
    filtered = filtered.filter((device) => device.device_type === filterType.value)
  }

  // 按设备状态筛选
  if (filterStatus.value) {
    filtered = filtered.filter((device) => {
      const normalizedStatus = normalizeDeviceStatus(device.device_status)
      return normalizedStatus === filterStatus.value
    })
  }

  // 按设备位置筛选
  if (filterLocation.value) {
    filtered = filtered.filter(
      (device) => device.location && device.location.includes(filterLocation.value)
    )
  }

  // 按设备编码筛选
  if (filterDeviceCode.value) {
    filtered = filtered.filter(
      (device) => device.id && device.id.toString().includes(filterDeviceCode.value)
    )
  }

  // 按设备名称筛选
  if (filterDeviceName.value) {
    filtered = filtered.filter(
      (device) => device.name && device.name.includes(filterDeviceName.value)
    )
  }

  // 按关键词搜索
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase()
    filtered = filtered.filter(
      (device) =>
        device.name.toLowerCase().includes(keyword) ||
        device.id.toLowerCase().includes(keyword) ||
        (device.location && device.location.toLowerCase().includes(keyword))
    )
  }

  return filtered
}

/**
 * 应用筛选条件
 */
function applyFilters() {
  const filtered = getFilteredDevices()

  // 计算分页
  const startIndex = (pagination.value.page - 1) * pagination.value.pageSize
  const endIndex = startIndex + pagination.value.pageSize

  devices.value = filtered.slice(startIndex, endIndex)
  pagination.value.itemCount = filtered.length

  console.log('筛选结果:', filtered.length, '个设备，当前页:', devices.value.length, '个设备')
}

/**
 * 处理筛选条件变化
 */
function handleFilterChange() {
  // 筛选条件变化时重置到第一页
  pagination.value.page = 1

  // 基于内存数据进行筛选和分页
  applyFilters()
}

// 监听设备类型变化，重新订阅WebSocket数据
watch(filterType, (newType, oldType) => {
  if (newType !== oldType && newType) {
    console.log('设备类型变化，重新订阅WebSocket数据:', { from: oldType, to: newType })

    // 取消订阅旧类型
    if (oldType) {
      unsubscribeDeviceType(oldType)
    }

    // 订阅新类型
    subscribeDeviceType(newType)
  }
})

/**
 * 重置筛选条件
 */
function resetFilters() {
  filterType.value = 'welding'
  filterStatus.value = ''
  filterLocation.value = ''
  filterDeviceCode.value = ''
  filterDeviceName.value = ''
  searchKeyword.value = ''
  pagination.value.page = 1

  // 重置后重新应用筛选
  applyFilters()
}

/**
 * 手动重试连接 (已废弃)
 * 现在完全依赖WebSocket连接，无需手动重试API连接
 */
function retryConnection() {
  console.warn('retryConnection函数已废弃，现在完全依赖WebSocket连接')
  retryCount.value = 0
  // WebSocket会自动重连，无需手动操作
}

/**
 * 权限相关处理
 */
function handleContactAdmin() {
  message.info('请联系系统管理员获取设备监测数据查看权限')
}

/**
 * 获取WebSocket连接状态文本
 */
function getWebSocketStatusText() {
  if (isConnected.value) {
    return 'WebSocket连接正常 - 实时数据推送中'
  } else if (isConnecting.value) {
    return 'WebSocket连接中... - 正在建立实时数据连接'
  } else {
    return 'WebSocket连接断开 - 无法接收实时数据'
  }
}

/**
 * 获取API连接状态文本
 */
function getConnectionStatusText() {
  switch (connectionStatus.value) {
    case 'connected':
      return 'API连接正常 - 后端服务可用'
    case 'disconnected':
      return 'API连接失败 - 后端服务不可用'
    case 'connecting':
      return 'API连接中... - 正在连接后端服务'
    default:
      return 'API连接状态未知'
  }
}

/**
 * 获取连接状态颜色
 */
function getConnectionStatusColor() {
  switch (connectionStatus.value) {
    case 'connected':
      return '#52c41a'
    case 'disconnected':
      return '#ff4d4f'
    default:
      return '#faad14'
  }
}

/**
 * 分页处理函数
 */
function handlePageChange(page) {
  pagination.value.page = page
  applyFilters() // 重新应用筛选和分页，这将自动触发currentPageDeviceCodes的更新和WebSocket的重连

  // 异步预加载下一页数据
  setTimeout(() => {
    preloadNextPageData()
  }, 100)
}

function handlePageSizeChange(pageSize) {
  pagination.value.pageSize = pageSize
  pagination.value.page = 1 // 重置到第一页

  // 清除预加载缓存，因为页面大小改变了
  preloadedPages.value.clear()

  applyFilters() // 重新应用筛选和分页，这将自动触发currentPageDeviceCodes的更新和WebSocket的重连

  // 异步预加载下一页数据
  setTimeout(() => {
    preloadNextPageData()
  }, 100)
}

/**
 * 显示设备详情
 */
function showDeviceDetails(device) {
  selectedDevice.value = device
  detailModalVisible.value = true
}

/**
 * 刷新设备详情数据
 */
function refreshDeviceDetail() {
  if (selectedDevice.value) {
    // 从当前设备列表中找到最新的设备数据
    const updatedDevice = allDevices.value.find((device) => device.id === selectedDevice.value.id)
    if (updatedDevice) {
      selectedDevice.value = updatedDevice
      message.success('设备详情已刷新')
    } else {
      message.warning('未找到设备最新数据')
    }
  }
}

/**
 * 获取设备状态描述
 */
function getDeviceStatusDescription(status) {
  const normalized = normalizeDeviceStatus(status)
  const descriptions = {
    welding: '设备正在运行中',
    standby: '设备处于待机状态',
    fault: '设备出现故障或报警',
    inactive: '设备已关机或离线',
  }
  return descriptions[normalized] || '设备状态未知'
}

/**
 * 显示设备图表
 */
async function showDeviceCharts(device) {
  console.log('showDeviceCharts 被调用，设备数据:', device)

  // 检查用户登录状态和权限
  console.log('用户登录状态:', {
    userId: userStore.userId,
    isLoggedIn: !!userStore.userId,
    userInfo: userStore.userInfo,
  })
  console.log('权限状态:', {
    accessRoutes: permissionStore.accessRoutes?.length || 0,
    accessApis: permissionStore.accessApis?.length || 0,
  })

  const now = new Date()
  const halfHourAgo = new Date(now.getTime() - 30 * 60 * 1000)

  // 确保使用正确的设备编码字段
  const deviceCode = device.id || device.device_code

  console.log('提取的设备编码:', deviceCode)
  console.log('当前路由器实例:', router)
  console.log(
    '所有可用路由:',
    router.getRoutes().map((r) => ({ name: r.name, path: r.path }))
  )

  if (!deviceCode) {
    console.error('设备编码不存在:', device)
    message.error('设备编码不存在，无法查看图表')
    return
  }

  // 检查目标路由是否存在
  const targetRoute = router.resolve({ path: '/device-monitor/history' })
  console.log('目标路由解析结果:', targetRoute)

  // 检查是否有DeviceHistory路由
  const deviceHistoryRoute = router.getRoutes().find((r) => r.name === 'DeviceHistory')
  console.log('DeviceHistory路由是否存在:', deviceHistoryRoute)

  // 如果路由解析为NotFound，尝试强制重新加载动态路由
  if (targetRoute.name === 'NotFound') {
    console.log('检测到路由解析为NotFound，尝试重新加载动态路由')
    try {
      const { addDynamicRoutes } = await import('@/router')
      await addDynamicRoutes()
      console.log('动态路由重新加载完成')

      // 重新检查路由
      const newTargetRoute = router.resolve({ path: '/device-monitor/history' })
      console.log('重新加载后的路由解析结果:', newTargetRoute)
    } catch (error) {
      console.error('重新加载动态路由失败:', error)
    }
  }

  const routeParams = {
    path: '/device-monitor/history',
    query: {
      device_code: deviceCode,
      device_name: device.name || '',
      start_time: halfHourAgo.toISOString(),
      end_time: now.toISOString(),
    },
  }

  console.log('准备跳转到历史页面，路由参数:', routeParams)

  try {
    // 如果路由解析为NotFound，使用name方式跳转
    if (targetRoute.name === 'NotFound') {
      console.log('使用路由名称方式跳转')
      await router.push({
        name: 'DeviceHistory',
        query: routeParams.query,
      })
    } else {
      console.log('使用路径方式跳转')
      await router.push(routeParams)
    }
    console.log('路由跳转成功')
  } catch (error) {
    console.error('路由跳转失败:', error)
    console.error('错误详情:', error.message, error.stack)

    // 如果跳转失败，尝试直接使用window.location
    console.log('尝试使用window.location进行跳转')
    const queryString = new URLSearchParams(routeParams.query).toString()
    const url = `/device/history?${queryString}`
    window.location.href = url
  }
}

// 生命周期 - 性能优化版本
onMounted(async () => {
  loading.value = true
  realtimeDataLoading.value = true

  try {
    // 记录性能时间戳
    const startTime = performance.now()

    // 并行执行：设备类型加载和WebSocket连接
    loadingProgress.value = '正在初始化...'

    // 立即开始WebSocket连接，使用默认设备类型
    const defaultDeviceType = 'welding'
    console.log('提前订阅默认设备类型WebSocket数据:', defaultDeviceType)
    subscribeDeviceType(defaultDeviceType)

    // 并行加载设备类型
    const deviceTypesPromise = loadDeviceTypes().then(() => {
      // 设备类型加载完成后，更新筛选类型
      if (!filterType.value && deviceTypes.value.length > 0) {
        const weldingType = deviceTypes.value.find((type) => type.type_code === 'welding')
        if (weldingType) {
          filterType.value = 'welding'
          console.log('确认选择焊机类型:', weldingType)
        } else {
          // 如果没有焊机类型，选择第一个可用类型并重新订阅
          filterType.value = deviceTypes.value[0].type_code
          console.log('切换到第一个设备类型:', deviceTypes.value[0])
          subscribeDeviceType(filterType.value)
        }
      }

      const typeLoadTime = performance.now()
      console.log(`设备类型加载完成，耗时: ${(typeLoadTime - startTime).toFixed(2)}ms`)
    })

    // 等待设备类型加载完成（但不阻塞WebSocket连接）
    await deviceTypesPromise

    loadingProgress.value = '正在等待实时数据...'

    // 处理可能已经缓存的WebSocket数据
    if (cachedWebSocketData) {
      console.log('处理缓存的WebSocket数据:', cachedWebSocketData.length)
      processWebSocketData(cachedWebSocketData)
      cachedWebSocketData = null // 清空缓存

      // WebSocket数据已经可用，立即停止加载状态
      loading.value = false
      realtimeDataLoading.value = false
      loadingProgress.value = ''

      const realtimeDataTime = performance.now()
      console.log(
        `实时数据(WebSocket缓存)加载完成，总耗时: ${(realtimeDataTime - startTime).toFixed(2)}ms`
      )
      console.log('设备监测页面加载完成(使用WebSocket缓存)')
    } else {
      // 等待WebSocket连接和数据推送
      console.log('等待WebSocket连接和实时数据推送...')

      // 优化超时机制，减少等待时间到5秒
      const timeout = setTimeout(() => {
        if (allDevices.value.length === 0) {
          loading.value = false
          realtimeDataLoading.value = false
          loadingProgress.value = ''
          message.warning('等待实时数据超时，请检查WebSocket连接')
        }
      }, 5000) // 从10秒减少到5秒

      // 优化WebSocket数据检查频率
      const checkDataInterval = setInterval(() => {
        if (allDevices.value.length > 0) {
          clearTimeout(timeout)
          clearInterval(checkDataInterval)

          loading.value = false
          realtimeDataLoading.value = false
          loadingProgress.value = ''

          const realtimeDataTime = performance.now()
          console.log(`实时数据加载完成，总耗时: ${(realtimeDataTime - startTime).toFixed(2)}ms`)
          console.log('设备监测页面加载完成(通过WebSocket实时数据)')
        }
      }, 200) // 从500ms减少到200ms，提高响应速度
    }

    // 设置定时清理过期缓存，每5分钟执行一次
    setInterval(() => {
      cleanExpiredRealtimeCache()
    }, 5 * 60 * 1000)
  } catch (error) {
    console.error('页面加载失败:', error)
    message.error('页面加载失败，请刷新重试')
    loadingProgress.value = ''
    loading.value = false
    realtimeDataLoading.value = false
  }
})

onUnmounted(() => {
  // WebSocket连接会自动断开
  console.log('设备监测页面已卸载')
})
</script>

<style scoped>
/* 连接状态指示器 */
.connection-indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  transition: all 0.3s ease;
}

.connection-indicator--connected {
  background-color: #18a058;
  animation: pulse 2s infinite;
}

.connection-indicator--connecting {
  background-color: #f0a020;
  animation: blink 1s infinite;
}

.connection-indicator--disconnected {
  background-color: #d03050;
}

@keyframes blink {
  0%,
  50% {
    opacity: 1;
  }
  51%,
  100% {
    opacity: 0.3;
  }
}

/* 设备网格布局 */
.device-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
  gap: 24px;
  margin-top: 20px;
}

/* 设备卡片样式 */
.device-card {
  position: relative;
  cursor: pointer;
  transition: all 0.3s ease;
  border-left: 4px solid #e0e0e0;
}

.device-card :deep(.n-card__content) {
  padding: 14px !important;
}

.device-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.device-card--welding {
  border-left-color: #18a058; /* 焊接 - 绿色 */
}

.device-card--standby {
  border-left-color: #f0a020; /* 待机 - 橙色 */
}

.device-card--fault {
  border-left-color: #d03050; /* 报警 - 红色 */
}

.device-card--inactive {
  border-left-color: #909399; /* 关机 - 灰色 */
}

/* 状态指示器 */
.status-indicator {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  animation: pulse 2s infinite;
  z-index: 10;
}

.status-indicator--welding {
  background-color: #18a058; /* 焊接 - 绿色闪烁 */
  animation: pulse-green 2s infinite;
}

.status-indicator--standby {
  background-color: #f0a020; /* 待机 - 橙色闪烁 */
  animation: pulse-orange 2s infinite;
}

.status-indicator--fault {
  background-color: #d03050; /* 报警 - 红色闪烁 */
  animation: pulse-red 2s infinite;
}

.status-indicator--inactive {
  background-color: #909399; /* 关机 - 灰色无闪烁 */
  animation: none;
}

/* 绿色闪烁动画 - 待机/焊接状态 */
@keyframes pulse-green {
  0% {
    box-shadow: 0 0 0 0 rgba(24, 160, 88, 0.7);
  }
  70% {
    box-shadow: 0 0 0 10px rgba(24, 160, 88, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(24, 160, 88, 0);
  }
}

/* 橙色闪烁动画 - 维护状态 */
@keyframes pulse-orange {
  0% {
    box-shadow: 0 0 0 0 rgba(240, 160, 32, 0.7);
  }
  70% {
    box-shadow: 0 0 0 10px rgba(240, 160, 32, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(240, 160, 32, 0);
  }
}

/* 红色闪烁动画 - 报警/故障状态 */
@keyframes pulse-red {
  0% {
    box-shadow: 0 0 0 0 rgba(208, 48, 80, 0.7);
  }
  70% {
    box-shadow: 0 0 0 10px rgba(208, 48, 80, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(208, 48, 80, 0);
  }
}

/* 设备头部信息 */
.device-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 10px;
}

.device-info {
  flex: 1;
}

.device-name {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 4px 0;
  color: #333;
}

.device-id {
  font-size: 12px;
  color: #666;
  margin: 0;
}

.device-type {
  margin-left: 12px;
  margin-top: 20px;
}

/* 设备状态 */
.device-status {
  margin-bottom: 10px;
}

/* 监控数据 */
.monitoring-data {
  margin-bottom: 10px;
  transition: all 0.3s ease;
}

.data-row {
  display: flex;
  align-items: center;
  margin-bottom: 6px;
  font-size: 12px;
  transition: opacity 0.3s ease;
}

.data-label {
  color: #666;
  margin-right: 4px;
}

.data-value {
  font-weight: 600;
  color: #333;
  transition: all 0.2s ease;
}

/* 数据加载过渡动画 */
.data-loading-enter-active,
.data-loading-leave-active {
  transition: opacity 0.3s ease;
}

.data-loading-enter-from,
.data-loading-leave-to {
  opacity: 0;
}

/* 设备状态过渡动画 */
.device-status {
  transition: all 0.3s ease;
}

/* 设备位置 */
.device-location {
  display: flex;
  align-items: center;
  font-size: 12px;
  color: #666;
  margin-bottom: 10px;
}

/* 设备操作 */
.device-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 16px;
  padding: 0 16px;
}

.device-actions .n-button {
  width: 100%;
  justify-content: center;
  border-radius: 8px;
}

.n-card {
  border-radius: 12px;
}

/* 设备详情弹窗样式 */
.device-detail-modal {
  .n-card {
    border-radius: 12px;
  }
}

.device-detail {
  max-height: 80vh;
  overflow-y: auto;
}

/* 设备概览卡片 */
.device-overview {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 16px;
  padding: 24px;
  color: white;
  box-shadow: 0 8px 32px rgba(102, 126, 234, 0.3);
}

.overview-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 24px;
}

.device-title {
  display: flex;
  align-items: center;
  gap: 16px;
}

.device-icon {
  color: rgba(255, 255, 255, 0.9);
}

.title-info {
  .device-name {
    margin: 0;
    font-size: 24px;
    font-weight: 600;
    color: white;
  }

  .device-subtitle {
    margin: 4px 0 0 0;
    font-size: 14px;
    color: rgba(255, 255, 255, 0.8);
  }
}

.status-badge {
  .n-tag {
    background: rgba(255, 255, 255, 0.2);
    border: 1px solid rgba(255, 255, 255, 0.3);
    backdrop-filter: blur(10px);
  }
}

.overview-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 20px;
}

.stat-item {
  text-align: center;
  padding: 16px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.2);

  .stat-value {
    font-size: 28px;
    font-weight: 700;
    color: white;
    margin-bottom: 4px;
  }

  .stat-label {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.8);
    font-weight: 500;
  }
}

/* 详情内容布局 */
.detail-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: 1fr 1fr;
  gap: 24px;
  height: 100%;
  min-height: 0;
}

.detail-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;

  &:last-child {
    grid-template-columns: 1fr;
  }
}

.full-width {
  grid-column: 1 / -1;
}

/* 信息卡片样式 */
.info-card {
  height: 100%;
  display: flex;
  flex-direction: column;

  .n-card__header {
    padding-bottom: 12px;
  }

  .n-card__content {
    padding: 20px;
  }

  &.basic-info {
    border-left: 4px solid #3b82f6;
  }

  &.work-info {
    border-left: 4px solid #10b981;
  }

  &.process-info {
    border-left: 4px solid #8b5cf6;
  }

  &.status-info {
    border-left: 4px solid #f59e0b;
  }
}

.info-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  flex: 1;
  overflow-y: auto;
}

.info-item {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 12px 0;
  border-bottom: 1px solid #f0f0f0;

  &:last-child {
    border-bottom: none;
  }
}

.info-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #666;
  font-weight: 500;
  min-width: 80px;
  margin-right: 16px;
}

.info-value {
  font-size: 12px;
  color: #333;
  text-align: right;
  word-break: break-all;
  margin-left: 16px;
}

/* 监控卡片样式 */
.monitoring-card {
  border-left: 4px solid #f59e0b;

  .n-card__header {
    padding-bottom: 16px;
  }
}

.monitoring-status {
  display: flex;
  align-items: center;
  gap: 8px;

  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #d1d5db;
    transition: all 0.3s ease;

    &.active {
      background: #10b981;
      box-shadow: 0 0 8px rgba(16, 185, 129, 0.5);
    }
  }

  .status-text {
    font-size: 13px;
    color: #666;
    font-weight: 500;
  }
}

.monitoring-metrics {
  display: flex;
  flex-direction: column;
  gap: 16px;

  &.compact {
    gap: 12px;
  }
}

.metric-card {
  padding: 16px;
  border-radius: 12px;
  border: 2px solid #e5e7eb;
  transition: all 0.3s ease;

  &.current {
    background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
    border-color: #f59e0b;
  }

  &.voltage {
    background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%);
    border-color: #3b82f6;
  }

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 25px rgba(0, 0, 0, 0.1);
  }
}

.metric-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;

  .metric-icon {
    color: #374151;
  }

  .metric-title {
    font-size: 14px;
    font-weight: 600;
    color: #374151;
  }
}

.metric-values {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.metric-item {
  text-align: center;

  .metric-label {
    font-size: 11px;
    color: #6b7280;
    margin-bottom: 4px;
    font-weight: 500;
  }

  .metric-value {
    font-size: 20px;
    font-weight: 700;
    color: #1f2937;

    &.preset {
      color: #059669;
    }

    &.actual {
      color: #dc2626;
    }

    .unit {
      font-size: 12px;
      color: #6b7280;
      font-weight: 500;
    }
  }
}

/* 状态内容 */
.status-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
}

.status-main {
  flex: 1;
}

.status-indicator {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.status-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  margin-top: 4px;
  flex-shrink: 0;

  &.welding {
    background: #10b981;
    box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.2);
    animation: pulse 2s infinite;
  }

  &.inactive {
    background: #6b7280;
  }

  &.standby {
    background: #f59e0b;
  }

  &.fault {
    background: #ef4444;
    animation: pulse 2s infinite;
  }
}

.status-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.status-time {
  font-size: 12px;
  color: #6b7280;
}

.status-description {
  font-size: 12px;
  color: #374151;
  margin-top: 4px;
}

.status-meta {
  padding-top: 8px;
  border-top: 1px solid #f0f0f0;
}

.update-time {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #9ca3af;
}

/* 状态卡片中的监控数据样式 */
.status-metrics {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 16px 0;
  padding: 16px;
  background: rgba(249, 250, 251, 0.8);
  border-radius: 8px;
  border: 1px solid #e5e7eb;
}

.status-metric {
  display: flex;
  justify-content: space-between;
  align-items: center;

  .metric-label {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: #666;
    font-weight: 500;
  }

  .metric-values {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    font-weight: 600;

    .preset {
      color: #059669;
    }

    .separator {
      color: #9ca3af;
      margin: 0 2px;
    }

    .actual {
      color: #dc2626;
    }
  }
}

/* 模态框操作按钮 */
.modal-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

/* 响应式设计 */
@media (max-width: 1200px) {
  .detail-grid {
    grid-template-columns: 1fr;
    grid-template-rows: auto;
    gap: 20px;
  }

  .detail-row {
    grid-template-columns: 1fr;
    gap: 16px;
  }
}

@media (max-width: 768px) {
  .device-overview {
    padding: 16px;
  }

  .overview-header {
    flex-direction: column;
    gap: 16px;
    align-items: flex-start;
  }

  .detail-grid {
    grid-template-columns: 1fr;
    grid-template-rows: auto;
    gap: 16px;
  }

  .info-grid {
    gap: 12px;
  }

  .info-item {
    padding: 10px 0;
  }

  .info-card .n-card__content {
    padding: 16px;
  }

  .status-metrics {
    margin: 12px 0;
    padding: 12px;
  }

  .metric-values {
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .detail-content {
    gap: 12px;
  }
}

/* 分页组件样式 */
.pagination-container {
  display: flex;
  justify-content: center;
  padding: 20px 0;
  margin-top: 20px;
  border-top: 1px solid #f0f0f0;
}

.connection-status {
  display: flex;
  align-items: center;
  margin-left: 16px;
}
</style>

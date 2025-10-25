<template>
  <div class="permission-test-page">
    <n-card title="权限系统测试页面">
      <!-- 权限状态信息 -->
      <n-card title="权限状态" class="mb-4">
        <n-descriptions :column="2" bordered>
          <n-descriptions-item label="是否超级用户">
            <n-tag :type="isSuperUser ? 'success' : 'default'">
              {{ isSuperUser ? '是' : '否' }}
            </n-tag>
          </n-descriptions-item>
          <n-descriptions-item label="权限加载状态">
            <n-tag :type="isLoadingPermissions ? 'warning' : 'success'">
              {{ isLoadingPermissions ? '加载中' : '已加载' }}
            </n-tag>
          </n-descriptions-item>
          <n-descriptions-item label="总权限数量">
            {{ userPermissions.length }}
          </n-descriptions-item>
          <n-descriptions-item label="菜单权限数量">
            {{ userMenuPermissions.length }}
          </n-descriptions-item>
          <n-descriptions-item label="API权限数量">
            {{ userApiPermissions.length }}
          </n-descriptions-item>
          <n-descriptions-item label="缓存命中率">
            {{ permissionStats.cacheHitRate }}%
          </n-descriptions-item>
        </n-descriptions>
      </n-card>

      <!-- 权限检查测试 -->
      <n-card title="权限检查测试" class="mb-4">
        <n-space vertical>
          <n-space>
            <n-input
              v-model:value="testPermission"
              placeholder="输入权限标识进行测试"
              style="width: 300px"
            />
            <n-button @click="checkTestPermission">
              检查权限
            </n-button>
          </n-space>
          
          <n-alert
            v-if="testResult !== null"
            :type="testResult ? 'success' : 'error'"
            :title="testResult ? '有权限' : '无权限'"
            closable
            @close="testResult = null"
          />
        </n-space>
      </n-card>

      <!-- 权限指令测试 -->
      <n-card title="权限指令测试" class="mb-4">
        <n-space vertical>
          <div>
            <h4>v-permission 指令测试</h4>
            <n-space>
              <n-button v-permission="'system:user:list'" type="primary">
                用户列表权限按钮
              </n-button>
              <n-button v-permission="'system:user:add'" type="success">
                用户添加权限按钮
              </n-button>
              <n-button v-permission="'nonexistent:permission'" type="error">
                无权限按钮（应该被隐藏）
              </n-button>
            </n-space>
          </div>
          
          <div>
            <h4>v-permission.hide 指令测试</h4>
            <n-space>
              <n-button v-permission.hide="'system:user:edit'" type="warning">
                编辑权限按钮
              </n-button>
              <n-button v-permission.hide="'nonexistent:permission'" type="error">
                无权限按钮（应该被隐藏）
              </n-button>
            </n-space>
          </div>
          
          <div>
            <h4>v-permission.disable 指令测试</h4>
            <n-space>
              <n-button v-permission.disable="'system:user:delete'" type="error">
                删除权限按钮
              </n-button>
              <n-button v-permission.disable="'nonexistent:permission'" type="error">
                无权限按钮（应该被禁用）
              </n-button>
            </n-space>
          </div>
        </n-space>
      </n-card>

      <!-- 权限调试工具 -->
      <n-card title="权限调试工具" class="mb-4">
        <n-space vertical>
          <n-space>
            <n-button @click="debugUserPermissions" type="info">
              调试用户权限
            </n-button>
            <n-button @click="debugMenuGeneration" type="warning">
              调试菜单生成
            </n-button>
            <n-button @click="generatePermissionReport" type="success">
              生成权限报告
            </n-button>
            <n-button @click="refreshAllPermissions" type="primary">
              刷新所有权限
            </n-button>
          </n-space>
          
          <n-alert 
            v-if="debugMessage"
            :type="debugMessage.type"
            :title="debugMessage.title"
            :description="debugMessage.content"
            closable
            @close="debugMessage = null"
          />
        </n-space>
      </n-card>

      <!-- 权限提示组件测试 -->
      <n-card title="权限提示组件测试" class="mb-4">
        <n-space vertical>
          <div>
            <h4>PermissionEmpty 组件演示</h4>
            <n-space vertical>
              <PermissionEmpty 
                type="permission"
                description="您没有权限查看用户管理功能"
                permission-name="用户管理"
                :show-apply="true"
                @refresh="handleRefresh"
                @contact="handleContact"
                @apply="handleApply"
              />
            </n-space>
          </div>
          
          <div>
            <h4>PermissionDataWrapper 组件演示</h4>
            <PermissionDataWrapper
              :data="testData"
              :loading="testLoading"
              permission="system:user:list"
              permission-name="用户列表"
              create-permission="system:user:add"
              @refresh="handleTestRefresh"
              @create="handleTestCreate"
            >
              <template #default="{ data }">
                <n-data-table
                  :columns="testColumns"
                  :data="data"
                  size="small"
                />
              </template>
            </PermissionDataWrapper>
          </div>
        </n-space>
      </n-card>

      <!-- 权限详情 -->
      <n-card title="权限详情" class="mb-4">
        <n-tabs>
          <n-tab-pane name="permissions" tab="所有权限">
            <n-data-table
              :columns="permissionColumns"
              :data="userPermissions"
              :pagination="{ pageSize: 10 }"
              size="small"
            />
          </n-tab-pane>
          
          <n-tab-pane name="menus" tab="菜单权限">
            <n-data-table
              :columns="menuColumns"
              :data="userMenuPermissions"
              :pagination="{ pageSize: 10 }"
              size="small"
            />
          </n-tab-pane>
          
          <n-tab-pane name="apis" tab="API权限">
            <n-data-table
              :columns="apiColumns"
              :data="userApiPermissions"
              :pagination="{ pageSize: 10 }"
              size="small"
            />
          </n-tab-pane>
        </n-tabs>
      </n-card>
    </n-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { 
  NCard, NDescriptions, NDescriptionsItem, NTag, NSpace, 
  NInput, NButton, NAlert, NDataTable, NTabs, NTabPane 
} from 'naive-ui'
import { usePermission } from '@/composables/usePermission'
import { useEnhancedPermissionStore } from '@/store/modules/permission'
import { useUserStore } from '@/store/modules/user'
import { permissionDebugger } from '@/utils/permission-debug'

// 权限相关
const permissionStore = useEnhancedPermissionStore()
const userStore = useUserStore()
const { hasPermission } = usePermission()

// 测试数据
const testPermission = ref('')
const testResult = ref(null)
const debugMessage = ref(null)
const testData = ref([])
const testLoading = ref(false)

// 计算属性
const isSuperUser = computed(() => userStore.isSuperUser)
const isLoadingPermissions = computed(() => permissionStore.isLoading)
const userPermissions = computed(() => permissionStore.allPermissions)
const userMenuPermissions = computed(() => permissionStore.menuPermissions)
const userApiPermissions = computed(() => permissionStore.accessApis)
const permissionStats = computed(() => permissionStore.getPermissionStats())

// 表格列定义
const permissionColumns = [
  { title: '权限标识', key: 'permission_key', width: 200 },
  { title: '权限名称', key: 'permission_name', width: 150 },
  { title: '权限类型', key: 'permission_type', width: 100 },
  { title: '描述', key: 'description', ellipsis: true }
]

const menuColumns = [
  { title: '菜单路径', key: 'path', width: 200 },
  { title: '菜单名称', key: 'name', width: 150 },
  { title: '组件', key: 'component', width: 150 },
  { title: '图标', key: 'icon', width: 100 }
]

const apiColumns = [
  { title: 'API路径', key: 'path', width: 250 },
  { title: '请求方法', key: 'method', width: 100 },
  { title: '描述', key: 'description', ellipsis: true }
]

const testColumns = [
  { title: 'ID', key: 'id', width: 80 },
  { title: '名称', key: 'name', width: 150 },
  { title: '状态', key: 'status', width: 100 }
]

// 方法
const checkTestPermission = () => {
  if (!testPermission.value.trim()) {
    return
  }
  testResult.value = hasPermission(testPermission.value)
}

const handleButtonClick = (action) => {
  console.log(`执行操作: ${action}`)
  // 这里可以添加具体的操作逻辑
}

// 调试方法
const debugUserPermissions = () => {
  permissionDebugger.debugUserPermissions()
  debugMessage.value = {
    type: 'info',
    title: '调试完成',
    content: '用户权限信息已输出到控制台，请按F12查看'
  }
}

const debugMenuGeneration = async () => {
  try {
    await permissionDebugger.debugMenuGeneration()
    debugMessage.value = {
      type: 'success',
      title: '菜单调试完成',
      content: '菜单生成过程已输出到控制台，请按F12查看'
    }
  } catch (error) {
    debugMessage.value = {
      type: 'error',
      title: '菜单调试失败',
      content: error.message
    }
  }
}

const generatePermissionReport = () => {
  const report = permissionDebugger.generatePermissionReport()
  debugMessage.value = {
    type: 'success',
    title: '权限报告已生成',
    content: `发现 ${report.issues.length} 个问题，详情请查看控制台`
  }
}

const refreshAllPermissions = async () => {
  try {
    await permissionStore.refreshPermissions()
    debugMessage.value = {
      type: 'success',
      title: '权限刷新成功',
      content: '所有权限数据已重新加载'
    }
  } catch (error) {
    debugMessage.value = {
      type: 'error',
      title: '权限刷新失败',
      content: error.message
    }
  }
}

// 权限提示组件事件处理
const handleRefresh = () => {
  console.log('刷新权限')
  window.$message?.info('正在刷新权限数据...')
}

const handleContact = () => {
  console.log('联系管理员')
  window.$message?.info('请联系系统管理员：admin@example.com')
}

const handleApply = (permissionName) => {
  console.log('申请权限:', permissionName)
  window.$message?.success(`已提交权限申请：${permissionName}`)
}

// 测试数据包装器事件处理
const handleTestRefresh = () => {
  testLoading.value = true
  setTimeout(() => {
    // 模拟根据权限加载数据
    if (hasPermission('system:user:list')) {
      testData.value = [
        { id: 1, name: '测试用户1', status: '正常' },
        { id: 2, name: '测试用户2', status: '禁用' }
      ]
    } else {
      testData.value = []
    }
    testLoading.value = false
  }, 1000)
}

const handleTestCreate = () => {
  console.log('创建新数据')
  window.$message?.success('跳转到创建页面')
}

// 生命周期
onMounted(async () => {
  // 确保权限数据已加载
  try {
    await permissionStore.getUserMenus()
    await permissionStore.getAccessApis()
    
    // 初始化测试数据
    handleTestRefresh()
  } catch (error) {
    console.error('加载权限数据失败:', error)
  }
})
</script>

<style scoped>
.permission-test-page {
  padding: 20px;
}

.mb-4 {
  margin-bottom: 16px;
}

h4 {
  margin: 16px 0 8px 0;
  color: #333;
}
</style>
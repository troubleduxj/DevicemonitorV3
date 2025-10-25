<template>
  <div class="permission-components-demo">
    <n-card title="权限组件演示">
      <!-- PermissionButton 组件演示 -->
      <n-card title="PermissionButton 组件" class="mb-4">
        <n-space vertical>
          <div>
            <h4>基础权限按钮</h4>
            <n-space>
              <PermissionButton
                permission="system:user:list"
                type="primary"
                @click="handleClick('用户列表')"
              >
                用户列表 (有权限)
              </PermissionButton>
              
              <PermissionButton
                permission="system:user:add"
                type="success"
                @click="handleClick('添加用户')"
              >
                添加用户 (有权限)
              </PermissionButton>
              
              <PermissionButton
                permission="nonexistent:permission"
                type="error"
                @click="handleClick('无权限操作')"
              >
                无权限操作 (禁用)
              </PermissionButton>
            </n-space>
          </div>
          
          <div>
            <h4>隐藏模式权限按钮</h4>
            <n-space>
              <PermissionButton
                permission="system:user:edit"
                type="warning"
                :hide-when-no-permission="true"
                @click="handleClick('编辑用户')"
              >
                编辑用户 (可能隐藏)
              </PermissionButton>
              
              <PermissionButton
                permission="nonexistent:permission"
                type="error"
                :hide-when-no-permission="true"
                @click="handleClick('隐藏按钮')"
              >
                隐藏按钮 (应该被隐藏)
              </PermissionButton>
            </n-space>
          </div>
          
          <div>
            <h4>确认模式权限按钮</h4>
            <n-space>
              <PermissionButton
                permission="system:user:delete"
                type="error"
                :need-confirm="true"
                confirm-title="删除确认"
                confirm-content="确定要删除用户吗？此操作不可恢复。"
                @confirm="handleConfirm('删除用户')"
                @cancel="handleCancel('删除用户')"
              >
                删除用户 (需要确认)
              </PermissionButton>
            </n-space>
          </div>
        </n-space>
      </n-card>

      <!-- PermissionCheck 组件演示 -->
      <n-card title="PermissionCheck 组件" class="mb-4">
        <n-space vertical>
          <div>
            <h4>基础权限检查</h4>
            <PermissionCheck permission="system:user:list">
              <n-alert type="success" title="有权限" description="您有用户列表权限，可以看到这个内容" />
            </PermissionCheck>
            
            <PermissionCheck permission="nonexistent:permission">
              <n-alert type="error" title="无权限" description="这个内容不应该显示" />
            </PermissionCheck>
          </div>
          
          <div>
            <h4>带备用内容的权限检查</h4>
            <PermissionCheck 
              permission="nonexistent:permission" 
              :show-fallback="true"
            >
              <n-alert type="success" title="有权限内容" description="这个不应该显示" />
              <template #fallback>
                <n-alert type="warning" title="权限不足" description="显示备用内容：您没有权限查看原始内容" />
              </template>
            </PermissionCheck>
          </div>
        </n-space>
      </n-card>

      <!-- PermissionLink 组件演示 -->
      <n-card title="PermissionLink 组件" class="mb-4">
        <n-space vertical>
          <div>
            <h4>权限链接</h4>
            <n-space>
              <PermissionLink to="/workbench" permission="system:user:list">
                工作台链接 (有权限)
              </PermissionLink>
              
              <PermissionLink to="/system/user" permission="system:user:list">
                用户管理链接 (有权限)
              </PermissionLink>
              
              <PermissionLink to="/nonexistent" permission="nonexistent:permission">
                无权限链接 (禁用)
              </PermissionLink>
            </n-space>
          </div>
          
          <div>
            <h4>隐藏模式权限链接</h4>
            <n-space>
              <PermissionLink 
                to="/system/role" 
                permission="system:role:list"
                :hide-when-no-permission="true"
              >
                角色管理链接 (可能隐藏)
              </PermissionLink>
              
              <PermissionLink 
                to="/hidden" 
                permission="nonexistent:permission"
                :hide-when-no-permission="true"
              >
                隐藏链接 (应该被隐藏)
              </PermissionLink>
            </n-space>
          </div>
        </n-space>
      </n-card>

      <!-- PermissionForm 组件演示 -->
      <n-card title="PermissionForm 组件" class="mb-4">
        <n-space vertical>
          <div>
            <h4>有权限的表单</h4>
            <PermissionForm 
              permission="system:user:add"
              :model="formModel"
              :rules="formRules"
              ref="permissionFormRef"
            >
              <n-form-item label="用户名" path="username">
                <n-input v-model:value="formModel.username" placeholder="请输入用户名" />
              </n-form-item>
              <n-form-item label="邮箱" path="email">
                <n-input v-model:value="formModel.email" placeholder="请输入邮箱" />
              </n-form-item>
              <n-form-item>
                <n-button type="primary" @click="handleSubmit">提交</n-button>
                <n-button @click="handleReset" class="ml-2">重置</n-button>
              </n-form-item>
            </PermissionForm>
          </div>
          
          <div>
            <h4>无权限的表单</h4>
            <PermissionForm 
              permission="nonexistent:permission"
              :model="formModel"
              :show-fallback="true"
            >
              <n-form-item label="用户名">
                <n-input placeholder="这个表单不应该显示" />
              </n-form-item>
              <template #fallback>
                <n-alert type="error" title="表单权限不足" description="您没有权限访问此表单" />
              </template>
            </PermissionForm>
          </div>
        </n-space>
      </n-card>

      <!-- PermissionEmpty 组件演示 -->
      <n-card title="PermissionEmpty 组件" class="mb-4">
        <n-space vertical>
          <div>
            <h4>权限不足提示</h4>
            <PermissionEmpty 
              type="permission"
              description="您没有权限访问此功能"
              permission-name="用户管理"
              :show-apply="true"
              @refresh="handleRefresh"
              @contact="handleContact"
              @apply="handleApply"
            />
          </div>
          
          <div>
            <h4>数据权限提示</h4>
            <PermissionEmpty 
              type="data"
              description="暂无数据或您没有权限查看相关数据"
              permission-name="数据查看"
              :show-refresh="true"
              :show-contact="true"
              @refresh="handleRefresh"
              @contact="handleContact"
            />
          </div>
        </n-space>
      </n-card>

      <!-- PermissionDataWrapper 组件演示 -->
      <n-card title="PermissionDataWrapper 组件" class="mb-4">
        <n-space vertical>
          <div>
            <h4>有权限有数据的情况</h4>
            <PermissionDataWrapper
              :data="sampleData"
              :loading="false"
              permission="system:user:list"
              permission-name="用户列表"
              create-permission="system:user:add"
              @refresh="handleDataRefresh"
              @create="handleDataCreate"
            >
              <template #default="{ data }">
                <n-data-table
                  :columns="dataColumns"
                  :data="data"
                  size="small"
                />
              </template>
            </PermissionDataWrapper>
          </div>
          
          <div>
            <h4>无权限的情况</h4>
            <PermissionDataWrapper
              :data="[]"
              :loading="false"
              permission="nonexistent:permission"
              permission-name="不存在的权限"
              :force-permission-check="true"
              @refresh="handleDataRefresh"
            >
              <template #default="{ data }">
                <n-data-table
                  :columns="dataColumns"
                  :data="data"
                  size="small"
                />
              </template>
            </PermissionDataWrapper>
          </div>
          
          <div>
            <h4>加载中的情况</h4>
            <PermissionDataWrapper
              :data="[]"
              :loading="loadingDemo"
              permission="system:user:list"
              loading-text="正在加载用户数据..."
              @refresh="handleLoadingDemo"
            >
              <template #default="{ data }">
                <n-data-table
                  :columns="dataColumns"
                  :data="data"
                  size="small"
                />
              </template>
            </PermissionDataWrapper>
          </div>
        </n-space>
      </n-card>

      <!-- 增强版权限指令演示 -->
      <n-card title="增强版权限指令演示" class="mb-4">
        <n-space vertical>
          <div>
            <h4>v-enhanced-permission 指令</h4>
            <n-space>
              <n-button v-enhanced-permission="'system:user:list'" type="primary">
                基础权限按钮
              </n-button>
              <n-button v-enhanced-permission.hide="'nonexistent:permission'" type="error">
                隐藏模式按钮 (应该被隐藏)
              </n-button>
              <n-button v-enhanced-permission.disable="'nonexistent:permission'" type="warning">
                禁用模式按钮 (应该被禁用)
              </n-button>
              <n-button v-enhanced-permission.fade="'nonexistent:permission'" type="info">
                淡化模式按钮 (应该被淡化)
              </n-button>
            </n-space>
          </div>
          
          <div>
            <h4>v-enhanced-role 指令</h4>
            <n-space>
              <n-tag v-enhanced-role="'admin'" type="success">管理员标签</n-tag>
              <n-tag v-enhanced-role="'user'" type="info">用户标签</n-tag>
              <n-tag v-enhanced-role="'nonexistent'" type="error">不存在角色标签</n-tag>
            </n-space>
          </div>
          
          <div>
            <h4>v-enhanced-superuser 指令</h4>
            <n-space>
              <n-tag v-enhanced-superuser type="warning">超级用户专用标签</n-tag>
              <n-button v-enhanced-superuser.disable="true" type="primary">
                超级用户按钮 (非超级用户禁用)
              </n-button>
            </n-space>
          </div>
        </n-space>
      </n-card>
    </n-card>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { 
  NCard, NSpace, NAlert, NButton, NTag, NInput, NFormItem, NDataTable 
} from 'naive-ui'

// 表单数据
const formModel = reactive({
  username: '',
  email: ''
})

// 表单验证规则
const formRules = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' }
  ],
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    { type: 'email', message: '请输入正确的邮箱格式', trigger: 'blur' }
  ]
}

// 表单引用
const permissionFormRef = ref(null)

// 演示数据
const sampleData = ref([
  { id: 1, name: '张三', email: 'zhangsan@example.com', status: '正常' },
  { id: 2, name: '李四', email: 'lisi@example.com', status: '禁用' },
  { id: 3, name: '王五', email: 'wangwu@example.com', status: '正常' }
])

const loadingDemo = ref(false)

const dataColumns = [
  { title: 'ID', key: 'id', width: 80 },
  { title: '姓名', key: 'name', width: 120 },
  { title: '邮箱', key: 'email', width: 200 },
  { title: '状态', key: 'status', width: 100 }
]

// 事件处理
const handleClick = (action) => {
  console.log(`点击操作: ${action}`)
  window.$message?.success(`执行操作: ${action}`)
}

const handleConfirm = (action) => {
  console.log(`确认操作: ${action}`)
  window.$message?.success(`确认执行: ${action}`)
}

const handleCancel = (action) => {
  console.log(`取消操作: ${action}`)
  window.$message?.info(`取消操作: ${action}`)
}

const handleSubmit = async () => {
  try {
    await permissionFormRef.value?.validate()
    console.log('表单提交:', formModel)
    window.$message?.success('表单提交成功')
  } catch (error) {
    console.error('表单验证失败:', error)
    window.$message?.error('表单验证失败')
  }
}

const handleReset = () => {
  formModel.username = ''
  formModel.email = ''
  permissionFormRef.value?.restoreValidation()
  window.$message?.info('表单已重置')
}

// 权限提示组件事件处理
const handleRefresh = () => {
  console.log('刷新数据')
  window.$message?.info('正在刷新数据...')
}

const handleContact = () => {
  console.log('联系管理员')
  window.$message?.info('请联系系统管理员获取权限')
}

const handleApply = (permissionName) => {
  console.log('申请权限:', permissionName)
  window.$message?.success(`已提交权限申请：${permissionName}`)
}

// 数据包装器事件处理
const handleDataRefresh = () => {
  console.log('刷新数据')
  window.$message?.info('数据已刷新')
}

const handleDataCreate = () => {
  console.log('创建数据')
  window.$message?.success('跳转到创建页面')
}

const handleLoadingDemo = () => {
  loadingDemo.value = true
  setTimeout(() => {
    loadingDemo.value = false
    window.$message?.success('加载完成')
  }, 2000)
}
</script>

<style scoped>
.permission-components-demo {
  padding: 20px;
}

.mb-4 {
  margin-bottom: 16px;
}

.ml-2 {
  margin-left: 8px;
}

h4 {
  margin: 16px 0 8px 0;
  color: #333;
  font-size: 14px;
  font-weight: 600;
}
</style>
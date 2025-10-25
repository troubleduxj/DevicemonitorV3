/**
 * 工作流管理组合函数
 * Workflow management composable
 */

import { ref, computed, reactive, watch, nextTick } from 'vue'
import { useWorkflowStore } from '../stores/workflowStore.js'
import { useNodeStore } from '../stores/nodeStore.js'
import { useConnectionStore } from '../stores/connectionStore.js'
import { useCanvasStore } from '../stores/canvasStore.js'
import { useHistoryStore } from '../stores/historyStore.js'
import { useSelectionStore } from '../stores/selectionStore.js'
import { validateWorkflow } from '../utils/validationUtils.js'
import { exportWorkflow, importWorkflow } from '../utils/exportUtils.js'
import { ACTION_TYPES } from '../utils/historyManager.js'

export function useWorkflow() {
  // 获取stores
  const workflowStore = useWorkflowStore()
  const nodeStore = useNodeStore()
  const connectionStore = useConnectionStore()
  const canvasStore = useCanvasStore()
  const historyStore = useHistoryStore()
  const selectionStore = useSelectionStore()

  // 工作流状态
  const workflowState = reactive({
    // 基本信息
    info: {
      id: null,
      name: '新建工作流',
      description: '',
      version: '1.0.0',
      author: '',
      tags: [],
      category: 'general',
      created: null,
      modified: null,
    },

    // 运行状态
    execution: {
      status: 'idle', // 'idle', 'running', 'paused', 'completed', 'error'
      progress: 0,
      currentNodeId: null,
      startTime: null,
      endTime: null,
      duration: 0,
      logs: [],
      errors: [],
    },

    // 验证状态
    validation: {
      isValid: true,
      errors: [],
      warnings: [],
      lastValidated: null,
      autoValidate: true,
    },

    // 保存状态
    saving: {
      isDirty: false,
      isAutoSaving: false,
      lastSaved: null,
      autoSaveInterval: 30000, // 30秒
      autoSaveEnabled: true,
    },

    // 导入导出状态
    importExport: {
      isImporting: false,
      isExporting: false,
      format: 'json',
      options: {
        includeMetadata: true,
        includeHistory: false,
        includeComments: true,
        compress: false,
      },
    },

    // 协作状态
    collaboration: {
      isShared: false,
      collaborators: [],
      permissions: 'edit', // 'view', 'edit', 'admin'
      conflicts: [],
      lastSync: null,
    },

    // 性能监控
    performance: {
      nodeCount: 0,
      connectionCount: 0,
      renderTime: 0,
      memoryUsage: 0,
      fps: 60,
    },
  })

  // 计算属性
  const workflow = computed(() => workflowStore.workflow)
  const nodes = computed(() => workflowStore.nodes)
  const connections = computed(() => workflowStore.connections)
  const isValid = computed(() => workflowState.validation.isValid)
  const isDirty = computed(() => workflowState.saving.isDirty)
  const isRunning = computed(() => workflowState.execution.status === 'running')
  const canExecute = computed(
    () => isValid.value && workflowState.execution.status === 'idle' && nodes.value.length > 0
  )

  const workflowStats = computed(() => ({
    nodeCount: nodes.value.length,
    connectionCount: connections.value.length,
    nodeTypes: [...new Set(nodes.value.map((node) => node.type))],
    connectionTypes: [...new Set(connections.value.map((conn) => conn.type))],
    complexity: calculateComplexity(),
    depth: calculateDepth(),
    width: calculateWidth(),
  }))

  // 工作流创建和初始化
  function createWorkflow(options = {}) {
    const workflowData = {
      id: generateWorkflowId(),
      name: options.name || '新建工作流',
      description: options.description || '',
      version: options.version || '1.0.0',
      author: options.author || '',
      tags: options.tags || [],
      category: options.category || 'general',
      created: new Date().toISOString(),
      modified: new Date().toISOString(),
      nodes: options.nodes || [],
      connections: options.connections || [],
      canvas: options.canvas || {
        width: 5000,
        height: 3000,
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
      },
    }

    // 初始化工作流
    workflowStore.initializeWorkflow(workflowData)

    // 更新状态
    workflowState.info = {
      id: workflowData.id,
      name: workflowData.name,
      description: workflowData.description,
      version: workflowData.version,
      author: workflowData.author,
      tags: workflowData.tags,
      category: workflowData.category,
      created: workflowData.created,
      modified: workflowData.modified,
    }

    // 重置其他状态
    resetExecutionState()
    resetValidationState()
    resetSavingState()

    // 初始化画布
    canvasStore.setCanvasSize(workflowData.canvas.width, workflowData.canvas.height)
    canvasStore.setZoom(workflowData.canvas.zoom)
    canvasStore.setViewport({
      x: workflowData.canvas.offsetX,
      y: workflowData.canvas.offsetY,
    })

    // 清空历史记录
    historyStore.clearHistory()

    // 保存到历史记录
    historyStore.saveToHistory(ACTION_TYPES.CREATE_WORKFLOW, {
      workflowId: workflowData.id,
      name: workflowData.name,
    })

    return workflowData
  }

  function loadWorkflow(workflowData) {
    try {
      // 验证工作流数据
      if (!validateWorkflowData(workflowData)) {
        throw new Error('无效的工作流数据')
      }

      // 加载工作流
      workflowStore.loadWorkflow(workflowData)

      // 更新状态
      workflowState.info = {
        id: workflowData.id,
        name: workflowData.name || '未命名工作流',
        description: workflowData.description || '',
        version: workflowData.version || '1.0.0',
        author: workflowData.author || '',
        tags: workflowData.tags || [],
        category: workflowData.category || 'general',
        created: workflowData.created,
        modified: workflowData.modified,
      }

      // 重置状态
      resetExecutionState()
      resetValidationState()
      resetSavingState()

      // 设置画布
      if (workflowData.canvas) {
        canvasStore.setCanvasSize(
          workflowData.canvas.width || 5000,
          workflowData.canvas.height || 3000
        )
        canvasStore.setZoom(workflowData.canvas.zoom || 1)
        canvasStore.setViewport({
          x: workflowData.canvas.offsetX || 0,
          y: workflowData.canvas.offsetY || 0,
        })
      }

      // 清空选择
      selectionStore.clearSelection()

      // 清空历史记录
      historyStore.clearHistory()

      // 验证工作流
      if (workflowState.validation.autoValidate) {
        validateWorkflowAsync()
      }

      // 保存到历史记录
      historyStore.saveToHistory(ACTION_TYPES.LOAD_WORKFLOW, {
        workflowId: workflowData.id,
        name: workflowData.name,
      })

      return true
    } catch (error) {
      console.error('加载工作流失败:', error)
      return false
    }
  }

  function clearWorkflow() {
    // 清空工作流数据
    workflowStore.clearWorkflow()

    // 重置状态
    workflowState.info = {
      id: null,
      name: '新建工作流',
      description: '',
      version: '1.0.0',
      author: '',
      tags: [],
      category: 'general',
      created: null,
      modified: null,
    }

    resetExecutionState()
    resetValidationState()
    resetSavingState()

    // 清空选择
    selectionStore.clearSelection()

    // 清空历史记录
    historyStore.clearHistory()

    // 重置画布
    canvasStore.resetCanvas()
  }

  // 工作流保存和加载
  function saveWorkflow(options = {}) {
    try {
      workflowState.saving.isAutoSaving = options.auto || false

      const workflowData = {
        ...workflowState.info,
        modified: new Date().toISOString(),
        nodes: nodes.value,
        connections: connections.value,
        canvas: {
          width: canvasStore.canvasWidth,
          height: canvasStore.canvasHeight,
          zoom: canvasStore.zoom,
          offsetX: canvasStore.viewport.x,
          offsetY: canvasStore.viewport.y,
        },
      }

      // 这里应该调用实际的保存API
      // const result = await saveWorkflowAPI(workflowData)

      // 模拟保存成功
      workflowState.saving.isDirty = false
      workflowState.saving.lastSaved = new Date().toISOString()
      workflowState.info.modified = workflowData.modified

      if (!options.auto) {
        historyStore.saveToHistory(ACTION_TYPES.SAVE_WORKFLOW, {
          workflowId: workflowData.id,
          name: workflowData.name,
        })
      }

      return workflowData
    } catch (error) {
      console.error('保存工作流失败:', error)
      return null
    } finally {
      workflowState.saving.isAutoSaving = false
    }
  }

  function exportWorkflowData(format = 'json', options = {}) {
    try {
      workflowState.importExport.isExporting = true
      workflowState.importExport.format = format

      const workflowData = {
        ...workflowState.info,
        nodes: nodes.value,
        connections: connections.value,
        canvas: {
          width: canvasStore.canvasWidth,
          height: canvasStore.canvasHeight,
          zoom: canvasStore.zoom,
          offsetX: canvasStore.viewport.x,
          offsetY: canvasStore.viewport.y,
        },
      }

      const exportOptions = {
        ...workflowState.importExport.options,
        ...options,
      }

      return exportWorkflow(workflowData, format, exportOptions)
    } catch (error) {
      console.error('导出工作流失败:', error)
      return null
    } finally {
      workflowState.importExport.isExporting = false
    }
  }

  function importWorkflowData(data, format = 'json', options = {}) {
    try {
      workflowState.importExport.isImporting = true
      workflowState.importExport.format = format

      const workflowData = importWorkflow(data, format, options)

      if (workflowData) {
        return loadWorkflow(workflowData)
      }

      return false
    } catch (error) {
      console.error('导入工作流失败:', error)
      return false
    } finally {
      workflowState.importExport.isImporting = false
    }
  }

  // 工作流验证
  function validateWorkflowSync() {
    try {
      const result = validateWorkflow({
        nodes: nodes.value,
        connections: connections.value,
      })

      workflowState.validation.isValid = result.isValid
      workflowState.validation.errors = result.errors || []
      workflowState.validation.warnings = result.warnings || []
      workflowState.validation.lastValidated = new Date().toISOString()

      return result
    } catch (error) {
      console.error('验证工作流失败:', error)
      workflowState.validation.isValid = false
      workflowState.validation.errors = [error.message]
      return { isValid: false, errors: [error.message] }
    }
  }

  async function validateWorkflowAsync() {
    return new Promise((resolve) => {
      nextTick(() => {
        const result = validateWorkflowSync()
        resolve(result)
      })
    })
  }

  // 工作流执行
  function startExecution() {
    if (!canExecute.value) {
      console.warn('工作流无法执行')
      return false
    }

    workflowState.execution.status = 'running'
    workflowState.execution.progress = 0
    workflowState.execution.startTime = new Date().toISOString()
    workflowState.execution.endTime = null
    workflowState.execution.logs = []
    workflowState.execution.errors = []

    // 这里应该实现实际的执行逻辑
    // executeWorkflow()

    historyStore.saveToHistory(ACTION_TYPES.START_EXECUTION, {
      workflowId: workflowState.info.id,
      startTime: workflowState.execution.startTime,
    })

    return true
  }

  function pauseExecution() {
    if (workflowState.execution.status !== 'running') return false

    workflowState.execution.status = 'paused'

    historyStore.saveToHistory(ACTION_TYPES.PAUSE_EXECUTION, {
      workflowId: workflowState.info.id,
    })

    return true
  }

  function resumeExecution() {
    if (workflowState.execution.status !== 'paused') return false

    workflowState.execution.status = 'running'

    historyStore.saveToHistory(ACTION_TYPES.RESUME_EXECUTION, {
      workflowId: workflowState.info.id,
    })

    return true
  }

  function stopExecution() {
    if (!isRunning.value && workflowState.execution.status !== 'paused') return false

    workflowState.execution.status = 'idle'
    workflowState.execution.progress = 0
    workflowState.execution.currentNodeId = null
    workflowState.execution.endTime = new Date().toISOString()

    if (workflowState.execution.startTime) {
      workflowState.execution.duration =
        new Date(workflowState.execution.endTime) - new Date(workflowState.execution.startTime)
    }

    historyStore.saveToHistory(ACTION_TYPES.STOP_EXECUTION, {
      workflowId: workflowState.info.id,
      duration: workflowState.execution.duration,
    })

    return true
  }

  // 工作流统计
  function calculateComplexity() {
    // 简化的复杂度计算
    const nodeCount = nodes.value.length
    const connectionCount = connections.value.length
    const branchingFactor = connectionCount / Math.max(nodeCount, 1)

    return Math.round((nodeCount + connectionCount + branchingFactor) / 3)
  }

  function calculateDepth() {
    // 计算工作流的最大深度
    if (nodes.value.length === 0) return 0

    const visited = new Set()
    const depths = new Map()

    function dfs(nodeId, depth = 0) {
      if (visited.has(nodeId)) return depths.get(nodeId) || 0

      visited.add(nodeId)
      depths.set(nodeId, depth)

      const outgoingConnections = connections.value.filter((conn) => conn.sourceNodeId === nodeId)
      let maxChildDepth = depth

      outgoingConnections.forEach((conn) => {
        const childDepth = dfs(conn.targetNodeId, depth + 1)
        maxChildDepth = Math.max(maxChildDepth, childDepth)
      })

      depths.set(nodeId, maxChildDepth)
      return maxChildDepth
    }

    // 找到起始节点（没有输入连接的节点）
    const startNodes = nodes.value.filter(
      (node) => !connections.value.some((conn) => conn.targetNodeId === node.id)
    )

    let maxDepth = 0
    startNodes.forEach((node) => {
      maxDepth = Math.max(maxDepth, dfs(node.id))
    })

    return maxDepth + 1
  }

  function calculateWidth() {
    // 计算工作流的最大宽度（同一层级的最大节点数）
    if (nodes.value.length === 0) return 0

    const levels = new Map()
    const visited = new Set()

    function assignLevels(nodeId, level = 0) {
      if (visited.has(nodeId)) return

      visited.add(nodeId)

      if (!levels.has(level)) {
        levels.set(level, [])
      }
      levels.get(level).push(nodeId)

      const outgoingConnections = connections.value.filter((conn) => conn.sourceNodeId === nodeId)
      outgoingConnections.forEach((conn) => {
        assignLevels(conn.targetNodeId, level + 1)
      })
    }

    // 找到起始节点
    const startNodes = nodes.value.filter(
      (node) => !connections.value.some((conn) => conn.targetNodeId === node.id)
    )

    startNodes.forEach((node) => assignLevels(node.id))

    let maxWidth = 0
    levels.forEach((levelNodes) => {
      maxWidth = Math.max(maxWidth, levelNodes.length)
    })

    return maxWidth
  }

  // 状态重置函数
  function resetExecutionState() {
    workflowState.execution.status = 'idle'
    workflowState.execution.progress = 0
    workflowState.execution.currentNodeId = null
    workflowState.execution.startTime = null
    workflowState.execution.endTime = null
    workflowState.execution.duration = 0
    workflowState.execution.logs = []
    workflowState.execution.errors = []
  }

  function resetValidationState() {
    workflowState.validation.isValid = true
    workflowState.validation.errors = []
    workflowState.validation.warnings = []
    workflowState.validation.lastValidated = null
  }

  function resetSavingState() {
    workflowState.saving.isDirty = false
    workflowState.saving.isAutoSaving = false
    workflowState.saving.lastSaved = null
  }

  // 工具函数
  function generateWorkflowId() {
    return 'workflow_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9)
  }

  function validateWorkflowData(data) {
    return (
      data &&
      typeof data === 'object' &&
      Array.isArray(data.nodes) &&
      Array.isArray(data.connections)
    )
  }

  function markDirty() {
    workflowState.saving.isDirty = true
    workflowState.info.modified = new Date().toISOString()
  }

  // 监听变化
  watch(
    [nodes, connections],
    () => {
      markDirty()

      // 更新性能统计
      workflowState.performance.nodeCount = nodes.value.length
      workflowState.performance.connectionCount = connections.value.length

      // 自动验证
      if (workflowState.validation.autoValidate) {
        validateWorkflowAsync()
      }
    },
    { deep: true }
  )

  // 自动保存
  let autoSaveTimer = null

  watch(
    () => workflowState.saving.isDirty,
    (isDirty) => {
      if (isDirty && workflowState.saving.autoSaveEnabled) {
        if (autoSaveTimer) {
          clearTimeout(autoSaveTimer)
        }

        autoSaveTimer = setTimeout(() => {
          if (workflowState.saving.isDirty) {
            saveWorkflow({ auto: true })
          }
        }, workflowState.saving.autoSaveInterval)
      }
    }
  )

  return {
    // 状态
    workflowState,
    workflow,
    nodes,
    connections,
    isValid,
    isDirty,
    isRunning,
    canExecute,
    workflowStats,

    // 工作流管理
    createWorkflow,
    loadWorkflow,
    clearWorkflow,
    saveWorkflow,
    exportWorkflowData,
    importWorkflowData,

    // 验证
    validateWorkflowSync,
    validateWorkflowAsync,

    // 执行
    startExecution,
    pauseExecution,
    resumeExecution,
    stopExecution,

    // 工具函数
    markDirty,
    generateWorkflowId,
  }
}

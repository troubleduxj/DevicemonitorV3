/**
 * 连接状态管理
 * Connection state management store
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useWorkflowStore } from './workflowStore.js'
import { useHistoryStore } from './historyStore.js'
import { ACTION_TYPES } from '../utils/historyManager.js'
import { validateConnection, getConnectionRules } from '../utils/validationUtils.js'
import { calculateBezierPath, calculateStraightPath } from '../utils/pathCalculator.js'

export const useConnectionStore = defineStore('workflowConnection', () => {
  // 连接相关状态
  const connectionTemplates = ref(new Map()) // 连接模板
  const connectionTypes = ref([]) // 连接类型
  const connectionStyles = ref(new Map()) // 连接样式
  const connectionIdCounter = ref(1) // 连接ID计数器

  // 连接操作状态
  const activeConnection = ref(null) // 当前活动连接
  const tempConnection = ref(null) // 临时连接（拖拽中）
  const hoveredConnection = ref(null) // 鼠标悬停的连接
  const editingConnection = ref(null) // 正在编辑的连接

  // 连接创建状态
  const isConnecting = ref(false) // 是否正在连接
  const connectionStart = ref(null) // 连接起点
  const connectionEnd = ref(null) // 连接终点
  const connectionMode = ref('bezier') // 连接模式：bezier, straight, orthogonal

  // 连接验证状态
  const connectionValidation = ref(new Map()) // 连接验证结果
  const validationErrors = ref([]) // 验证错误

  // 连接动画状态
  const animatedConnections = ref(new Set()) // 动画连接集合
  const flowAnimations = ref(new Map()) // 流动动画

  // 获取其他store
  const workflowStore = useWorkflowStore()
  const historyStore = useHistoryStore()

  // 计算属性
  const connectionCount = computed(() => workflowStore.connections.length)

  const connectionsByType = computed(() => {
    const result = new Map()
    workflowStore.connections.forEach((conn) => {
      const type = conn.type || 'default'
      if (!result.has(type)) {
        result.set(type, [])
      }
      result.get(type).push(conn)
    })
    return result
  })

  const invalidConnections = computed(() => {
    return workflowStore.connections.filter((conn) => {
      const validation = connectionValidation.value.get(conn.id)
      return validation && !validation.isValid
    })
  })

  const orphanConnections = computed(() => {
    return workflowStore.connections.filter((conn) => {
      const fromNode = workflowStore.getNodeById(conn.fromNodeId)
      const toNode = workflowStore.getNodeById(conn.toNodeId)
      return !fromNode || !toNode
    })
  })

  const connectionPaths = computed(() => {
    const paths = new Map()
    workflowStore.connections.forEach((conn) => {
      const path = calculateConnectionPath(conn)
      if (path) {
        paths.set(conn.id, path)
      }
    })
    return paths
  })

  // 连接创建和管理
  function startConnection(fromNodeId, fromPort) {
    if (isConnecting.value) {
      cancelConnection()
    }

    isConnecting.value = true
    connectionStart.value = {
      nodeId: fromNodeId,
      port: fromPort,
      timestamp: Date.now(),
    }

    // 创建临时连接
    tempConnection.value = {
      id: 'temp',
      fromNodeId,
      fromPort,
      toNodeId: null,
      toPort: null,
      type: 'temp',
      style: {
        stroke: '#3b82f6',
        strokeWidth: 2,
        strokeDasharray: '5,5',
      },
    }
  }

  function updateTempConnection(position) {
    if (!tempConnection.value) return

    tempConnection.value.endPosition = position
  }

  function completeConnection(toNodeId, toPort) {
    if (!isConnecting.value || !connectionStart.value) {
      return null
    }

    const connectionData = {
      fromNodeId: connectionStart.value.nodeId,
      fromPort: connectionStart.value.port,
      toNodeId,
      toPort,
      type: 'default',
    }

    // 验证连接
    const validation = validateConnection(
      connectionData,
      workflowStore.nodes,
      workflowStore.connections
    )

    if (!validation.isValid) {
      // 显示验证错误
      validationErrors.value.push({
        type: 'connection_validation',
        message: validation.errors.join(', '),
        timestamp: Date.now(),
      })
      cancelConnection()
      return null
    }

    // 创建连接
    const connection = workflowStore.addConnection(connectionData)

    // 保存验证结果
    connectionValidation.value.set(connection.id, validation)

    cancelConnection()
    return connection
  }

  function cancelConnection() {
    isConnecting.value = false
    connectionStart.value = null
    connectionEnd.value = null
    tempConnection.value = null
  }

  function duplicateConnection(connectionId, offset = { x: 50, y: 50 }) {
    const originalConnection = workflowStore.connections.find((c) => c.id === connectionId)
    if (!originalConnection) return null

    // 查找目标节点的副本
    const fromNode = workflowStore.getNodeById(originalConnection.fromNodeId)
    const toNode = workflowStore.getNodeById(originalConnection.toNodeId)

    if (!fromNode || !toNode) return null

    // 这里需要根据实际需求实现连接复制逻辑
    // 通常连接复制会在节点复制时一起处理
    return null
  }

  function reconnectConnection(connectionId, newFromNodeId, newFromPort, newToNodeId, newToPort) {
    const connection = workflowStore.connections.find((c) => c.id === connectionId)
    if (!connection) return false

    const oldData = { ...connection }

    // 更新连接数据
    if (newFromNodeId !== undefined) connection.fromNodeId = newFromNodeId
    if (newFromPort !== undefined) connection.fromPort = newFromPort
    if (newToNodeId !== undefined) connection.toNodeId = newToNodeId
    if (newToPort !== undefined) connection.toPort = newToPort

    // 验证新连接
    const validation = validateConnection(
      connection,
      workflowStore.nodes,
      workflowStore.connections.filter((c) => c.id !== connectionId)
    )

    if (!validation.isValid) {
      // 恢复原数据
      Object.assign(connection, oldData)
      return false
    }

    // 保存验证结果
    connectionValidation.value.set(connectionId, validation)

    historyStore.saveToHistory(ACTION_TYPES.UPDATE_CONNECTION, {
      connectionId,
    })

    return true
  }

  // 连接验证
  function validateConnectionById(connectionId) {
    const connection = workflowStore.connections.find((c) => c.id === connectionId)
    if (!connection) return null

    const validation = validateConnection(
      connection,
      workflowStore.nodes,
      workflowStore.connections.filter((c) => c.id !== connectionId)
    )

    connectionValidation.value.set(connectionId, validation)

    if (!validation.isValid) {
      const existingError = validationErrors.value.find((err) => err.connectionId === connectionId)
      if (!existingError) {
        validationErrors.value.push({
          connectionId,
          type: 'connection_validation',
          message: validation.errors.join(', '),
          timestamp: Date.now(),
        })
      }
    } else {
      // 移除验证错误
      const errorIndex = validationErrors.value.findIndex(
        (err) => err.connectionId === connectionId
      )
      if (errorIndex > -1) {
        validationErrors.value.splice(errorIndex, 1)
      }
    }

    return validation
  }

  function validateAllConnections() {
    const results = new Map()
    workflowStore.connections.forEach((conn) => {
      const validation = validateConnectionById(conn.id)
      if (validation) {
        results.set(conn.id, validation)
      }
    })
    return results
  }

  // 连接路径计算
  function calculateConnectionPath(connection) {
    const fromNode = workflowStore.getNodeById(connection.fromNodeId)
    const toNode = workflowStore.getNodeById(connection.toNodeId)

    if (!fromNode || !toNode) return null

    // 计算连接点位置
    const fromPoint = getConnectionPoint(fromNode, connection.fromPort, 'output')
    const toPoint = getConnectionPoint(toNode, connection.toPort, 'input')

    if (!fromPoint || !toPoint) return null

    // 根据连接模式计算路径
    switch (connectionMode.value) {
      case 'straight':
        return calculateStraightPath(fromPoint, toPoint)
      case 'orthogonal':
        return calculateOrthogonalPath(fromPoint, toPoint)
      case 'bezier':
      default:
        return calculateBezierPath(fromPoint, toPoint)
    }
  }

  function getConnectionPoint(node, portName, portType) {
    const nodeWidth = node.width || 200
    const nodeHeight = node.height || 100

    // 默认连接点位置
    const defaultPoints = {
      input: {
        x: node.x,
        y: node.y + nodeHeight / 2,
      },
      output: {
        x: node.x + nodeWidth,
        y: node.y + nodeHeight / 2,
      },
    }

    // 如果节点有自定义端口配置，使用自定义位置
    if (node.ports && node.ports[portName]) {
      const port = node.ports[portName]
      return {
        x: node.x + (port.x || 0),
        y: node.y + (port.y || 0),
      }
    }

    return defaultPoints[portType] || defaultPoints.output
  }

  function calculateOrthogonalPath(fromPoint, toPoint) {
    const midX = (fromPoint.x + toPoint.x) / 2

    return {
      type: 'orthogonal',
      points: [fromPoint, { x: midX, y: fromPoint.y }, { x: midX, y: toPoint.y }, toPoint],
      pathData: `M ${fromPoint.x} ${fromPoint.y} L ${midX} ${fromPoint.y} L ${midX} ${toPoint.y} L ${toPoint.x} ${toPoint.y}`,
    }
  }

  // 连接样式管理
  function setConnectionStyle(connectionId, style) {
    connectionStyles.value.set(connectionId, style)
    const connection = workflowStore.connections.find((c) => c.id === connectionId)
    if (connection) {
      connection.style = { ...connection.style, ...style }
    }
  }

  function getConnectionStyle(connectionId) {
    return connectionStyles.value.get(connectionId) || {}
  }

  function applyConnectionTheme(themeName) {
    const themeStyles = {
      default: {
        stroke: '#6b7280',
        strokeWidth: 2,
        fill: 'none',
      },
      success: {
        stroke: '#10b981',
        strokeWidth: 2,
        fill: 'none',
      },
      error: {
        stroke: '#ef4444',
        strokeWidth: 2,
        fill: 'none',
      },
      warning: {
        stroke: '#f59e0b',
        strokeWidth: 2,
        fill: 'none',
      },
    }

    const style = themeStyles[themeName] || themeStyles.default

    workflowStore.connections.forEach((conn) => {
      setConnectionStyle(conn.id, style)
    })
  }

  // 连接动画
  function startConnectionAnimation(connectionId, animationType = 'flow') {
    animatedConnections.value.add(connectionId)

    if (animationType === 'flow') {
      const animation = {
        type: 'flow',
        duration: 2000,
        startTime: Date.now(),
      }
      flowAnimations.value.set(connectionId, animation)
    }
  }

  function stopConnectionAnimation(connectionId) {
    animatedConnections.value.delete(connectionId)
    flowAnimations.value.delete(connectionId)
  }

  function stopAllAnimations() {
    animatedConnections.value.clear()
    flowAnimations.value.clear()
  }

  // 连接模板管理
  function addConnectionTemplate(template) {
    if (!template.id || !template.name) {
      throw new Error('连接模板必须包含id和name字段')
    }

    connectionTemplates.value.set(template.id, {
      ...template,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })
  }

  function removeConnectionTemplate(templateId) {
    return connectionTemplates.value.delete(templateId)
  }

  function updateConnectionTemplate(templateId, updates) {
    const template = connectionTemplates.value.get(templateId)
    if (template) {
      connectionTemplates.value.set(templateId, {
        ...template,
        ...updates,
        updatedAt: Date.now(),
      })
      return true
    }
    return false
  }

  // 连接查找和过滤
  function findConnectionsByNode(nodeId) {
    return workflowStore.connections.filter(
      (conn) => conn.fromNodeId === nodeId || conn.toNodeId === nodeId
    )
  }

  function findConnectionsByPort(nodeId, portName) {
    return workflowStore.connections.filter(
      (conn) =>
        (conn.fromNodeId === nodeId && conn.fromPort === portName) ||
        (conn.toNodeId === nodeId && conn.toPort === portName)
    )
  }

  function findConnectionPath(fromNodeId, toNodeId) {
    const visited = new Set()
    const path = []

    function dfs(currentNodeId, targetNodeId) {
      if (currentNodeId === targetNodeId) {
        return true
      }

      if (visited.has(currentNodeId)) {
        return false
      }

      visited.add(currentNodeId)
      path.push(currentNodeId)

      const outgoingConnections = workflowStore.connections.filter(
        (conn) => conn.fromNodeId === currentNodeId
      )

      for (const conn of outgoingConnections) {
        if (dfs(conn.toNodeId, targetNodeId)) {
          return true
        }
      }

      path.pop()
      return false
    }

    return dfs(fromNodeId, toNodeId) ? path : null
  }

  // 工具函数
  function generateConnectionId() {
    return `conn_${connectionIdCounter.value++}`
  }

  function getConnectionRulesForNode(nodeType) {
    return getConnectionRules()[nodeType] || []
  }

  function isConnectionAllowed(fromNodeType, fromPort, toNodeType, toPort) {
    const rules = getConnectionRulesForNode(fromNodeType)
    return rules.some(
      (rule) =>
        rule.fromPort === fromPort && rule.toNodeType === toNodeType && rule.toPort === toPort
    )
  }

  // 初始化
  function initializeConnectionStore() {
    // 初始化连接类型
    connectionTypes.value = [
      { id: 'default', name: '默认', color: '#6b7280' },
      { id: 'success', name: '成功', color: '#10b981' },
      { id: 'error', name: '错误', color: '#ef4444' },
      { id: 'warning', name: '警告', color: '#f59e0b' },
      { id: 'data', name: '数据', color: '#3b82f6' },
      { id: 'control', name: '控制', color: '#8b5cf6' },
    ]
  }

  // 清理函数
  function clearConnectionStore() {
    connectionTemplates.value.clear()
    connectionStyles.value.clear()
    connectionValidation.value.clear()
    validationErrors.value = []
    activeConnection.value = null
    tempConnection.value = null
    hoveredConnection.value = null
    editingConnection.value = null
    cancelConnection()
    stopAllAnimations()
  }

  return {
    // 状态
    connectionTemplates,
    connectionTypes,
    connectionStyles,
    connectionIdCounter,
    activeConnection,
    tempConnection,
    hoveredConnection,
    editingConnection,
    isConnecting,
    connectionStart,
    connectionEnd,
    connectionMode,
    connectionValidation,
    validationErrors,
    animatedConnections,
    flowAnimations,

    // 计算属性
    connectionCount,
    connectionsByType,
    invalidConnections,
    orphanConnections,
    connectionPaths,

    // 方法
    startConnection,
    updateTempConnection,
    completeConnection,
    cancelConnection,
    duplicateConnection,
    reconnectConnection,
    validateConnectionById,
    validateAllConnections,
    calculateConnectionPath,
    getConnectionPoint,
    setConnectionStyle,
    getConnectionStyle,
    applyConnectionTheme,
    startConnectionAnimation,
    stopConnectionAnimation,
    stopAllAnimations,
    addConnectionTemplate,
    removeConnectionTemplate,
    updateConnectionTemplate,
    findConnectionsByNode,
    findConnectionsByPort,
    findConnectionPath,
    generateConnectionId,
    getConnectionRulesForNode,
    isConnectionAllowed,
    initializeConnectionStore,
    clearConnectionStore,
  }
})

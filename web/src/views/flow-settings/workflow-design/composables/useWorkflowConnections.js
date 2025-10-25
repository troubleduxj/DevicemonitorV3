import { ref, computed, reactive, watch } from 'vue'
import { useWorkflowStore } from '../stores/workflowStore'

/**
 * 工作流连接管理组合式函数
 * 提供连接的创建、编辑、删除、验证等功能
 */
export function useWorkflowConnections() {
  const workflowStore = useWorkflowStore()

  // 连接操作状态
  const connectionState = reactive({
    // 创建连接状态
    creating: {
      active: false,
      sourceNodeId: null,
      sourcePoint: null,
      currentPosition: { x: 0, y: 0 },
      validTargets: [],
      hoveredTarget: null,
    },

    // 编辑连接状态
    editing: {
      active: false,
      connectionId: null,
      field: null,
    },

    // 悬停状态
    hovering: {
      connectionId: null,
      position: { x: 0, y: 0 },
    },

    // 选择状态
    selection: {
      connectionIds: [],
      lastSelected: null,
    },

    // 验证状态
    validation: {
      errors: [],
      warnings: [],
    },
  })

  // 连接类型配置
  const connectionTypes = {
    data: {
      label: '数据流',
      color: '#1890ff',
      style: 'solid',
      allowMultiple: true,
    },
    control: {
      label: '控制流',
      color: '#52c41a',
      style: 'solid',
      allowMultiple: false,
    },
    error: {
      label: '错误处理',
      color: '#ff4d4f',
      style: 'dashed',
      allowMultiple: false,
    },
    condition: {
      label: '条件分支',
      color: '#faad14',
      style: 'solid',
      allowMultiple: false,
    },
  }

  // 计算属性
  const selectedConnections = computed(() => {
    return workflowStore.connections.filter((conn) =>
      connectionState.selection.connectionIds.includes(conn.id)
    )
  })

  const validConnections = computed(() => {
    return workflowStore.connections.filter((conn) => {
      const validation = validateConnection(conn)
      return validation.isValid
    })
  })

  const invalidConnections = computed(() => {
    return workflowStore.connections.filter((conn) => {
      const validation = validateConnection(conn)
      return !validation.isValid
    })
  })

  // 连接创建
  function startConnectionCreation(sourceNodeId, sourcePoint, mousePosition) {
    const sourceNode = workflowStore.getNodeById(sourceNodeId)
    if (!sourceNode) return false

    connectionState.creating = {
      active: true,
      sourceNodeId,
      sourcePoint,
      currentPosition: { ...mousePosition },
      validTargets: findValidTargets(sourceNodeId, sourcePoint),
      hoveredTarget: null,
    }

    return true
  }

  function updateConnectionCreation(mousePosition, hoveredNodeId = null, hoveredPoint = null) {
    if (!connectionState.creating.active) return

    connectionState.creating.currentPosition = { ...mousePosition }

    if (hoveredNodeId && hoveredPoint) {
      const isValidTarget = connectionState.creating.validTargets.some(
        (target) => target.nodeId === hoveredNodeId && target.point.id === hoveredPoint.id
      )

      connectionState.creating.hoveredTarget = isValidTarget
        ? {
            nodeId: hoveredNodeId,
            point: hoveredPoint,
          }
        : null
    } else {
      connectionState.creating.hoveredTarget = null
    }
  }

  function completeConnectionCreation(targetNodeId = null, targetPoint = null) {
    if (!connectionState.creating.active) return null

    const { sourceNodeId, sourcePoint } = connectionState.creating

    // 使用悬停目标或提供的目标
    const finalTargetNodeId = targetNodeId || connectionState.creating.hoveredTarget?.nodeId
    const finalTargetPoint = targetPoint || connectionState.creating.hoveredTarget?.point

    let newConnection = null

    if (
      finalTargetNodeId &&
      finalTargetPoint &&
      canCreateConnection(sourceNodeId, sourcePoint, finalTargetNodeId, finalTargetPoint)
    ) {
      newConnection = createConnection(
        sourceNodeId,
        sourcePoint,
        finalTargetNodeId,
        finalTargetPoint
      )
    }

    cancelConnectionCreation()
    return newConnection
  }

  function cancelConnectionCreation() {
    connectionState.creating = {
      active: false,
      sourceNodeId: null,
      sourcePoint: null,
      currentPosition: { x: 0, y: 0 },
      validTargets: [],
      hoveredTarget: null,
    }
  }

  // 连接创建核心逻辑
  function createConnection(sourceNodeId, sourcePoint, targetNodeId, targetPoint, config = {}) {
    const connectionId = `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

    const newConnection = {
      id: connectionId,
      sourceNodeId,
      sourcePoint: { ...sourcePoint },
      targetNodeId,
      targetPoint: { ...targetPoint },
      type: config.type || 'data',
      label: config.label || '',
      style: {
        color: config.color || connectionTypes[config.type || 'data'].color,
        strokeWidth: config.strokeWidth || 2,
        strokeStyle: config.strokeStyle || connectionTypes[config.type || 'data'].style,
        ...config.style,
      },
      data: {
        ...config.data,
      },
      status: 'idle', // idle, active, error, disabled
      validation: {
        isValid: true,
        errors: [],
        warnings: [],
      },
      metadata: {
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        version: 1,
      },
    }

    // 验证连接
    const validation = validateConnection(newConnection)
    newConnection.validation = validation

    if (validation.isValid) {
      workflowStore.addConnection(newConnection)
      return newConnection
    } else {
      console.warn('Invalid connection:', validation.errors)
      return null
    }
  }

  // 连接验证
  function canCreateConnection(sourceNodeId, sourcePoint, targetNodeId, targetPoint) {
    // 基本检查
    if (sourceNodeId === targetNodeId) return false

    const sourceNode = workflowStore.getNodeById(sourceNodeId)
    const targetNode = workflowStore.getNodeById(targetNodeId)

    if (!sourceNode || !targetNode) return false

    // 检查连接点类型兼容性
    if (!areConnectionPointsCompatible(sourcePoint, targetPoint)) return false

    // 检查是否已存在相同连接
    const existingConnection = workflowStore.connections.find(
      (conn) =>
        conn.sourceNodeId === sourceNodeId &&
        conn.sourcePoint.id === sourcePoint.id &&
        conn.targetNodeId === targetNodeId &&
        conn.targetPoint.id === targetPoint.id
    )

    if (existingConnection) return false

    // 检查输出点是否允许多个连接
    if (!sourcePoint.allowMultiple) {
      const existingOutputConnections = workflowStore.connections.filter(
        (conn) => conn.sourceNodeId === sourceNodeId && conn.sourcePoint.id === sourcePoint.id
      )

      if (existingOutputConnections.length > 0) return false
    }

    // 检查输入点是否允许多个连接
    if (!targetPoint.allowMultiple) {
      const existingInputConnections = workflowStore.connections.filter(
        (conn) => conn.targetNodeId === targetNodeId && conn.targetPoint.id === targetPoint.id
      )

      if (existingInputConnections.length > 0) return false
    }

    // 检查是否会形成循环
    if (wouldCreateCycle(sourceNodeId, targetNodeId)) return false

    return true
  }

  function validateConnection(connection) {
    const errors = []
    const warnings = []

    const sourceNode = workflowStore.getNodeById(connection.sourceNodeId)
    const targetNode = workflowStore.getNodeById(connection.targetNodeId)

    // 检查节点是否存在
    if (!sourceNode) {
      errors.push(`源节点 ${connection.sourceNodeId} 不存在`)
    }

    if (!targetNode) {
      errors.push(`目标节点 ${connection.targetNodeId} 不存在`)
    }

    if (sourceNode && targetNode) {
      // 检查连接点是否存在
      const sourcePointExists = sourceNode.connectionPoints?.some(
        (point) => point.id === connection.sourcePoint.id
      )

      const targetPointExists = targetNode.connectionPoints?.some(
        (point) => point.id === connection.targetPoint.id
      )

      if (!sourcePointExists) {
        errors.push(`源连接点 ${connection.sourcePoint.id} 不存在`)
      }

      if (!targetPointExists) {
        errors.push(`目标连接点 ${connection.targetPoint.id} 不存在`)
      }

      // 检查数据类型兼容性
      if (sourcePointExists && targetPointExists) {
        const sourcePoint = sourceNode.connectionPoints.find(
          (p) => p.id === connection.sourcePoint.id
        )
        const targetPoint = targetNode.connectionPoints.find(
          (p) => p.id === connection.targetPoint.id
        )

        if (!areDataTypesCompatible(sourcePoint.dataType, targetPoint.dataType)) {
          warnings.push(`数据类型不兼容: ${sourcePoint.dataType} -> ${targetPoint.dataType}`)
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    }
  }

  // 查找有效目标
  function findValidTargets(sourceNodeId, sourcePoint) {
    const validTargets = []

    workflowStore.nodes.forEach((node) => {
      if (node.id === sourceNodeId) return

      node.connectionPoints?.forEach((point) => {
        if (
          point.type === 'input' &&
          areConnectionPointsCompatible(sourcePoint, point) &&
          canCreateConnection(sourceNodeId, sourcePoint, node.id, point)
        ) {
          validTargets.push({
            nodeId: node.id,
            point: point,
          })
        }
      })
    })

    return validTargets
  }

  // 连接点兼容性检查
  function areConnectionPointsCompatible(sourcePoint, targetPoint) {
    // 检查输入输出类型
    if (sourcePoint.type !== 'output' || targetPoint.type !== 'input') {
      return false
    }

    // 检查连接类型兼容性
    if (sourcePoint.connectionType && targetPoint.connectionType) {
      return sourcePoint.connectionType === targetPoint.connectionType
    }

    return true
  }

  // 数据类型兼容性检查
  function areDataTypesCompatible(sourceType, targetType) {
    if (!sourceType || !targetType) return true

    // 相同类型
    if (sourceType === targetType) return true

    // any 类型兼容所有类型
    if (sourceType === 'any' || targetType === 'any') return true

    // 数字类型兼容性
    const numericTypes = ['number', 'integer', 'float']
    if (numericTypes.includes(sourceType) && numericTypes.includes(targetType)) {
      return true
    }

    // 字符串类型可以接受大部分类型
    if (targetType === 'string') return true

    return false
  }

  // 循环检测
  function wouldCreateCycle(sourceNodeId, targetNodeId) {
    const visited = new Set()
    const recursionStack = new Set()

    function hasCycleDFS(nodeId) {
      if (recursionStack.has(nodeId)) return true
      if (visited.has(nodeId)) return false

      visited.add(nodeId)
      recursionStack.add(nodeId)

      // 获取当前节点的所有输出连接
      const outputConnections = workflowStore.connections.filter(
        (conn) => conn.sourceNodeId === nodeId
      )

      // 添加即将创建的连接
      if (nodeId === sourceNodeId) {
        outputConnections.push({ targetNodeId })
      }

      for (const conn of outputConnections) {
        if (hasCycleDFS(conn.targetNodeId)) {
          return true
        }
      }

      recursionStack.delete(nodeId)
      return false
    }

    return hasCycleDFS(sourceNodeId)
  }

  // 连接删除
  function deleteConnection(connectionId) {
    workflowStore.removeConnection(connectionId)

    // 从选择中移除
    const index = connectionState.selection.connectionIds.indexOf(connectionId)
    if (index > -1) {
      connectionState.selection.connectionIds.splice(index, 1)
    }
  }

  function deleteConnections(connectionIds) {
    connectionIds.forEach((id) => {
      deleteConnection(id)
    })
  }

  // 连接更新
  function updateConnection(connectionId, updates) {
    const connection = workflowStore.getConnectionById(connectionId)
    if (!connection) return

    const updatedConnection = {
      ...connection,
      ...updates,
      metadata: {
        ...connection.metadata,
        updatedAt: new Date().toISOString(),
        version: (connection.metadata.version || 1) + 1,
      },
    }

    // 重新验证
    const validation = validateConnection(updatedConnection)
    updatedConnection.validation = validation

    workflowStore.updateConnection(connectionId, updatedConnection)
  }

  // 连接选择
  function selectConnection(connectionId, multiSelect = false) {
    if (multiSelect) {
      if (connectionState.selection.connectionIds.includes(connectionId)) {
        // 取消选择
        const index = connectionState.selection.connectionIds.indexOf(connectionId)
        connectionState.selection.connectionIds.splice(index, 1)
      } else {
        // 添加到选择
        connectionState.selection.connectionIds.push(connectionId)
      }
    } else {
      // 单选
      connectionState.selection.connectionIds = [connectionId]
    }

    connectionState.selection.lastSelected = connectionId
  }

  function selectConnections(connectionIds) {
    connectionState.selection.connectionIds = [...connectionIds]
    connectionState.selection.lastSelected = connectionIds[connectionIds.length - 1] || null
  }

  function clearConnectionSelection() {
    connectionState.selection.connectionIds = []
    connectionState.selection.lastSelected = null
  }

  // 连接悬停
  function setConnectionHover(connectionId, position = null) {
    connectionState.hovering.connectionId = connectionId
    if (position) {
      connectionState.hovering.position = { ...position }
    }
  }

  function clearConnectionHover() {
    connectionState.hovering.connectionId = null
  }

  // 连接编辑
  function startConnectionEdit(connectionId, field = null) {
    connectionState.editing = {
      active: true,
      connectionId,
      field,
    }
  }

  function endConnectionEdit() {
    connectionState.editing = {
      active: false,
      connectionId: null,
      field: null,
    }
  }

  // 批量验证
  function validateAllConnections() {
    const results = []

    workflowStore.connections.forEach((connection) => {
      const validation = validateConnection(connection)
      results.push({
        connectionId: connection.id,
        ...validation,
      })

      // 更新连接的验证状态
      if (
        connection.validation.isValid !== validation.isValid ||
        JSON.stringify(connection.validation.errors) !== JSON.stringify(validation.errors)
      ) {
        updateConnection(connection.id, { validation })
      }
    })

    // 更新全局验证状态
    connectionState.validation.errors = results.filter((r) => !r.isValid)
    connectionState.validation.warnings = results.filter((r) => r.warnings.length > 0)

    return results
  }

  // 获取连接路径
  function getConnectionPath(connection, style = 'bezier') {
    const sourceNode = workflowStore.getNodeById(connection.sourceNodeId)
    const targetNode = workflowStore.getNodeById(connection.targetNodeId)

    if (!sourceNode || !targetNode) return ''

    const sourcePoint = getConnectionPointPosition(sourceNode, connection.sourcePoint)
    const targetPoint = getConnectionPointPosition(targetNode, connection.targetPoint)

    return generateConnectionPath(sourcePoint, targetPoint, style)
  }

  function getConnectionPointPosition(node, point) {
    const width = node.width || 200
    const height = node.height || 100

    switch (point.position) {
      case 'top':
        return {
          x: node.position.x + width / 2,
          y: node.position.y,
        }
      case 'bottom':
        return {
          x: node.position.x + width / 2,
          y: node.position.y + height,
        }
      case 'left':
        return {
          x: node.position.x,
          y: node.position.y + height / 2,
        }
      case 'right':
      default:
        return {
          x: node.position.x + width,
          y: node.position.y + height / 2,
        }
    }
  }

  function generateConnectionPath(start, end, style) {
    switch (style) {
      case 'straight':
        return `M ${start.x} ${start.y} L ${end.x} ${end.y}`

      case 'orthogonal':
        const midX = (start.x + end.x) / 2
        return `M ${start.x} ${start.y} L ${midX} ${start.y} L ${midX} ${end.y} L ${end.x} ${end.y}`

      case 'bezier':
      default:
        const dx = end.x - start.x
        const controlOffset = Math.abs(dx) * 0.5

        const cp1x = start.x + controlOffset
        const cp1y = start.y
        const cp2x = end.x - controlOffset
        const cp2y = end.y

        return `M ${start.x} ${start.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${end.x} ${end.y}`
    }
  }

  // 获取节点的连接统计
  function getNodeConnectionStats(nodeId) {
    const inputConnections = workflowStore.connections.filter(
      (conn) => conn.targetNodeId === nodeId
    )

    const outputConnections = workflowStore.connections.filter(
      (conn) => conn.sourceNodeId === nodeId
    )

    return {
      inputs: inputConnections.length,
      outputs: outputConnections.length,
      total: inputConnections.length + outputConnections.length,
      inputConnections,
      outputConnections,
    }
  }

  // 监听连接变化，自动验证
  watch(
    () => workflowStore.connections,
    () => {
      validateAllConnections()
    },
    { deep: true }
  )

  return {
    // 状态
    connectionState,
    connectionTypes,
    selectedConnections,
    validConnections,
    invalidConnections,

    // 连接创建
    startConnectionCreation,
    updateConnectionCreation,
    completeConnectionCreation,
    cancelConnectionCreation,
    createConnection,

    // 连接验证
    canCreateConnection,
    validateConnection,
    validateAllConnections,

    // 连接操作
    deleteConnection,
    deleteConnections,
    updateConnection,

    // 连接选择
    selectConnection,
    selectConnections,
    clearConnectionSelection,

    // 连接悬停
    setConnectionHover,
    clearConnectionHover,

    // 连接编辑
    startConnectionEdit,
    endConnectionEdit,

    // 工具函数
    getConnectionPath,
    getNodeConnectionStats,
    areConnectionPointsCompatible,
    areDataTypesCompatible,
    findValidTargets,
  }
}

import { ref, computed, reactive, nextTick } from 'vue'
import { useWorkflowStore } from '../stores/workflowStore'
import { NodeTypes } from '../types/nodeTypes'

/**
 * 工作流节点管理组合式函数
 * 提供节点的创建、编辑、删除、复制等功能
 */
export function useWorkflowNodes() {
  const workflowStore = useWorkflowStore()

  // 节点操作状态
  const nodeState = reactive({
    // 拖拽状态
    dragging: {
      active: false,
      nodeId: null,
      startPosition: { x: 0, y: 0 },
      offset: { x: 0, y: 0 },
      multiSelect: false,
    },

    // 调整大小状态
    resizing: {
      active: false,
      nodeId: null,
      handle: null, // 'nw', 'ne', 'sw', 'se', 'n', 's', 'e', 'w'
      startSize: { width: 0, height: 0 },
      startPosition: { x: 0, y: 0 },
      startMouse: { x: 0, y: 0 },
    },

    // 编辑状态
    editing: {
      active: false,
      nodeId: null,
      field: null,
    },

    // 连接状态
    connecting: {
      active: false,
      sourceNodeId: null,
      sourcePoint: null,
      targetNodeId: null,
      targetPoint: null,
    },

    // 悬停状态
    hovering: {
      nodeId: null,
      connectionPoint: null,
    },

    // 剪贴板
    clipboard: {
      nodes: [],
      connections: [],
    },
  })

  // 节点默认配置
  const defaultNodeConfig = {
    width: 200,
    height: 100,
    minWidth: 120,
    minHeight: 60,
    maxWidth: 400,
    maxHeight: 300,
  }

  // 计算属性
  const selectedNodes = computed(() => {
    return workflowStore.nodes.filter((node) => workflowStore.selectedNodeIds.includes(node.id))
  })

  const draggingNodes = computed(() => {
    if (!nodeState.dragging.active) return []

    if (nodeState.dragging.multiSelect) {
      return selectedNodes.value
    } else {
      const node = workflowStore.getNodeById(nodeState.dragging.nodeId)
      return node ? [node] : []
    }
  })

  // 节点创建
  function createNode(type, position, config = {}) {
    const nodeType = NodeTypes[type]
    if (!nodeType) {
      console.error(`Unknown node type: ${type}`)
      return null
    }

    const nodeId = `node_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

    const newNode = {
      id: nodeId,
      type,
      position: { ...position },
      width: config.width || defaultNodeConfig.width,
      height: config.height || defaultNodeConfig.height,
      data: {
        label: config.label || nodeType.defaultLabel || `${nodeType.label}`,
        ...nodeType.defaultData,
        ...config.data,
      },
      style: {
        ...nodeType.defaultStyle,
        ...config.style,
      },
      connectionPoints: nodeType.connectionPoints || [],
      validation: {
        isValid: true,
        errors: [],
      },
      metadata: {
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        version: 1,
      },
    }

    workflowStore.addNode(newNode)
    return newNode
  }

  // 节点复制
  function duplicateNode(nodeId, offset = { x: 20, y: 20 }) {
    const originalNode = workflowStore.getNodeById(nodeId)
    if (!originalNode) return null

    const newPosition = {
      x: originalNode.position.x + offset.x,
      y: originalNode.position.y + offset.y,
    }

    const duplicatedNode = createNode(originalNode.type, newPosition, {
      width: originalNode.width,
      height: originalNode.height,
      data: { ...originalNode.data },
      style: { ...originalNode.style },
    })

    return duplicatedNode
  }

  // 批量复制节点
  function duplicateNodes(nodeIds, offset = { x: 20, y: 20 }) {
    const duplicatedNodes = []
    const nodeMap = new Map()

    // 复制节点
    nodeIds.forEach((nodeId) => {
      const duplicatedNode = duplicateNode(nodeId, offset)
      if (duplicatedNode) {
        duplicatedNodes.push(duplicatedNode)
        nodeMap.set(nodeId, duplicatedNode.id)
      }
    })

    // 复制相关连接
    const relevantConnections = workflowStore.connections.filter(
      (conn) => nodeIds.includes(conn.sourceNodeId) && nodeIds.includes(conn.targetNodeId)
    )

    relevantConnections.forEach((conn) => {
      const newSourceId = nodeMap.get(conn.sourceNodeId)
      const newTargetId = nodeMap.get(conn.targetNodeId)

      if (newSourceId && newTargetId) {
        const newConnection = {
          ...conn,
          id: `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          sourceNodeId: newSourceId,
          targetNodeId: newTargetId,
          metadata: {
            ...conn.metadata,
            createdAt: new Date().toISOString(),
          },
        }

        workflowStore.addConnection(newConnection)
      }
    })

    return duplicatedNodes
  }

  // 节点删除
  function deleteNode(nodeId) {
    // 删除相关连接
    const relatedConnections = workflowStore.connections.filter(
      (conn) => conn.sourceNodeId === nodeId || conn.targetNodeId === nodeId
    )

    relatedConnections.forEach((conn) => {
      workflowStore.removeConnection(conn.id)
    })

    // 删除节点
    workflowStore.removeNode(nodeId)
  }

  // 批量删除节点
  function deleteNodes(nodeIds) {
    nodeIds.forEach((nodeId) => {
      deleteNode(nodeId)
    })
  }

  // 节点位置更新
  function updateNodePosition(nodeId, position, snap = true) {
    let finalPosition = { ...position }

    if (snap) {
      // 这里可以集成网格对齐逻辑
      // finalPosition = snapToGrid(finalPosition)
    }

    workflowStore.updateNodePosition(nodeId, finalPosition)
  }

  // 批量更新节点位置
  function updateNodesPosition(updates, snap = true) {
    updates.forEach(({ nodeId, position }) => {
      updateNodePosition(nodeId, position, snap)
    })
  }

  // 节点大小更新
  function updateNodeSize(nodeId, size) {
    const node = workflowStore.getNodeById(nodeId)
    if (!node) return

    const clampedSize = {
      width: Math.max(defaultNodeConfig.minWidth, Math.min(defaultNodeConfig.maxWidth, size.width)),
      height: Math.max(
        defaultNodeConfig.minHeight,
        Math.min(defaultNodeConfig.maxHeight, size.height)
      ),
    }

    workflowStore.updateNodeSize(nodeId, clampedSize)
  }

  // 节点数据更新
  function updateNodeData(nodeId, data) {
    const node = workflowStore.getNodeById(nodeId)
    if (!node) return

    const updatedData = {
      ...node.data,
      ...data,
    }

    workflowStore.updateNodeData(nodeId, updatedData)

    // 触发验证
    validateNode(nodeId)
  }

  // 节点样式更新
  function updateNodeStyle(nodeId, style) {
    const node = workflowStore.getNodeById(nodeId)
    if (!node) return

    const updatedStyle = {
      ...node.style,
      ...style,
    }

    workflowStore.updateNodeStyle(nodeId, updatedStyle)
  }

  // 节点验证
  function validateNode(nodeId) {
    const node = workflowStore.getNodeById(nodeId)
    if (!node) return

    const nodeType = NodeTypes[node.type]
    if (!nodeType || !nodeType.validate) {
      return { isValid: true, errors: [] }
    }

    const validation = nodeType.validate(node.data)

    workflowStore.updateNodeValidation(nodeId, validation)

    return validation
  }

  // 批量验证节点
  function validateAllNodes() {
    const results = []

    workflowStore.nodes.forEach((node) => {
      const result = validateNode(node.id)
      results.push({ nodeId: node.id, ...result })
    })

    return results
  }

  // 拖拽控制
  function startNodeDrag(nodeId, mousePosition, multiSelect = false) {
    const node = workflowStore.getNodeById(nodeId)
    if (!node) return

    nodeState.dragging = {
      active: true,
      nodeId,
      startPosition: { ...node.position },
      offset: {
        x: mousePosition.x - node.position.x,
        y: mousePosition.y - node.position.y,
      },
      multiSelect,
    }

    // 如果不是多选模式且节点未被选中，则选中该节点
    if (!multiSelect && !workflowStore.selectedNodeIds.includes(nodeId)) {
      workflowStore.setSelectedNodes([nodeId])
    }
  }

  function updateNodeDrag(mousePosition) {
    if (!nodeState.dragging.active) return

    const newPosition = {
      x: mousePosition.x - nodeState.dragging.offset.x,
      y: mousePosition.y - nodeState.dragging.offset.y,
    }

    if (nodeState.dragging.multiSelect) {
      // 多选拖拽
      const deltaX = newPosition.x - nodeState.dragging.startPosition.x
      const deltaY = newPosition.y - nodeState.dragging.startPosition.y

      const updates = selectedNodes.value.map((node) => ({
        nodeId: node.id,
        position: {
          x: node.position.x + deltaX,
          y: node.position.y + deltaY,
        },
      }))

      updateNodesPosition(updates)
    } else {
      // 单个节点拖拽
      updateNodePosition(nodeState.dragging.nodeId, newPosition)
    }
  }

  function endNodeDrag() {
    nodeState.dragging.active = false
    nodeState.dragging.nodeId = null
  }

  // 调整大小控制
  function startNodeResize(nodeId, handle, mousePosition) {
    const node = workflowStore.getNodeById(nodeId)
    if (!node) return

    nodeState.resizing = {
      active: true,
      nodeId,
      handle,
      startSize: { width: node.width, height: node.height },
      startPosition: { ...node.position },
      startMouse: { ...mousePosition },
    }
  }

  function updateNodeResize(mousePosition) {
    if (!nodeState.resizing.active) return

    const { nodeId, handle, startSize, startPosition, startMouse } = nodeState.resizing
    const deltaX = mousePosition.x - startMouse.x
    const deltaY = mousePosition.y - startMouse.y

    let newSize = { ...startSize }
    let newPosition = { ...startPosition }

    switch (handle) {
      case 'se': // 右下角
        newSize.width = startSize.width + deltaX
        newSize.height = startSize.height + deltaY
        break
      case 'sw': // 左下角
        newSize.width = startSize.width - deltaX
        newSize.height = startSize.height + deltaY
        newPosition.x = startPosition.x + deltaX
        break
      case 'ne': // 右上角
        newSize.width = startSize.width + deltaX
        newSize.height = startSize.height - deltaY
        newPosition.y = startPosition.y + deltaY
        break
      case 'nw': // 左上角
        newSize.width = startSize.width - deltaX
        newSize.height = startSize.height - deltaY
        newPosition.x = startPosition.x + deltaX
        newPosition.y = startPosition.y + deltaY
        break
      case 'n': // 上边
        newSize.height = startSize.height - deltaY
        newPosition.y = startPosition.y + deltaY
        break
      case 's': // 下边
        newSize.height = startSize.height + deltaY
        break
      case 'e': // 右边
        newSize.width = startSize.width + deltaX
        break
      case 'w': // 左边
        newSize.width = startSize.width - deltaX
        newPosition.x = startPosition.x + deltaX
        break
    }

    updateNodeSize(nodeId, newSize)
    updateNodePosition(nodeId, newPosition, false)
  }

  function endNodeResize() {
    nodeState.resizing.active = false
    nodeState.resizing.nodeId = null
  }

  // 编辑控制
  function startNodeEdit(nodeId, field = null) {
    nodeState.editing = {
      active: true,
      nodeId,
      field,
    }
  }

  function endNodeEdit() {
    nodeState.editing.active = false
    nodeState.editing.nodeId = null
    nodeState.editing.field = null
  }

  // 连接控制
  function startNodeConnection(sourceNodeId, sourcePoint) {
    nodeState.connecting = {
      active: true,
      sourceNodeId,
      sourcePoint,
      targetNodeId: null,
      targetPoint: null,
    }
  }

  function updateNodeConnection(targetNodeId, targetPoint) {
    if (!nodeState.connecting.active) return

    nodeState.connecting.targetNodeId = targetNodeId
    nodeState.connecting.targetPoint = targetPoint
  }

  function endNodeConnection() {
    if (!nodeState.connecting.active) return

    const { sourceNodeId, sourcePoint, targetNodeId, targetPoint } = nodeState.connecting

    if (sourceNodeId && targetNodeId && sourceNodeId !== targetNodeId) {
      const connectionId = `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

      const newConnection = {
        id: connectionId,
        sourceNodeId,
        sourcePoint,
        targetNodeId,
        targetPoint,
        status: 'idle',
        metadata: {
          createdAt: new Date().toISOString(),
        },
      }

      workflowStore.addConnection(newConnection)
    }

    nodeState.connecting.active = false
    nodeState.connecting.sourceNodeId = null
    nodeState.connecting.sourcePoint = null
    nodeState.connecting.targetNodeId = null
    nodeState.connecting.targetPoint = null
  }

  function cancelNodeConnection() {
    nodeState.connecting.active = false
    nodeState.connecting.sourceNodeId = null
    nodeState.connecting.sourcePoint = null
    nodeState.connecting.targetNodeId = null
    nodeState.connecting.targetPoint = null
  }

  // 悬停控制
  function setNodeHover(nodeId, connectionPoint = null) {
    nodeState.hovering.nodeId = nodeId
    nodeState.hovering.connectionPoint = connectionPoint
  }

  function clearNodeHover() {
    nodeState.hovering.nodeId = null
    nodeState.hovering.connectionPoint = null
  }

  // 剪贴板操作
  function copyNodes(nodeIds) {
    const nodes = nodeIds.map((id) => workflowStore.getNodeById(id)).filter(Boolean)
    const connections = workflowStore.connections.filter(
      (conn) => nodeIds.includes(conn.sourceNodeId) && nodeIds.includes(conn.targetNodeId)
    )

    nodeState.clipboard.nodes = nodes.map((node) => ({ ...node }))
    nodeState.clipboard.connections = connections.map((conn) => ({ ...conn }))
  }

  function pasteNodes(position = { x: 0, y: 0 }) {
    if (nodeState.clipboard.nodes.length === 0) return []

    // 计算偏移量
    const bounds = getNodesBounds(nodeState.clipboard.nodes)
    const offset = {
      x: position.x - bounds.x,
      y: position.y - bounds.y,
    }

    const nodeIdMap = new Map()
    const pastedNodes = []

    // 粘贴节点
    nodeState.clipboard.nodes.forEach((node) => {
      const newNodeId = `node_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      const newNode = {
        ...node,
        id: newNodeId,
        position: {
          x: node.position.x + offset.x,
          y: node.position.y + offset.y,
        },
        metadata: {
          ...node.metadata,
          createdAt: new Date().toISOString(),
        },
      }

      workflowStore.addNode(newNode)
      nodeIdMap.set(node.id, newNodeId)
      pastedNodes.push(newNode)
    })

    // 粘贴连接
    nodeState.clipboard.connections.forEach((conn) => {
      const newSourceId = nodeIdMap.get(conn.sourceNodeId)
      const newTargetId = nodeIdMap.get(conn.targetNodeId)

      if (newSourceId && newTargetId) {
        const newConnection = {
          ...conn,
          id: `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          sourceNodeId: newSourceId,
          targetNodeId: newTargetId,
          metadata: {
            ...conn.metadata,
            createdAt: new Date().toISOString(),
          },
        }

        workflowStore.addConnection(newConnection)
      }
    })

    return pastedNodes
  }

  // 工具函数
  function getNodesBounds(nodes) {
    if (nodes.length === 0) return { x: 0, y: 0, width: 0, height: 0 }

    let minX = Infinity,
      minY = Infinity
    let maxX = -Infinity,
      maxY = -Infinity

    nodes.forEach((node) => {
      const x = node.position.x
      const y = node.position.y
      const width = node.width || defaultNodeConfig.width
      const height = node.height || defaultNodeConfig.height

      minX = Math.min(minX, x)
      minY = Math.min(minY, y)
      maxX = Math.max(maxX, x + width)
      maxY = Math.max(maxY, y + height)
    })

    return {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    }
  }

  function getNodeCenter(nodeId) {
    const node = workflowStore.getNodeById(nodeId)
    if (!node) return null

    return {
      x: node.position.x + (node.width || defaultNodeConfig.width) / 2,
      y: node.position.y + (node.height || defaultNodeConfig.height) / 2,
    }
  }

  function getNodeConnectionPoints(nodeId) {
    const node = workflowStore.getNodeById(nodeId)
    if (!node) return []

    const nodeType = NodeTypes[node.type]
    if (!nodeType || !nodeType.connectionPoints) return []

    return nodeType.connectionPoints.map((point) => ({
      ...point,
      worldPosition: getNodeConnectionPointPosition(node, point),
    }))
  }

  function getNodeConnectionPointPosition(node, point) {
    const width = node.width || defaultNodeConfig.width
    const height = node.height || defaultNodeConfig.height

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

  return {
    // 状态
    nodeState,
    selectedNodes,
    draggingNodes,

    // 节点操作
    createNode,
    duplicateNode,
    duplicateNodes,
    deleteNode,
    deleteNodes,

    // 位置和大小
    updateNodePosition,
    updateNodesPosition,
    updateNodeSize,

    // 数据和样式
    updateNodeData,
    updateNodeStyle,

    // 验证
    validateNode,
    validateAllNodes,

    // 拖拽
    startNodeDrag,
    updateNodeDrag,
    endNodeDrag,

    // 调整大小
    startNodeResize,
    updateNodeResize,
    endNodeResize,

    // 编辑
    startNodeEdit,
    endNodeEdit,

    // 连接
    startNodeConnection,
    updateNodeConnection,
    endNodeConnection,
    cancelNodeConnection,

    // 悬停
    setNodeHover,
    clearNodeHover,

    // 剪贴板
    copyNodes,
    pasteNodes,

    // 工具函数
    getNodesBounds,
    getNodeCenter,
    getNodeConnectionPoints,
    getNodeConnectionPointPosition,
  }
}

/**
 * 工作流状态管理
 * Workflow state management store
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { createHistoryManager, ACTION_TYPES, createStateSnapshot } from '../utils/historyManager.js'
import { validateWorkflow } from '../utils/connectionValidator.js'
import { createNode, NODE_TYPES } from '../utils/nodeTypes.js'

export const useWorkflowStore = defineStore('workflow', () => {
  // 基础数据
  const nodes = ref([])
  const connections = ref([])
  const workflowInfo = ref({
    id: '',
    name: '未命名工作流',
    description: '',
    version: '1.0.0',
    createdAt: null,
    updatedAt: null,
    author: '',
  })

  // 选择状态
  const selectedNodes = ref([])
  const selectedConnections = ref([])
  const highlightedNodes = ref([])
  const highlightedConnections = ref([])

  // 画布状态
  const canvasState = ref({
    scale: 1,
    translateX: 0,
    translateY: 0,
    showGrid: true,
    snapToGrid: true,
    gridSize: 20,
  })

  // 编辑状态
  const editState = ref({
    isEditing: false,
    isDirty: false,
    lastSaved: null,
    autoSave: true,
  })

  // 历史记录管理
  const historyManager = createHistoryManager(50)

  // ID计数器
  const nodeIdCounter = ref(1)
  const connectionIdCounter = ref(1)

  // 计算属性
  const nodeMap = computed(() => {
    const map = new Map()
    nodes.value.forEach((node) => {
      map.set(node.id, node)
    })
    return map
  })

  const connectionMap = computed(() => {
    const map = new Map()
    connections.value.forEach((conn) => {
      map.set(conn.id, conn)
    })
    return map
  })

  const workflowStats = computed(() => {
    const nodeTypes = {}
    nodes.value.forEach((node) => {
      nodeTypes[node.type] = (nodeTypes[node.type] || 0) + 1
    })

    return {
      totalNodes: nodes.value.length,
      totalConnections: connections.value.length,
      nodeTypes,
      hasStartNode: nodes.value.some((node) => node.type === 'start'),
      hasEndNode: nodes.value.some((node) => node.type === 'end'),
    }
  })

  const workflowValidation = computed(() => {
    return validateWorkflow(nodes.value, connections.value)
  })

  const canUndo = computed(() => historyManager.canUndo())
  const canRedo = computed(() => historyManager.canRedo())

  // 节点操作
  function addNode(nodeType, position = { x: 100, y: 100 }, properties = {}) {
    const node = createNode(nodeType, {
      id: `node_${nodeIdCounter.value++}`,
      x: position.x,
      y: position.y,
      ...properties,
    })

    nodes.value.push(node)
    saveToHistory(ACTION_TYPES.ADD_NODE, { nodeType, nodeName: node.name })
    markDirty()

    return node
  }

  function removeNode(nodeId) {
    const nodeIndex = nodes.value.findIndex((node) => node.id === nodeId)
    if (nodeIndex === -1) return false

    const node = nodes.value[nodeIndex]

    // 删除相关连接
    const relatedConnections = connections.value.filter(
      (conn) => conn.fromNodeId === nodeId || conn.toNodeId === nodeId
    )

    relatedConnections.forEach((conn) => {
      removeConnection(conn.id, false) // 不保存历史记录
    })

    // 删除节点
    nodes.value.splice(nodeIndex, 1)

    // 清除选择状态
    const selectedIndex = selectedNodes.value.indexOf(nodeId)
    if (selectedIndex > -1) {
      selectedNodes.value.splice(selectedIndex, 1)
    }

    saveToHistory(ACTION_TYPES.DELETE_NODE, { nodeName: node.name })
    markDirty()

    return true
  }

  function updateNode(nodeId, updates) {
    const node = nodeMap.value.get(nodeId)
    if (!node) return false

    const nodeIndex = nodes.value.findIndex((n) => n.id === nodeId)
    nodes.value[nodeIndex] = { ...node, ...updates }

    saveToHistory(ACTION_TYPES.UPDATE_NODE, { nodeName: node.name })
    markDirty()

    return true
  }

  function moveNode(nodeId, position) {
    return updateNode(nodeId, position)
  }

  function moveNodes(nodeUpdates) {
    nodeUpdates.forEach((update) => {
      const nodeIndex = nodes.value.findIndex((n) => n.id === update.id)
      if (nodeIndex > -1) {
        nodes.value[nodeIndex] = { ...nodes.value[nodeIndex], ...update }
      }
    })

    const count = nodeUpdates.length
    saveToHistory(ACTION_TYPES.BATCH_UPDATE, { count })
    markDirty()
  }

  function duplicateNode(nodeId, offset = { x: 50, y: 50 }) {
    const originalNode = nodeMap.value.get(nodeId)
    if (!originalNode) return null

    const newNode = {
      ...originalNode,
      id: `node_${nodeIdCounter.value++}`,
      name: `${originalNode.name} (副本)`,
      x: originalNode.x + offset.x,
      y: originalNode.y + offset.y,
    }

    nodes.value.push(newNode)
    saveToHistory(ACTION_TYPES.ADD_NODE, { nodeType: newNode.type, nodeName: newNode.name })
    markDirty()

    return newNode
  }

  // 连接操作
  function addConnection(connectionData) {
    const connection = {
      id: `conn_${connectionIdCounter.value++}`,
      ...connectionData,
    }

    connections.value.push(connection)
    saveToHistory(ACTION_TYPES.ADD_CONNECTION)
    markDirty()

    return connection
  }

  function removeConnection(connectionId, saveHistory = true) {
    const connectionIndex = connections.value.findIndex((conn) => conn.id === connectionId)
    if (connectionIndex === -1) return false

    connections.value.splice(connectionIndex, 1)

    // 清除选择状态
    const selectedIndex = selectedConnections.value.indexOf(connectionId)
    if (selectedIndex > -1) {
      selectedConnections.value.splice(selectedIndex, 1)
    }

    if (saveHistory) {
      saveToHistory(ACTION_TYPES.DELETE_CONNECTION)
      markDirty()
    }

    return true
  }

  // 选择操作
  function selectNode(nodeId, multiple = false) {
    if (multiple) {
      const index = selectedNodes.value.indexOf(nodeId)
      if (index > -1) {
        selectedNodes.value.splice(index, 1)
      } else {
        selectedNodes.value.push(nodeId)
      }
    } else {
      selectedNodes.value = [nodeId]
    }
  }

  function selectNodes(nodeIds) {
    selectedNodes.value = [...nodeIds]
  }

  function clearNodeSelection() {
    selectedNodes.value = []
  }

  function selectConnection(connectionId, multiple = false) {
    if (multiple) {
      const index = selectedConnections.value.indexOf(connectionId)
      if (index > -1) {
        selectedConnections.value.splice(index, 1)
      } else {
        selectedConnections.value.push(connectionId)
      }
    } else {
      selectedConnections.value = [connectionId]
    }
  }

  function clearConnectionSelection() {
    selectedConnections.value = []
  }

  function clearAllSelection() {
    clearNodeSelection()
    clearConnectionSelection()
  }

  function selectAll() {
    selectedNodes.value = nodes.value.map((node) => node.id)
    selectedConnections.value = connections.value.map((conn) => conn.id)
  }

  // 高亮操作
  function highlightNodes(nodeIds) {
    highlightedNodes.value = [...nodeIds]
  }

  function highlightConnections(connectionIds) {
    highlightedConnections.value = [...connectionIds]
  }

  function clearHighlight() {
    highlightedNodes.value = []
    highlightedConnections.value = []
  }

  // 画布操作
  function updateCanvasState(updates) {
    canvasState.value = { ...canvasState.value, ...updates }
  }

  function resetCanvasView() {
    canvasState.value.scale = 1
    canvasState.value.translateX = 0
    canvasState.value.translateY = 0
  }

  // 历史记录操作
  function saveToHistory(actionType, data = {}) {
    const state = createStateSnapshot(nodes.value, connections.value, {
      selectedNodes: selectedNodes.value,
      selectedConnections: selectedConnections.value,
      canvasState: canvasState.value,
    })

    const actionDescription =
      typeof actionType === 'string' ? actionType : getActionDescription(actionType, data)

    historyManager.saveState(state, actionDescription)
  }

  function undo() {
    const previousState = historyManager.undo()
    if (previousState) {
      restoreState(previousState)
      return true
    }
    return false
  }

  function redo() {
    const nextState = historyManager.redo()
    if (nextState) {
      restoreState(nextState)
      return true
    }
    return false
  }

  function restoreState(state) {
    nodes.value = state.nodes || []
    connections.value = state.connections || []
    selectedNodes.value = state.selectedNodes || []
    selectedConnections.value = state.selectedConnections || []

    if (state.canvasState) {
      canvasState.value = { ...canvasState.value, ...state.canvasState }
    }

    markDirty()
  }

  function getHistoryInfo() {
    return historyManager.getHistoryInfo()
  }

  // 工作流操作
  function clearWorkflow() {
    nodes.value = []
    connections.value = []
    clearAllSelection()
    clearHighlight()
    resetCanvasView()

    saveToHistory(ACTION_TYPES.CLEAR_CANVAS)
    markDirty()
  }

  function loadWorkflow(workflowData) {
    const {
      nodes: newNodes,
      connections: newConnections,
      info,
      canvasState: newCanvasState,
    } = workflowData

    nodes.value = newNodes || []
    connections.value = newConnections || []

    if (info) {
      workflowInfo.value = { ...workflowInfo.value, ...info }
    }

    if (newCanvasState) {
      canvasState.value = { ...canvasState.value, ...newCanvasState }
    }

    // 更新ID计数器
    updateIdCounters()

    clearAllSelection()
    clearHighlight()

    saveToHistory(ACTION_TYPES.IMPORT_WORKFLOW)
    markClean()
  }

  function exportWorkflow() {
    return {
      nodes: nodes.value,
      connections: connections.value,
      info: workflowInfo.value,
      canvasState: canvasState.value,
      exportedAt: new Date().toISOString(),
    }
  }

  function updateWorkflowInfo(updates) {
    workflowInfo.value = { ...workflowInfo.value, ...updates, updatedAt: new Date().toISOString() }
    markDirty()
  }

  // 辅助函数
  function updateIdCounters() {
    let maxNodeId = 0
    let maxConnectionId = 0

    nodes.value.forEach((node) => {
      const match = node.id.match(/node_(\d+)/)
      if (match) {
        maxNodeId = Math.max(maxNodeId, parseInt(match[1]))
      }
    })

    connections.value.forEach((conn) => {
      const match = conn.id.match(/conn_(\d+)/)
      if (match) {
        maxConnectionId = Math.max(maxConnectionId, parseInt(match[1]))
      }
    })

    nodeIdCounter.value = maxNodeId + 1
    connectionIdCounter.value = maxConnectionId + 1
  }

  function markDirty() {
    editState.value.isDirty = true
    editState.value.lastModified = new Date().toISOString()
  }

  function markClean() {
    editState.value.isDirty = false
    editState.value.lastSaved = new Date().toISOString()
  }

  function getNodeById(nodeId) {
    return nodeMap.value.get(nodeId)
  }

  function getConnectionById(connectionId) {
    return connectionMap.value.get(connectionId)
  }

  function getSelectedNodesData() {
    return selectedNodes.value.map((id) => nodeMap.value.get(id)).filter(Boolean)
  }

  function getSelectedConnectionsData() {
    return selectedConnections.value.map((id) => connectionMap.value.get(id)).filter(Boolean)
  }

  // 初始化
  function initialize() {
    // 保存初始状态
    saveToHistory('初始化工作流')
    markClean()
  }

  return {
    // 状态
    nodes: computed(() => nodes.value),
    connections: computed(() => connections.value),
    workflowInfo: computed(() => workflowInfo.value),
    selectedNodes: computed(() => selectedNodes.value),
    selectedConnections: computed(() => selectedConnections.value),
    highlightedNodes: computed(() => highlightedNodes.value),
    highlightedConnections: computed(() => highlightedConnections.value),
    canvasState: computed(() => canvasState.value),
    editState: computed(() => editState.value),

    // 计算属性
    nodeMap,
    connectionMap,
    workflowStats,
    workflowValidation,
    canUndo,
    canRedo,

    // 方法
    addNode,
    removeNode,
    updateNode,
    moveNode,
    moveNodes,
    duplicateNode,
    addConnection,
    removeConnection,
    selectNode,
    selectNodes,
    clearNodeSelection,
    selectConnection,
    clearConnectionSelection,
    clearAllSelection,
    selectAll,
    highlightNodes,
    highlightConnections,
    clearHighlight,
    updateCanvasState,
    resetCanvasView,
    saveToHistory,
    undo,
    redo,
    getHistoryInfo,
    clearWorkflow,
    loadWorkflow,
    exportWorkflow,
    updateWorkflowInfo,
    getNodeById,
    getConnectionById,
    getSelectedNodesData,
    getSelectedConnectionsData,
    markClean,
    initialize,
  }
})

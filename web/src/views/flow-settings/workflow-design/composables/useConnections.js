/**
 * 连接管理组合函数
 * Connections management composable
 */

import { ref, computed, reactive } from 'vue'
import {
  validateConnection,
  isDuplicateConnection,
  detectCycle,
} from '../utils/connectionValidator.js'
import { calculateDistance, getConnectionPointPosition } from '../utils/pathCalculator.js'
import { ACTION_TYPES, getActionDescription } from '../utils/historyManager.js'

export function useConnections({
  nodes,
  connections,
  onConnectionAdd,
  onConnectionRemove,
  onSaveHistory,
}) {
  // 连接状态
  const isConnecting = ref(false)
  const connectionStart = ref(null)
  const tempConnection = reactive({
    show: false,
    fromNode: null,
    fromType: '',
    toX: 0,
    toY: 0,
  })

  // 磁性吸附状态
  const magneticTarget = reactive({
    show: false,
    x: 0,
    y: 0,
    nodeId: '',
    type: '',
  })

  // 高亮状态
  const highlightedConnections = ref([])
  const selectedConnections = ref([])

  // 计算属性
  const connectionMap = computed(() => {
    const map = new Map()
    connections.value.forEach((conn) => {
      map.set(conn.id, conn)
    })
    return map
  })

  const nodeConnectionsMap = computed(() => {
    const map = new Map()

    nodes.value.forEach((node) => {
      map.set(node.id, {
        inputs: [],
        outputs: [],
      })
    })

    connections.value.forEach((conn) => {
      const fromNodeConns = map.get(conn.fromNodeId)
      const toNodeConns = map.get(conn.toNodeId)

      if (fromNodeConns) {
        fromNodeConns.outputs.push(conn)
      }

      if (toNodeConns) {
        toNodeConns.inputs.push(conn)
      }
    })

    return map
  })

  /**
   * 开始连接
   * @param {Object} data - 连接起始数据
   */
  function startConnection(data) {
    isConnecting.value = true
    connectionStart.value = data

    tempConnection.show = true
    tempConnection.fromNode = data.node
    tempConnection.fromType = data.type
    tempConnection.toX = data.x
    tempConnection.toY = data.y
  }

  /**
   * 更新临时连接
   * @param {number} x - X坐标
   * @param {number} y - Y坐标
   */
  function updateTempConnection(x, y) {
    if (!isConnecting.value) return

    tempConnection.toX = x
    tempConnection.toY = y

    // 检查磁性吸附
    checkMagneticSnap(x, y)
  }

  /**
   * 检查磁性吸附
   * @param {number} x - X坐标
   * @param {number} y - Y坐标
   */
  function checkMagneticSnap(x, y) {
    if (!connectionStart.value) return

    const snapThreshold = 20
    let closestTarget = null
    let minDistance = Infinity

    nodes.value.forEach((node) => {
      if (node.id === connectionStart.value.node.id) return

      // 检查输入连接点
      const inputPoint = getConnectionPointPosition(node, 'input')
      const inputDistance = calculateDistance({ x, y }, inputPoint)

      if (inputDistance < snapThreshold && inputDistance < minDistance) {
        // 验证连接是否有效
        const validation = validateConnection(
          connectionStart.value.node,
          node,
          connectionStart.value.type,
          'input'
        )

        if (validation.valid) {
          minDistance = inputDistance
          closestTarget = {
            nodeId: node.id,
            type: 'input',
            x: inputPoint.x,
            y: inputPoint.y,
          }
        }
      }

      // 检查输出连接点（如果起始点是输入）
      if (connectionStart.value.type === 'input') {
        const outputPoint = getConnectionPointPosition(node, 'output')
        const outputDistance = calculateDistance({ x, y }, outputPoint)

        if (outputDistance < snapThreshold && outputDistance < minDistance) {
          const validation = validateConnection(
            node,
            connectionStart.value.node,
            'output',
            connectionStart.value.type
          )

          if (validation.valid) {
            minDistance = outputDistance
            closestTarget = {
              nodeId: node.id,
              type: 'output',
              x: outputPoint.x,
              y: outputPoint.y,
            }
          }
        }
      }
    })

    if (closestTarget) {
      magneticTarget.show = true
      magneticTarget.x = closestTarget.x
      magneticTarget.y = closestTarget.y
      magneticTarget.nodeId = closestTarget.nodeId
      magneticTarget.type = closestTarget.type
    } else {
      magneticTarget.show = false
    }
  }

  /**
   * 完成连接
   * @param {Object} targetData - 目标连接点数据
   */
  function completeConnection(targetData) {
    if (!isConnecting.value || !connectionStart.value) return

    let fromNode, toNode, fromType, toType

    // 确定连接方向
    if (connectionStart.value.type === 'output') {
      fromNode = connectionStart.value.node
      toNode = targetData.node
      fromType = connectionStart.value.type
      toType = targetData.type
    } else {
      fromNode = targetData.node
      toNode = connectionStart.value.node
      fromType = targetData.type
      toType = connectionStart.value.type
    }

    // 验证连接
    const validation = validateConnection(fromNode, toNode, fromType, toType)
    if (!validation.valid) {
      console.warn('连接无效:', validation.reason)
      cancelConnection()
      return
    }

    // 检查重复连接
    const isDuplicate = isDuplicateConnection(
      connections.value,
      fromNode.id,
      toNode.id,
      fromType,
      toType
    )

    if (isDuplicate) {
      console.warn('连接已存在')
      cancelConnection()
      return
    }

    // 创建新连接
    const newConnection = {
      id: `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      fromNodeId: fromNode.id,
      toNodeId: toNode.id,
      fromType,
      toType,
    }

    // 检查是否会产生循环
    const tempConnections = [...connections.value, newConnection]
    const cycleResult = detectCycle(nodes.value, tempConnections)

    if (cycleResult.hasCycle) {
      console.warn('连接会产生循环依赖:', cycleResult.cyclePath.join(' -> '))
      cancelConnection()
      return
    }

    // 添加连接
    onConnectionAdd?.(newConnection)
    onSaveHistory?.(getActionDescription(ACTION_TYPES.ADD_CONNECTION))

    cancelConnection()
  }

  /**
   * 取消连接
   */
  function cancelConnection() {
    isConnecting.value = false
    connectionStart.value = null
    tempConnection.show = false
    magneticTarget.show = false
  }

  /**
   * 删除连接
   * @param {string} connectionId - 连接ID
   */
  function removeConnection(connectionId) {
    const connection = connectionMap.value.get(connectionId)
    if (!connection) return

    onConnectionRemove?.(connectionId)
    onSaveHistory?.(getActionDescription(ACTION_TYPES.DELETE_CONNECTION))

    // 清除选择状态
    const index = selectedConnections.value.indexOf(connectionId)
    if (index > -1) {
      selectedConnections.value.splice(index, 1)
    }
  }

  /**
   * 删除多个连接
   * @param {Array} connectionIds - 连接ID列表
   */
  function removeConnections(connectionIds) {
    connectionIds.forEach((id) => {
      onConnectionRemove?.(id)
    })

    onSaveHistory?.(`删除 ${connectionIds.length} 个连接`)

    // 清除选择状态
    selectedConnections.value = selectedConnections.value.filter(
      (id) => !connectionIds.includes(id)
    )
  }

  /**
   * 删除节点相关的所有连接
   * @param {string} nodeId - 节点ID
   */
  function removeNodeConnections(nodeId) {
    const nodeConnections = connections.value.filter(
      (conn) => conn.fromNodeId === nodeId || conn.toNodeId === nodeId
    )

    const connectionIds = nodeConnections.map((conn) => conn.id)
    removeConnections(connectionIds)
  }

  /**
   * 高亮连接
   * @param {Array} connectionIds - 连接ID列表
   */
  function highlightConnections(connectionIds) {
    highlightedConnections.value = [...connectionIds]
  }

  /**
   * 清除高亮
   */
  function clearHighlight() {
    highlightedConnections.value = []
  }

  /**
   * 选择连接
   * @param {string} connectionId - 连接ID
   * @param {boolean} multiple - 是否多选
   */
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

  /**
   * 清除连接选择
   */
  function clearConnectionSelection() {
    selectedConnections.value = []
  }

  /**
   * 获取节点的输入连接
   * @param {string} nodeId - 节点ID
   * @returns {Array} 输入连接列表
   */
  function getNodeInputConnections(nodeId) {
    const nodeConns = nodeConnectionsMap.value.get(nodeId)
    return nodeConns ? nodeConns.inputs : []
  }

  /**
   * 获取节点的输出连接
   * @param {string} nodeId - 节点ID
   * @returns {Array} 输出连接列表
   */
  function getNodeOutputConnections(nodeId) {
    const nodeConns = nodeConnectionsMap.value.get(nodeId)
    return nodeConns ? nodeConns.outputs : []
  }

  /**
   * 检查节点是否有输入连接
   * @param {string} nodeId - 节点ID
   * @returns {boolean}
   */
  function hasInputConnection(nodeId) {
    return getNodeInputConnections(nodeId).length > 0
  }

  /**
   * 检查节点是否有输出连接
   * @param {string} nodeId - 节点ID
   * @returns {boolean}
   */
  function hasOutputConnection(nodeId) {
    return getNodeOutputConnections(nodeId).length > 0
  }

  /**
   * 获取连接路径上的所有节点
   * @param {string} startNodeId - 起始节点ID
   * @returns {Array} 路径上的节点ID列表
   */
  function getConnectionPath(startNodeId) {
    const visited = new Set()
    const path = []

    function traverse(nodeId) {
      if (visited.has(nodeId)) return

      visited.add(nodeId)
      path.push(nodeId)

      const outputs = getNodeOutputConnections(nodeId)
      outputs.forEach((conn) => {
        traverse(conn.toNodeId)
      })
    }

    traverse(startNodeId)
    return path
  }

  /**
   * 获取连接统计信息
   * @returns {Object} 统计信息
   */
  function getConnectionStats() {
    const totalConnections = connections.value.length
    const nodeStats = new Map()

    nodes.value.forEach((node) => {
      const inputs = getNodeInputConnections(node.id).length
      const outputs = getNodeOutputConnections(node.id).length
      nodeStats.set(node.id, { inputs, outputs, total: inputs + outputs })
    })

    return {
      totalConnections,
      nodeStats,
      averageConnectionsPerNode: totalConnections / Math.max(nodes.value.length, 1),
    }
  }

  /**
   * 辅助函数：获取连接点位置
   * @param {Object} node - 节点
   * @param {string} type - 连接点类型
   * @returns {Object} 位置坐标
   */
  function getConnectionPointPosition(node, type) {
    const nodeWidth = 150
    const nodeHeight = 80
    const pointRadius = 6

    if (type === 'input') {
      return {
        x: node.x - pointRadius,
        y: node.y + nodeHeight / 2,
      }
    } else {
      return {
        x: node.x + nodeWidth + pointRadius,
        y: node.y + nodeHeight / 2,
      }
    }
  }

  return {
    // 状态
    isConnecting: computed(() => isConnecting.value),
    tempConnection: computed(() => tempConnection),
    magneticTarget: computed(() => magneticTarget),
    highlightedConnections: computed(() => highlightedConnections.value),
    selectedConnections: computed(() => selectedConnections.value),
    connectionMap,
    nodeConnectionsMap,

    // 方法
    startConnection,
    updateTempConnection,
    completeConnection,
    cancelConnection,
    removeConnection,
    removeConnections,
    removeNodeConnections,
    highlightConnections,
    clearHighlight,
    selectConnection,
    clearConnectionSelection,
    getNodeInputConnections,
    getNodeOutputConnections,
    hasInputConnection,
    hasOutputConnection,
    getConnectionPath,
    getConnectionStats,
  }
}

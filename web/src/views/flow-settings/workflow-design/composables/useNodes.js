/**
 * 节点管理组合函数
 * Nodes management composable
 */

import { ref, computed, reactive, watch } from 'vue'
import { useNodeStore } from '../stores/nodeStore.js'
import { useWorkflowStore } from '../stores/workflowStore.js'
import { useSelectionStore } from '../stores/selectionStore.js'
import { useHistoryStore } from '../stores/historyStore.js'
import { createNode, NODE_TYPES, validateNodeData } from '../utils/nodeTypes.js'
import { snapToGrid } from '../utils/gridUtils.js'
import { ACTION_TYPES } from '../utils/historyManager.js'

export function useNodes() {
  // 获取stores
  const nodeStore = useNodeStore()
  const workflowStore = useWorkflowStore()
  const selectionStore = useSelectionStore()
  const historyStore = useHistoryStore()

  // 节点操作状态
  const nodeState = reactive({
    // 创建状态
    creating: {
      active: false,
      nodeType: null,
      position: { x: 0, y: 0 },
      properties: {},
    },

    // 编辑状态
    editing: {
      active: false,
      nodeId: null,
      field: null,
      originalValue: null,
    },

    // 拖拽状态
    dragging: {
      active: false,
      nodeIds: [],
      startPositions: new Map(),
      currentOffset: { x: 0, y: 0 },
      snapToGrid: true,
    },

    // 调整大小状态
    resizing: {
      active: false,
      nodeId: null,
      handle: null, // 'nw', 'ne', 'sw', 'se', 'n', 's', 'e', 'w'
      startSize: { width: 0, height: 0 },
      startPosition: { x: 0, y: 0 },
    },

    // 复制粘贴状态
    clipboard: {
      nodes: [],
      connections: [],
      operation: null, // 'copy' or 'cut'
    },

    // 搜索状态
    search: {
      query: '',
      results: [],
      filters: {
        type: [],
        status: [],
        category: [],
      },
    },
  })

  // 计算属性
  const nodes = computed(() => workflowStore.nodes)
  const selectedNodes = computed(() => selectionStore.selectedNodes)
  const selectedNodeObjects = computed(() => {
    return selectedNodes.value.map((id) => workflowStore.getNodeById(id)).filter(Boolean)
  })

  const nodesByType = computed(() => nodeStore.nodesByType)
  const nodesByCategory = computed(() => nodeStore.nodesByCategory)
  const invalidNodes = computed(() => nodeStore.invalidNodes)
  const orphanNodes = computed(() => nodeStore.orphanNodes)

  const searchResults = computed(() => {
    if (!nodeState.search.query) return nodes.value

    const query = nodeState.search.query.toLowerCase()
    return nodes.value.filter((node) => {
      const matchesQuery =
        node.name.toLowerCase().includes(query) ||
        node.type.toLowerCase().includes(query) ||
        (node.description && node.description.toLowerCase().includes(query))

      const matchesTypeFilter =
        nodeState.search.filters.type.length === 0 ||
        nodeState.search.filters.type.includes(node.type)

      const matchesStatusFilter =
        nodeState.search.filters.status.length === 0 ||
        nodeState.search.filters.status.includes(node.status || 'idle')

      const matchesCategoryFilter =
        nodeState.search.filters.category.length === 0 ||
        nodeState.search.filters.category.includes(nodeStore.getNodeCategory(node.type))

      return matchesQuery && matchesTypeFilter && matchesStatusFilter && matchesCategoryFilter
    })
  })

  // 节点创建
  function startNodeCreation(nodeType, position) {
    nodeState.creating.active = true
    nodeState.creating.nodeType = nodeType
    nodeState.creating.position = position
    nodeState.creating.properties = {}
  }

  function createNodeAt(nodeType, position, properties = {}) {
    const node = createNode(nodeType, {
      id: nodeStore.generateNodeId(),
      x: position.x,
      y: position.y,
      ...properties,
    })

    const addedNode = workflowStore.addNode(nodeType, position, node)

    // 选中新创建的节点
    selectionStore.selectNodes([addedNode.id], 'replace')

    return addedNode
  }

  function createNodeFromTemplate(templateId, position) {
    return nodeStore.createNodeFromTemplate(templateId, position)
  }

  function cancelNodeCreation() {
    nodeState.creating.active = false
    nodeState.creating.nodeType = null
    nodeState.creating.position = { x: 0, y: 0 }
    nodeState.creating.properties = {}
  }

  // 节点编辑
  function startNodeEdit(nodeId, field = 'name') {
    const node = workflowStore.getNodeById(nodeId)
    if (!node) return false

    nodeState.editing.active = true
    nodeState.editing.nodeId = nodeId
    nodeState.editing.field = field
    nodeState.editing.originalValue = node[field]

    return true
  }

  function updateNodeProperty(nodeId, property, value) {
    const success = workflowStore.updateNode(nodeId, { [property]: value })

    if (success) {
      // 验证节点
      nodeStore.validateNode(nodeId)
    }

    return success
  }

  function commitNodeEdit(value) {
    if (!nodeState.editing.active) return false

    const success = updateNodeProperty(nodeState.editing.nodeId, nodeState.editing.field, value)

    if (success) {
      cancelNodeEdit()
    }

    return success
  }

  function cancelNodeEdit() {
    if (nodeState.editing.active && nodeState.editing.originalValue !== undefined) {
      updateNodeProperty(
        nodeState.editing.nodeId,
        nodeState.editing.field,
        nodeState.editing.originalValue
      )
    }

    nodeState.editing.active = false
    nodeState.editing.nodeId = null
    nodeState.editing.field = null
    nodeState.editing.originalValue = null
  }

  // 节点删除
  function deleteNode(nodeId) {
    return workflowStore.removeNode(nodeId)
  }

  function deleteNodes(nodeIds) {
    let deletedCount = 0

    nodeIds.forEach((nodeId) => {
      if (deleteNode(nodeId)) {
        deletedCount++
      }
    })

    if (deletedCount > 0) {
      selectionStore.clearSelection()
    }

    return deletedCount
  }

  function deleteSelectedNodes() {
    return deleteNodes(selectedNodes.value)
  }

  // 节点复制和粘贴
  function copyNodes(nodeIds = selectedNodes.value) {
    nodeStore.copyNodes(nodeIds)
    nodeState.clipboard.operation = 'copy'
  }

  function cutNodes(nodeIds = selectedNodes.value) {
    nodeStore.cutNodes(nodeIds)
    nodeState.clipboard.operation = 'cut'
    selectionStore.clearSelection()
  }

  function pasteNodes(position) {
    const pastedNodes = nodeStore.pasteNodes(position)

    if (pastedNodes.length > 0) {
      // 选中粘贴的节点
      const pastedNodeIds = pastedNodes.map((node) => node.id)
      selectionStore.selectNodes(pastedNodeIds, 'replace')
    }

    return pastedNodes
  }

  function duplicateNodes(nodeIds = selectedNodes.value, offset = { x: 50, y: 50 }) {
    const duplicatedNodes = nodeStore.duplicateNodes(nodeIds, offset)

    if (duplicatedNodes.length > 0) {
      // 选中复制的节点
      const duplicatedNodeIds = duplicatedNodes.map((node) => node.id)
      selectionStore.selectNodes(duplicatedNodeIds, 'replace')
    }

    return duplicatedNodes
  }

  // 节点移动
  function moveNode(nodeId, position, snapToGridEnabled = true) {
    const finalPosition = snapToGridEnabled ? snapToGrid(position, 20) : position

    return workflowStore.updateNode(nodeId, {
      x: finalPosition.x,
      y: finalPosition.y,
    })
  }

  function moveNodes(nodeUpdates, snapToGridEnabled = true) {
    const updates = nodeUpdates.map((update) => {
      const position = { x: update.x, y: update.y }
      const finalPosition = snapToGridEnabled ? snapToGrid(position, 20) : position

      return {
        ...update,
        x: finalPosition.x,
        y: finalPosition.y,
      }
    })

    return workflowStore.moveNodes(updates)
  }

  function moveSelectedNodes(offset, snapToGridEnabled = true) {
    const updates = selectedNodeObjects.value.map((node) => ({
      id: node.id,
      x: node.x + offset.x,
      y: node.y + offset.y,
    }))

    return moveNodes(updates, snapToGridEnabled)
  }

  // 节点拖拽
  function startNodeDrag(nodeId, startPosition) {
    const nodesToDrag = selectedNodes.value.includes(nodeId) ? selectedNodes.value : [nodeId]

    nodeState.dragging.active = true
    nodeState.dragging.nodeIds = nodesToDrag
    nodeState.dragging.currentOffset = { x: 0, y: 0 }

    // 保存起始位置
    nodeState.dragging.startPositions.clear()
    nodesToDrag.forEach((id) => {
      const node = workflowStore.getNodeById(id)
      if (node) {
        nodeState.dragging.startPositions.set(id, {
          x: node.x,
          y: node.y,
        })
      }
    })
  }

  function updateNodeDrag(offset) {
    if (!nodeState.dragging.active) return

    nodeState.dragging.currentOffset = offset

    const updates = nodeState.dragging.nodeIds
      .map((nodeId) => {
        const startPos = nodeState.dragging.startPositions.get(nodeId)
        if (startPos) {
          return {
            id: nodeId,
            x: startPos.x + offset.x,
            y: startPos.y + offset.y,
          }
        }
        return null
      })
      .filter(Boolean)

    moveNodes(updates, nodeState.dragging.snapToGrid)
  }

  function endNodeDrag() {
    if (!nodeState.dragging.active) return

    // 保存历史记录
    if (nodeState.dragging.nodeIds.length > 0) {
      historyStore.saveToHistory(ACTION_TYPES.MOVE_NODES, {
        nodeCount: nodeState.dragging.nodeIds.length,
        offset: nodeState.dragging.currentOffset,
      })
    }

    nodeState.dragging.active = false
    nodeState.dragging.nodeIds = []
    nodeState.dragging.startPositions.clear()
    nodeState.dragging.currentOffset = { x: 0, y: 0 }
  }

  function cancelNodeDrag() {
    if (!nodeState.dragging.active) return

    // 恢复原始位置
    const updates = nodeState.dragging.nodeIds
      .map((nodeId) => {
        const startPos = nodeState.dragging.startPositions.get(nodeId)
        if (startPos) {
          return {
            id: nodeId,
            x: startPos.x,
            y: startPos.y,
          }
        }
        return null
      })
      .filter(Boolean)

    moveNodes(updates, false)

    nodeState.dragging.active = false
    nodeState.dragging.nodeIds = []
    nodeState.dragging.startPositions.clear()
    nodeState.dragging.currentOffset = { x: 0, y: 0 }
  }

  // 节点调整大小
  function startNodeResize(nodeId, handle, startSize, startPosition) {
    nodeState.resizing.active = true
    nodeState.resizing.nodeId = nodeId
    nodeState.resizing.handle = handle
    nodeState.resizing.startSize = startSize
    nodeState.resizing.startPosition = startPosition
  }

  function updateNodeResize(delta) {
    if (!nodeState.resizing.active) return

    const { nodeId, handle, startSize, startPosition } = nodeState.resizing
    let newWidth = startSize.width
    let newHeight = startSize.height
    let newX = startPosition.x
    let newY = startPosition.y

    // 根据拖拽手柄计算新尺寸和位置
    switch (handle) {
      case 'se': // 右下角
        newWidth = Math.max(100, startSize.width + delta.x)
        newHeight = Math.max(60, startSize.height + delta.y)
        break
      case 'sw': // 左下角
        newWidth = Math.max(100, startSize.width - delta.x)
        newHeight = Math.max(60, startSize.height + delta.y)
        newX = startPosition.x + (startSize.width - newWidth)
        break
      case 'ne': // 右上角
        newWidth = Math.max(100, startSize.width + delta.x)
        newHeight = Math.max(60, startSize.height - delta.y)
        newY = startPosition.y + (startSize.height - newHeight)
        break
      case 'nw': // 左上角
        newWidth = Math.max(100, startSize.width - delta.x)
        newHeight = Math.max(60, startSize.height - delta.y)
        newX = startPosition.x + (startSize.width - newWidth)
        newY = startPosition.y + (startSize.height - newHeight)
        break
      case 'e': // 右边
        newWidth = Math.max(100, startSize.width + delta.x)
        break
      case 'w': // 左边
        newWidth = Math.max(100, startSize.width - delta.x)
        newX = startPosition.x + (startSize.width - newWidth)
        break
      case 's': // 下边
        newHeight = Math.max(60, startSize.height + delta.y)
        break
      case 'n': // 上边
        newHeight = Math.max(60, startSize.height - delta.y)
        newY = startPosition.y + (startSize.height - newHeight)
        break
    }

    workflowStore.updateNode(nodeId, {
      x: newX,
      y: newY,
      width: newWidth,
      height: newHeight,
    })
  }

  function endNodeResize() {
    if (!nodeState.resizing.active) return

    historyStore.saveToHistory(ACTION_TYPES.RESIZE_NODE, {
      nodeId: nodeState.resizing.nodeId,
    })

    nodeState.resizing.active = false
    nodeState.resizing.nodeId = null
    nodeState.resizing.handle = null
  }

  // 节点分组
  function groupSelectedNodes(groupName = '节点组') {
    if (selectedNodes.value.length < 2) return null

    const groupNode = nodeStore.groupNodes(selectedNodes.value, groupName)

    if (groupNode) {
      selectionStore.selectNodes([groupNode.id], 'replace')
    }

    return groupNode
  }

  function ungroupNode(groupNodeId) {
    const success = nodeStore.ungroupNodes(groupNodeId)

    if (success) {
      selectionStore.clearSelection()
    }

    return success
  }

  // 节点对齐
  function alignNodes(alignment, nodeIds = selectedNodes.value) {
    if (nodeIds.length < 2) return

    const nodesToAlign = nodeIds.map((id) => workflowStore.getNodeById(id)).filter(Boolean)
    const updates = []

    switch (alignment) {
      case 'left': {
        const minX = Math.min(...nodesToAlign.map((node) => node.x))
        nodesToAlign.forEach((node) => {
          if (node.x !== minX) {
            updates.push({ id: node.id, x: minX, y: node.y })
          }
        })
        break
      }
      case 'right': {
        const maxX = Math.max(...nodesToAlign.map((node) => node.x + (node.width || 200)))
        nodesToAlign.forEach((node) => {
          const newX = maxX - (node.width || 200)
          if (node.x !== newX) {
            updates.push({ id: node.id, x: newX, y: node.y })
          }
        })
        break
      }
      case 'top': {
        const minY = Math.min(...nodesToAlign.map((node) => node.y))
        nodesToAlign.forEach((node) => {
          if (node.y !== minY) {
            updates.push({ id: node.id, x: node.x, y: minY })
          }
        })
        break
      }
      case 'bottom': {
        const maxY = Math.max(...nodesToAlign.map((node) => node.y + (node.height || 100)))
        nodesToAlign.forEach((node) => {
          const newY = maxY - (node.height || 100)
          if (node.y !== newY) {
            updates.push({ id: node.id, x: node.x, y: newY })
          }
        })
        break
      }
      case 'center-horizontal': {
        const centerY =
          nodesToAlign.reduce((sum, node) => sum + node.y + (node.height || 100) / 2, 0) /
          nodesToAlign.length
        nodesToAlign.forEach((node) => {
          const newY = centerY - (node.height || 100) / 2
          if (node.y !== newY) {
            updates.push({ id: node.id, x: node.x, y: newY })
          }
        })
        break
      }
      case 'center-vertical': {
        const centerX =
          nodesToAlign.reduce((sum, node) => sum + node.x + (node.width || 200) / 2, 0) /
          nodesToAlign.length
        nodesToAlign.forEach((node) => {
          const newX = centerX - (node.width || 200) / 2
          if (node.x !== newX) {
            updates.push({ id: node.id, x: newX, y: node.y })
          }
        })
        break
      }
    }

    if (updates.length > 0) {
      moveNodes(updates, true)
      historyStore.saveToHistory(ACTION_TYPES.ALIGN_NODES, {
        alignment,
        nodeCount: updates.length,
      })
    }
  }

  // 节点分布
  function distributeNodes(distribution, nodeIds = selectedNodes.value) {
    if (nodeIds.length < 3) return

    const nodesToDistribute = nodeIds.map((id) => workflowStore.getNodeById(id)).filter(Boolean)
    const updates = []

    switch (distribution) {
      case 'horizontal': {
        nodesToDistribute.sort((a, b) => a.x - b.x)
        const first = nodesToDistribute[0]
        const last = nodesToDistribute[nodesToDistribute.length - 1]
        const totalWidth = last.x + (last.width || 200) - first.x
        const spacing = totalWidth / (nodesToDistribute.length - 1)

        nodesToDistribute.forEach((node, index) => {
          if (index > 0 && index < nodesToDistribute.length - 1) {
            const newX = first.x + spacing * index
            if (node.x !== newX) {
              updates.push({ id: node.id, x: newX, y: node.y })
            }
          }
        })
        break
      }
      case 'vertical': {
        nodesToDistribute.sort((a, b) => a.y - b.y)
        const first = nodesToDistribute[0]
        const last = nodesToDistribute[nodesToDistribute.length - 1]
        const totalHeight = last.y + (last.height || 100) - first.y
        const spacing = totalHeight / (nodesToDistribute.length - 1)

        nodesToDistribute.forEach((node, index) => {
          if (index > 0 && index < nodesToDistribute.length - 1) {
            const newY = first.y + spacing * index
            if (node.y !== newY) {
              updates.push({ id: node.id, x: node.x, y: newY })
            }
          }
        })
        break
      }
    }

    if (updates.length > 0) {
      moveNodes(updates, true)
      historyStore.saveToHistory(ACTION_TYPES.DISTRIBUTE_NODES, {
        distribution,
        nodeCount: updates.length,
      })
    }
  }

  // 节点搜索
  function searchNodes(query) {
    nodeState.search.query = query
  }

  function setSearchFilter(filterType, values) {
    nodeState.search.filters[filterType] = values
  }

  function clearSearch() {
    nodeState.search.query = ''
    nodeState.search.filters.type = []
    nodeState.search.filters.status = []
    nodeState.search.filters.category = []
  }

  // 节点验证
  function validateNode(nodeId) {
    return nodeStore.validateNode(nodeId)
  }

  function validateAllNodes() {
    return nodeStore.validateAllNodes()
  }

  // 工具函数
  function getNodeBounds(nodeId) {
    const node = workflowStore.getNodeById(nodeId)
    if (!node) return null

    return {
      x: node.x,
      y: node.y,
      width: node.width || 200,
      height: node.height || 100,
      right: node.x + (node.width || 200),
      bottom: node.y + (node.height || 100),
    }
  }

  function getNodeCenter(nodeId) {
    const bounds = getNodeBounds(nodeId)
    if (!bounds) return null

    return {
      x: bounds.x + bounds.width / 2,
      y: bounds.y + bounds.height / 2,
    }
  }

  function isNodeVisible(nodeId, viewportBounds) {
    const bounds = getNodeBounds(nodeId)
    if (!bounds) return false

    return !(
      bounds.x > viewportBounds.right ||
      bounds.right < viewportBounds.left ||
      bounds.y > viewportBounds.bottom ||
      bounds.bottom < viewportBounds.top
    )
  }

  function getNodesInRect(rect) {
    return nodes.value.filter((node) => {
      const bounds = getNodeBounds(node.id)
      if (!bounds) return false

      return (
        bounds.x < rect.x + rect.width &&
        bounds.right > rect.x &&
        bounds.y < rect.y + rect.height &&
        bounds.bottom > rect.y
      )
    })
  }

  return {
    // 状态
    nodeState,
    nodes,
    selectedNodes,
    selectedNodeObjects,
    nodesByType,
    nodesByCategory,
    invalidNodes,
    orphanNodes,
    searchResults,

    // 节点创建
    startNodeCreation,
    createNodeAt,
    createNodeFromTemplate,
    cancelNodeCreation,

    // 节点编辑
    startNodeEdit,
    updateNodeProperty,
    commitNodeEdit,
    cancelNodeEdit,

    // 节点删除
    deleteNode,
    deleteNodes,
    deleteSelectedNodes,

    // 复制粘贴
    copyNodes,
    cutNodes,
    pasteNodes,
    duplicateNodes,

    // 节点移动
    moveNode,
    moveNodes,
    moveSelectedNodes,

    // 节点拖拽
    startNodeDrag,
    updateNodeDrag,
    endNodeDrag,
    cancelNodeDrag,

    // 节点调整大小
    startNodeResize,
    updateNodeResize,
    endNodeResize,

    // 节点分组
    groupSelectedNodes,
    ungroupNode,

    // 节点对齐和分布
    alignNodes,
    distributeNodes,

    // 节点搜索
    searchNodes,
    setSearchFilter,
    clearSearch,

    // 节点验证
    validateNode,
    validateAllNodes,

    // 工具函数
    getNodeBounds,
    getNodeCenter,
    isNodeVisible,
    getNodesInRect,
  }
}

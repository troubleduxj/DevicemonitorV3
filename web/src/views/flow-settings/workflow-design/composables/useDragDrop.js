/**
 * 拖拽操作组合函数
 * Drag and drop operations composable
 */

import { ref, reactive, computed, nextTick } from 'vue'
import { useNodeStore } from '../stores/nodeStore.js'
import { useConnectionStore } from '../stores/connectionStore.js'
import { useWorkflowStore } from '../stores/workflowStore.js'
import { useSelectionStore } from '../stores/selectionStore.js'
import { useCanvasStore } from '../stores/canvasStore.js'
import { snapToGrid } from '../utils/gridUtils.js'
import { screenToCanvas, canvasToScreen } from '../utils/coordinateUtils.js'

export function useDragDrop() {
  // 获取stores
  const nodeStore = useNodeStore()
  const connectionStore = useConnectionStore()
  const workflowStore = useWorkflowStore()
  const selectionStore = useSelectionStore()
  const canvasStore = useCanvasStore()

  // 拖拽状态
  const dragState = reactive({
    // 通用拖拽状态
    isDragging: false,
    dragType: null, // 'node', 'connection', 'selection', 'canvas', 'library-item'
    startPosition: { x: 0, y: 0 },
    currentPosition: { x: 0, y: 0 },
    offset: { x: 0, y: 0 },

    // 节点拖拽
    node: {
      active: false,
      nodeIds: [],
      startPositions: new Map(),
      ghostNodes: [],
      snapToGrid: true,
      constrainToCanvas: true,
    },

    // 连接拖拽
    connection: {
      active: false,
      sourceNodeId: null,
      sourcePortId: null,
      targetNodeId: null,
      targetPortId: null,
      tempConnection: null,
      validTargets: [],
      showPreview: true,
    },

    // 选择框拖拽
    selection: {
      active: false,
      startPoint: { x: 0, y: 0 },
      currentRect: { x: 0, y: 0, width: 0, height: 0 },
      mode: 'replace', // 'replace', 'add', 'remove'
    },

    // 画布拖拽（平移）
    canvas: {
      active: false,
      startViewport: { x: 0, y: 0 },
      momentum: { x: 0, y: 0 },
      inertia: false,
    },

    // 库项目拖拽
    libraryItem: {
      active: false,
      itemType: null,
      itemData: null,
      preview: null,
      canDrop: false,
      dropZone: null,
    },
  })

  // 计算属性
  const isDragging = computed(() => dragState.isDragging)
  const dragType = computed(() => dragState.dragType)
  const canDrop = computed(() => {
    switch (dragState.dragType) {
      case 'library-item':
        return dragState.libraryItem.canDrop
      case 'connection':
        return dragState.connection.targetNodeId && dragState.connection.targetPortId
      default:
        return true
    }
  })

  // 通用拖拽方法
  function startDrag(type, event, data = {}) {
    dragState.isDragging = true
    dragState.dragType = type
    dragState.startPosition = getEventPosition(event)
    dragState.currentPosition = { ...dragState.startPosition }
    dragState.offset = { x: 0, y: 0 }

    switch (type) {
      case 'node':
        startNodeDrag(event, data)
        break
      case 'connection':
        startConnectionDrag(event, data)
        break
      case 'selection':
        startSelectionDrag(event, data)
        break
      case 'canvas':
        startCanvasDrag(event, data)
        break
      case 'library-item':
        startLibraryItemDrag(event, data)
        break
    }

    // 添加全局事件监听
    document.addEventListener('mousemove', handleDragMove)
    document.addEventListener('mouseup', handleDragEnd)
    document.addEventListener('keydown', handleDragKeyDown)

    // 阻止默认行为
    event.preventDefault()
    event.stopPropagation()
  }

  function updateDrag(event) {
    if (!dragState.isDragging) return

    const currentPos = getEventPosition(event)
    dragState.currentPosition = currentPos
    dragState.offset = {
      x: currentPos.x - dragState.startPosition.x,
      y: currentPos.y - dragState.startPosition.y,
    }

    switch (dragState.dragType) {
      case 'node':
        updateNodeDrag(event)
        break
      case 'connection':
        updateConnectionDrag(event)
        break
      case 'selection':
        updateSelectionDrag(event)
        break
      case 'canvas':
        updateCanvasDrag(event)
        break
      case 'library-item':
        updateLibraryItemDrag(event)
        break
    }
  }

  function endDrag(event) {
    if (!dragState.isDragging) return

    switch (dragState.dragType) {
      case 'node':
        endNodeDrag(event)
        break
      case 'connection':
        endConnectionDrag(event)
        break
      case 'selection':
        endSelectionDrag(event)
        break
      case 'canvas':
        endCanvasDrag(event)
        break
      case 'library-item':
        endLibraryItemDrag(event)
        break
    }

    // 清理状态
    resetDragState()

    // 移除全局事件监听
    document.removeEventListener('mousemove', handleDragMove)
    document.removeEventListener('mouseup', handleDragEnd)
    document.removeEventListener('keydown', handleDragKeyDown)
  }

  function cancelDrag() {
    if (!dragState.isDragging) return

    switch (dragState.dragType) {
      case 'node':
        cancelNodeDrag()
        break
      case 'connection':
        cancelConnectionDrag()
        break
      case 'selection':
        cancelSelectionDrag()
        break
      case 'canvas':
        cancelCanvasDrag()
        break
      case 'library-item':
        cancelLibraryItemDrag()
        break
    }

    resetDragState()

    // 移除全局事件监听
    document.removeEventListener('mousemove', handleDragMove)
    document.removeEventListener('mouseup', handleDragEnd)
    document.removeEventListener('keydown', handleDragKeyDown)
  }

  // 节点拖拽
  function startNodeDrag(event, { nodeId, nodeIds = [] }) {
    const targetNodeIds =
      nodeIds.length > 0
        ? nodeIds
        : selectionStore.selectedNodes.includes(nodeId)
        ? selectionStore.selectedNodes
        : [nodeId]

    dragState.node.active = true
    dragState.node.nodeIds = targetNodeIds
    dragState.node.startPositions.clear()
    dragState.node.ghostNodes = []

    // 保存起始位置
    targetNodeIds.forEach((id) => {
      const node = workflowStore.getNodeById(id)
      if (node) {
        dragState.node.startPositions.set(id, {
          x: node.x,
          y: node.y,
        })
      }
    })

    // 设置拖拽样式
    nodeStore.setNodesDragState(targetNodeIds, true)
  }

  function updateNodeDrag(event) {
    if (!dragState.node.active) return

    const canvasOffset = screenToCanvas(dragState.offset, canvasStore.transform)

    // 更新节点位置
    const updates = dragState.node.nodeIds
      .map((nodeId) => {
        const startPos = dragState.node.startPositions.get(nodeId)
        if (startPos) {
          let newPos = {
            x: startPos.x + canvasOffset.x,
            y: startPos.y + canvasOffset.y,
          }

          // 网格对齐
          if (dragState.node.snapToGrid && canvasStore.gridEnabled) {
            newPos = snapToGrid(newPos, canvasStore.gridSize)
          }

          // 画布边界约束
          if (dragState.node.constrainToCanvas) {
            const node = workflowStore.getNodeById(nodeId)
            if (node) {
              const nodeWidth = node.width || 200
              const nodeHeight = node.height || 100
              newPos.x = Math.max(0, Math.min(canvasStore.canvasWidth - nodeWidth, newPos.x))
              newPos.y = Math.max(0, Math.min(canvasStore.canvasHeight - nodeHeight, newPos.y))
            }
          }

          return {
            id: nodeId,
            x: newPos.x,
            y: newPos.y,
          }
        }
        return null
      })
      .filter(Boolean)

    // 批量更新节点位置
    workflowStore.moveNodes(updates)
  }

  function endNodeDrag(event) {
    if (!dragState.node.active) return

    // 清除拖拽样式
    nodeStore.setNodesDragState(dragState.node.nodeIds, false)

    // 保存历史记录
    if (dragState.offset.x !== 0 || dragState.offset.y !== 0) {
      // 这里可以添加历史记录保存逻辑
    }

    dragState.node.active = false
    dragState.node.nodeIds = []
    dragState.node.startPositions.clear()
  }

  function cancelNodeDrag() {
    if (!dragState.node.active) return

    // 恢复原始位置
    const updates = dragState.node.nodeIds
      .map((nodeId) => {
        const startPos = dragState.node.startPositions.get(nodeId)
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

    workflowStore.moveNodes(updates)

    // 清除拖拽样式
    nodeStore.setNodesDragState(dragState.node.nodeIds, false)

    dragState.node.active = false
    dragState.node.nodeIds = []
    dragState.node.startPositions.clear()
  }

  // 连接拖拽
  function startConnectionDrag(event, { sourceNodeId, sourcePortId }) {
    dragState.connection.active = true
    dragState.connection.sourceNodeId = sourceNodeId
    dragState.connection.sourcePortId = sourcePortId
    dragState.connection.targetNodeId = null
    dragState.connection.targetPortId = null

    // 创建临时连接
    const sourceNode = workflowStore.getNodeById(sourceNodeId)
    if (sourceNode) {
      const canvasPos = screenToCanvas(dragState.currentPosition, canvasStore.transform)
      dragState.connection.tempConnection = connectionStore.createTempConnection(
        sourceNodeId,
        sourcePortId,
        canvasPos
      )
    }

    // 查找有效的连接目标
    updateValidConnectionTargets()
  }

  function updateConnectionDrag(event) {
    if (!dragState.connection.active) return

    const canvasPos = screenToCanvas(dragState.currentPosition, canvasStore.transform)

    // 更新临时连接的终点
    if (dragState.connection.tempConnection) {
      connectionStore.updateTempConnection(dragState.connection.tempConnection.id, canvasPos)
    }

    // 检查鼠标下的连接目标
    const target = findConnectionTargetAt(canvasPos)
    if (target) {
      dragState.connection.targetNodeId = target.nodeId
      dragState.connection.targetPortId = target.portId

      // 高亮目标端口
      nodeStore.setPortHoverState(target.nodeId, target.portId, true)
    } else {
      // 清除之前的高亮
      if (dragState.connection.targetNodeId && dragState.connection.targetPortId) {
        nodeStore.setPortHoverState(
          dragState.connection.targetNodeId,
          dragState.connection.targetPortId,
          false
        )
      }

      dragState.connection.targetNodeId = null
      dragState.connection.targetPortId = null
    }
  }

  function endConnectionDrag(event) {
    if (!dragState.connection.active) return

    // 清除临时连接
    if (dragState.connection.tempConnection) {
      connectionStore.removeTempConnection(dragState.connection.tempConnection.id)
    }

    // 创建实际连接
    if (dragState.connection.targetNodeId && dragState.connection.targetPortId) {
      const success = connectionStore.addConnection({
        sourceNodeId: dragState.connection.sourceNodeId,
        sourcePortId: dragState.connection.sourcePortId,
        targetNodeId: dragState.connection.targetNodeId,
        targetPortId: dragState.connection.targetPortId,
      })

      if (success) {
        // 连接创建成功的反馈
      }
    }

    // 清除端口高亮
    if (dragState.connection.targetNodeId && dragState.connection.targetPortId) {
      nodeStore.setPortHoverState(
        dragState.connection.targetNodeId,
        dragState.connection.targetPortId,
        false
      )
    }

    dragState.connection.active = false
    dragState.connection.sourceNodeId = null
    dragState.connection.sourcePortId = null
    dragState.connection.targetNodeId = null
    dragState.connection.targetPortId = null
    dragState.connection.tempConnection = null
  }

  function cancelConnectionDrag() {
    if (!dragState.connection.active) return

    // 清除临时连接
    if (dragState.connection.tempConnection) {
      connectionStore.removeTempConnection(dragState.connection.tempConnection.id)
    }

    // 清除端口高亮
    if (dragState.connection.targetNodeId && dragState.connection.targetPortId) {
      nodeStore.setPortHoverState(
        dragState.connection.targetNodeId,
        dragState.connection.targetPortId,
        false
      )
    }

    dragState.connection.active = false
    dragState.connection.sourceNodeId = null
    dragState.connection.sourcePortId = null
    dragState.connection.targetNodeId = null
    dragState.connection.targetPortId = null
    dragState.connection.tempConnection = null
  }

  // 选择框拖拽
  function startSelectionDrag(event, { mode = 'replace' } = {}) {
    const canvasPos = screenToCanvas(dragState.startPosition, canvasStore.transform)

    dragState.selection.active = true
    dragState.selection.startPoint = canvasPos
    dragState.selection.currentRect = {
      x: canvasPos.x,
      y: canvasPos.y,
      width: 0,
      height: 0,
    }
    dragState.selection.mode = mode

    // 显示选择框
    selectionStore.showSelectionBox(true)
  }

  function updateSelectionDrag(event) {
    if (!dragState.selection.active) return

    const canvasPos = screenToCanvas(dragState.currentPosition, canvasStore.transform)
    const startPoint = dragState.selection.startPoint

    // 计算选择框
    const rect = {
      x: Math.min(startPoint.x, canvasPos.x),
      y: Math.min(startPoint.y, canvasPos.y),
      width: Math.abs(canvasPos.x - startPoint.x),
      height: Math.abs(canvasPos.y - startPoint.y),
    }

    dragState.selection.currentRect = rect

    // 更新选择框显示
    selectionStore.updateSelectionBox(rect)

    // 预览选择的节点
    const nodesInRect = findNodesInRect(rect)
    selectionStore.previewSelection(nodesInRect.map((node) => node.id))
  }

  function endSelectionDrag(event) {
    if (!dragState.selection.active) return

    // 确认选择
    const nodesInRect = findNodesInRect(dragState.selection.currentRect)
    const nodeIds = nodesInRect.map((node) => node.id)

    if (nodeIds.length > 0) {
      selectionStore.selectNodes(nodeIds, dragState.selection.mode)
    } else if (dragState.selection.mode === 'replace') {
      selectionStore.clearSelection()
    }

    // 隐藏选择框
    selectionStore.showSelectionBox(false)

    dragState.selection.active = false
  }

  function cancelSelectionDrag() {
    if (!dragState.selection.active) return

    // 隐藏选择框
    selectionStore.showSelectionBox(false)
    selectionStore.clearPreviewSelection()

    dragState.selection.active = false
  }

  // 画布拖拽（平移）
  function startCanvasDrag(event, data = {}) {
    dragState.canvas.active = true
    dragState.canvas.startViewport = {
      x: canvasStore.viewport.x,
      y: canvasStore.viewport.y,
    }
    dragState.canvas.momentum = { x: 0, y: 0 }

    // 设置画布拖拽光标
    canvasStore.setCanvasCursor('grabbing')
  }

  function updateCanvasDrag(event) {
    if (!dragState.canvas.active) return

    const newViewport = {
      x: dragState.canvas.startViewport.x - dragState.offset.x,
      y: dragState.canvas.startViewport.y - dragState.offset.y,
    }

    // 更新动量（用于惯性滚动）
    dragState.canvas.momentum = {
      x: -dragState.offset.x * 0.1,
      y: -dragState.offset.y * 0.1,
    }

    canvasStore.setViewport(newViewport)
  }

  function endCanvasDrag(event) {
    if (!dragState.canvas.active) return

    // 恢复画布光标
    canvasStore.setCanvasCursor('default')

    // 可选：添加惯性滚动
    if (
      dragState.canvas.inertia &&
      (Math.abs(dragState.canvas.momentum.x) > 1 || Math.abs(dragState.canvas.momentum.y) > 1)
    ) {
      startInertiaScroll()
    }

    dragState.canvas.active = false
  }

  function cancelCanvasDrag() {
    if (!dragState.canvas.active) return

    // 恢复原始视口位置
    canvasStore.setViewport(dragState.canvas.startViewport)

    // 恢复画布光标
    canvasStore.setCanvasCursor('default')

    dragState.canvas.active = false
  }

  // 库项目拖拽
  function startLibraryItemDrag(event, { itemType, itemData }) {
    dragState.libraryItem.active = true
    dragState.libraryItem.itemType = itemType
    dragState.libraryItem.itemData = itemData
    dragState.libraryItem.canDrop = false
    dragState.libraryItem.dropZone = null

    // 创建拖拽预览
    createDragPreview(itemType, itemData)
  }

  function updateLibraryItemDrag(event) {
    if (!dragState.libraryItem.active) return

    // 更新预览位置
    updateDragPreview(dragState.currentPosition)

    // 检查放置区域
    const dropZone = findDropZoneAt(dragState.currentPosition)
    dragState.libraryItem.dropZone = dropZone
    dragState.libraryItem.canDrop = dropZone !== null

    // 更新放置区域样式
    updateDropZoneHighlight(dropZone)
  }

  function endLibraryItemDrag(event) {
    if (!dragState.libraryItem.active) return

    // 执行放置操作
    if (dragState.libraryItem.canDrop && dragState.libraryItem.dropZone) {
      const canvasPos = screenToCanvas(dragState.currentPosition, canvasStore.transform)

      switch (dragState.libraryItem.itemType) {
        case 'node':
          workflowStore.addNode(
            dragState.libraryItem.itemData.type,
            canvasPos,
            dragState.libraryItem.itemData.properties
          )
          break
        case 'template':
          // 处理模板放置
          break
      }
    }

    // 清理预览和高亮
    removeDragPreview()
    clearDropZoneHighlight()

    dragState.libraryItem.active = false
    dragState.libraryItem.itemType = null
    dragState.libraryItem.itemData = null
    dragState.libraryItem.canDrop = false
    dragState.libraryItem.dropZone = null
  }

  function cancelLibraryItemDrag() {
    if (!dragState.libraryItem.active) return

    // 清理预览和高亮
    removeDragPreview()
    clearDropZoneHighlight()

    dragState.libraryItem.active = false
    dragState.libraryItem.itemType = null
    dragState.libraryItem.itemData = null
    dragState.libraryItem.canDrop = false
    dragState.libraryItem.dropZone = null
  }

  // 事件处理器
  function handleDragMove(event) {
    updateDrag(event)
  }

  function handleDragEnd(event) {
    endDrag(event)
  }

  function handleDragKeyDown(event) {
    if (event.key === 'Escape') {
      cancelDrag()
    } else if (event.key === 'Shift') {
      // 切换网格对齐
      if (dragState.dragType === 'node') {
        dragState.node.snapToGrid = !dragState.node.snapToGrid
      }
    }
  }

  // 工具函数
  function getEventPosition(event) {
    return {
      x: event.clientX,
      y: event.clientY,
    }
  }

  function resetDragState() {
    dragState.isDragging = false
    dragState.dragType = null
    dragState.startPosition = { x: 0, y: 0 }
    dragState.currentPosition = { x: 0, y: 0 }
    dragState.offset = { x: 0, y: 0 }
  }

  function updateValidConnectionTargets() {
    // 实现连接目标验证逻辑
    dragState.connection.validTargets = []
  }

  function findConnectionTargetAt(position) {
    // 实现在指定位置查找连接目标的逻辑
    return null
  }

  function findNodesInRect(rect) {
    return workflowStore.nodes.filter((node) => {
      const nodeRight = node.x + (node.width || 200)
      const nodeBottom = node.y + (node.height || 100)

      return !(
        node.x > rect.x + rect.width ||
        nodeRight < rect.x ||
        node.y > rect.y + rect.height ||
        nodeBottom < rect.y
      )
    })
  }

  function createDragPreview(itemType, itemData) {
    // 创建拖拽预览元素
  }

  function updateDragPreview(position) {
    // 更新拖拽预览位置
  }

  function removeDragPreview() {
    // 移除拖拽预览元素
  }

  function findDropZoneAt(position) {
    // 查找指定位置的放置区域
    return 'canvas' // 简化实现
  }

  function updateDropZoneHighlight(dropZone) {
    // 更新放置区域高亮
  }

  function clearDropZoneHighlight() {
    // 清除放置区域高亮
  }

  function startInertiaScroll() {
    // 实现惯性滚动
    const animate = () => {
      if (
        Math.abs(dragState.canvas.momentum.x) < 0.1 &&
        Math.abs(dragState.canvas.momentum.y) < 0.1
      ) {
        return
      }

      const currentViewport = canvasStore.viewport
      canvasStore.setViewport({
        x: currentViewport.x + dragState.canvas.momentum.x,
        y: currentViewport.y + dragState.canvas.momentum.y,
      })

      // 减少动量
      dragState.canvas.momentum.x *= 0.95
      dragState.canvas.momentum.y *= 0.95

      requestAnimationFrame(animate)
    }

    requestAnimationFrame(animate)
  }

  return {
    // 状态
    dragState,
    isDragging,
    dragType,
    canDrop,

    // 通用拖拽方法
    startDrag,
    updateDrag,
    endDrag,
    cancelDrag,

    // 节点拖拽
    startNodeDrag,
    updateNodeDrag,
    endNodeDrag,
    cancelNodeDrag,

    // 连接拖拽
    startConnectionDrag,
    updateConnectionDrag,
    endConnectionDrag,
    cancelConnectionDrag,

    // 选择框拖拽
    startSelectionDrag,
    updateSelectionDrag,
    endSelectionDrag,
    cancelSelectionDrag,

    // 画布拖拽
    startCanvasDrag,
    updateCanvasDrag,
    endCanvasDrag,
    cancelCanvasDrag,

    // 库项目拖拽
    startLibraryItemDrag,
    updateLibraryItemDrag,
    endLibraryItemDrag,
    cancelLibraryItemDrag,
  }
}

/**
 * 网格工具函数
 * Grid utilities for snapping and alignment
 */

// 网格配置
export const GRID_CONFIG = {
  SIZE: 20, // 网格大小
  SNAP_THRESHOLD: 10, // 磁性吸附阈值
  SHOW_GRID: true, // 是否显示网格
  SNAP_ENABLED: true, // 是否启用磁性吸附
}

/**
 * 将坐标对齐到网格
 * @param {number} value - 坐标值
 * @param {number} gridSize - 网格大小
 * @returns {number} 对齐后的坐标值
 */
export function snapToGrid(value, gridSize = GRID_CONFIG.SIZE) {
  return Math.round(value / gridSize) * gridSize
}

/**
 * 将点坐标对齐到网格
 * @param {Object} point - 点坐标 {x, y}
 * @param {number} gridSize - 网格大小
 * @returns {Object} 对齐后的点坐标 {x, y}
 */
export function snapPointToGrid(point, gridSize = GRID_CONFIG.SIZE) {
  return {
    x: snapToGrid(point.x, gridSize),
    y: snapToGrid(point.y, gridSize),
  }
}

/**
 * 检查是否应该进行磁性吸附
 * @param {number} currentValue - 当前值
 * @param {number} targetValue - 目标值
 * @param {number} threshold - 吸附阈值
 * @returns {boolean} 是否应该吸附
 */
export function shouldSnap(currentValue, targetValue, threshold = GRID_CONFIG.SNAP_THRESHOLD) {
  return Math.abs(currentValue - targetValue) < threshold
}

/**
 * 带磁性吸附的坐标对齐
 * @param {number} value - 坐标值
 * @param {number} gridSize - 网格大小
 * @param {number} threshold - 吸附阈值
 * @returns {number} 处理后的坐标值
 */
export function snapWithMagnetism(
  value,
  gridSize = GRID_CONFIG.SIZE,
  threshold = GRID_CONFIG.SNAP_THRESHOLD
) {
  const snappedValue = snapToGrid(value, gridSize)

  if (shouldSnap(value, snappedValue, threshold)) {
    return snappedValue
  }

  return value
}

/**
 * 带磁性吸附的点坐标对齐
 * @param {Object} point - 点坐标 {x, y}
 * @param {number} gridSize - 网格大小
 * @param {number} threshold - 吸附阈值
 * @returns {Object} 处理后的点坐标 {x, y}
 */
export function snapPointWithMagnetism(
  point,
  gridSize = GRID_CONFIG.SIZE,
  threshold = GRID_CONFIG.SNAP_THRESHOLD
) {
  return {
    x: snapWithMagnetism(point.x, gridSize, threshold),
    y: snapWithMagnetism(point.y, gridSize, threshold),
  }
}

/**
 * 获取网格线坐标
 * @param {Object} viewBox - 视图框 {x, y, width, height}
 * @param {number} gridSize - 网格大小
 * @returns {Object} 网格线坐标 {verticalLines, horizontalLines}
 */
export function getGridLines(viewBox, gridSize = GRID_CONFIG.SIZE) {
  const { x, y, width, height } = viewBox

  const verticalLines = []
  const horizontalLines = []

  // 计算起始位置
  const startX = Math.floor(x / gridSize) * gridSize
  const startY = Math.floor(y / gridSize) * gridSize

  // 生成垂直线
  for (let i = startX; i <= x + width; i += gridSize) {
    verticalLines.push({
      x1: i,
      y1: y,
      x2: i,
      y2: y + height,
    })
  }

  // 生成水平线
  for (let i = startY; i <= y + height; i += gridSize) {
    horizontalLines.push({
      x1: x,
      y1: i,
      x2: x + width,
      y2: i,
    })
  }

  return { verticalLines, horizontalLines }
}

/**
 * 计算节点在网格中的位置
 * @param {Object} node - 节点对象
 * @param {number} gridSize - 网格大小
 * @returns {Object} 网格位置 {gridX, gridY}
 */
export function getNodeGridPosition(node, gridSize = GRID_CONFIG.SIZE) {
  return {
    gridX: Math.floor(node.x / gridSize),
    gridY: Math.floor(node.y / gridSize),
  }
}

/**
 * 检查两个节点是否在同一网格行或列
 * @param {Object} node1 - 节点1
 * @param {Object} node2 - 节点2
 * @param {number} gridSize - 网格大小
 * @returns {Object} 对齐信息 {alignedX, alignedY}
 */
export function checkNodeAlignment(node1, node2, gridSize = GRID_CONFIG.SIZE) {
  const pos1 = getNodeGridPosition(node1, gridSize)
  const pos2 = getNodeGridPosition(node2, gridSize)

  return {
    alignedX: pos1.gridX === pos2.gridX,
    alignedY: pos1.gridY === pos2.gridY,
  }
}

/**
 * 获取对齐辅助线
 * @param {Object} draggedNode - 被拖拽的节点
 * @param {Array} otherNodes - 其他节点列表
 * @param {number} threshold - 对齐阈值
 * @returns {Array} 辅助线列表
 */
export function getAlignmentGuides(draggedNode, otherNodes, threshold = 5) {
  const guides = []

  otherNodes.forEach((node) => {
    if (node.id === draggedNode.id) return

    // 检查水平对齐
    if (Math.abs(node.y - draggedNode.y) < threshold) {
      guides.push({
        type: 'horizontal',
        y: node.y,
        x1: Math.min(node.x, draggedNode.x) - 50,
        x2: Math.max(node.x + 150, draggedNode.x + 150) + 50,
      })
    }

    // 检查垂直对齐
    if (Math.abs(node.x - draggedNode.x) < threshold) {
      guides.push({
        type: 'vertical',
        x: node.x,
        y1: Math.min(node.y, draggedNode.y) - 50,
        y2: Math.max(node.y + 80, draggedNode.y + 80) + 50,
      })
    }

    // 检查中心对齐
    const nodeCenterX = node.x + 75
    const draggedCenterX = draggedNode.x + 75
    if (Math.abs(nodeCenterX - draggedCenterX) < threshold) {
      guides.push({
        type: 'vertical',
        x: nodeCenterX,
        y1: Math.min(node.y, draggedNode.y) - 50,
        y2: Math.max(node.y + 80, draggedNode.y + 80) + 50,
      })
    }

    const nodeCenterY = node.y + 40
    const draggedCenterY = draggedNode.y + 40
    if (Math.abs(nodeCenterY - draggedCenterY) < threshold) {
      guides.push({
        type: 'horizontal',
        y: nodeCenterY,
        x1: Math.min(node.x, draggedNode.x) - 50,
        x2: Math.max(node.x + 150, draggedNode.x + 150) + 50,
      })
    }
  })

  return guides
}

/**
 * 应用对齐吸附
 * @param {Object} position - 当前位置 {x, y}
 * @param {Array} otherNodes - 其他节点列表
 * @param {number} threshold - 对齐阈值
 * @returns {Object} 调整后的位置 {x, y}
 */
export function applyAlignmentSnap(position, otherNodes, threshold = 5) {
  let { x, y } = position

  otherNodes.forEach((node) => {
    // 水平对齐吸附
    if (Math.abs(node.y - y) < threshold) {
      y = node.y
    }

    // 垂直对齐吸附
    if (Math.abs(node.x - x) < threshold) {
      x = node.x
    }

    // 中心对齐吸附
    const nodeCenterX = node.x + 75
    const positionCenterX = x + 75
    if (Math.abs(nodeCenterX - positionCenterX) < threshold) {
      x = node.x
    }

    const nodeCenterY = node.y + 40
    const positionCenterY = y + 40
    if (Math.abs(nodeCenterY - positionCenterY) < threshold) {
      y = node.y
    }
  })

  return { x, y }
}

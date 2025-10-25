/**
 * 路径计算工具函数
 * Path calculation utilities for connections
 */

/**
 * 计算连接线的贝塞尔曲线路径
 * @param {Object} fromPoint - 起点坐标 {x, y}
 * @param {Object} toPoint - 终点坐标 {x, y}
 * @param {string} fromType - 起点类型 'input' | 'output'
 * @param {string} toType - 终点类型 'input' | 'output'
 * @returns {string} SVG路径字符串
 */
export function calculateConnectionPath(fromPoint, toPoint, fromType = 'output', toType = 'input') {
  const { x: fromX, y: fromY } = fromPoint
  const { x: toX, y: toY } = toPoint

  // 计算控制点偏移量
  const distance = Math.abs(toX - fromX)
  const controlOffset = Math.max(50, Math.min(200, distance * 0.5))

  // 根据连接点类型确定控制点方向
  const cp1X = fromX + (fromType === 'output' ? controlOffset : -controlOffset)
  const cp1Y = fromY
  const cp2X = toX + (toType === 'input' ? -controlOffset : controlOffset)
  const cp2Y = toY

  return `M ${fromX} ${fromY} C ${cp1X} ${cp1Y}, ${cp2X} ${cp2Y}, ${toX} ${toY}`
}

/**
 * 获取节点连接点的坐标
 * @param {Object} node - 节点对象
 * @param {string} type - 连接点类型 'input' | 'output'
 * @returns {Object} 连接点坐标 {x, y}
 */
export function getConnectionPointPosition(node, type) {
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

/**
 * 计算临时连接线路径
 * @param {Object} fromNode - 起始节点
 * @param {string} fromType - 起始连接点类型
 * @param {Object} toPosition - 目标位置 {x, y}
 * @returns {string} SVG路径字符串
 */
export function calculateTempConnectionPath(fromNode, fromType, toPosition) {
  const fromPoint = getConnectionPointPosition(fromNode, fromType)
  return calculateConnectionPath(fromPoint, toPosition, fromType, 'input')
}

/**
 * 计算两点之间的距离
 * @param {Object} point1 - 点1坐标 {x, y}
 * @param {Object} point2 - 点2坐标 {x, y}
 * @returns {number} 距离值
 */
export function calculateDistance(point1, point2) {
  const dx = point2.x - point1.x
  const dy = point2.y - point1.y
  return Math.sqrt(dx * dx + dy * dy)
}

/**
 * 检查点是否在连接线附近
 * @param {Object} point - 检查的点坐标 {x, y}
 * @param {string} pathString - SVG路径字符串
 * @param {number} threshold - 距离阈值
 * @returns {boolean} 是否在附近
 */
export function isPointNearPath(point, pathString, threshold = 10) {
  // 简化实现：检查点是否在路径的起点和终点连线附近
  const pathData = parsePath(pathString)
  if (!pathData) return false

  const { start, end } = pathData
  const distance = distanceToLineSegment(point, start, end)
  return distance <= threshold
}

/**
 * 解析SVG路径字符串
 * @param {string} pathString - SVG路径字符串
 * @returns {Object|null} 路径数据 {start, end, controlPoints}
 */
function parsePath(pathString) {
  const match = pathString.match(/M\s*([\d.-]+)\s*([\d.-]+).*?([\d.-]+)\s*([\d.-]+)$/)
  if (!match) return null

  return {
    start: { x: parseFloat(match[1]), y: parseFloat(match[2]) },
    end: { x: parseFloat(match[3]), y: parseFloat(match[4]) },
  }
}

/**
 * 计算点到线段的距离
 * @param {Object} point - 点坐标 {x, y}
 * @param {Object} lineStart - 线段起点 {x, y}
 * @param {Object} lineEnd - 线段终点 {x, y}
 * @returns {number} 距离值
 */
function distanceToLineSegment(point, lineStart, lineEnd) {
  const A = point.x - lineStart.x
  const B = point.y - lineStart.y
  const C = lineEnd.x - lineStart.x
  const D = lineEnd.y - lineStart.y

  const dot = A * C + B * D
  const lenSq = C * C + D * D

  if (lenSq === 0) {
    return Math.sqrt(A * A + B * B)
  }

  let param = dot / lenSq

  if (param < 0) {
    return Math.sqrt(A * A + B * B)
  } else if (param > 1) {
    const dx = point.x - lineEnd.x
    const dy = point.y - lineEnd.y
    return Math.sqrt(dx * dx + dy * dy)
  } else {
    const projX = lineStart.x + param * C
    const projY = lineStart.y + param * D
    const dx = point.x - projX
    const dy = point.y - projY
    return Math.sqrt(dx * dx + dy * dy)
  }
}

/**
 * 获取连接线的中点坐标
 * @param {string} pathString - SVG路径字符串
 * @returns {Object|null} 中点坐标 {x, y}
 */
export function getPathMidpoint(pathString) {
  const pathData = parsePath(pathString)
  if (!pathData) return null

  const { start, end } = pathData
  return {
    x: (start.x + end.x) / 2,
    y: (start.y + end.y) / 2,
  }
}

/**
 * 计算连接线的边界框
 * @param {string} pathString - SVG路径字符串
 * @returns {Object|null} 边界框 {minX, minY, maxX, maxY}
 */
export function getPathBounds(pathString) {
  const pathData = parsePath(pathString)
  if (!pathData) return null

  const { start, end } = pathData
  return {
    minX: Math.min(start.x, end.x),
    minY: Math.min(start.y, end.y),
    maxX: Math.max(start.x, end.x),
    maxY: Math.max(start.y, end.y),
  }
}

/**
 * 计算贝塞尔曲线路径（别名函数）
 * @param {Object} fromPoint - 起点坐标 {x, y}
 * @param {Object} toPoint - 终点坐标 {x, y}
 * @param {Object} options - 选项参数
 * @returns {string} SVG路径字符串
 */
export function calculateBezierPath(fromPoint, toPoint, options = {}) {
  return calculateConnectionPath(
    fromPoint,
    toPoint,
    options.fromType || 'output',
    options.toType || 'input'
  )
}

/**
 * 获取连接线的中点坐标（别名函数）
 * @param {Object} fromPoint - 起点坐标 {x, y}
 * @param {Object} toPoint - 终点坐标 {x, y}
 * @returns {Object} 中点坐标 {x, y}
 */
export function getConnectionMidpoint(fromPoint, toPoint) {
  return {
    x: (fromPoint.x + toPoint.x) / 2,
    y: (fromPoint.y + toPoint.y) / 2,
  }
}

/**
 * pathCalculator 对象，包含所有路径计算方法
 */
export const pathCalculator = {
  calculateConnectionPath,
  calculateBezierPath,
  calculateTempConnectionPath,
  getConnectionPointPosition,
  getConnectionMidpoint,
  getPathMidpoint,
  getPathBounds,
  calculateDistance,
  isPointNearPath,
}

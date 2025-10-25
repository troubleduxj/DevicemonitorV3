/**
 * 坐标转换工具函数
 * Coordinate transformation utilities
 */

/**
 * 屏幕坐标转换为画布坐标
 * @param {Object} screenPoint - 屏幕坐标点 {x, y}
 * @param {Object} canvasTransform - 画布变换信息 {scale, offsetX, offsetY}
 * @returns {Object} 画布坐标点 {x, y}
 */
export function screenToCanvas(screenPoint, canvasTransform) {
  const { x, y } = screenPoint
  const { scale = 1, offsetX = 0, offsetY = 0 } = canvasTransform

  return {
    x: (x - offsetX) / scale,
    y: (y - offsetY) / scale,
  }
}

/**
 * 画布坐标转换为屏幕坐标
 * @param {Object} canvasPoint - 画布坐标点 {x, y}
 * @param {Object} canvasTransform - 画布变换信息 {scale, offsetX, offsetY}
 * @returns {Object} 屏幕坐标点 {x, y}
 */
export function canvasToScreen(canvasPoint, canvasTransform) {
  const { x, y } = canvasPoint
  const { scale = 1, offsetX = 0, offsetY = 0 } = canvasTransform

  return {
    x: x * scale + offsetX,
    y: y * scale + offsetY,
  }
}

/**
 * 获取元素相对于画布的坐标
 * @param {Event} event - 鼠标事件
 * @param {HTMLElement} canvasElement - 画布元素
 * @param {Object} canvasTransform - 画布变换信息
 * @returns {Object} 画布坐标点 {x, y}
 */
export function getCanvasCoordinates(event, canvasElement, canvasTransform) {
  const rect = canvasElement.getBoundingClientRect()
  const screenPoint = {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  }

  return screenToCanvas(screenPoint, canvasTransform)
}

/**
 * 获取鼠标相对于元素的坐标
 * @param {Event} event - 鼠标事件
 * @param {HTMLElement} element - 目标元素
 * @returns {Object} 相对坐标点 {x, y}
 */
export function getRelativeCoordinates(event, element) {
  const rect = element.getBoundingClientRect()
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  }
}

/**
 * 计算两点之间的距离
 * @param {Object} point1 - 第一个点 {x, y}
 * @param {Object} point2 - 第二个点 {x, y}
 * @returns {number} 距离
 */
export function calculateDistance(point1, point2) {
  const dx = point2.x - point1.x
  const dy = point2.y - point1.y
  return Math.sqrt(dx * dx + dy * dy)
}

/**
 * 计算两点之间的角度（弧度）
 * @param {Object} point1 - 起始点 {x, y}
 * @param {Object} point2 - 结束点 {x, y}
 * @returns {number} 角度（弧度）
 */
export function calculateAngle(point1, point2) {
  const dx = point2.x - point1.x
  const dy = point2.y - point1.y
  return Math.atan2(dy, dx)
}

/**
 * 计算两点之间的角度（度数）
 * @param {Object} point1 - 起始点 {x, y}
 * @param {Object} point2 - 结束点 {x, y}
 * @returns {number} 角度（度数）
 */
export function calculateAngleDegrees(point1, point2) {
  const radians = calculateAngle(point1, point2)
  return radians * (180 / Math.PI)
}

/**
 * 计算点到线段的最短距离
 * @param {Object} point - 点 {x, y}
 * @param {Object} lineStart - 线段起点 {x, y}
 * @param {Object} lineEnd - 线段终点 {x, y}
 * @returns {number} 最短距离
 */
export function pointToLineDistance(point, lineStart, lineEnd) {
  const A = point.x - lineStart.x
  const B = point.y - lineStart.y
  const C = lineEnd.x - lineStart.x
  const D = lineEnd.y - lineStart.y

  const dot = A * C + B * D
  const lenSq = C * C + D * D

  if (lenSq === 0) {
    // 线段退化为点
    return calculateDistance(point, lineStart)
  }

  let param = dot / lenSq

  let xx, yy

  if (param < 0) {
    xx = lineStart.x
    yy = lineStart.y
  } else if (param > 1) {
    xx = lineEnd.x
    yy = lineEnd.y
  } else {
    xx = lineStart.x + param * C
    yy = lineStart.y + param * D
  }

  const dx = point.x - xx
  const dy = point.y - yy
  return Math.sqrt(dx * dx + dy * dy)
}

/**
 * 检查点是否在矩形内
 * @param {Object} point - 点 {x, y}
 * @param {Object} rect - 矩形 {x, y, width, height}
 * @returns {boolean} 是否在矩形内
 */
export function isPointInRect(point, rect) {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  )
}

/**
 * 检查点是否在圆形内
 * @param {Object} point - 点 {x, y}
 * @param {Object} circle - 圆形 {x, y, radius}
 * @returns {boolean} 是否在圆形内
 */
export function isPointInCircle(point, circle) {
  const distance = calculateDistance(point, { x: circle.x, y: circle.y })
  return distance <= circle.radius
}

/**
 * 检查两个矩形是否相交
 * @param {Object} rect1 - 第一个矩形 {x, y, width, height}
 * @param {Object} rect2 - 第二个矩形 {x, y, width, height}
 * @returns {boolean} 是否相交
 */
export function rectsIntersect(rect1, rect2) {
  return !(
    rect1.x + rect1.width < rect2.x ||
    rect2.x + rect2.width < rect1.x ||
    rect1.y + rect1.height < rect2.y ||
    rect2.y + rect2.height < rect1.y
  )
}

/**
 * 计算矩形的中心点
 * @param {Object} rect - 矩形 {x, y, width, height}
 * @returns {Object} 中心点 {x, y}
 */
export function getRectCenter(rect) {
  return {
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2,
  }
}

/**
 * 计算矩形的边界框
 * @param {Array} points - 点数组 [{x, y}, ...]
 * @returns {Object} 边界框 {x, y, width, height}
 */
export function getBoundingRect(points) {
  if (!points || points.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0 }
  }

  let minX = points[0].x
  let minY = points[0].y
  let maxX = points[0].x
  let maxY = points[0].y

  for (let i = 1; i < points.length; i++) {
    const point = points[i]
    minX = Math.min(minX, point.x)
    minY = Math.min(minY, point.y)
    maxX = Math.max(maxX, point.x)
    maxY = Math.max(maxY, point.y)
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  }
}

/**
 * 将点绕另一个点旋转指定角度
 * @param {Object} point - 要旋转的点 {x, y}
 * @param {Object} center - 旋转中心 {x, y}
 * @param {number} angle - 旋转角度（弧度）
 * @returns {Object} 旋转后的点 {x, y}
 */
export function rotatePoint(point, center, angle) {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)

  const dx = point.x - center.x
  const dy = point.y - center.y

  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  }
}

/**
 * 缩放点坐标
 * @param {Object} point - 点 {x, y}
 * @param {Object} center - 缩放中心 {x, y}
 * @param {number} scale - 缩放比例
 * @returns {Object} 缩放后的点 {x, y}
 */
export function scalePoint(point, center, scale) {
  return {
    x: center.x + (point.x - center.x) * scale,
    y: center.y + (point.y - center.y) * scale,
  }
}

/**
 * 平移点坐标
 * @param {Object} point - 点 {x, y}
 * @param {Object} offset - 偏移量 {x, y}
 * @returns {Object} 平移后的点 {x, y}
 */
export function translatePoint(point, offset) {
  return {
    x: point.x + offset.x,
    y: point.y + offset.y,
  }
}

/**
 * 限制点在指定矩形范围内
 * @param {Object} point - 点 {x, y}
 * @param {Object} bounds - 边界矩形 {x, y, width, height}
 * @returns {Object} 限制后的点 {x, y}
 */
export function clampPointToRect(point, bounds) {
  return {
    x: Math.max(bounds.x, Math.min(bounds.x + bounds.width, point.x)),
    y: Math.max(bounds.y, Math.min(bounds.y + bounds.height, point.y)),
  }
}

/**
 * 计算贝塞尔曲线上的点
 * @param {number} t - 参数 (0-1)
 * @param {Array} points - 控制点数组 [{x, y}, ...]
 * @returns {Object} 曲线上的点 {x, y}
 */
export function getBezierPoint(t, points) {
  const n = points.length - 1
  let x = 0
  let y = 0

  for (let i = 0; i <= n; i++) {
    const coefficient = binomialCoefficient(n, i) * Math.pow(1 - t, n - i) * Math.pow(t, i)
    x += coefficient * points[i].x
    y += coefficient * points[i].y
  }

  return { x, y }
}

/**
 * 计算二项式系数
 * @param {number} n - n
 * @param {number} k - k
 * @returns {number} 二项式系数
 */
function binomialCoefficient(n, k) {
  if (k === 0 || k === n) return 1
  if (k === 1 || k === n - 1) return n

  let result = 1
  for (let i = 0; i < k; i++) {
    result = (result * (n - i)) / (i + 1)
  }
  return result
}

/**
 * 计算三次贝塞尔曲线的控制点
 * @param {Object} start - 起点 {x, y}
 * @param {Object} end - 终点 {x, y}
 * @param {number} curvature - 曲率 (0-1)
 * @returns {Array} 控制点数组 [{x, y}, {x, y}, {x, y}, {x, y}]
 */
export function getCubicBezierControlPoints(start, end, curvature = 0.5) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const distance = Math.sqrt(dx * dx + dy * dy)

  const controlDistance = distance * curvature

  return [
    start,
    {
      x: start.x + controlDistance,
      y: start.y,
    },
    {
      x: end.x - controlDistance,
      y: end.y,
    },
    end,
  ]
}

/**
 * 计算点到贝塞尔曲线的最短距离
 * @param {Object} point - 点 {x, y}
 * @param {Array} controlPoints - 贝塞尔曲线控制点
 * @param {number} precision - 精度（采样点数量）
 * @returns {number} 最短距离
 */
export function pointToBezierDistance(point, controlPoints, precision = 100) {
  let minDistance = Infinity

  for (let i = 0; i <= precision; i++) {
    const t = i / precision
    const curvePoint = getBezierPoint(t, controlPoints)
    const distance = calculateDistance(point, curvePoint)
    minDistance = Math.min(minDistance, distance)
  }

  return minDistance
}

/**
 * 格式化坐标为整数
 * @param {Object} point - 点 {x, y}
 * @returns {Object} 格式化后的点 {x, y}
 */
export function formatCoordinates(point) {
  return {
    x: Math.round(point.x),
    y: Math.round(point.y),
  }
}

/**
 * 检查坐标是否有效
 * @param {Object} point - 点 {x, y}
 * @returns {boolean} 是否有效
 */
export function isValidCoordinate(point) {
  return (
    point &&
    typeof point.x === 'number' &&
    typeof point.y === 'number' &&
    !isNaN(point.x) &&
    !isNaN(point.y) &&
    isFinite(point.x) &&
    isFinite(point.y)
  )
}

/**
 * 创建坐标点
 * @param {number} x - x坐标
 * @param {number} y - y坐标
 * @returns {Object} 坐标点 {x, y}
 */
export function createPoint(x = 0, y = 0) {
  return { x, y }
}

/**
 * 复制坐标点
 * @param {Object} point - 原始点 {x, y}
 * @returns {Object} 复制的点 {x, y}
 */
export function clonePoint(point) {
  return { x: point.x, y: point.y }
}

/**
 * 比较两个坐标点是否相等
 * @param {Object} point1 - 第一个点 {x, y}
 * @param {Object} point2 - 第二个点 {x, y}
 * @param {number} tolerance - 容差
 * @returns {boolean} 是否相等
 */
export function pointsEqual(point1, point2, tolerance = 0) {
  return Math.abs(point1.x - point2.x) <= tolerance && Math.abs(point1.y - point2.y) <= tolerance
}

/**
 * 计算多个点的重心
 * @param {Array} points - 点数组 [{x, y}, ...]
 * @returns {Object} 重心 {x, y}
 */
export function getCentroid(points) {
  if (!points || points.length === 0) {
    return { x: 0, y: 0 }
  }

  let totalX = 0
  let totalY = 0

  for (const point of points) {
    totalX += point.x
    totalY += point.y
  }

  return {
    x: totalX / points.length,
    y: totalY / points.length,
  }
}

/**
 * 坐标转换工具类
 */
export class CoordinateTransformer {
  constructor(canvasTransform = {}) {
    this.scale = canvasTransform.scale || 1
    this.offsetX = canvasTransform.offsetX || 0
    this.offsetY = canvasTransform.offsetY || 0
  }

  /**
   * 更新变换参数
   * @param {Object} transform - 变换参数
   */
  updateTransform(transform) {
    this.scale = transform.scale || this.scale
    this.offsetX = transform.offsetX || this.offsetX
    this.offsetY = transform.offsetY || this.offsetY
  }

  /**
   * 屏幕坐标转画布坐标
   * @param {Object} screenPoint - 屏幕坐标
   * @returns {Object} 画布坐标
   */
  screenToCanvas(screenPoint) {
    return screenToCanvas(screenPoint, {
      scale: this.scale,
      offsetX: this.offsetX,
      offsetY: this.offsetY,
    })
  }

  /**
   * 画布坐标转屏幕坐标
   * @param {Object} canvasPoint - 画布坐标
   * @returns {Object} 屏幕坐标
   */
  canvasToScreen(canvasPoint) {
    return canvasToScreen(canvasPoint, {
      scale: this.scale,
      offsetX: this.offsetX,
      offsetY: this.offsetY,
    })
  }

  /**
   * 获取当前变换信息
   * @returns {Object} 变换信息
   */
  getTransform() {
    return {
      scale: this.scale,
      offsetX: this.offsetX,
      offsetY: this.offsetY,
    }
  }
}

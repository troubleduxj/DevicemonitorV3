/**
 * 画布状态管理
 * Canvas state management store
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useCanvasStore = defineStore('workflowCanvas', () => {
  // 画布变换状态
  const transform = ref({
    scale: 1,
    translateX: 0,
    translateY: 0,
    rotation: 0
  })
  
  // 画布尺寸
  const canvasSize = ref({
    width: 0,
    height: 0
  })
  
  // 视口信息
  const viewport = ref({
    width: 0,
    height: 0,
    offsetX: 0,
    offsetY: 0
  })
  
  // 网格设置
  const grid = ref({
    enabled: true,
    size: 20,
    color: '#e0e0e0',
    opacity: 0.5,
    majorLines: true,
    majorLineInterval: 5,
    majorLineColor: '#d0d0d0',
    majorLineOpacity: 0.8
  })
  
  // 对齐设置
  const snap = ref({
    enabled: true,
    toGrid: true,
    toNodes: true,
    toConnections: false,
    threshold: 10,
    gridSize: 20
  })
  
  // 缩放设置
  const zoom = ref({
    min: 0.1,
    max: 5,
    step: 0.1,
    wheelSensitivity: 0.001,
    touchSensitivity: 0.005
  })
  
  // 平移设置
  const pan = ref({
    enabled: true,
    button: 1, // 中键
    keyModifier: null, // 'ctrl', 'shift', 'alt'
    inertia: true,
    friction: 0.9
  })
  
  // 画布模式
  const mode = ref('select') // 'select', 'pan', 'zoom', 'connect', 'draw'
  
  // 鼠标状态
  const mouse = ref({
    x: 0,
    y: 0,
    canvasX: 0,
    canvasY: 0,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0
  })
  
  // 小地图设置
  const minimap = ref({
    enabled: true,
    position: 'bottom-right', // 'top-left', 'top-right', 'bottom-left', 'bottom-right'
    size: { width: 200, height: 150 },
    scale: 0.1,
    opacity: 0.8
  })
  
  // 画布背景
  const background = ref({
    color: '#fafafa',
    pattern: null, // 'dots', 'lines', 'grid'
    image: null
  })
  
  // 性能设置
  const performance = ref({
    enableVirtualization: true,
    renderThreshold: 100,
    updateThreshold: 16, // 60fps
    enableLOD: true, // Level of Detail
    lodThreshold: 0.5
  })
  
  // 计算属性
  const transformMatrix = computed(() => {
    const { scale, translateX, translateY, rotation } = transform.value
    return `translate(${translateX}px, ${translateY}px) scale(${scale}) rotate(${rotation}deg)`
  })
  
  const transformCSS = computed(() => {
    return {
      transform: transformMatrix.value,
      transformOrigin: 'center'
    }
  })
  
  const canvasBounds = computed(() => {
    const { scale, translateX, translateY } = transform.value
    const { width, height } = viewport.value
    
    return {
      left: -translateX / scale,
      top: -translateY / scale,
      right: (-translateX + width) / scale,
      bottom: (-translateY + height) / scale,
      width: width / scale,
      height: height / scale
    }
  })
  
  const visibleArea = computed(() => {
    const bounds = canvasBounds.value
    return {
      x: bounds.left,
      y: bounds.top,
      width: bounds.width,
      height: bounds.height
    }
  })
  
  const isZoomedIn = computed(() => transform.value.scale > 1)
  const isZoomedOut = computed(() => transform.value.scale < 1)
  const canZoomIn = computed(() => transform.value.scale < zoom.value.max)
  const canZoomOut = computed(() => transform.value.scale > zoom.value.min)
  
  // 坐标转换
  function screenToCanvas(screenX, screenY) {
    const { scale, translateX, translateY } = transform.value
    return {
      x: (screenX - translateX) / scale,
      y: (screenY - translateY) / scale
    }
  }
  
  function canvasToScreen(canvasX, canvasY) {
    const { scale, translateX, translateY } = transform.value
    return {
      x: canvasX * scale + translateX,
      y: canvasY * scale + translateY
    }
  }
  
  // 缩放操作
  function zoomIn(factor = zoom.value.step) {
    const newScale = Math.min(transform.value.scale + factor, zoom.value.max)
    setZoom(newScale)
  }
  
  function zoomOut(factor = zoom.value.step) {
    const newScale = Math.max(transform.value.scale - factor, zoom.value.min)
    setZoom(newScale)
  }
  
  function setZoom(scale, centerX = viewport.value.width / 2, centerY = viewport.value.height / 2) {
    const oldScale = transform.value.scale
    const newScale = Math.max(zoom.value.min, Math.min(zoom.value.max, scale))
    
    if (newScale !== oldScale) {
      const scaleFactor = newScale / oldScale
      const { translateX, translateY } = transform.value
      
      // 以指定点为中心缩放
      const newTranslateX = centerX - (centerX - translateX) * scaleFactor
      const newTranslateY = centerY - (centerY - translateY) * scaleFactor
      
      transform.value = {
        ...transform.value,
        scale: newScale,
        translateX: newTranslateX,
        translateY: newTranslateY
      }
    }
  }
  
  function zoomToFit(padding = 50) {
    // 这里需要根据实际的节点位置计算
    // 暂时使用默认实现
    const scale = Math.min(
      (viewport.value.width - padding * 2) / canvasSize.value.width,
      (viewport.value.height - padding * 2) / canvasSize.value.height
    )
    
    const centerX = viewport.value.width / 2
    const centerY = viewport.value.height / 2
    
    transform.value = {
      ...transform.value,
      scale: Math.max(zoom.value.min, Math.min(zoom.value.max, scale)),
      translateX: centerX - (canvasSize.value.width * scale) / 2,
      translateY: centerY - (canvasSize.value.height * scale) / 2
    }
  }
  
  function zoomToSelection(bounds, padding = 50) {
    if (!bounds) return
    
    const scaleX = (viewport.value.width - padding * 2) / bounds.width
    const scaleY = (viewport.value.height - padding * 2) / bounds.height
    const scale = Math.min(scaleX, scaleY)
    
    const centerX = viewport.value.width / 2
    const centerY = viewport.value.height / 2
    
    transform.value = {
      ...transform.value,
      scale: Math.max(zoom.value.min, Math.min(zoom.value.max, scale)),
      translateX: centerX - (bounds.x + bounds.width / 2) * scale,
      translateY: centerY - (bounds.y + bounds.height / 2) * scale
    }
  }
  
  function resetZoom() {
    transform.value.scale = 1
  }
  
  // 平移操作
  function panCanvas(deltaX, deltaY) {
    transform.value.translateX += deltaX
    transform.value.translateY += deltaY
  }
  
  function panTo(x, y) {
    transform.value.translateX = x
    transform.value.translateY = y
  }
  
  function centerView() {
    transform.value.translateX = viewport.value.width / 2
    transform.value.translateY = viewport.value.height / 2
  }
  
  function resetPan() {
    transform.value.translateX = 0
    transform.value.translateY = 0
  }
  
  // 对齐功能
  function snapToGrid(x, y) {
    if (!snap.value.enabled || !snap.value.toGrid) {
      return { x, y }
    }
    
    const gridSize = snap.value.gridSize
    return {
      x: Math.round(x / gridSize) * gridSize,
      y: Math.round(y / gridSize) * gridSize
    }
  }
  
  function snapToPoint(x, y, points, threshold = snap.value.threshold) {
    if (!snap.value.enabled) {
      return { x, y }
    }
    
    let snappedX = x
    let snappedY = y
    let minDistanceX = threshold
    let minDistanceY = threshold
    
    points.forEach(point => {
      const distanceX = Math.abs(x - point.x)
      const distanceY = Math.abs(y - point.y)
      
      if (distanceX < minDistanceX) {
        snappedX = point.x
        minDistanceX = distanceX
      }
      
      if (distanceY < minDistanceY) {
        snappedY = point.y
        minDistanceY = distanceY
      }
    })
    
    return { x: snappedX, y: snappedY }
  }
  
  // 鼠标位置更新
  function updateMousePosition(screenX, screenY) {
    mouse.value.x = screenX
    mouse.value.y = screenY
    
    const canvasPos = screenToCanvas(screenX, screenY)
    mouse.value.canvasX = canvasPos.x
    mouse.value.canvasY = canvasPos.y
  }
  
  // 拖拽状态
  function startDrag(x, y) {
    mouse.value.isDragging = true
    mouse.value.dragStartX = x
    mouse.value.dragStartY = y
  }
  
  function endDrag() {
    mouse.value.isDragging = false
  }
  
  // 画布设置
  function updateCanvasSize(width, height) {
    canvasSize.value.width = width
    canvasSize.value.height = height
  }
  
  function updateViewport(width, height, offsetX = 0, offsetY = 0) {
    viewport.value = { width, height, offsetX, offsetY }
  }
  
  function setMode(newMode) {
    mode.value = newMode
  }
  
  function toggleGrid() {
    grid.value.enabled = !grid.value.enabled
  }
  
  function toggleSnap() {
    snap.value.enabled = !snap.value.enabled
  }
  
  function toggleMinimap() {
    minimap.value.enabled = !minimap.value.enabled
  }
  
  // 网格设置
  function updateGridSettings(settings) {
    grid.value = { ...grid.value, ...settings }
  }
  
  function updateSnapSettings(settings) {
    snap.value = { ...snap.value, ...settings }
  }
  
  function updateZoomSettings(settings) {
    zoom.value = { ...zoom.value, ...settings }
  }
  
  function updatePanSettings(settings) {
    pan.value = { ...pan.value, ...settings }
  }
  
  function updateMinimapSettings(settings) {
    minimap.value = { ...minimap.value, ...settings }
  }
  
  function updateBackgroundSettings(settings) {
    background.value = { ...background.value, ...settings }
  }
  
  function updatePerformanceSettings(settings) {
    performance.value = { ...performance.value, ...settings }
  }
  
  // 重置画布
  function resetCanvas() {
    transform.value = {
      scale: 1,
      translateX: 0,
      translateY: 0,
      rotation: 0
    }
    
    mouse.value = {
      x: 0,
      y: 0,
      canvasX: 0,
      canvasY: 0,
      isDragging: false,
      dragStartX: 0,
      dragStartY: 0
    }
    
    mode.value = 'select'
  }
  
  // 导出画布状态
  function exportCanvasState() {
    return {
      transform: transform.value,
      canvasSize: canvasSize.value,
      viewport: viewport.value,
      grid: grid.value,
      snap: snap.value,
      zoom: zoom.value,
      pan: pan.value,
      minimap: minimap.value,
      background: background.value,
      performance: performance.value,
      mode: mode.value
    }
  }
  
  // 导入画布状态
  function importCanvasState(state) {
    if (state.transform) transform.value = { ...transform.value, ...state.transform }
    if (state.canvasSize) canvasSize.value = { ...canvasSize.value, ...state.canvasSize }
    if (state.viewport) viewport.value = { ...viewport.value, ...state.viewport }
    if (state.grid) grid.value = { ...grid.value, ...state.grid }
    if (state.snap) snap.value = { ...snap.value, ...state.snap }
    if (state.zoom) zoom.value = { ...zoom.value, ...state.zoom }
    if (state.pan) pan.value = { ...pan.value, ...state.pan }
    if (state.minimap) minimap.value = { ...minimap.value, ...state.minimap }
    if (state.background) background.value = { ...background.value, ...state.background }
    if (state.performance) performance.value = { ...performance.value, ...state.performance }
    if (state.mode) mode.value = state.mode
  }
  
  return {
    // 状态
    transform: computed(() => transform.value),
    canvasSize: computed(() => canvasSize.value),
    viewport: computed(() => viewport.value),
    grid: computed(() => grid.value),
    snap: computed(() => snap.value),
    zoom: computed(() => zoom.value),
    pan: computed(() => pan.value),
    mode: computed(() => mode.value),
    mouse: computed(() => mouse.value),
    minimap: computed(() => minimap.value),
    background: computed(() => background.value),
    performance: computed(() => performance.value),
    
    // 计算属性
    transformMatrix,
    transformCSS,
    canvasBounds,
    visibleArea,
    isZoomedIn,
    isZoomedOut,
    canZoomIn,
    canZoomOut,
    
    // 方法
    screenToCanvas,
    canvasToScreen,
    zoomIn,
    zoomOut,
    setZoom,
    zoomToFit,
    zoomToSelection,
    resetZoom,
    panCanvas,
    panTo,
    centerView,
    resetPan,
    snapToGrid,
    snapToPoint,
    updateMousePosition,
    startDrag,
    endDrag,
    updateCanvasSize,
    updateViewport,
    setMode,
    toggleGrid,
    toggleSnap,
    toggleMinimap,
    updateGridSettings,
    updateSnapSettings,
    updateZoomSettings,
    updatePanSettings,
    updateMinimapSettings,
    updateBackgroundSettings,
    updatePerformanceSettings,
    resetCanvas,
    exportCanvasState,
    importCanvasState
  }
})
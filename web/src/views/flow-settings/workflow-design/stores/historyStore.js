/**
 * 历史记录状态管理
 * History management store
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { createHistoryManager, ACTION_TYPES } from '../utils/historyManager.js'

export const useHistoryStore = defineStore('workflowHistory', () => {
  // 历史记录管理器
  const historyManager = createHistoryManager(100) // 最多保存100条历史记录

  // 当前状态
  const currentIndex = ref(-1)
  const maxHistorySize = ref(100)

  // 计算属性
  const canUndo = computed(() => historyManager.canUndo())
  const canRedo = computed(() => historyManager.canRedo())
  const historySize = computed(() => historyManager.getHistorySize())
  const currentAction = computed(() => historyManager.getCurrentAction())

  // 获取历史记录信息
  const historyInfo = computed(() => {
    return historyManager.getHistoryInfo()
  })

  // 获取最近的操作列表
  const recentActions = computed(() => {
    return historyManager.getRecentActions(10)
  })

  // 保存状态到历史记录
  function saveState(state, actionDescription = '') {
    historyManager.saveState(state, actionDescription)
    currentIndex.value = historyManager.getCurrentIndex()
  }

  // 撤销操作
  function undo() {
    const previousState = historyManager.undo()
    if (previousState) {
      currentIndex.value = historyManager.getCurrentIndex()
      return previousState
    }
    return null
  }

  // 重做操作
  function redo() {
    const nextState = historyManager.redo()
    if (nextState) {
      currentIndex.value = historyManager.getCurrentIndex()
      return nextState
    }
    return null
  }

  // 跳转到指定历史记录
  function jumpToHistory(index) {
    const state = historyManager.jumpTo(index)
    if (state) {
      currentIndex.value = index
      return state
    }
    return null
  }

  // 清空历史记录
  function clearHistory() {
    historyManager.clear()
    currentIndex.value = -1
  }

  // 设置最大历史记录数量
  function setMaxHistorySize(size) {
    maxHistorySize.value = size
    historyManager.setMaxSize(size)
  }

  // 获取指定索引的历史记录
  function getHistoryAt(index) {
    return historyManager.getHistoryAt(index)
  }

  // 获取历史记录列表（用于历史面板显示）
  function getHistoryList() {
    return historyManager.getHistoryList()
  }

  // 创建检查点（重要状态保存）
  function createCheckpoint(state, description = '检查点') {
    historyManager.createCheckpoint(state, description)
    currentIndex.value = historyManager.getCurrentIndex()
  }

  // 恢复到最近的检查点
  function restoreToCheckpoint() {
    const checkpointState = historyManager.restoreToCheckpoint()
    if (checkpointState) {
      currentIndex.value = historyManager.getCurrentIndex()
      return checkpointState
    }
    return null
  }

  // 获取操作统计信息
  function getActionStats() {
    return historyManager.getActionStats()
  }

  // 导出历史记录
  function exportHistory() {
    return {
      history: historyManager.exportHistory(),
      currentIndex: currentIndex.value,
      maxSize: maxHistorySize.value,
      exportedAt: new Date().toISOString(),
    }
  }

  // 导入历史记录
  function importHistory(historyData) {
    if (historyData.history) {
      historyManager.importHistory(historyData.history)
      currentIndex.value = historyData.currentIndex || -1
      maxHistorySize.value = historyData.maxSize || 100
      return true
    }
    return false
  }

  // 压缩历史记录（移除过旧的记录）
  function compressHistory(keepCount = 50) {
    historyManager.compress(keepCount)
    currentIndex.value = historyManager.getCurrentIndex()
  }

  return {
    // 状态
    currentIndex: computed(() => currentIndex.value),
    maxHistorySize: computed(() => maxHistorySize.value),

    // 计算属性
    canUndo,
    canRedo,
    historySize,
    currentAction,
    historyInfo,
    recentActions,

    // 方法
    saveState,
    undo,
    redo,
    jumpToHistory,
    clearHistory,
    setMaxHistorySize,
    getHistoryAt,
    getHistoryList,
    createCheckpoint,
    restoreToCheckpoint,
    getActionStats,
    exportHistory,
    importHistory,
    compressHistory,
  }
})

// 操作类型常量
export { ACTION_TYPES } from '../utils/historyManager.js'

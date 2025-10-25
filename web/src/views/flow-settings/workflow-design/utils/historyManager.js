/**
 * 历史记录管理工具函数
 * History management utilities for undo/redo functionality
 */

/**
 * 历史记录管理器类
 */
export class HistoryManager {
  constructor(maxHistorySize = 50) {
    this.history = []
    this.currentIndex = -1
    this.maxHistorySize = maxHistorySize
  }

  /**
   * 保存当前状态到历史记录
   * @param {Object} state - 当前状态
   * @param {string} action - 操作描述
   */
  saveState(state, action = '') {
    // 深拷贝状态以避免引用问题
    const stateCopy = this.deepClone(state)

    // 如果当前不在历史记录的末尾，删除后面的记录
    if (this.currentIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.currentIndex + 1)
    }

    // 添加新状态
    this.history.push({
      state: stateCopy,
      action,
      timestamp: Date.now(),
    })

    // 限制历史记录大小
    if (this.history.length > this.maxHistorySize) {
      this.history.shift()
    } else {
      this.currentIndex++
    }
  }

  /**
   * 撤销操作
   * @returns {Object|null} 上一个状态
   */
  undo() {
    if (this.canUndo()) {
      this.currentIndex--
      return this.deepClone(this.history[this.currentIndex].state)
    }
    return null
  }

  /**
   * 重做操作
   * @returns {Object|null} 下一个状态
   */
  redo() {
    if (this.canRedo()) {
      this.currentIndex++
      return this.deepClone(this.history[this.currentIndex].state)
    }
    return null
  }

  /**
   * 检查是否可以撤销
   * @returns {boolean}
   */
  canUndo() {
    return this.currentIndex > 0
  }

  /**
   * 检查是否可以重做
   * @returns {boolean}
   */
  canRedo() {
    return this.currentIndex < this.history.length - 1
  }

  /**
   * 获取当前状态
   * @returns {Object|null}
   */
  getCurrentState() {
    if (this.currentIndex >= 0 && this.currentIndex < this.history.length) {
      return this.deepClone(this.history[this.currentIndex].state)
    }
    return null
  }

  /**
   * 获取历史记录信息
   * @returns {Object}
   */
  getHistoryInfo() {
    return {
      total: this.history.length,
      currentIndex: this.currentIndex,
      canUndo: this.canUndo(),
      canRedo: this.canRedo(),
      currentAction: this.currentIndex >= 0 ? this.history[this.currentIndex].action : '',
    }
  }

  /**
   * 获取历史记录列表
   * @returns {Array}
   */
  getHistoryList() {
    return this.history.map((item, index) => ({
      index,
      action: item.action,
      timestamp: item.timestamp,
      isCurrent: index === this.currentIndex,
    }))
  }

  /**
   * 跳转到指定历史记录
   * @param {number} index - 历史记录索引
   * @returns {Object|null}
   */
  jumpToState(index) {
    if (index >= 0 && index < this.history.length) {
      this.currentIndex = index
      return this.deepClone(this.history[index].state)
    }
    return null
  }

  /**
   * 清空历史记录
   */
  clear() {
    this.history = []
    this.currentIndex = -1
  }

  /**
   * 深拷贝对象
   * @param {any} obj - 要拷贝的对象
   * @returns {any} 拷贝后的对象
   */
  deepClone(obj) {
    if (obj === null || typeof obj !== 'object') {
      return obj
    }

    if (obj instanceof Date) {
      return new Date(obj.getTime())
    }

    if (obj instanceof Array) {
      return obj.map((item) => this.deepClone(item))
    }

    if (typeof obj === 'object') {
      const cloned = {}
      for (const key in obj) {
        if (obj.hasOwnProperty(key)) {
          cloned[key] = this.deepClone(obj[key])
        }
      }
      return cloned
    }

    return obj
  }
}

/**
 * 创建历史记录管理器实例
 * @param {number} maxHistorySize - 最大历史记录数量
 * @returns {HistoryManager}
 */
export function createHistoryManager(maxHistorySize = 50) {
  return new HistoryManager(maxHistorySize)
}

/**
 * 比较两个状态是否相同
 * @param {Object} state1 - 状态1
 * @param {Object} state2 - 状态2
 * @returns {boolean}
 */
export function compareStates(state1, state2) {
  return JSON.stringify(state1) === JSON.stringify(state2)
}

/**
 * 创建状态快照
 * @param {Object} nodes - 节点列表
 * @param {Object} connections - 连接列表
 * @param {Object} additionalData - 额外数据
 * @returns {Object}
 */
export function createStateSnapshot(nodes, connections, additionalData = {}) {
  return {
    nodes: nodes.map((node) => ({ ...node })),
    connections: connections.map((conn) => ({ ...conn })),
    timestamp: Date.now(),
    ...additionalData,
  }
}

/**
 * 应用状态快照
 * @param {Object} snapshot - 状态快照
 * @returns {Object}
 */
export function applyStateSnapshot(snapshot) {
  return {
    nodes: snapshot.nodes.map((node) => ({ ...node })),
    connections: snapshot.connections.map((conn) => ({ ...conn })),
    ...snapshot,
  }
}

/**
 * 操作类型常量
 */
export const ACTION_TYPES = {
  ADD_NODE: 'add_node',
  DELETE_NODE: 'delete_node',
  MOVE_NODE: 'move_node',
  UPDATE_NODE: 'update_node',
  ADD_CONNECTION: 'add_connection',
  DELETE_CONNECTION: 'delete_connection',
  PASTE_NODES: 'paste_nodes',
  CLEAR_CANVAS: 'clear_canvas',
  IMPORT_WORKFLOW: 'import_workflow',
  BATCH_UPDATE: 'batch_update',
}

/**
 * 获取操作描述
 * @param {string} actionType - 操作类型
 * @param {Object} data - 操作数据
 * @returns {string}
 */
export function getActionDescription(actionType, data = {}) {
  const descriptions = {
    [ACTION_TYPES.ADD_NODE]: `添加节点: ${data.nodeType || '未知类型'}`,
    [ACTION_TYPES.DELETE_NODE]: `删除节点: ${data.nodeName || '未知节点'}`,
    [ACTION_TYPES.MOVE_NODE]: `移动节点: ${data.nodeName || '未知节点'}`,
    [ACTION_TYPES.UPDATE_NODE]: `更新节点: ${data.nodeName || '未知节点'}`,
    [ACTION_TYPES.ADD_CONNECTION]: '添加连接',
    [ACTION_TYPES.DELETE_CONNECTION]: '删除连接',
    [ACTION_TYPES.PASTE_NODES]: `粘贴节点: ${data.count || 0}个`,
    [ACTION_TYPES.CLEAR_CANVAS]: '清空画布',
    [ACTION_TYPES.IMPORT_WORKFLOW]: '导入工作流',
    [ACTION_TYPES.BATCH_UPDATE]: '批量更新',
  }

  return descriptions[actionType] || '未知操作'
}

/**
 * 历史记录工具函数
 */
export const historyUtils = {
  /**
   * 节流保存状态
   * @param {Function} saveFunction - 保存函数
   * @param {number} delay - 延迟时间
   * @returns {Function}
   */
  throttleSave(saveFunction, delay = 300) {
    let timeoutId = null
    let lastSaveTime = 0

    return function (...args) {
      const now = Date.now()

      if (now - lastSaveTime >= delay) {
        saveFunction.apply(this, args)
        lastSaveTime = now
      } else {
        clearTimeout(timeoutId)
        timeoutId = setTimeout(() => {
          saveFunction.apply(this, args)
          lastSaveTime = Date.now()
        }, delay - (now - lastSaveTime))
      }
    }
  },

  /**
   * 防抖保存状态
   * @param {Function} saveFunction - 保存函数
   * @param {number} delay - 延迟时间
   * @returns {Function}
   */
  debounceSave(saveFunction, delay = 500) {
    let timeoutId = null

    return function (...args) {
      clearTimeout(timeoutId)
      timeoutId = setTimeout(() => {
        saveFunction.apply(this, args)
      }, delay)
    }
  },
}

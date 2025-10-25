/**
 * 导出导入工具
 * Export and import utilities for workflows
 */

import { validateWorkflow } from './workflowValidator.js'
import { generateId } from './idGenerator.js'

// 支持的文件格式
export const EXPORT_FORMATS = {
  JSON: 'json',
  XML: 'xml',
  YAML: 'yaml',
  PNG: 'png',
  SVG: 'svg',
  PDF: 'pdf',
}

// 导出选项
export const EXPORT_OPTIONS = {
  FULL: 'full', // 完整工作流
  NODES_ONLY: 'nodes_only', // 仅节点
  CONNECTIONS_ONLY: 'connections_only', // 仅连接
  SELECTED: 'selected', // 仅选中的元素
  TEMPLATE: 'template', // 模板格式
}

// 导入选项
export const IMPORT_OPTIONS = {
  REPLACE: 'replace', // 替换当前工作流
  MERGE: 'merge', // 合并到当前工作流
  APPEND: 'append', // 追加到当前工作流
}

/**
 * 导出工作流为JSON格式
 * @param {Object} workflow - 工作流数据
 * @param {Object} options - 导出选项
 * @returns {Object} JSON格式的工作流数据
 */
export function exportToJSON(workflow, options = {}) {
  const {
    format = EXPORT_OPTIONS.FULL,
    includeMetadata = true,
    includeHistory = false,
    includeValidation = false,
    selectedNodes = [],
    selectedConnections = [],
  } = options

  let exportData = {
    version: '1.0.0',
    format: 'workflow-json',
    timestamp: new Date().toISOString(),
  }

  if (includeMetadata) {
    exportData.metadata = {
      name: workflow.workflowInfo?.name || 'Untitled Workflow',
      description: workflow.workflowInfo?.description || '',
      author: workflow.workflowInfo?.author || '',
      version: workflow.workflowInfo?.version || '1.0.0',
      tags: workflow.workflowInfo?.tags || [],
      category: workflow.workflowInfo?.category || '',
      createdAt: workflow.workflowInfo?.createdAt || new Date().toISOString(),
      updatedAt: workflow.workflowInfo?.updatedAt || new Date().toISOString(),
    }
  }

  switch (format) {
    case EXPORT_OPTIONS.FULL:
      exportData.nodes = workflow.nodes || []
      exportData.connections = workflow.connections || []
      exportData.canvasState = workflow.canvasState || {}
      break

    case EXPORT_OPTIONS.NODES_ONLY:
      exportData.nodes = workflow.nodes || []
      break

    case EXPORT_OPTIONS.CONNECTIONS_ONLY:
      exportData.connections = workflow.connections || []
      break

    case EXPORT_OPTIONS.SELECTED:
      exportData.nodes = (workflow.nodes || []).filter((node) => selectedNodes.includes(node.id))
      exportData.connections = (workflow.connections || []).filter((conn) =>
        selectedConnections.includes(conn.id)
      )
      break

    case EXPORT_OPTIONS.TEMPLATE:
      exportData.template = {
        nodes: (workflow.nodes || []).map((node) => ({
          type: node.type,
          data: node.data,
          style: node.style,
        })),
        connections: (workflow.connections || []).map((conn) => ({
          type: conn.type,
          style: conn.style,
        })),
      }
      break
  }

  if (includeHistory && workflow.history) {
    exportData.history = workflow.history
  }

  if (includeValidation) {
    const validation = validateWorkflow(workflow)
    exportData.validation = validation
  }

  return exportData
}

/**
 * 导出工作流为XML格式
 * @param {Object} workflow - 工作流数据
 * @param {Object} options - 导出选项
 * @returns {string} XML格式的工作流数据
 */
export function exportToXML(workflow, options = {}) {
  const jsonData = exportToJSON(workflow, options)
  return jsonToXML(jsonData)
}

/**
 * 导出工作流为YAML格式
 * @param {Object} workflow - 工作流数据
 * @param {Object} options - 导出选项
 * @returns {string} YAML格式的工作流数据
 */
export function exportToYAML(workflow, options = {}) {
  const jsonData = exportToJSON(workflow, options)
  return jsonToYAML(jsonData)
}

/**
 * 导出工作流为图片格式
 * @param {HTMLElement} canvasElement - 画布元素
 * @param {Object} options - 导出选项
 * @returns {Promise<string>} 图片数据URL
 */
export async function exportToImage(canvasElement, options = {}) {
  const {
    format = EXPORT_FORMATS.PNG,
    quality = 1.0,
    width,
    height,
    backgroundColor = '#ffffff',
    scale = 1,
  } = options

  return new Promise((resolve, reject) => {
    try {
      // 创建临时canvas
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')

      // 设置画布尺寸
      const rect = canvasElement.getBoundingClientRect()
      canvas.width = (width || rect.width) * scale
      canvas.height = (height || rect.height) * scale

      // 设置背景色
      ctx.fillStyle = backgroundColor
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      // 使用html2canvas或类似库来捕获DOM元素
      // 这里简化处理，实际项目中需要引入相应的库
      if (window.html2canvas) {
        window
          .html2canvas(canvasElement, {
            canvas: canvas,
            scale: scale,
            backgroundColor: backgroundColor,
            useCORS: true,
          })
          .then((canvas) => {
            const dataURL = canvas.toDataURL(`image/${format}`, quality)
            resolve(dataURL)
          })
          .catch(reject)
      } else {
        // 备用方案：使用SVG
        const svgData = exportToSVG(canvasElement, options)
        const img = new Image()
        img.onload = () => {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          const dataURL = canvas.toDataURL(`image/${format}`, quality)
          resolve(dataURL)
        }
        img.onerror = reject
        img.src = 'data:image/svg+xml;base64,' + btoa(svgData)
      }
    } catch (error) {
      reject(error)
    }
  })
}

/**
 * 导出工作流为SVG格式
 * @param {HTMLElement} canvasElement - 画布元素
 * @param {Object} options - 导出选项
 * @returns {string} SVG字符串
 */
export function exportToSVG(canvasElement, options = {}) {
  const { width, height, backgroundColor = '#ffffff' } = options

  const rect = canvasElement.getBoundingClientRect()
  const svgWidth = width || rect.width
  const svgHeight = height || rect.height

  // 创建SVG元素
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('width', svgWidth)
  svg.setAttribute('height', svgHeight)
  svg.setAttribute('viewBox', `0 0 ${svgWidth} ${svgHeight}`)
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')

  // 添加背景
  const background = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
  background.setAttribute('width', '100%')
  background.setAttribute('height', '100%')
  background.setAttribute('fill', backgroundColor)
  svg.appendChild(background)

  // 转换DOM元素为SVG
  const foreignObject = document.createElementNS('http://www.w3.org/2000/svg', 'foreignObject')
  foreignObject.setAttribute('width', '100%')
  foreignObject.setAttribute('height', '100%')

  const clonedElement = canvasElement.cloneNode(true)
  foreignObject.appendChild(clonedElement)
  svg.appendChild(foreignObject)

  return new XMLSerializer().serializeToString(svg)
}

/**
 * 从JSON数据导入工作流
 * @param {Object|string} jsonData - JSON数据
 * @param {Object} options - 导入选项
 * @returns {Object} 导入结果
 */
export function importFromJSON(jsonData, options = {}) {
  const {
    mode = IMPORT_OPTIONS.REPLACE,
    validateOnImport = true,
    generateNewIds = false,
    currentWorkflow = null,
  } = options

  try {
    // 解析JSON数据
    const data = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData

    // 验证数据格式
    if (!isValidWorkflowData(data)) {
      throw new Error('Invalid workflow data format')
    }

    // 处理节点ID
    let nodes = data.nodes || []
    let connections = data.connections || []

    if (generateNewIds) {
      const idMap = new Map()

      // 为节点生成新ID
      nodes = nodes.map((node) => {
        const newId = generateId()
        idMap.set(node.id, newId)
        return { ...node, id: newId }
      })

      // 更新连接中的节点ID引用
      connections = connections.map((conn) => ({
        ...conn,
        id: generateId(),
        fromNodeId: idMap.get(conn.fromNodeId) || conn.fromNodeId,
        toNodeId: idMap.get(conn.toNodeId) || conn.toNodeId,
      }))
    }

    // 根据导入模式处理数据
    let result = {
      nodes: [],
      connections: [],
      workflowInfo: data.metadata || {},
      canvasState: data.canvasState || {},
    }

    switch (mode) {
      case IMPORT_OPTIONS.REPLACE:
        result.nodes = nodes
        result.connections = connections
        break

      case IMPORT_OPTIONS.MERGE:
        if (currentWorkflow) {
          result.nodes = mergeNodes(currentWorkflow.nodes || [], nodes)
          result.connections = mergeConnections(currentWorkflow.connections || [], connections)
        } else {
          result.nodes = nodes
          result.connections = connections
        }
        break

      case IMPORT_OPTIONS.APPEND:
        if (currentWorkflow) {
          result.nodes = [...(currentWorkflow.nodes || []), ...nodes]
          result.connections = [...(currentWorkflow.connections || []), ...connections]
        } else {
          result.nodes = nodes
          result.connections = connections
        }
        break
    }

    // 验证导入的工作流
    if (validateOnImport) {
      const validation = validateWorkflow(result)
      if (validation.errors.length > 0) {
        console.warn('Imported workflow has validation errors:', validation.errors)
      }
      result.validation = validation
    }

    return {
      success: true,
      data: result,
      message: 'Workflow imported successfully',
    }
  } catch (error) {
    return {
      success: false,
      error: error.message,
      message: 'Failed to import workflow',
    }
  }
}

/**
 * 从XML数据导入工作流
 * @param {string} xmlData - XML数据
 * @param {Object} options - 导入选项
 * @returns {Object} 导入结果
 */
export function importFromXML(xmlData, options = {}) {
  try {
    const jsonData = xmlToJSON(xmlData)
    return importFromJSON(jsonData, options)
  } catch (error) {
    return {
      success: false,
      error: error.message,
      message: 'Failed to import XML workflow',
    }
  }
}

/**
 * 从YAML数据导入工作流
 * @param {string} yamlData - YAML数据
 * @param {Object} options - 导入选项
 * @returns {Object} 导入结果
 */
export function importFromYAML(yamlData, options = {}) {
  try {
    const jsonData = yamlToJSON(yamlData)
    return importFromJSON(jsonData, options)
  } catch (error) {
    return {
      success: false,
      error: error.message,
      message: 'Failed to import YAML workflow',
    }
  }
}

/**
 * 下载文件
 * @param {string} content - 文件内容
 * @param {string} filename - 文件名
 * @param {string} mimeType - MIME类型
 */
export function downloadFile(content, filename, mimeType = 'application/json') {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'

  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  URL.revokeObjectURL(url)
}

/**
 * 读取文件
 * @param {File} file - 文件对象
 * @returns {Promise<string>} 文件内容
 */
export function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = (event) => {
      resolve(event.target.result)
    }

    reader.onerror = (error) => {
      reject(error)
    }

    reader.readAsText(file)
  })
}

/**
 * 批量导出工作流
 * @param {Array} workflows - 工作流数组
 * @param {Object} options - 导出选项
 * @returns {Object} 批量导出结果
 */
export function batchExport(workflows, options = {}) {
  const { format = EXPORT_FORMATS.JSON, includeIndex = true } = options

  const results = []
  const errors = []

  workflows.forEach((workflow, index) => {
    try {
      let exportData

      switch (format) {
        case EXPORT_FORMATS.JSON:
          exportData = exportToJSON(workflow, options)
          break
        case EXPORT_FORMATS.XML:
          exportData = exportToXML(workflow, options)
          break
        case EXPORT_FORMATS.YAML:
          exportData = exportToYAML(workflow, options)
          break
        default:
          throw new Error(`Unsupported format: ${format}`)
      }

      results.push({
        index,
        name: workflow.workflowInfo?.name || `Workflow ${index + 1}`,
        data: exportData,
      })
    } catch (error) {
      errors.push({
        index,
        name: workflow.workflowInfo?.name || `Workflow ${index + 1}`,
        error: error.message,
      })
    }
  })

  const batchData = {
    version: '1.0.0',
    format: `batch-${format}`,
    timestamp: new Date().toISOString(),
    count: workflows.length,
    successful: results.length,
    failed: errors.length,
    workflows: results,
  }

  if (includeIndex) {
    batchData.index = results.map((result) => ({
      name: result.name,
      index: result.index,
    }))
  }

  return {
    success: errors.length === 0,
    data: batchData,
    errors,
  }
}

// 辅助函数

/**
 * 验证工作流数据格式
 */
function isValidWorkflowData(data) {
  if (!data || typeof data !== 'object') {
    return false
  }

  // 检查必要的字段
  if (!data.nodes && !data.connections && !data.template) {
    return false
  }

  // 验证节点格式
  if (data.nodes && !Array.isArray(data.nodes)) {
    return false
  }

  // 验证连接格式
  if (data.connections && !Array.isArray(data.connections)) {
    return false
  }

  return true
}

/**
 * 合并节点
 */
function mergeNodes(existingNodes, newNodes) {
  const nodeMap = new Map(existingNodes.map((node) => [node.id, node]))

  newNodes.forEach((node) => {
    if (nodeMap.has(node.id)) {
      // 更新现有节点
      nodeMap.set(node.id, { ...nodeMap.get(node.id), ...node })
    } else {
      // 添加新节点
      nodeMap.set(node.id, node)
    }
  })

  return Array.from(nodeMap.values())
}

/**
 * 合并连接
 */
function mergeConnections(existingConnections, newConnections) {
  const connectionMap = new Map(existingConnections.map((conn) => [conn.id, conn]))

  newConnections.forEach((conn) => {
    if (connectionMap.has(conn.id)) {
      // 更新现有连接
      connectionMap.set(conn.id, { ...connectionMap.get(conn.id), ...conn })
    } else {
      // 添加新连接
      connectionMap.set(conn.id, conn)
    }
  })

  return Array.from(connectionMap.values())
}

/**
 * JSON转XML
 */
function jsonToXML(obj, rootName = 'workflow') {
  function objectToXML(obj, name) {
    if (obj === null || obj === undefined) {
      return `<${name}/>`
    }

    if (typeof obj !== 'object') {
      return `<${name}>${escapeXML(String(obj))}</${name}>`
    }

    if (Array.isArray(obj)) {
      return obj.map((item) => objectToXML(item, name.slice(0, -1))).join('')
    }

    const children = Object.keys(obj)
      .map((key) => {
        return objectToXML(obj[key], key)
      })
      .join('')

    return `<${name}>${children}</${name}>`
  }

  return `<?xml version="1.0" encoding="UTF-8"?>${objectToXML(obj, rootName)}`
}

/**
 * XML转JSON
 */
function xmlToJSON(xmlString) {
  // 简化的XML解析，实际项目中建议使用专门的XML解析库
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlString, 'text/xml')

  function xmlNodeToObject(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent.trim()
    }

    const obj = {}

    // 处理属性
    if (node.attributes) {
      for (let i = 0; i < node.attributes.length; i++) {
        const attr = node.attributes[i]
        obj[`@${attr.name}`] = attr.value
      }
    }

    // 处理子节点
    const children = Array.from(node.childNodes)
    const textContent = children
      .filter((child) => child.nodeType === Node.TEXT_NODE)
      .map((child) => child.textContent.trim())
      .join('')

    if (textContent && children.length === 1) {
      return textContent
    }

    children.forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const childObj = xmlNodeToObject(child)
        if (obj[child.nodeName]) {
          if (!Array.isArray(obj[child.nodeName])) {
            obj[child.nodeName] = [obj[child.nodeName]]
          }
          obj[child.nodeName].push(childObj)
        } else {
          obj[child.nodeName] = childObj
        }
      }
    })

    return obj
  }

  return xmlNodeToObject(xmlDoc.documentElement)
}

/**
 * JSON转YAML
 */
function jsonToYAML(obj, indent = 0) {
  const spaces = '  '.repeat(indent)

  if (obj === null || obj === undefined) {
    return 'null'
  }

  if (typeof obj === 'string') {
    return obj.includes('\n')
      ? `|\n${obj
          .split('\n')
          .map((line) => spaces + '  ' + line)
          .join('\n')}`
      : `"${obj}"`
  }

  if (typeof obj === 'number' || typeof obj === 'boolean') {
    return String(obj)
  }

  if (Array.isArray(obj)) {
    if (obj.length === 0) return '[]'
    return (
      '\n' +
      obj.map((item) => `${spaces}- ${jsonToYAML(item, indent + 1).replace(/^\s+/, '')}`).join('\n')
    )
  }

  if (typeof obj === 'object') {
    const keys = Object.keys(obj)
    if (keys.length === 0) return '{}'
    return (
      '\n' +
      keys
        .map((key) => {
          const value = jsonToYAML(obj[key], indent + 1)
          return `${spaces}${key}:${value.startsWith('\n') ? value : ' ' + value}`
        })
        .join('\n')
    )
  }

  return String(obj)
}

/**
 * YAML转JSON
 */
function yamlToJSON(yamlString) {
  // 简化的YAML解析，实际项目中建议使用专门的YAML解析库如js-yaml
  const lines = yamlString.split('\n')
  const result = {}
  const stack = [result]
  let currentIndent = 0

  lines.forEach((line) => {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) return

    const indent = line.length - line.trimStart().length
    const colonIndex = trimmed.indexOf(':')

    if (colonIndex === -1) return

    const key = trimmed.substring(0, colonIndex).trim()
    const value = trimmed.substring(colonIndex + 1).trim()

    // 简化处理，仅支持基本的键值对
    if (value) {
      if (value === 'true') {
        result[key] = true
      } else if (value === 'false') {
        result[key] = false
      } else if (!isNaN(value)) {
        result[key] = Number(value)
      } else {
        result[key] = value.replace(/^["']|["']$/g, '')
      }
    } else {
      result[key] = {}
    }
  })

  return result
}

/**
 * 转义XML特殊字符
 */
function escapeXML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * 创建导出文件名
 * @param {Object} workflow - 工作流数据
 * @param {string} format - 文件格式
 * @returns {string} 文件名
 */
export function createExportFilename(workflow, format) {
  const name = workflow.workflowInfo?.name || 'workflow'
  const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-')
  const extension = format.toLowerCase()

  return `${name}_${timestamp}.${extension}`
}

/**
 * 获取文件格式信息
 * @param {string} format - 文件格式
 * @returns {Object} 格式信息
 */
export function getFormatInfo(format) {
  const formatMap = {
    [EXPORT_FORMATS.JSON]: {
      name: 'JSON',
      description: 'JavaScript Object Notation',
      mimeType: 'application/json',
      extension: 'json',
    },
    [EXPORT_FORMATS.XML]: {
      name: 'XML',
      description: 'Extensible Markup Language',
      mimeType: 'application/xml',
      extension: 'xml',
    },
    [EXPORT_FORMATS.YAML]: {
      name: 'YAML',
      description: "YAML Ain't Markup Language",
      mimeType: 'application/x-yaml',
      extension: 'yaml',
    },
    [EXPORT_FORMATS.PNG]: {
      name: 'PNG',
      description: 'Portable Network Graphics',
      mimeType: 'image/png',
      extension: 'png',
    },
    [EXPORT_FORMATS.SVG]: {
      name: 'SVG',
      description: 'Scalable Vector Graphics',
      mimeType: 'image/svg+xml',
      extension: 'svg',
    },
    [EXPORT_FORMATS.PDF]: {
      name: 'PDF',
      description: 'Portable Document Format',
      mimeType: 'application/pdf',
      extension: 'pdf',
    },
  }

  return formatMap[format] || formatMap[EXPORT_FORMATS.JSON]
}

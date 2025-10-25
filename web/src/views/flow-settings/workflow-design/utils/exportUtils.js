/**
 * 导入导出工具函数
 * Import/Export utilities
 */

/**
 * 支持的导出格式
 */
export const EXPORT_FORMATS = {
  JSON: 'json',
  XML: 'xml',
  YAML: 'yaml',
  PNG: 'png',
  SVG: 'svg',
  PDF: 'pdf',
  BPMN: 'bpmn',
  WORKFLOW: 'workflow',
}

/**
 * 导出选项默认配置
 */
export const DEFAULT_EXPORT_OPTIONS = {
  includeMetadata: true,
  includeHistory: false,
  includeComments: true,
  includeValidation: false,
  compression: false,
  prettyFormat: true,
  imageQuality: 0.9,
  imageScale: 1.0,
  backgroundColor: '#ffffff',
  includeGrid: false,
  includeWatermark: false,
}

/**
 * 导出工作流为JSON格式
 * @param {Object} workflow - 工作流数据
 * @param {Object} options - 导出选项
 * @returns {string} JSON字符串
 */
export function exportToJSON(workflow, options = {}) {
  const opts = { ...DEFAULT_EXPORT_OPTIONS, ...options }

  try {
    const exportData = prepareWorkflowData(workflow, opts)

    if (opts.prettyFormat) {
      return JSON.stringify(exportData, null, 2)
    } else {
      return JSON.stringify(exportData)
    }
  } catch (error) {
    throw new Error(`JSON导出失败: ${error.message}`)
  }
}

/**
 * 导出工作流为XML格式
 * @param {Object} workflow - 工作流数据
 * @param {Object} options - 导出选项
 * @returns {string} XML字符串
 */
export function exportToXML(workflow, options = {}) {
  const opts = { ...DEFAULT_EXPORT_OPTIONS, ...options }

  try {
    const exportData = prepareWorkflowData(workflow, opts)
    return convertToXML(exportData, opts)
  } catch (error) {
    throw new Error(`XML导出失败: ${error.message}`)
  }
}

/**
 * 导出工作流为YAML格式
 * @param {Object} workflow - 工作流数据
 * @param {Object} options - 导出选项
 * @returns {string} YAML字符串
 */
export function exportToYAML(workflow, options = {}) {
  const opts = { ...DEFAULT_EXPORT_OPTIONS, ...options }

  try {
    const exportData = prepareWorkflowData(workflow, opts)
    return convertToYAML(exportData, opts)
  } catch (error) {
    throw new Error(`YAML导出失败: ${error.message}`)
  }
}

/**
 * 导出工作流为图片格式
 * @param {HTMLElement} canvasElement - 画布元素
 * @param {string} format - 图片格式 (png, svg)
 * @param {Object} options - 导出选项
 * @returns {Promise<Blob>} 图片Blob
 */
export async function exportToImage(canvasElement, format = EXPORT_FORMATS.PNG, options = {}) {
  const opts = { ...DEFAULT_EXPORT_OPTIONS, ...options }

  try {
    if (format === EXPORT_FORMATS.SVG) {
      return await exportToSVG(canvasElement, opts)
    } else if (format === EXPORT_FORMATS.PNG) {
      return await exportToPNG(canvasElement, opts)
    } else {
      throw new Error(`不支持的图片格式: ${format}`)
    }
  } catch (error) {
    throw new Error(`图片导出失败: ${error.message}`)
  }
}

/**
 * 导出为PNG格式
 * @param {HTMLElement} canvasElement - 画布元素
 * @param {Object} options - 导出选项
 * @returns {Promise<Blob>} PNG Blob
 */
export async function exportToPNG(canvasElement, options = {}) {
  const opts = { ...DEFAULT_EXPORT_OPTIONS, ...options }

  return new Promise((resolve, reject) => {
    try {
      // 创建临时canvas
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')

      // 获取画布尺寸
      const rect = canvasElement.getBoundingClientRect()
      canvas.width = rect.width * opts.imageScale
      canvas.height = rect.height * opts.imageScale

      // 设置背景色
      ctx.fillStyle = opts.backgroundColor
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      // 使用html2canvas或类似库来渲染DOM到canvas
      // 这里简化处理，实际项目中需要引入html2canvas
      if (window.html2canvas) {
        window
          .html2canvas(canvasElement, {
            canvas: canvas,
            scale: opts.imageScale,
            backgroundColor: opts.backgroundColor,
            useCORS: true,
            allowTaint: true,
          })
          .then((canvas) => {
            canvas.toBlob(resolve, 'image/png', opts.imageQuality)
          })
          .catch(reject)
      } else {
        // 降级方案：使用简单的截图方法
        canvas.toBlob(resolve, 'image/png', opts.imageQuality)
      }
    } catch (error) {
      reject(error)
    }
  })
}

/**
 * 导出为SVG格式
 * @param {HTMLElement} canvasElement - 画布元素
 * @param {Object} options - 导出选项
 * @returns {Promise<Blob>} SVG Blob
 */
export async function exportToSVG(canvasElement, options = {}) {
  const opts = { ...DEFAULT_EXPORT_OPTIONS, ...options }

  try {
    const rect = canvasElement.getBoundingClientRect()
    const svgContent = generateSVGContent(canvasElement, {
      width: rect.width,
      height: rect.height,
      ...opts,
    })

    return new Blob([svgContent], { type: 'image/svg+xml' })
  } catch (error) {
    throw new Error(`SVG导出失败: ${error.message}`)
  }
}

/**
 * 生成SVG内容
 * @param {HTMLElement} element - DOM元素
 * @param {Object} options - 选项
 * @returns {string} SVG字符串
 */
function generateSVGContent(element, options) {
  const { width, height, backgroundColor } = options

  let svgContent = `<?xml version="1.0" encoding="UTF-8"?>
`
  svgContent += `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
`

  // 添加背景
  if (backgroundColor) {
    svgContent += `  <rect width="100%" height="100%" fill="${backgroundColor}"/>
`
  }

  // 这里需要遍历DOM元素并转换为SVG元素
  // 实际实现会比较复杂，需要处理各种CSS样式和元素类型
  svgContent += convertElementToSVG(element)

  svgContent += `</svg>`

  return svgContent
}

/**
 * 将DOM元素转换为SVG元素
 * @param {HTMLElement} element - DOM元素
 * @returns {string} SVG元素字符串
 */
function convertElementToSVG(element) {
  // 这是一个简化的实现
  // 实际项目中需要更复杂的DOM到SVG转换逻辑
  let svgContent = ''

  // 处理节点元素
  const nodes = element.querySelectorAll('.workflow-node')
  nodes.forEach((node) => {
    const rect = node.getBoundingClientRect()
    const style = window.getComputedStyle(node)

    svgContent += `  <rect x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${rect.height}" `
    svgContent += `fill="${style.backgroundColor}" stroke="${style.borderColor}" stroke-width="${style.borderWidth}"/>
`

    // 添加文本
    const text = node.textContent
    if (text) {
      svgContent += `  <text x="${rect.x + rect.width / 2}" y="${rect.y + rect.height / 2}" `
      svgContent += `text-anchor="middle" dominant-baseline="middle" fill="${style.color}">${text}</text>
`
    }
  })

  // 处理连接线
  const connections = element.querySelectorAll('.workflow-connection')
  connections.forEach((conn) => {
    const path = conn.getAttribute('d')
    if (path) {
      svgContent += `  <path d="${path}" stroke="#666" stroke-width="2" fill="none"/>
`
    }
  })

  return svgContent
}

/**
 * 导出为PDF格式
 * @param {HTMLElement} canvasElement - 画布元素
 * @param {Object} options - 导出选项
 * @returns {Promise<Blob>} PDF Blob
 */
export async function exportToPDF(canvasElement, options = {}) {
  const opts = { ...DEFAULT_EXPORT_OPTIONS, ...options }

  try {
    // 首先导出为PNG
    const pngBlob = await exportToPNG(canvasElement, opts)

    // 使用jsPDF创建PDF
    if (window.jsPDF) {
      const pdf = new window.jsPDF({
        orientation: 'landscape',
        unit: 'px',
        format: [canvasElement.offsetWidth, canvasElement.offsetHeight],
      })

      const imgData = await blobToDataURL(pngBlob)
      pdf.addImage(imgData, 'PNG', 0, 0, canvasElement.offsetWidth, canvasElement.offsetHeight)

      return pdf.output('blob')
    } else {
      throw new Error('jsPDF库未加载')
    }
  } catch (error) {
    throw new Error(`PDF导出失败: ${error.message}`)
  }
}

/**
 * 从JSON导入工作流
 * @param {string} jsonString - JSON字符串
 * @param {Object} options - 导入选项
 * @returns {Object} 工作流数据
 */
export function importFromJSON(jsonString, options = {}) {
  try {
    const data = JSON.parse(jsonString)
    return validateAndProcessImportData(data, options)
  } catch (error) {
    throw new Error(`JSON导入失败: ${error.message}`)
  }
}

/**
 * 从XML导入工作流
 * @param {string} xmlString - XML字符串
 * @param {Object} options - 导入选项
 * @returns {Object} 工作流数据
 */
export function importFromXML(xmlString, options = {}) {
  try {
    const data = parseXMLToObject(xmlString)
    return validateAndProcessImportData(data, options)
  } catch (error) {
    throw new Error(`XML导入失败: ${error.message}`)
  }
}

/**
 * 从YAML导入工作流
 * @param {string} yamlString - YAML字符串
 * @param {Object} options - 导入选项
 * @returns {Object} 工作流数据
 */
export function importFromYAML(yamlString, options = {}) {
  try {
    const data = parseYAMLToObject(yamlString)
    return validateAndProcessImportData(data, options)
  } catch (error) {
    throw new Error(`YAML导入失败: ${error.message}`)
  }
}

/**
 * 从文件导入工作流
 * @param {File} file - 文件对象
 * @param {Object} options - 导入选项
 * @returns {Promise<Object>} 工作流数据
 */
export async function importFromFile(file, options = {}) {
  try {
    const content = await readFileContent(file)
    const extension = getFileExtension(file.name).toLowerCase()

    switch (extension) {
      case 'json':
        return importFromJSON(content, options)
      case 'xml':
        return importFromXML(content, options)
      case 'yaml':
      case 'yml':
        return importFromYAML(content, options)
      default:
        throw new Error(`不支持的文件格式: ${extension}`)
    }
  } catch (error) {
    throw new Error(`文件导入失败: ${error.message}`)
  }
}

/**
 * 准备工作流导出数据
 * @param {Object} workflow - 工作流数据
 * @param {Object} options - 导出选项
 * @returns {Object} 处理后的数据
 */
function prepareWorkflowData(workflow, options) {
  const exportData = {
    version: '1.0',
    format: 'workflow-designer',
    exportTime: new Date().toISOString(),
    workflow: {
      id: workflow.id,
      name: workflow.name,
      description: workflow.description,
      nodes: workflow.nodes || [],
      connections: workflow.connections || [],
      settings: workflow.settings || {},
    },
  }

  // 包含元数据
  if (options.includeMetadata) {
    exportData.metadata = {
      creator: workflow.creator,
      createdAt: workflow.createdAt,
      updatedAt: workflow.updatedAt,
      version: workflow.version,
      tags: workflow.tags || [],
    }
  }

  // 包含历史记录
  if (options.includeHistory && workflow.history) {
    exportData.history = workflow.history
  }

  // 包含注释
  if (options.includeComments && workflow.comments) {
    exportData.comments = workflow.comments
  }

  // 包含验证信息
  if (options.includeValidation && workflow.validation) {
    exportData.validation = workflow.validation
  }

  return exportData
}

/**
 * 验证和处理导入数据
 * @param {Object} data - 原始数据
 * @param {Object} options - 导入选项
 * @returns {Object} 处理后的工作流数据
 */
function validateAndProcessImportData(data, options = {}) {
  // 基础验证
  if (!data || typeof data !== 'object') {
    throw new Error('无效的数据格式')
  }

  // 检查是否是有效的工作流数据
  if (!data.workflow && !data.nodes) {
    throw new Error('不是有效的工作流数据')
  }

  // 提取工作流数据
  const workflow = data.workflow || data

  // 验证必需字段
  if (!workflow.nodes || !Array.isArray(workflow.nodes)) {
    throw new Error('缺少节点数据')
  }

  if (!workflow.connections || !Array.isArray(workflow.connections)) {
    workflow.connections = []
  }

  // 生成新的ID（如果需要）
  if (options.generateNewIds) {
    const idMap = new Map()

    // 为节点生成新ID
    workflow.nodes.forEach((node) => {
      const newId = generateUniqueId()
      idMap.set(node.id, newId)
      node.id = newId
    })

    // 更新连接中的节点ID引用
    workflow.connections.forEach((conn) => {
      if (idMap.has(conn.sourceNodeId)) {
        conn.sourceNodeId = idMap.get(conn.sourceNodeId)
      }
      if (idMap.has(conn.targetNodeId)) {
        conn.targetNodeId = idMap.get(conn.targetNodeId)
      }
    })
  }

  // 验证节点数据完整性
  workflow.nodes.forEach((node, index) => {
    if (!node.id) {
      throw new Error(`节点 ${index} 缺少ID`)
    }
    if (!node.type) {
      throw new Error(`节点 ${node.id} 缺少类型`)
    }
    if (!node.position) {
      node.position = { x: 100 + index * 150, y: 100 }
    }
  })

  // 验证连接数据完整性
  workflow.connections.forEach((conn, index) => {
    if (!conn.sourceNodeId || !conn.targetNodeId) {
      throw new Error(`连接 ${index} 缺少源节点或目标节点ID`)
    }
    if (!conn.sourcePort || !conn.targetPort) {
      conn.sourcePort = conn.sourcePort || 'output'
      conn.targetPort = conn.targetPort || 'input'
    }
  })

  return {
    ...workflow,
    id: workflow.id || generateUniqueId(),
    name: workflow.name || '导入的工作流',
    description: workflow.description || '',
    settings: workflow.settings || {},
    metadata: data.metadata || {},
    importedAt: new Date().toISOString(),
  }
}

/**
 * 转换为XML格式
 * @param {Object} data - 数据对象
 * @param {Object} options - 选项
 * @returns {string} XML字符串
 */
function convertToXML(data, options) {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
  xml += '<workflow>\n'

  // 递归转换对象为XML
  function objectToXML(obj, indent = '  ') {
    let result = ''

    for (const [key, value] of Object.entries(obj)) {
      if (Array.isArray(value)) {
        result += `${indent}<${key}>\n`
        value.forEach((item) => {
          if (typeof item === 'object') {
            result += `${indent}  <item>\n`
            result += objectToXML(item, indent + '    ')
            result += `${indent}  </item>\n`
          } else {
            result += `${indent}  <item>${escapeXML(item)}</item>\n`
          }
        })
        result += `${indent}</${key}>\n`
      } else if (typeof value === 'object' && value !== null) {
        result += `${indent}<${key}>\n`
        result += objectToXML(value, indent + '  ')
        result += `${indent}</${key}>\n`
      } else {
        result += `${indent}<${key}>${escapeXML(value)}</${key}>\n`
      }
    }

    return result
  }

  xml += objectToXML(data)
  xml += '</workflow>'

  return xml
}

/**
 * 转换为YAML格式
 * @param {Object} data - 数据对象
 * @param {Object} options - 选项
 * @returns {string} YAML字符串
 */
function convertToYAML(data, options) {
  // 简化的YAML转换实现
  // 实际项目中建议使用js-yaml库
  function objectToYAML(obj, indent = 0) {
    let yaml = ''
    const spaces = '  '.repeat(indent)

    for (const [key, value] of Object.entries(obj)) {
      if (Array.isArray(value)) {
        yaml += `${spaces}${key}:\n`
        value.forEach((item) => {
          if (typeof item === 'object') {
            yaml += `${spaces}  -\n`
            yaml += objectToYAML(item, indent + 2)
          } else {
            yaml += `${spaces}  - ${item}\n`
          }
        })
      } else if (typeof value === 'object' && value !== null) {
        yaml += `${spaces}${key}:\n`
        yaml += objectToYAML(value, indent + 1)
      } else {
        yaml += `${spaces}${key}: ${value}\n`
      }
    }

    return yaml
  }

  return objectToYAML(data)
}

/**
 * 解析XML为对象
 * @param {string} xmlString - XML字符串
 * @returns {Object} 解析后的对象
 */
function parseXMLToObject(xmlString) {
  // 简化的XML解析实现
  // 实际项目中建议使用专门的XML解析库
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlString, 'text/xml')

  function xmlNodeToObject(node) {
    const obj = {}

    // 处理属性
    if (node.attributes) {
      for (const attr of node.attributes) {
        obj[`@${attr.name}`] = attr.value
      }
    }

    // 处理子节点
    const children = Array.from(node.childNodes).filter((child) => child.nodeType === 1)

    if (children.length === 0) {
      return node.textContent
    }

    for (const child of children) {
      const childName = child.nodeName
      const childValue = xmlNodeToObject(child)

      if (obj[childName]) {
        if (!Array.isArray(obj[childName])) {
          obj[childName] = [obj[childName]]
        }
        obj[childName].push(childValue)
      } else {
        obj[childName] = childValue
      }
    }

    return obj
  }

  return xmlNodeToObject(xmlDoc.documentElement)
}

/**
 * 解析YAML为对象
 * @param {string} yamlString - YAML字符串
 * @returns {Object} 解析后的对象
 */
function parseYAMLToObject(yamlString) {
  // 简化的YAML解析实现
  // 实际项目中建议使用js-yaml库
  if (window.jsyaml) {
    return window.jsyaml.load(yamlString)
  } else {
    throw new Error('YAML解析库未加载')
  }
}

/**
 * 读取文件内容
 * @param {File} file - 文件对象
 * @returns {Promise<string>} 文件内容
 */
function readFileContent(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target.result)
    reader.onerror = (e) => reject(new Error('文件读取失败'))
    reader.readAsText(file)
  })
}

/**
 * 获取文件扩展名
 * @param {string} filename - 文件名
 * @returns {string} 扩展名
 */
function getFileExtension(filename) {
  return filename.split('.').pop() || ''
}

/**
 * Blob转DataURL
 * @param {Blob} blob - Blob对象
 * @returns {Promise<string>} DataURL
 */
function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target.result)
    reader.onerror = (e) => reject(new Error('Blob转换失败'))
    reader.readAsDataURL(blob)
  })
}

/**
 * 转义XML特殊字符
 * @param {any} value - 值
 * @returns {string} 转义后的字符串
 */
function escapeXML(value) {
  if (value == null) return ''

  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * 生成唯一ID
 * @returns {string} 唯一ID
 */
function generateUniqueId() {
  return 'node_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9)
}

/**
 * 下载文件
 * @param {Blob|string} content - 文件内容
 * @param {string} filename - 文件名
 * @param {string} mimeType - MIME类型
 */
export function downloadFile(content, filename, mimeType = 'application/octet-stream') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  URL.revokeObjectURL(url)
}

/**
 * 获取导出文件名
 * @param {Object} workflow - 工作流数据
 * @param {string} format - 导出格式
 * @returns {string} 文件名
 */
export function getExportFilename(workflow, format) {
  const name = workflow.name || 'workflow'
  const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-')
  return `${name}_${timestamp}.${format}`
}

/**
 * 验证导出格式
 * @param {string} format - 格式
 * @returns {boolean} 是否支持
 */
export function isSupportedExportFormat(format) {
  return Object.values(EXPORT_FORMATS).includes(format)
}

/**
 * 获取格式的MIME类型
 * @param {string} format - 格式
 * @returns {string} MIME类型
 */
export function getFormatMimeType(format) {
  const mimeTypes = {
    [EXPORT_FORMATS.JSON]: 'application/json',
    [EXPORT_FORMATS.XML]: 'application/xml',
    [EXPORT_FORMATS.YAML]: 'application/x-yaml',
    [EXPORT_FORMATS.PNG]: 'image/png',
    [EXPORT_FORMATS.SVG]: 'image/svg+xml',
    [EXPORT_FORMATS.PDF]: 'application/pdf',
    [EXPORT_FORMATS.BPMN]: 'application/xml',
    [EXPORT_FORMATS.WORKFLOW]: 'application/json',
  }

  return mimeTypes[format] || 'application/octet-stream'
}

/**
 * 批量导出工作流
 * @param {Array} workflows - 工作流数组
 * @param {string} format - 导出格式
 * @param {Object} options - 导出选项
 * @returns {Promise<Blob>} 压缩包Blob
 */
export async function batchExportWorkflows(workflows, format, options = {}) {
  try {
    // 这里需要使用JSZip库来创建压缩包
    if (!window.JSZip) {
      throw new Error('JSZip库未加载')
    }

    const zip = new window.JSZip()

    for (const workflow of workflows) {
      let content
      let filename

      switch (format) {
        case EXPORT_FORMATS.JSON:
          content = exportToJSON(workflow, options)
          filename = `${workflow.name || workflow.id}.json`
          break
        case EXPORT_FORMATS.XML:
          content = exportToXML(workflow, options)
          filename = `${workflow.name || workflow.id}.xml`
          break
        case EXPORT_FORMATS.YAML:
          content = exportToYAML(workflow, options)
          filename = `${workflow.name || workflow.id}.yaml`
          break
        default:
          throw new Error(`批量导出不支持格式: ${format}`)
      }

      zip.file(filename, content)
    }

    return await zip.generateAsync({ type: 'blob' })
  } catch (error) {
    throw new Error(`批量导出失败: ${error.message}`)
  }
}

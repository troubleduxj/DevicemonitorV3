/**
 * 节点类型定义和配置
 * Node types definition and configuration
 */

// 基础节点类型
export const basicNodes = [
  {
    type: 'start',
    label: '开始',
    icon: 'material-symbols:play-circle-outline',
    color: '#4caf50',
    description: '工作流开始节点',
    category: 'basic',
  },
  {
    type: 'end',
    label: '结束',
    icon: 'material-symbols:stop-circle-outline',
    color: '#f44336',
    description: '工作流结束节点',
    category: 'basic',
  },
  {
    type: 'process',
    label: '处理',
    icon: 'material-symbols:settings-outline',
    color: '#2196f3',
    description: '处理数据和业务逻辑',
    category: 'basic',
  },
  {
    type: 'transform',
    label: '转换',
    icon: 'material-symbols:transform',
    color: '#9c27b0',
    description: '转换数据格式',
    category: 'basic',
  },
  {
    type: 'filter',
    label: '过滤',
    icon: 'material-symbols:filter-alt-outline',
    color: '#ff9800',
    description: '过滤和筛选数据',
    category: 'basic',
  },
]

// 控制节点类型
export const controlNodes = [
  {
    type: 'condition',
    label: '条件判断',
    icon: 'material-symbols:fork-right',
    color: '#ff5722',
    description: '根据条件分支执行',
    category: 'control',
  },
  {
    type: 'loop',
    label: '循环',
    icon: 'material-symbols:loop',
    color: '#607d8b',
    description: '循环执行操作',
    category: 'control',
  },
  {
    type: 'timer',
    label: '定时器',
    icon: 'material-symbols:schedule',
    color: '#795548',
    description: '定时触发任务',
    category: 'control',
  },
  {
    type: 'parallel',
    label: '并行',
    icon: 'material-symbols:call-split',
    color: '#3f51b5',
    description: '并行处理多个任务',
    category: 'control',
  },
  {
    type: 'merge',
    label: '合并',
    icon: 'material-symbols:call-merge',
    color: '#009688',
    description: '合并多个数据源',
    category: 'control',
  },
  {
    type: 'delay',
    label: '延时',
    icon: 'material-symbols:hourglass-empty',
    color: '#ffc107',
    description: '延时等待执行',
    category: 'control',
  },
]

// 集成节点类型
export const integrationNodes = [
  {
    type: 'api',
    label: 'API调用',
    icon: 'material-symbols:api',
    color: '#e91e63',
    description: '调用外部API接口',
    category: 'integration',
  },
  {
    type: 'database',
    label: '数据库',
    icon: 'material-symbols:database',
    color: '#673ab7',
    description: '执行数据库操作',
    category: 'integration',
  },
]

// 所有节点类型
export const allNodes = [...basicNodes, ...controlNodes, ...integrationNodes]

// NODE_TYPES 对象，以类型为键
export const NODE_TYPES = {}
allNodes.forEach((node) => {
  NODE_TYPES[node.type] = {
    type: node.type,
    name: node.label,
    label: node.label,
    icon: getNodeDisplayIcon(node.icon),
    color: node.color,
    description: node.description,
    category: node.category,
    tags: getNodeTags(node.category, node.type),
    inputs: getNodeInputs(node.type),
    outputs: getNodeOutputs(node.type),
    properties: getNodeProperties(node.type),
    configurable: true,
    disabled: false,
    defaultProperties: {},
  }
})

// 获取节点显示图标（简化版）
function getNodeDisplayIcon(iconName) {
  const iconMap = {
    'material-symbols:play-circle-outline': '▶️',
    'material-symbols:stop-circle-outline': '⏹️',
    'material-symbols:settings-outline': '⚙️',
    'material-symbols:transform': '🔄',
    'material-symbols:filter-alt-outline': '🔍',
    'material-symbols:fork-right': '🔀',
    'material-symbols:loop': '🔁',
    'material-symbols:schedule': '⏰',
    'material-symbols:call-split': '📡',
    'material-symbols:call-merge': '🔗',
    'material-symbols:hourglass-empty': '⏳',
    'material-symbols:api': '🌐',
    'material-symbols:database': '🗄️',
  }
  return iconMap[iconName] || '📦'
}

// 获取节点标签
function getNodeTags(category, type) {
  const categoryTags = {
    basic: ['基础', '核心'],
    control: ['控制', '流程'],
    integration: ['集成', '外部'],
  }

  const typeTags = {
    start: ['入口'],
    end: ['出口'],
    condition: ['判断'],
    api: ['网络'],
    database: ['存储'],
  }

  return [...(categoryTags[category] || []), ...(typeTags[type] || [])]
}

// 获取节点输入参数
function getNodeInputs(type) {
  const inputsMap = {
    start: [],
    end: [{ name: 'input', type: 'any', required: true }],
    process: [{ name: 'data', type: 'object', required: true }],
    transform: [{ name: 'input', type: 'any', required: true }],
    filter: [{ name: 'data', type: 'array', required: true }],
    condition: [{ name: 'value', type: 'any', required: true }],
    loop: [{ name: 'items', type: 'array', required: true }],
    timer: [],
    parallel: [{ name: 'input', type: 'any', required: true }],
    merge: [
      { name: 'input1', type: 'any', required: true },
      { name: 'input2', type: 'any', required: true },
    ],
    delay: [{ name: 'input', type: 'any', required: true }],
    api: [{ name: 'params', type: 'object', required: false }],
    database: [{ name: 'query', type: 'string', required: true }],
  }
  return inputsMap[type] || []
}

// 获取节点输出参数
function getNodeOutputs(type) {
  const outputsMap = {
    start: [{ name: 'output', type: 'any' }],
    end: [],
    process: [{ name: 'result', type: 'object' }],
    transform: [{ name: 'output', type: 'any' }],
    filter: [{ name: 'filtered', type: 'array' }],
    condition: [
      { name: 'true', type: 'any' },
      { name: 'false', type: 'any' },
    ],
    loop: [{ name: 'output', type: 'array' }],
    timer: [{ name: 'trigger', type: 'event' }],
    parallel: [{ name: 'output', type: 'any' }],
    merge: [{ name: 'merged', type: 'any' }],
    delay: [{ name: 'output', type: 'any' }],
    api: [{ name: 'response', type: 'object' }],
    database: [{ name: 'result', type: 'array' }],
  }
  return outputsMap[type] || []
}

// 获取节点属性配置
function getNodeProperties(type) {
  const propertiesMap = {
    condition: {
      condition: {
        label: '条件表达式',
        type: 'string',
        required: true,
        description: '用于判断的条件表达式',
      },
      conditionType: {
        label: '条件类型',
        type: 'select',
        options: ['number', 'string', 'boolean'],
        required: true,
      },
    },
    timer: {
      schedule: {
        label: '调度表达式',
        type: 'string',
        required: true,
        description: 'Cron表达式或时间间隔',
      },
      repeatCount: {
        label: '重复次数',
        type: 'number',
        required: false,
        description: '0表示无限重复',
      },
    },
    api: {
      apiUrl: {
        label: 'API地址',
        type: 'string',
        required: true,
        description: '要调用的API接口地址',
      },
      method: {
        label: '请求方法',
        type: 'select',
        options: ['GET', 'POST', 'PUT', 'DELETE'],
        required: true,
      },
      timeout: {
        label: '超时时间',
        type: 'number',
        required: false,
        description: '请求超时时间（秒）',
      },
    },
    database: {
      dbOperation: {
        label: '数据库操作',
        type: 'select',
        options: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
        required: true,
      },
      sql: { label: 'SQL语句', type: 'textarea', required: true, description: '要执行的SQL语句' },
    },
    loop: {
      loopType: {
        label: '循环类型',
        type: 'select',
        options: ['count', 'condition'],
        required: true,
      },
      loopCount: { label: '循环次数', type: 'number', required: false },
    },
    delay: {
      delayTime: {
        label: '延时时间',
        type: 'number',
        required: true,
        description: '延时时间（秒）',
      },
    },
  }
  return propertiesMap[type] || {}
}

// 根据类型获取节点配置
export function getNodeConfig(type) {
  return allNodes.find((node) => node.type === type)
}

// 根据分类获取节点
export function getNodesByCategory(category) {
  return allNodes.filter((node) => node.category === category)
}

// 节点默认属性
export const defaultNodeProps = {
  // 通用属性
  description: '',
  enabled: true,
  status: 'idle',

  // 条件节点属性
  condition: '',
  conditionType: 'number',

  // 定时器属性
  schedule: '',
  repeatCount: 0,

  // API节点属性
  apiUrl: '',
  method: 'GET',
  timeout: 30,
  headers: {},

  // 数据库节点属性
  dbOperation: 'SELECT',
  sql: '',

  // 循环节点属性
  loopType: 'count',
  loopCount: 1,

  // 延时节点属性
  delayTime: 1,
}

// 创建新节点
export function createNode(type, position = { x: 0, y: 0 }) {
  const config = getNodeConfig(type)
  if (!config) {
    throw new Error(`Unknown node type: ${type}`)
  }

  return {
    id: `node_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    type: config.type,
    label: config.label,
    icon: config.icon,
    color: config.color,
    x: position.x,
    y: position.y,
    ...defaultNodeProps,
  }
}

// 节点状态定义
export const nodeStatuses = {
  idle: { label: '空闲', color: '#9e9e9e', icon: 'material-symbols:pause-circle-outline' },
  running: { label: '运行中', color: '#2196f3', icon: 'material-symbols:play-circle-outline' },
  success: { label: '成功', color: '#4caf50', icon: 'material-symbols:check-circle-outline' },
  error: { label: '错误', color: '#f44336', icon: 'material-symbols:error-outline' },
  warning: { label: '警告', color: '#ff9800', icon: 'material-symbols:warning-outline' },
}

// 获取节点状态配置
export function getNodeStatus(status) {
  return nodeStatuses[status] || nodeStatuses.idle
}

// 获取节点图标
export function getNodeIcon(type) {
  const config = getNodeConfig(type)
  return config ? config.icon : 'material-symbols:help-outline'
}

// 获取节点类型名称
export function getNodeTypeName(type) {
  const config = getNodeConfig(type)
  return config ? config.label : '未知节点'
}

// 获取节点类型描述
export function getNodeTypeDescription(type) {
  const config = getNodeConfig(type)
  return config ? config.description : '未知节点类型'
}

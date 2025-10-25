const Layout = () => import('@/layout/index.vue')

export default {
  name: 'Test',
  path: '/test',
  component: Layout,
  redirect: '/test/permission',
  meta: {
    title: '测试',
    icon: 'mdi:test-tube',
    order: 999,
    requiresAuth: false, // 不需要认证
    permissions: [], // 不需要权限
  },
  children: [
    {
      name: 'PermissionTest',
      path: 'permission',
      component: () => import('./permission-test.vue'),
      meta: {
        title: '权限测试',
        icon: 'mdi:shield-check',
        requiresAuth: false,
        permissions: [],
      },
    },
    {
      name: 'PermissionComponents',
      path: 'components',
      component: () => import('./permission-components.vue'),
      meta: {
        title: '权限组件',
        icon: 'mdi:view-dashboard',
        requiresAuth: false,
        permissions: [],
      },
    },
  ],
}
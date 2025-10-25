import { defineStore } from 'pinia'
import { resetRouter } from '@/router'
import { useTagsStore, usePermissionStore } from '@/store'
import { removeToken, toLogin, getToken } from '@/utils'
import { authApi } from '@/api/system-v2'

export const useUserStore = defineStore('user', {
  state() {
    return {
      userInfo: {},
      isLoggingOut: false
    }
  },
  getters: {
    userId() {
      return this.userInfo?.id
    },
    name() {
      return this.userInfo?.username
    },
    email() {
      return this.userInfo?.email
    },
    avatar() {
      return this.userInfo?.avatar
    },
    role() {
      return this.userInfo?.roles || []
    },
    isSuperUser() {
      return this.userInfo?.is_superuser
    },
    isActive() {
      return this.userInfo?.is_active
    },
    token() {
      return getToken()
    },
    // isLoggingOut getter removed to avoid circular reference
    // Use this.isLoggingOut directly in components
  },
  actions: {
    async getUserInfo() {
      console.log('userStore.getUserInfo: Calling authApi.getUserInfo()')
      try {
        const res = await authApi.getUserInfo()
        console.log('userStore.getUserInfo: Received response from authApi.getUserInfo()', res)
        
        // 检查响应格式，避免因为格式问题导致错误判断
        if (res && res.data) {
          const { id, username, email, avatar, roles, is_superuser, is_active } = res.data
          this.userInfo = { id, username, email, avatar, roles, is_superuser, is_active }
          return res.data
        } else if (res && res.code === 401) {
          console.warn('userStore.getUserInfo: 401 Unauthorized, but not auto-logout to prevent loop')
          throw new Error('Unauthorized')
        } else {
          throw new Error('Invalid response format')
        }
      } catch (error) {
        console.error('userStore.getUserInfo: Error fetching user info', error)
        // 不要自动logout，避免循环调用
        throw error
      }
    },
    async logout() {
      try {
        // 立即设置登出状态，防止权限检查和API调用
        this.isLoggingOut = true
        console.log('开始登出流程，设置isLoggingOut=true')
        
        // 短暂延迟，让权限指令和其他组件有时间响应登出状态
        await new Promise(resolve => setTimeout(resolve, 100))
        
        const { resetTags } = useTagsStore()
        const { resetPermission } = usePermissionStore()
        
        // 先清理token和权限数据
        removeToken()
        resetTags()
        resetPermission()
        resetRouter()
        
        // 保存登出状态，因为$reset会重置所有state
        const wasLoggingOut = this.isLoggingOut
        this.$reset()
        
        // 重新设置登出状态，确保在跳转期间保持
        this.isLoggingOut = wasLoggingOut
        
        console.log('登出清理完成，准备跳转登录页')
        toLogin()
        
        // 跳转完成后再重置登出状态
        setTimeout(() => {
          this.isLoggingOut = false
          console.log('登出流程完成，重置isLoggingOut=false')
        }, 200)
        
      } catch (error) {
        console.error('Logout error:', error)
        // 即使出错也要重置登出状态
        this.isLoggingOut = false
        throw error
      }
    },
    setUserInfo(userInfo = {}) {
      this.userInfo = { ...this.userInfo, ...userInfo }
    },
  },
})

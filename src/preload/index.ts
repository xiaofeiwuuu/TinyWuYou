/**
 * Preload 脚本
 * 暴露安全的 IPC 通信接口到渲染进程
 */

import { contextBridge, ipcRenderer } from 'electron'
import type { ElectronAPI } from '../shared/types'

// 创建类型安全的 Electron API
const electronAPI: ElectronAPI = {
  ipcRenderer: {
    // 调用主进程方法
    invoke<K extends keyof import('../shared/types').IpcEvents>(
      channel: K,
      ...args: Parameters<import('../shared/types').IpcEvents[K]>
    ): ReturnType<import('../shared/types').IpcEvents[K]> {
      return ipcRenderer.invoke(channel, ...args) as any
    },

    // 监听主进程事件
    on(channel: string, listener: (...args: any[]) => void) {
      const subscription = (_event: any, ...args: any[]) => listener(...args)
      ipcRenderer.on(channel, subscription)

      // 返回取消订阅函数
      return () => {
        ipcRenderer.removeListener(channel, subscription)
      }
    },

    // 发送消息到主进程
    send(channel: string, ...args: any[]) {
      ipcRenderer.send(channel, ...args)
    },
  },
  process: {
    versions: {
      electron: process.versions.electron || '',
      chrome: process.versions.chrome || '',
      node: process.versions.node || '',
      v8: process.versions.v8,
    },
  },
}

// 使用 contextBridge 安全地暴露 API 到渲染进程
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    console.log('[Preload] Electron API exposed successfully')
  } catch (error) {
    console.error('[Preload] Failed to expose Electron API:', error)
  }
} else {
  // @ts-ignore
  window.electron = electronAPI
}

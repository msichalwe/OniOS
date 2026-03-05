import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {
  // Screen capture
  captureScreen: (): Promise<string | null> =>
    ipcRenderer.invoke('capture-screen'),

  // Persistent store
  store: {
    get: (key: string): Promise<unknown> => ipcRenderer.invoke('store-get', key),
    set: (key: string, value: unknown): Promise<void> => ipcRenderer.invoke('store-set', key, value),
    delete: (key: string): Promise<void> => ipcRenderer.invoke('store-delete', key)
  },

  // SQLite Database (Memory Graph)
  db: {
    getBubbles: (): Promise<any[]> => ipcRenderer.invoke('db-get-bubbles'),
    insertBubble: (bubble: any): Promise<void> => ipcRenderer.invoke('db-insert-bubble', bubble),
    updateBubbleAccess: (id: string, accessCount: number, lastAccessed: number): Promise<void> => 
      ipcRenderer.invoke('db-update-bubble-access', id, accessCount, lastAccessed)
  },

  // Window controls
  window: {
    minimize: (): Promise<void> => ipcRenderer.invoke('window-minimize'),
    hide: (): Promise<void> => ipcRenderer.invoke('window-hide'),
    drag: (x: number, y: number): Promise<void> => ipcRenderer.invoke('window-drag', x, y),
    setAlwaysOnTop: (value: boolean): Promise<void> => ipcRenderer.invoke('set-always-on-top', value),
    resize: (width: number, height: number): Promise<void> => ipcRenderer.invoke('window-resize', width, height)
  },

  // System context
  system: {
    getInfo: (): Promise<SystemInfo> => ipcRenderer.invoke('get-system-info'),
    getActiveWindow: (): Promise<{ appName: string; windowTitle: string } | null> =>
      ipcRenderer.invoke('get-active-window'),
    getRunningApps: (): Promise<string[]> => ipcRenderer.invoke('get-running-apps')
  }
}

export interface SystemInfo {
  platform: string
  os: string
  osRelease: string
  hostname: string
  username: string
  homedir: string
  arch: string
  cpuModel: string
  cpuCores: number
  totalMemGb: string
  freeMemGb: string
  screenWidth: number
  screenHeight: number
  scaleFactor: number
  timezone: string
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore
  window.electron = electronAPI
  // @ts-ignore
  window.api = api
}

import { ElectronAPI } from '@electron-toolkit/preload'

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

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      captureScreen: () => Promise<string | null>
      store: {
        get: (key: string) => Promise<unknown>
        set: (key: string, value: unknown) => Promise<void>
        delete: (key: string) => Promise<void>
      }
      db: {
        getBubbles: () => Promise<any[]>
        insertBubble: (bubble: any) => Promise<void>
        updateBubbleAccess: (id: string, accessCount: number, lastAccessed: number) => Promise<void>
        deleteBubble: (id: string) => Promise<void>
      }
      window: {
        minimize: () => Promise<void>
        hide: () => Promise<void>
        drag: (x: number, y: number) => Promise<void>
        setAlwaysOnTop: (value: boolean) => Promise<void>
        resize: (width: number, height: number) => Promise<void>
      }
      system: {
        getInfo: () => Promise<SystemInfo>
        getActiveWindow: () => Promise<{ appName: string; windowTitle: string } | null>
        getRunningApps: () => Promise<string[]>
      }
      tray: {
        sync: (feature: string, enabled: boolean) => Promise<void>
        onToggle: (callback: (feature: string, enabled: boolean) => void) => () => void
      }
      agent: {
        runCommand: (command: string, cwd?: string, timeout?: number) => Promise<string>
        readFile: (path: string) => Promise<string>
        writeFile: (path: string, content: string) => Promise<void>
        listDirectory: (path: string) => Promise<string>
        openApp: (target: string) => Promise<void>
        searchWeb: (query: string) => Promise<string>
      }
    }
  }
}

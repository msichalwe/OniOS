import {
  app,
  shell,
  BrowserWindow,
  ipcMain,
  desktopCapturer,
  screen,
  Tray,
  Menu,
  nativeImage,
} from "electron";
import { join } from "path";
import { execSync } from "child_process";
import * as os from "os";
import { electronApp, optimizer, is } from "@electron-toolkit/utils";
import Store from "electron-store";

const store = new Store();

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;

function createWindow(): void {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width: 380,
    height: 520,
    x: width - 400,
    y: height - 560,
    show: false,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    vibrancy: "under-window",
    visualEffectState: "active",
    titleBarStyle: "hidden",
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.on("ready-to-show", () => {
    mainWindow?.show();
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: "deny" };
  });

  if (is.dev && process.env["ELECTRON_RENDERER_URL"]) {
    mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }
}

function createTray(): void {
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip("Oni AI");

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Show Oni",
      click: () => {
        mainWindow?.show();
        mainWindow?.focus();
      },
    },
    { type: "separator" },
    {
      label: "Quit",
      click: () => app.quit(),
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on("click", () => {
    if (mainWindow?.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow?.show();
      mainWindow?.focus();
    }
  });
}

// IPC: Screen capture
ipcMain.handle("capture-screen", async () => {
  try {
    const sources = await desktopCapturer.getSources({
      types: ["screen"],
      thumbnailSize: { width: 1280, height: 720 },
    });
    if (sources.length > 0) {
      return sources[0].thumbnail.toDataURL();
    }
    return null;
  } catch (e) {
    console.error("Screen capture failed:", e);
    return null;
  }
});

// IPC: Store
import * as keytar from "keytar";
const SERVICE_NAME = "OniAI";

ipcMain.handle("store-get", async (_event, key: string) => {
  if (key === "oni_api_key") {
    return await keytar.getPassword(SERVICE_NAME, "api_key");
  }
  return store.get(key);
});

ipcMain.handle("store-set", async (_event, key: string, value: unknown) => {
  if (key === "oni_api_key" && typeof value === "string") {
    await keytar.setPassword(SERVICE_NAME, "api_key", value);
  } else {
    store.set(key, value);
  }
});

ipcMain.handle("store-delete", async (_event, key: string) => {
  if (key === "oni_api_key") {
    await keytar.deletePassword(SERVICE_NAME, "api_key");
  } else {
    store.delete(key);
  }
});

// IPC: SQLite Database (Memory Graph)
import Database from 'better-sqlite3';

const dbPath = join(app.getPath('userData'), 'oni_memory.db');
const db = new Database(dbPath);

// Initialize DB schema
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS bubbles (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    entities TEXT NOT NULL, -- JSON string array
    links TEXT NOT NULL,    -- JSON string array
    timestamp INTEGER NOT NULL,
    importance REAL NOT NULL,
    accessCount INTEGER NOT NULL,
    lastAccessed INTEGER NOT NULL,
    tags TEXT NOT NULL,     -- JSON string array
    color TEXT
  );
`);

ipcMain.handle('db-get-bubbles', () => {
  const rows = db.prepare('SELECT * FROM bubbles').all();
  return rows.map(row => ({
    ...row,
    entities: JSON.parse(row.entities),
    links: JSON.parse(row.links),
    tags: JSON.parse(row.tags)
  }));
});

ipcMain.handle('db-insert-bubble', (_event, bubble: any) => {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO bubbles (id, category, title, content, entities, links, timestamp, importance, accessCount, lastAccessed, tags, color)
    VALUES (@id, @category, @title, @content, @entities, @links, @timestamp, @importance, @accessCount, @lastAccessed, @tags, @color)
  `);
  stmt.run({
    ...bubble,
    entities: JSON.stringify(bubble.entities),
    links: JSON.stringify(bubble.links),
    tags: JSON.stringify(bubble.tags)
  });
});

ipcMain.handle('db-update-bubble-access', (_event, id: string, accessCount: number, lastAccessed: number) => {
  const stmt = db.prepare('UPDATE bubbles SET accessCount = ?, lastAccessed = ? WHERE id = ?');
  stmt.run(accessCount, lastAccessed, id);
});

// IPC: Window controls
ipcMain.handle("window-minimize", () => mainWindow?.minimize());
ipcMain.handle("window-hide", () => mainWindow?.hide());
ipcMain.handle("window-drag", (_event, x: number, y: number) => {
  const [winX, winY] = mainWindow?.getPosition() || [0, 0];
  mainWindow?.setPosition(winX + x, winY + y);
});

// IPC: Always on top toggle
ipcMain.handle("set-always-on-top", (_event, value: boolean) => {
  mainWindow?.setAlwaysOnTop(value, "floating");
});

// IPC: Resize window
ipcMain.handle("window-resize", (_event, width: number, height: number) => {
  mainWindow?.setSize(width, height, true);
});

// IPC: System info
ipcMain.handle("get-system-info", () => {
  const display = screen.getPrimaryDisplay();
  return {
    platform: process.platform,
    os: os.type(),
    osRelease: os.release(),
    hostname: os.hostname(),
    username: os.userInfo().username,
    homedir: os.homedir(),
    arch: os.arch(),
    cpuModel: os.cpus()[0]?.model || "Unknown",
    cpuCores: os.cpus().length,
    totalMemGb: (os.totalmem() / 1024 ** 3).toFixed(1),
    freeMemGb: (os.freemem() / 1024 ** 3).toFixed(1),
    screenWidth: display.size.width,
    screenHeight: display.size.height,
    scaleFactor: display.scaleFactor,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
});

// IPC: Active window / frontmost app (macOS)
ipcMain.handle("get-active-window", () => {
  if (process.platform !== "darwin") return null;
  try {
    // Single osascript call — no shell injection possible
    const result = execSync(
      `osascript -e 'tell application "System Events"
        set frontApp to first application process whose frontmost is true
        set appName to name of frontApp
        try
          tell application appName to set winTitle to name of front window
        on error
          set winTitle to ""
        end try
        return appName & "|" & winTitle
      end tell'`,
      { timeout: 2000 },
    )
      .toString()
      .trim();

    const [appName, windowTitle = ""] = result.split("|");
    return { appName: appName || "", windowTitle };
  } catch {
    return null;
  }
});

// IPC: Running applications (macOS — visible apps only)
ipcMain.handle("get-running-apps", () => {
  if (process.platform !== "darwin") return [];
  try {
    const raw = execSync(
      `osascript -e 'tell application "System Events" to get name of every application process where background only is false'`,
      { timeout: 2000 },
    )
      .toString()
      .trim();
    return raw.split(", ").filter(Boolean).slice(0, 20); // cap at 20
  } catch {
    return [];
  }
});

app.whenReady().then(() => {
  electronApp.setAppUserModelId("com.oni.assistant");

  app.on("browser-window-created", (_, window) => {
    optimizer.watchWindowShortcuts(window);
  });

  createWindow();
  createTray();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

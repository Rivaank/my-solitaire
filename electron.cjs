const { app, BrowserWindow } = require('electron')
const path = require('path')

const isDev = !app.isPackaged
const DEV_SERVER_URL = 'http://localhost:5173'

function isAllowedNavigation(url) {
  if (isDev && url.startsWith(DEV_SERVER_URL)) return true
  return url.startsWith('file://')
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    resizable: false,
    title: 'Klondike Solitaire',
    icon: path.join(__dirname, isDev ? 'public/assets/icon.ico' : 'dist/assets/icon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false
    }
  })

  win.setMenuBarVisibility(false)

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event, url) => {
    if (!isAllowedNavigation(url)) event.preventDefault()
  })

  if (isDev) {
    win.loadURL(DEV_SERVER_URL)
  } else {
    win.loadFile(path.join(__dirname, 'dist', 'index.html'))
  }
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

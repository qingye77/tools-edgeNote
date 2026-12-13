const fs = require('node:fs')
const path = require('node:path')
const { ipcRenderer } = require('electron')

const dataDirectory = utools.getPluginLocalDataPath()
const dataFile = path.join(dataDirectory, 'notes.json')

try {
  fs.mkdirSync(dataDirectory, { recursive: true })
} catch (error) {
  console.error('EdgeNote: cannot create local data directory', error)
}

window.edgeNoteStorage = {
  load() {
    try {
      return JSON.parse(fs.readFileSync(dataFile, 'utf8'))
    } catch {
      return null
    }
  },
  save(value) {
    try {
      fs.mkdirSync(dataDirectory, { recursive: true })
      const temporaryFile = `${dataFile}.tmp`
      fs.writeFileSync(temporaryFile, JSON.stringify(value), 'utf8')
      fs.renameSync(temporaryFile, dataFile)
      return true
    } catch (error) {
      console.error('EdgeNote: cannot save local data', error)
      return false
    }
  }
}

window.edgeNoteBridge = {
  control(payload) {
    try {
      utools.sendToParent('edge-note-window-control', payload)
    } catch (error) {
      console.error('EdgeNote: cannot control floating window', error)
    }
  }
}

ipcRenderer.on('edge-note-window-control', (_event, payload) => {
  window.dispatchEvent(new CustomEvent('edge-note-window-control', { detail: payload }))
})

ipcRenderer.on('edge-note-window-state', (_event, payload) => {
  window.dispatchEvent(new CustomEvent('edge-note-window-state', { detail: payload }))
})

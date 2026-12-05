// 페이지에 최소한의 데스크톱 기능만 노출
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('InfoDeskDesktop', {
  quit: () => ipcRenderer.send('infodesk:quit'),                       // 종료 (확인 창은 메인에서)
  popup: (kind) => ipcRenderer.send('infodesk:popup', kind),           // 'settings' | 'events'
  popupClose: () => ipcRenderer.send('infodesk:popup-close'),
  previewZone: (l, r) => ipcRenderer.send('infodesk:preview-zone', l, r), // 설정 중 아이콘 공간 미리보기
  info: () => ipcRenderer.invoke('infodesk:info')
})

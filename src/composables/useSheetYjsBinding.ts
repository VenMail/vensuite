import * as Y from 'yjs'
import { IndexeddbPersistence } from 'y-indexeddb'
import { ref, onUnmounted, type Ref } from 'vue'
import { createYSocketProvider } from '@/lib/yProviderCustom'
import type { VTableSheet } from '@visactor/vtable-sheet'
// WorkSheet is an internal class — use structural type to avoid deep import path errors
type WorkSheet = {
  tableInstance?: { on: (event: string, cb: (...args: any[]) => void) => void }
  sheetKey: string
  getData(): any[][]
  setCellValue(col: number, row: number, value: any): void
}

interface Options {
  vtableInstance: VTableSheet
  routeId: string
  userId: string
  userName: string
  /** When provided, local edits are only synced while this resolves true. */
  canEdit?: Ref<boolean> | (() => boolean)
}

export function useSheetYjsBinding(options: Options) {
  const { vtableInstance, routeId, userId, userName } = options

  const editable = () => {
    const c = options.canEdit
    if (!c) return true
    return typeof c === 'function' ? (c as () => boolean)() : (c as Ref<boolean>).value
  }

  const ydoc = new Y.Doc()
  const ySheets = ydoc.getMap<Y.Map<any>>('sheets')

  const isYjsConnected = ref(false)
  let applyingRemote = false

  const persistence = new IndexeddbPersistence(`sheet_${routeId}`, ydoc)

  const SOCKET_URI = import.meta.env.VITE_SOCKET_BASE_URL || 'wss://w.venmail.io:8443'
  const url = `${SOCKET_URI}?sheetId=${routeId}&userId=${userId}&userName=${encodeURIComponent(userName)}&channel=crdt`
  const provider = createYSocketProvider({ url, doc: ydoc })

  function cellKey(row: number, col: number) {
    return `${row}:${col}`
  }

  function getOrCreateYSheet(sheetKey: string): Y.Map<any> {
    if (!ySheets.has(sheetKey)) {
      ySheets.set(sheetKey, new Y.Map())
    }
    return ySheets.get(sheetKey)!
  }

  // Yjs → VTable: apply remote (non-local) updates.
  // Only keys changed by this transaction are written — rewriting every cell
  // on every update fought the local cell editor and misdrew values on
  // receiving clients. Deletions arrive as changed keys with no value.
  ydoc.on('update', (_update: Uint8Array, origin: unknown, _doc: Y.Doc, tr: Y.Transaction) => {
    if (origin === 'local' || applyingRemote) return
    const changed = (tr as any)?.changed as Map<any, Set<string>> | undefined
    if (!changed || changed.size === 0) return
    const worksheets = getWorksheetMap()
    if (!worksheets) return
    applyingRemote = true
    try {
      changed.forEach((keys, type) => {
        // Resolve which sheet this Y.Map belongs to (few sheets — linear scan)
        let sheetKey: string | undefined
        let ySheet: Y.Map<any> | undefined
        ySheets.forEach((map, key) => {
          if (map === type) {
            sheetKey = key
            ySheet = map
          }
        })
        if (!sheetKey || !ySheet) return
        const ws = worksheets.get(sheetKey)
        if (!ws) return
        keys.forEach((key) => {
          const [r, c] = key.split(':').map(Number)
          if (Number.isNaN(r) || Number.isNaN(c)) return
          // Never write into the cell the local user is currently editing:
          // doing so fights the cell editor and misdraws the grid around it.
          // The local commit of that edit syncs back through Yjs as usual.
          const editing = (ws as any).editingCell as { row: number; col: number } | undefined
          if (editing && editing.row === r && editing.col === c) return
          ws.setCellValue(c, r, ySheet!.get(key) ?? '')
        })
      })
    } finally {
      applyingRemote = false
    }
  })

  // VTable → Yjs: cell value change
  function onCellValueChange(event: { col: number; row: number; rawValue: unknown; changedValue?: unknown }, sheetKey: string) {
    if (applyingRemote || !editable()) return
    // VTable's event carries the OLD value in rawValue/currentValue; the
    // cell's new value is in changedValue. Syncing rawValue propagated the
    // previous contents, so edits to non-empty cells never reached peers.
    const newValue = event.changedValue !== undefined ? event.changedValue : event.rawValue
    const ySheet = getOrCreateYSheet(sheetKey)
    ydoc.transact(() => {
      ySheet.set(cellKey(event.row, event.col), newValue)
    }, 'local')
  }

  // VTable → Yjs: structural change (row/col add/delete) — snapshot full sheet
  function snapshotSheetToYjs(ws: WorkSheet, sheetKey: string) {
    if (applyingRemote || !editable()) return
    const data = ws.getData()
    const ySheet = getOrCreateYSheet(sheetKey)
    ydoc.transact(() => {
      ySheet.clear()
      data.forEach((row: any[], r: number) => {
        row.forEach((val: any, c: number) => {
          if (val !== null && val !== undefined && val !== '') {
            ySheet.set(cellKey(r, c), val)
          }
        })
      })
    }, 'local')
  }

  function attachTableListeners(ws: WorkSheet, sheetKey: string) {
    const ti = ws.tableInstance
    if (!ti) return
    ti.on('change_cell_value', (e: any) => onCellValueChange(e, sheetKey))
    ti.on('add_record', () => snapshotSheetToYjs(ws, sheetKey))
    ti.on('delete_record', () => snapshotSheetToYjs(ws, sheetKey))
    ti.on('add_column', () => snapshotSheetToYjs(ws, sheetKey))
    ti.on('delete_column', () => snapshotSheetToYjs(ws, sheetKey))
  }

  function getWorksheetMap(): Map<string, WorkSheet> | undefined {
    return (vtableInstance as any).workSheetInstances as Map<string, WorkSheet> | undefined
  }

  // Attach listeners to all current sheets
  getWorksheetMap()?.forEach((ws, key) => attachTableListeners(ws, key))

  // Attach listeners to sheets added later
  vtableInstance.on('sheet_added' as any, (e: any) => {
    const ws = getWorksheetMap()?.get(e.sheetKey)
    if (ws) attachTableListeners(ws, e.sheetKey)
  })

  // Called by VTableSheet.vue's @change for non-cell structural events
  function handleVTableChange(event: { type: string; sheetKey?: string }) {
    if (!event.sheetKey || applyingRemote) return
    if (['add_record', 'delete_record', 'add_column', 'delete_column'].includes(event.type)) {
      const ws = getWorksheetMap()?.get(event.sheetKey)
      if (ws) snapshotSheetToYjs(ws, event.sheetKey)
    }
  }

  function destroy() {
    persistence.destroy()
    provider.destroy()
    ydoc.destroy()
  }

  return {
    ydoc,
    isYjsConnected,
    handleVTableChange,
    destroy,
  }
}

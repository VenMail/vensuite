<template>
  <div ref="container" class="vtable-sheet-container" :class="$attrs.class" style="width: 100%; height: 100%;" />
</template>

<script setup lang="ts">
import { ref, onMounted, nextTick, onBeforeUnmount } from 'vue'
import { VTableSheet } from '@visactor/vtable-sheet'
import type { IVTableSheetOptions } from '@visactor/vtable-sheet'
import { patchVTableSheetLocale } from '@/utils/vtableI18n'

defineOptions({
  inheritAttrs: false,
})

type WorkSheet = {
  tableInstance?: { on: (event: string, cb: (...args: any[]) => void) => void }
  sheetKey: string
}

const props = defineProps<{
  initialConfig: IVTableSheetOptions
}>()

const emit = defineEmits<{
  ready: [{ instance: VTableSheet }]
  change: [{ type: string; sheetKey?: string }]
  'chart-action': [key: string]
}>()

const container = ref<HTMLElement>()
let instance: VTableSheet | null = null
let cleanupLocale: (() => void) | null = null
let readyFired = false
let resizeObserver: ResizeObserver | null = null

const CHANGE_EVENTS = ['change_cell_value', 'add_record', 'delete_record', 'add_column', 'delete_column'] as const

function resolveTheme(theme?: IVTableSheetOptions['theme']): IVTableSheetOptions['theme'] {
  // Pass theme through unchanged to avoid interfering with VTable's internal positioning
  return theme
}

function attachSheetListeners(sheet: WorkSheet, sheetKey: string) {
  const ti = sheet.tableInstance
  if (!ti) return
  for (const evType of CHANGE_EVENTS) {
    ti.on(evType, () => emit('change', { type: evType, sheetKey }))
  }
  // Forward end-of-drag resize events so the editor can autosave and
  // broadcast the new dimensions (saveToConfig serializes them). Using the
  // *_end variants avoids a storm of change events during the drag itself.
  ti.on('resize_column_end', () => emit('change', { type: 'resize_column', sheetKey }))
  ti.on('resize_row_end', () => emit('change', { type: 'resize_row', sheetKey }))
  ti.on('dropdown_menu_click', (args: any) => {
    if (typeof args?.menuKey === 'string' && args.menuKey.startsWith('chart_')) {
      emit('chart-action', args.menuKey)
    }
  })
}

function onReady() {
  // Guard: spreadsheet_ready may never fire — called from nextTick fallback too
  if (readyFired) return
  readyFired = true
  if (!instance) return

  // Attach change listeners to all loaded sheets
  const inst = instance as any
  for (const sheet of inst.workSheetInstances?.values?.() ?? []) {
    attachSheetListeners(sheet as WorkSheet, (sheet as WorkSheet).sheetKey)
  }
  inst.on?.('sheet_added', (e: any) => {
    const sheet = inst.workSheetInstances?.get(e.sheetKey)
    if (sheet) attachSheetListeners(sheet, e.sheetKey)
  })

  // Patch all Chinese strings now that DOM is fully built
  if (container.value) {
    cleanupLocale = patchVTableSheetLocale(container.value)
  }

  emit('ready', { instance })
}

// The table sizes itself from the container once at construction. If the
// container settles at a different size afterwards (layout, window resize,
// browser zoom), the canvas geometry goes stale and cell editors/selections
// draw offset until some unrelated change forces a redraw. Recalculate on
// container/window resize — but never while a cell editor is active, which
// would shift the editor mid-typing.
function recalculateAllSheets() {
  const inst = instance as any
  if (!inst) return
  for (const sheet of inst.workSheetInstances?.values?.() ?? []) {
    try {
      if ((sheet as any).editingCell) continue
      const ti: any = sheet.tableInstance
      ti?._updateSize?.()
      ti?.scenegraph?.updateComponent?.()
    } catch { /* internal layout APIs vary by library version */ }
  }
}

let resizeRaf = 0
function scheduleRecalculate() {
  cancelAnimationFrame(resizeRaf)
  resizeRaf = requestAnimationFrame(() => recalculateAllSheets())
}

// Shift+Arrow selection extension: the library computes targets from the
// anchor cellPos, which never moves during extension, so repeated presses
// keep re-extending to the same one-step range. Handle it from the current
// range end instead (capture phase, before the library's own handler).
function onContainerKeydownCapture(event: KeyboardEvent) {
  if (!event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return
  const deltas: Record<string, [number, number]> = {
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
  }
  const d = deltas[event.key]
  if (!d || !instance) return
  const inst = instance as any
  const sheet = inst.getActiveSheet?.() ?? inst.workSheetInstances?.values?.().next?.().value
  if (!sheet) return
  const t: any = sheet.tableInstance
  // Only defer to the cell editor when one is actually open (editingCell on
  // the sheet stays set after mere selection and must not block extension).
  if (!t || t.editorManager?.editingEditor) return
  const range = t.getSelectedCellRanges?.()?.[0]
  if (!range) return
  const end = range.end ?? range.start
  if (!end) return
  event.preventDefault()
  event.stopPropagation()
  const col = Math.min(t.colCount - 1, Math.max(0, end.col + d[1]))
  const row = Math.min(t.rowCount - 1, Math.max(0, end.row + d[0]))
  t.selectCell(col, row, true)
}

onMounted(async () => {
  if (!container.value) return

  // Force auto row heights: with the persisted numeric defaultRowHeight (25),
  // VTable draws rows at their measured height (~34px) but computes editor /
  // selection rects from 25px-pitch sums — editors render a full row above
  // the selected cell. 'auto' makes rect math use the same measured heights
  // the scenegraph draws with. (Library types only allow number; runtime
  // accepts 'auto'.)
  instance = new VTableSheet(container.value, {
    ...props.initialConfig,
    defaultRowHeight: 'auto' as unknown as number,
  })

  // Subscribe in case the library starts emitting this event in future versions
  instance.on('spreadsheet_ready' as any, onReady)

  resizeObserver = new ResizeObserver(scheduleRecalculate)
  resizeObserver.observe(container.value)
  window.addEventListener('resize', scheduleRecalculate)
  container.value.addEventListener('keydown', onContainerKeydownCapture, true)

  // Fallback: constructor is synchronous — DOM is ready after nextTick
  await nextTick()

  onReady()
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  window.removeEventListener('resize', scheduleRecalculate)
  container.value?.removeEventListener('keydown', onContainerKeydownCapture, true)
  cancelAnimationFrame(resizeRaf)
  cleanupLocale?.()
  cleanupLocale = null
  instance?.release()
  instance = null
})

defineExpose({
  saveToConfig(): IVTableSheetOptions {
    return instance!.saveToConfig()
  },
  getInstance(): VTableSheet {
    return instance!
  },
  getActiveSheet() {
    return instance!.getActiveSheet()
  },
})
</script>

<style scoped>
.vtable-sheet-container {
  width: 100%;
  height: 100%;
  background-color: #ffffff;
}

/* Dark mode container background */
:global(.dark) .vtable-sheet-container,
:global(html.dark) .vtable-sheet-container {
  background-color: #111827;
}

/* Ensure VTable canvas renders properly */
.vtable-sheet-container :deep(canvas) {
  display: block;
}

/* Sheet tabs dark mode */
.vtable-sheet-container :deep(.vtable-sheet-tab-item) {
  color: #374151;
}

:global(.dark) .vtable-sheet-container :deep(.vtable-sheet-tab-item),
:global(html.dark) .vtable-sheet-container :deep(.vtable-sheet-tab-item) {
  color: #d1d5db;
  background-color: #1f2937;
}

:global(.dark) .vtable-sheet-container :deep(.vtable-sheet-tab-item.active),
:global(html.dark) .vtable-sheet-container :deep(.vtable-sheet-tab-item.active) {
  color: #f3f4f6;
  background-color: #111827;
}

/* Formula bar dark mode */
.vtable-sheet-container :deep(.vtable-formula-bar) {
  background-color: #f9fafb;
  border-color: #e5e7eb;
}

:global(.dark) .vtable-sheet-container :deep(.vtable-formula-bar),
:global(html.dark) .vtable-sheet-container :deep(.vtable-formula-bar) {
  background-color: #1f2937;
  border-color: #374151;
  color: #f3f4f6;
}

/* Toolbar dark mode */
.vtable-sheet-container :deep(.vtable-toolbar) {
  background-color: #ffffff;
  border-color: #e5e7eb;
}

:global(.dark) .vtable-sheet-container :deep(.vtable-toolbar),
:global(html.dark) .vtable-sheet-container :deep(.vtable-toolbar) {
  background-color: #1f2937;
  border-color: #374151;
}

:global(.dark) .vtable-sheet-container :deep(.vtable-toolbar button),
:global(html.dark) .vtable-sheet-container :deep(.vtable-toolbar button) {
  color: #d1d5db;
}

:global(.dark) .vtable-sheet-container :deep(.vtable-toolbar button:hover),
:global(html.dark) .vtable-sheet-container :deep(.vtable-toolbar button:hover) {
  background-color: #374151;
}

/* Grid lines - ensure visibility */
.vtable-sheet-container :deep(.vtable-grid-line) {
  border-color: #e5e7eb;
}

:global(.dark) .vtable-sheet-container :deep(.vtable-grid-line),
:global(html.dark) .vtable-sheet-container :deep(.vtable-grid-line) {
  border-color: #374151;
}

/* Cell text in dark mode */
:global(.dark) .vtable-sheet-container :deep(.vtable-cell),
:global(html.dark) .vtable-sheet-container :deep(.vtable-cell) {
  color: #e5e7eb;
}

/* Header cells */
.vtable-sheet-container :deep(.vtable-header-cell) {
  background-color: #f9fafb;
  color: #374151;
}

:global(.dark) .vtable-sheet-container :deep(.vtable-header-cell),
:global(html.dark) .vtable-sheet-container :deep(.vtable-header-cell) {
  background-color: #1f2937;
  color: #e5e7eb;
}

/* VTable Context Menu Dark Mode Overrides */
/* These are NOT scoped because menus are injected into document.body */
</style>

<style>
/* Light mode (default) - ensure good contrast */
.vtable-context-menu-container {
  background: #ffffff !important;
  border: 1px solid #e5e7eb !important;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05) !important;
  border-radius: 0.5rem !important;
}

.vtable-context-menu-container .vtable-context-menu-item,
.vtable-context-menu-container .vtable-context-menu-item span,
.vtable-context-menu-container .vtable-context-menu-item div {
  color: #111827 !important;
}

.vtable-context-menu-container .vtable-context-menu-item:hover {
  background: #f3f4f6 !important;
}

.vtable-context-menu-container input,
.vtable-context-menu-container select {
  background: #ffffff !important;
  color: #111827 !important;
  border: 1px solid #d1d5db !important;
}

/* Dark mode - high contrast text */
.dark .vtable-context-menu-container,
html.dark .vtable-context-menu-container,
body.dark .vtable-context-menu-container {
  background: #1f2937 !important;
  border-color: #374151 !important;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.5) !important;
}

.dark .vtable-context-menu-container .vtable-context-menu-item,
html.dark .vtable-context-menu-container .vtable-context-menu-item,
body.dark .vtable-context-menu-container .vtable-context-menu-item,
.dark .vtable-context-menu-container .vtable-context-menu-item span,
.dark .vtable-context-menu-container .vtable-context-menu-item div {
  color: #f3f4f6 !important;
}

.dark .vtable-context-menu-container .vtable-context-menu-item:hover,
html.dark .vtable-context-menu-container .vtable-context-menu-item:hover,
body.dark .vtable-context-menu-container .vtable-context-menu-item:hover {
  background: #374151 !important;
}

.dark .vtable-context-menu-container input,
.dark .vtable-context-menu-container select,
html.dark .vtable-context-menu-container input,
html.dark .vtable-context-menu-container select {
  background: #111827 !important;
  color: #f3f4f6 !important;
  border-color: #4b5563 !important;
}

/* Menu separators */
.vtable-context-menu-container .vtable-context-menu-line {
  border-top-color: #e5e7eb !important;
}

.dark .vtable-context-menu-container .vtable-context-menu-line,
html.dark .vtable-context-menu-container .vtable-context-menu-line {
  border-top-color: #4b5563 !important;
}

/* Sub-menu arrows */
.vtable-context-menu-container .vtable-context-menu-item-arrow {
  border-left-color: #6b7280 !important;
}

.dark .vtable-context-menu-container .vtable-context-menu-item-arrow,
html.dark .vtable-context-menu-container .vtable-context-menu-item-arrow {
  border-left-color: #9ca3af !important;
}

/* Cell editor input - ensure text is visible on white background */
.vtable-sheet-container input[type="text"],
.vtable-sheet-container input[type="number"] {
  color: #111827 !important;
}

.dark .vtable-sheet-container input[type="text"],
html.dark .vtable-sheet-container input[type="text"],
.dark .vtable-sheet-container input[type="number"],
html.dark .vtable-sheet-container input[type="number"] {
  color: #111827 !important;
}
</style>

<template>
  <div class="avnac-host">
    <!-- Slide strip (left) -->
    <div class="avnac-slide-strip">
      <div class="avnac-slide-strip__list">
        <SlideThumbnail
          v-for="(doc, i) in slides"
          :key="i"
          :doc="doc"
          :index="i"
          :active="i === currentIndex"
          :disabled="!ready || pendingLoads > 0"
          :persist-id="persistId"
          :can-delete="!props.readOnly && slides.length > 1"
          :is-last="i === slides.length - 1"
          @click="switchSlide(i)"
          @duplicate="duplicateSlideAt(i)"
          @delete="deleteSlideAt(i)"
          @move-up="moveSlide(i, i - 1)"
          @move-down="moveSlide(i, i + 1)"
        />
      </div>
      <div class="avnac-slide-strip__actions">
        <button class="avnac-slide-action-btn" :title="$t('Avnac.add_slide')" :disabled="props.readOnly || !ready || pendingLoads > 0" @click="addSlide">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </button>
        <button
          class="avnac-slide-action-btn"
          :title="$t('Avnac.delete_slide')"
          :disabled="props.readOnly || !ready || pendingLoads > 0 || slides.length <= 1"
          @click="deleteSlide"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>
          </svg>
        </button>
      </div>
    </div>

    <!-- Canvas editor + notes panel (stacked vertically) -->
    <div class="avnac-host__editor-col">
    <div class="avnac-host__editor">
      <CanvasEditor
        ref="editorRef"
        :initial-document="initialDoc"
        :persist-id="persistId"
        @change="onDocumentChange"
        @ready="onEditorReady"
      >
        <!-- #toolbar — floating selection toolbar -->
        <template #toolbar>
          <CanvasElementToolbar
            v-if="!props.readOnly"
            @paint-change="onPaintChange"
            @text-format-change="onTextFormatChange"
            @shape-paint-change="onShapePaintChange"
            @corner-radius-change="onCornerRadiusChange"
            @image-corner-radius-change="onImageCornerRadiusChange"
            @image-mask-change="onImageMaskChange"
            @crop-image="onCropImage"
            @line-path-type-change="onLinePathTypeChange"
            @line-arrow-head-change="onLineArrowHeadChange"
            @line-style-change="onLineStyleChange"
            @stroke-width-change="onStrokeWidthChange"
            @stroke-paint-change="onStrokePaintChange"
            @blur-change="onBlurChange"
            @opacity-change="onOpacityChange"
            @shadow-change="onShadowChange"
            @shadow-toggle="onShadowToggle"
            @open-animation-panel="activePanel = 'animations'"
            @edit-chart-data="onEditChartData"
            @delete="onDeleteSelected"
          />
        </template>

        <!-- #sidebar — nav rail + conditional panels -->
        <template #sidebar>
          <div class="avnac-sidebar-stack">
            <EditorLayersPanel
              :open="activePanel === 'layers'"
              :rows="layerRows"
              @close="activePanel = null"
              @select-layer="onSelectLayer"
              @toggle-visible="onToggleVisible"
              @bring-forward="onBringForward"
              @send-backward="onSendBackward"
              @reorder="onReorderLayers"
              @rename-layer="onRenameLayer"
            />
            <EditorImagesPanel
              :open="activePanel === 'images'"
              :on-add-image-from-url="onAddImageFromUrl"
              :on-add-image-from-file="onAddImageFromFile"
              @close="activePanel = null"
            />
            <EditorUploadsPanel
              :open="activePanel === 'uploads'"
              :on-add-image-from-file="onAddImageFromFile"
              @close="activePanel = null"
            />
            <EditorAppsPanel
              :open="activePanel === 'apps'"
              @close="activePanel = null"
              @template-insert="onTemplateInsert"
            />
            <EditorAiPanel
              v-if="activePanel === 'ai'"
              :open="activePanel === 'ai'"
              :api-url="slideAiApiUrl"
              @close="activePanel = null"
              @generate="onAiGenerate"
            />
            <EditorAnimationPanel
              v-if="activePanel === 'animations'"
              :canvas="getCanvas()"
              @close="activePanel = null"
            />
            <div v-if="activePanel === 'charts'" class="avnac-side-panel">
              <ChartDataPanel @insert="onInsertChart" @done="activePanel = null" />
            </div>
            <div v-if="activePanel === 'infographics'" class="avnac-side-panel">
              <InfographicPanel @insert="onInsertInfographic" />
            </div>
            <div v-if="activePanel === 'diagrams'" class="avnac-side-panel">
              <DiagramPanel @insert="onInsertDiagram" />
            </div>
            <EditorFloatingSidebar
              :active-panel="activePanel"
              :disabled="props.readOnly"
              @select-panel="togglePanel"
              @insert-text="onAddText"
              @insert-image="onAddImage"
              @insert-shape="onShapePick"
              @insert-line="onLinePick"
              @start-pen="editorRef?.shapeTools.startPenDrawMode()"
            />
          </div>
        </template>

        <!-- #bottom-bar — shape tools + zoom + bg + export/import -->
        <template #bottom-bar>
          <div class="avnac-bottom-bar-content">
            <PaintPopoverControl :value="canvasStore.bgValue" :title="$t('Avnac.background')" @change="onBgChange" />
            <CanvasZoomSlider
              :value="canvasStore.zoomPercent ?? 100"
              :on-fit-request="() => editorRef?.fitToViewport()"
              @change="(v: number) => editorRef?.setZoom(v)"
              @fit-request="() => editorRef?.fitToViewport()"
            />
            <button class="avnac-icon-btn" :title="$t('Avnac.present')" @click="presentModeOpen = true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            </button>
            <button class="avnac-icon-btn" :title="$t('Avnac.export_pptx')" @click="onExportPptx">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
            </button>
            <button class="avnac-icon-btn" :title="$t('Avnac.import_pptx')" :disabled="props.readOnly" @click="onImportPptx">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
              </svg>
            </button>
          </div>
        </template>
      </CanvasEditor>
      <div v-if="props.readOnly" class="avnac-readonly-shield" aria-hidden="true" />

      <!-- Chart data dialog — teleported to body, visible when chartsStore.editingChartId set -->
    <ImageCropModal
      :open="cropModalOpen"
      :image-src="cropImageSrc"
      :initial-crop="cropInitial"
      @cancel="cropModalOpen = false"
      @apply="onApplyImageCrop"
    />

    <!-- Presentation mode — full screen, teleported to body -->
    <PresentMode
      v-model="presentModeOpen"
      :slides="slides"
      :start-index="currentIndex"
    />

    <div v-if="!ready || pendingLoads || documentLoadError" class="avnac-host__loading" role="status">
        <div v-if="!documentLoadError" class="avnac-host__spinner" />
        <span v-if="documentLoadError">{{ $t('Avnac.load_error') }}</span>
        <span v-else>{{ $t(ready ? 'Avnac.loading_slide' : 'Avnac.loading_editor') }}</span>
        <button v-if="documentLoadError && !pendingLoads" type="button" class="avnac-retry" @click="retrySlideLoad">{{ $t('Avnac.retry') }}</button>
      </div>
    </div>

    <SpeakerNotesPanel
      :model-value="currentNotes"
      :open="props.showNotes"
      :read-only="props.readOnly"
      @update:model-value="onSpeakerNotesInput"
      @close="onSpeakerNotesClose"
    />
    </div>
  </div>
</template>

<script lang="ts" setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, provide } from 'vue'
import { t } from '@/i18n'
import SlideThumbnail from '@/components/slides/SlideThumbnail.vue'
import SpeakerNotesPanel from '@/components/slides/SpeakerNotesPanel.vue'
import CanvasEditor from '@avnac/components/canvas/CanvasEditor.vue'
import CanvasElementToolbar from '@avnac/components/toolbar/CanvasElementToolbar.vue'
import EditorFloatingSidebar from '@avnac/components/panels/EditorFloatingSidebar.vue'
import EditorLayersPanel from '@avnac/components/panels/EditorLayersPanel.vue'
import EditorImagesPanel from '@avnac/components/panels/EditorImagesPanel.vue'
import EditorUploadsPanel from '@avnac/components/panels/EditorUploadsPanel.vue'
import EditorAppsPanel from '@avnac/components/panels/EditorAppsPanel.vue'
import EditorAiPanel from '@avnac/components/panels/EditorAiPanel.vue'
import EditorAnimationPanel from '@avnac/components/panels/EditorAnimationPanel.vue'
import ChartDataPanel from '@avnac/components/charts/ChartDataPanel.vue'
import ImageCropModal from '@avnac/components/modals/ImageCropModal.vue'
import PresentMode from '@avnac/components/present/PresentMode.vue'
import InfographicPanel from '@avnac/components/infographics/InfographicPanel.vue'
import DiagramPanel from '@avnac/components/diagrams/DiagramPanel.vue'
import CanvasZoomSlider from '@avnac/components/toolbar/CanvasZoomSlider.vue'
import PaintPopoverControl from '@avnac/components/shared/PaintPopoverControl.vue'

import type { EditorLayerRow } from '@avnac/components/panels/EditorLayersPanel.vue'
import type { EditorSidebarPanelId } from '@avnac/lib/editor-sidebar-panel-layout'
import { cloneAvnacPlain, type AvnacDocumentV1 } from '@avnac/lib/avnac-document'
import type { BgValue } from '@avnac/lib/bg-value'
import type { FabricShadowUi } from '@avnac/lib/avnac-fabric-shadow'
import type { TextFormatToolbarValues } from '@avnac/stores/canvas'
import type { AvnacChartData } from '@avnac/lib/avnac-chart-data'
import type { AvnacInfographicData, InfographicTemplate } from '@avnac/lib/avnac-infographic'
import type { AvnacDiagramData } from '@avnac/lib/avnac-diagram'
import { ulidGroupId } from '@avnac/lib/avnac-logical-group'
import { useCanvasStore } from '@avnac/stores/canvas'
import { useChartsStore } from '@avnac/stores/charts'
import { exportDocumentsToPptx } from '@avnac/pptx/export'
import { importPptxFromInput } from '@avnac/pptx/import'
import { loadCanvasGoogleFontsAndRelayout } from '@avnac/lib/avnac-canvas-google-fonts'
import { applyTextFormatChange } from '@avnac/lib/apply-text-format'
import { applyFabricImageMask, type ImageMaskKind } from '@avnac/lib/fabric-image-mask'
import { applyFabricImageSourceCrop, getFabricImageSourceCrop } from '@avnac/lib/avnac-fabric-image-crop'
import { layoutArrowGroup, arrowDisplayColor } from '@avnac/lib/avnac-stroke-arrow'
import { getAvnacShapeMeta, setAvnacShapeMeta, type ArrowLineStyle, type ArrowPathType } from '@avnac/lib/avnac-shape-meta'
import { getAvnacStroke } from '@avnac/lib/avnac-fill-paint'

// AVNAC also works independently: its optional injected callback falls back to English.
provide('avnac.translate', (key: string, fallback: string, params?: Record<string, string | number>) => {
  const messageKey = key.includes('.') ? key : `Avnac.${key}`
  const translated = t(messageKey, params)
  return translated === messageKey ? fallback : translated
})

interface Props {
  initialSlides?: AvnacDocumentV1[]
  persistId?: string
  notes?: string[]
  showNotes?: boolean
  readOnly?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  initialSlides: () => [],
  persistId: 'preview',
  notes: () => [],
  showNotes: false,
  readOnly: false,
})

const emit = defineEmits<{
  (e: 'change', slides: AvnacDocumentV1[]): void
  (e: 'ready'): void
  (e: 'generated-title', title: string): void
  (e: 'notes-change', index: number, text: string): void
  (e: 'history-restore', slides: AvnacDocumentV1[], index: number, notes: string[]): void
  (e: 'slide-change', index: number, doc: AvnacDocumentV1): void
  (e: 'slide-index-change', index: number): void
  (e: 'slides-mutate', op: { type: 'delete' | 'duplicate' | 'move' | 'add'; from?: number; to?: number; index?: number }): void
}>()

const editorRef = ref<InstanceType<typeof CanvasEditor> | null>(null)
const ready = ref(false)
const pendingLoads = ref(0)
let documentLoadQueue: Promise<void> = Promise.resolve()
let documentLoadError: unknown = null

// Fabric loads images asynchronously. Never let overlapping loads or a save
// capture a half-populated canvas as the current slide.
function queueDocumentLoad(doc: AvnacDocumentV1): Promise<void> {
  const snapshot = cloneAvnacPlain(doc)
  pendingLoads.value++
  const task = documentLoadQueue.then(async () => {
    if (!editorRef.value) throw new Error('Slide editor is unavailable')
    await editorRef.value.setDocument(snapshot)
    documentLoadError = null
    editorRef.value.fitToViewport()
  }).catch((error) => {
    documentLoadError = error
    console.error('Failed to load slide', error)
  }).finally(() => { pendingLoads.value-- })
  documentLoadQueue = task
  return task
}
const chartsStore = useChartsStore()
const slides = ref<AvnacDocumentV1[]>([])
const currentIndex = ref(0)
const initialDoc = ref<AvnacDocumentV1 | undefined>(undefined)
const activePanel = ref<EditorSidebarPanelId | null>(null)
const canvasStore = useCanvasStore()
const presentModeOpen = ref(false)
const cropModalOpen = ref(false)
const cropImageSrc = ref('')
const cropInitial = ref({ x: 0, y: 0, w: 1, h: 1 })
const apiBaseUrl = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api/v1').replace(/\/$/, '')
const slideAiApiUrl = `${apiBaseUrl}/ai/generate-slides`

const currentNotes = computed(() => props.notes?.[currentIndex.value] ?? '')

function onSpeakerNotesInput(value: string) {
  if (props.readOnly) return
  emit('notes-change', currentIndex.value, value)
}

function onSpeakerNotesClose() {
  if (props.readOnly) return
  emit('notes-change', currentIndex.value, currentNotes.value)
}
let deckMutationEventActive = false

function syncCurrentSlideFromEditor() {
  if (pendingLoads.value || documentLoadError) return
  const current = editorRef.value?.getDocument()
  if (current) slides.value[currentIndex.value] = current
}

function emitSlideIndexChange() {
  emit('slide-index-change', currentIndex.value)
}

function emitSlidesMutate(op: { type: 'delete' | 'duplicate' | 'move' | 'add'; from?: number; to?: number; index?: number }) {
  deckMutationEventActive = true
  try {
    emit('slides-mutate', op)
  } finally {
    deckMutationEventActive = false
  }
}

function normalizeChartRenderResult(result: string | { url: string; pngW?: number; pngH?: number }, fallbackW: number, fallbackH: number) {
  if (typeof result === 'string') {
    return { url: result, pngW: fallbackW, pngH: fallbackH }
  }
  return {
    url: result.url,
    pngW: result.pngW ?? fallbackW,
    pngH: result.pngH ?? fallbackH,
  }
}

const INFOGRAPHIC_SMART_OBJECTS: InfographicTemplate[] = [
  'pyramid',
  'funnel',
  'timeline-h',
  'timeline-v',
  'chevron',
  'cycle',
  'venn',
  'accordion',
  'matrix-2x2',
]

type ArrowHeadType = 'none' | 'triangle' | 'open' | 'circle' | 'diamond'

function avnacStrokeLineHeadType(meta: { kind?: string; arrowHead?: number; arrowHeadType?: string }): ArrowHeadType {
  if (['none', 'triangle', 'open', 'circle', 'diamond'].includes(meta.arrowHeadType ?? '')) {
    return meta.arrowHeadType as ArrowHeadType
  }
  if (meta.kind === 'arrow' || (meta.arrowHead ?? 0) > 0) return 'triangle'
  return 'none'
}

function isArrowHeadVisible(type: ArrowHeadType | undefined, head = 0): boolean {
  return (type ?? (head > 0 ? 'triangle' : 'none')) !== 'none'
}

let changeTimer: ReturnType<typeof setTimeout> | null = null

function scheduleChange() {
  if (props.readOnly) return
  if (changeTimer) clearTimeout(changeTimer)
  changeTimer = setTimeout(() => {
    emit('change', cloneAvnacPlain(slides.value))
  }, 2000)
}

// ─── Deck-level history ──────────────────────────────────────────────────────
interface DeckSnapshot { slides: AvnacDocumentV1[]; index: number; notes: string[] }
const deckUndoStack: DeckSnapshot[] = []
const deckRedoStack: DeckSnapshot[] = []
let lastOpType: 'deck' | 'canvas' = 'canvas'

function pushDeckSnapshot() {
  if (props.readOnly) return
  const current = editorRef.value?.getDocument()
  if (current) slides.value[currentIndex.value] = current
  deckUndoStack.push({ slides: cloneAvnacPlain(slides.value), index: currentIndex.value, notes: [...props.notes] })
  if (deckUndoStack.length > 50) deckUndoStack.shift()
  deckRedoStack.length = 0
  lastOpType = 'deck'
}

function restoreSnapshot(snap: DeckSnapshot) {
  slides.value = snap.slides
  currentIndex.value = snap.index
  emitSlideIndexChange()
  if (editorRef.value) {
    void queueDocumentLoad(slides.value[snap.index])
  }
  emit('history-restore', cloneAvnacPlain(slides.value), snap.index, [...snap.notes])
  scheduleChange()
}

function undo() {
  if (props.readOnly || !ready.value || pendingLoads.value || documentLoadError) return
  if (lastOpType === 'deck' && deckUndoStack.length) {
    const current = editorRef.value?.getDocument()
    if (current) slides.value[currentIndex.value] = current
    deckRedoStack.push({ slides: cloneAvnacPlain(slides.value), index: currentIndex.value, notes: [...props.notes] })
    const snap = deckUndoStack.pop()!
    restoreSnapshot(snap)
    // Keep lastOpType = 'deck' so that redo() (which guards on deckRedoStack.length)
    // can still fire deck redo even when undo stack is now empty.
    lastOpType = 'deck'
  } else {
    editorRef.value?.undo()
  }
}

function redo() {
  if (props.readOnly || !ready.value || pendingLoads.value || documentLoadError) return
  if (deckRedoStack.length) {
    const current = editorRef.value?.getDocument()
    if (current) slides.value[currentIndex.value] = current
    deckUndoStack.push({ slides: cloneAvnacPlain(slides.value), index: currentIndex.value, notes: [...props.notes] })
    const snap = deckRedoStack.pop()!
    restoreSnapshot(snap)
    lastOpType = 'deck'
  } else {
    editorRef.value?.redo()
  }
}

async function ensureFonts() {
  const canvas = editorRef.value?.fabricCanvas
  const fc = (canvas as any)?.value ?? canvas
  if (!fc) return
  const mod = await import('fabric')
  // A blocked font stylesheet must not leave the editor unusable indefinitely.
  // The font task can still finish and relayout the canvas in the background.
  const loading = loadCanvasGoogleFontsAndRelayout(fc, mod as any).catch((error) => {
    console.warn('Could not load slide fonts', error)
  })
  await Promise.race([loading, new Promise<void>((resolve) => setTimeout(resolve, 2000))])
}

async function retrySlideLoad() {
  const slide = slides.value[currentIndex.value]
  if (!slide) return
  await queueDocumentLoad(slide)
  if (!documentLoadError) await ensureFonts()
}

async function onEditorReady() {
  // The deck can arrive while CanvasEditor is still loading its initial document.
  // Apply the latest slide before exposing readiness or allowing an autosave.
  if (editorRef.value) {
    let loaded: AvnacDocumentV1 | undefined
    do {
      loaded = slides.value[currentIndex.value]
      if (loaded) {
        await queueDocumentLoad(loaded)
        if (!documentLoadError) await ensureFonts()
      }
    } while (loaded !== slides.value[currentIndex.value])
    editorRef.value.fitToViewport()
  }
  ready.value = true
  emit('ready')
}

function onDocumentChange(doc: AvnacDocumentV1) {
  if (props.readOnly) return
  slides.value[currentIndex.value] = doc
  lastOpType = 'canvas'
  emit('slide-change', currentIndex.value, doc)
  scheduleChange()
}

let switchingSlide = false
async function switchSlide(index: number) {
  if (!ready.value || switchingSlide || pendingLoads.value || index === currentIndex.value || !slides.value[index]) return
  switchingSlide = true
  try {
    syncCurrentSlideFromEditor()
    currentIndex.value = index
    emitSlideIndexChange()
    const next = slides.value[index]
    if (next && editorRef.value) {
      await queueDocumentLoad(next)
      await ensureFonts()
      editorRef.value.fitToViewport()
    }
  } finally {
    switchingSlide = false
  }
}

function createDefaultSlide(): AvnacDocumentV1 {
  return {
    v: 2,
    artboard: { width: 4000, height: 2250 },
    bg: { type: 'solid', color: '#ffffff' } as any,
    fabric: {
      version: '6.6.1',
      objects: [
        {
          type: 'Textbox',
          originX: 'left',
          originY: 'top',
          left: 200,
          top: 220,
          width: 3600,
          fill: '#18181b',
          fontFamily: 'Inter',
          fontSize: 100,
          fontWeight: 'bold',
          textAlign: 'left',
          text: t('SlidesPlaceholder.title'),
          opacity: 1,
          scaleX: 1,
          scaleY: 1,
          angle: 0,
        } as any,
        {
          type: 'Textbox',
          originX: 'left',
          originY: 'top',
          left: 200,
          top: 500,
          width: 3600,
          fill: '#71717a',
          fontFamily: 'Inter',
          fontSize: 60,
          fontWeight: 'normal',
          textAlign: 'left',
          text: t('SlidesPlaceholder.content'),
          opacity: 1,
          scaleX: 1,
          scaleY: 1,
          angle: 0,
        } as any,
      ],
    },
  }
}

function addSlide() {
  if (props.readOnly || !ready.value || pendingLoads.value || documentLoadError) return
  pushDeckSnapshot()
  slides.value.push(createDefaultSlide())
  const newIndex = slides.value.length - 1
  currentIndex.value = newIndex
  const next = slides.value[newIndex]
  if (next && editorRef.value) {
    void queueDocumentLoad(next)
  }
  emitSlideIndexChange()
  emitSlidesMutate({ type: 'add', index: newIndex })
  scheduleChange()
}

function deleteSlide() {
  deleteSlideAt(currentIndex.value)
}

function deleteSlideAt(i: number) {
  if (props.readOnly || !ready.value || pendingLoads.value || documentLoadError) return
  if (slides.value.length <= 1) return
  pushDeckSnapshot()
  slides.value.splice(i, 1)
  let nextIdx = currentIndex.value
  if (i === currentIndex.value) {
    nextIdx = Math.min(i, slides.value.length - 1)
  } else if (i < currentIndex.value) {
    nextIdx = currentIndex.value - 1
  }
  currentIndex.value = nextIdx
  emitSlideIndexChange()
  const next = slides.value[nextIdx]
  if (next && editorRef.value) {
    void queueDocumentLoad(next)
  }
  emitSlidesMutate({ type: 'delete', index: i })
  scheduleChange()
}

function duplicateSlideAt(i: number) {
  if (props.readOnly || !ready.value || pendingLoads.value || documentLoadError) return
  pushDeckSnapshot()
  const dup: AvnacDocumentV1 = cloneAvnacPlain(slides.value[i])
  const insertAt = i + 1
  slides.value.splice(insertAt, 0, dup)
  if (i >= currentIndex.value) {
    currentIndex.value = insertAt
    if (editorRef.value) {
      void queueDocumentLoad(slides.value[insertAt])
    }
  } else {
    currentIndex.value = currentIndex.value + 1
  }
  emitSlideIndexChange()
  emitSlidesMutate({ type: 'duplicate', from: i, to: insertAt })
  scheduleChange()
}

function moveSlide(from: number, to: number) {
  if (props.readOnly || !ready.value || pendingLoads.value || documentLoadError) return
  if (to < 0 || to >= slides.value.length || from === to) return
  pushDeckSnapshot()
  const [moved] = slides.value.splice(from, 1)
  slides.value.splice(to, 0, moved)
  if (from === currentIndex.value) {
    currentIndex.value = to
  } else if (from < currentIndex.value && to >= currentIndex.value) {
    currentIndex.value = currentIndex.value - 1
  } else if (from > currentIndex.value && to <= currentIndex.value) {
    currentIndex.value = currentIndex.value + 1
  }
  emitSlideIndexChange()
  emitSlidesMutate({ type: 'move', from, to })
  scheduleChange()
}

function selectAll() {
  if (props.readOnly || pendingLoads.value || documentLoadError) return
  const canvas = getCanvas()
  if (!canvas) return
  import('fabric').then((mod: any) => {
    const objects = canvas.getObjects()
    if (!objects.length) return
    const sel = new mod.ActiveSelection(objects, { canvas })
    canvas.setActiveObject(sel)
    canvas.requestRenderAll()
  })
}

// ─── Sidebar / panels ───────────────────────────────────────────────────────
function togglePanel(id: EditorSidebarPanelId) {
  if (props.readOnly) return
  if (id === 'vector-board') {
    activePanel.value = null
    editorRef.value?.shapeTools.startPenDrawMode()
    return
  }
  activePanel.value = activePanel.value === id ? null : id
  if (activePanel.value === 'charts') openSelectedChartInPanel()
}

const layerRows = computed<EditorLayerRow[]>(() => {
  const lp = editorRef.value?.layerPanel
  if (!lp) return []
  return lp.layers.value.map((l: any) => ({
    id: l.id as string,
    stackIndex: l.index as number,
    label: (l.label as string) || 'Layer',
    visible: (l.visible as boolean) ?? true,
    selected: (l.selected as boolean) ?? false,
  }))
})

async function onAddImageFromUrl(opts: { url: string; origin: 'center'; width: number; height: number }) {
  if (props.readOnly) return null
  const image = await (editorRef.value?.shapeTools.addImageFromUrl(opts) ?? Promise.resolve(null))
  return image ? true : null
}

function onAddImageFromFile(file: File) {
  if (props.readOnly) return null
  return editorRef.value?.shapeTools.addImageFromFile(file)
}

function onTemplateInsert(doc: AvnacDocumentV1) {
  if (props.readOnly) return
  if (!editorRef.value) return
  slides.value[currentIndex.value] = cloneAvnacPlain(doc)
  void queueDocumentLoad(slides.value[currentIndex.value])
  scheduleChange()
}

function inferGeneratedDeckTitle(doc: AvnacDocumentV1): string | null {
  const objects = Array.isArray((doc as any)?.fabric?.objects) ? (doc as any).fabric.objects : []
  const title = objects
    .map((obj: any) => (typeof obj?.text === 'string' ? obj.text.replace(/\s+/g, ' ').trim() : ''))
    .find((text: string) => text.length >= 3 && text.toLowerCase() !== 'click to add title')

  return title ? title.slice(0, 90) : null
}

async function onAiGenerate(docs: AvnacDocumentV1[]) {
  if (props.readOnly) return
  const generated = cloneAvnacPlain(docs).filter((doc) =>
    !!doc?.artboard &&
    typeof doc.artboard.width === 'number' &&
    typeof doc.artboard.height === 'number' &&
    !!doc.fabric &&
    typeof doc.fabric === 'object',
  )
  if (!generated.length) return

  pushDeckSnapshot()
  slides.value = generated
  const generatedTitle = inferGeneratedDeckTitle(generated[0])
  if (generatedTitle) emit('generated-title', generatedTitle)
  currentIndex.value = 0
  initialDoc.value = generated[0]
  if (editorRef.value) {
    await queueDocumentLoad(generated[0])
    setTimeout(() => editorRef.value?.fitToViewport(), 60)
  }
  activePanel.value = null
  scheduleChange()
}

// ─── Bottom bar / shape insertion ───────────────────────────────────────────
function onShapePick(kind: string) {
  if (props.readOnly || pendingLoads.value || documentLoadError) return
  if (kind === 'line' || kind === 'arrow') {
    editorRef.value?.shapeTools.startLineDrawMode(kind)
    return
  }
  editorRef.value?.shapeTools.addShapeByKind(kind)
}

function onLinePick(kind: 'line' | 'curved-line' | 'connector') {
  if (props.readOnly || pendingLoads.value || documentLoadError) return
  editorRef.value?.shapeTools.startLineDrawMode(kind as any)
}

function onAddText() {
  if (props.readOnly || pendingLoads.value || documentLoadError) return
  editorRef.value?.shapeTools.addText()
}

function onAddImage() {
  if (props.readOnly || pendingLoads.value || documentLoadError) return
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.onchange = () => {
    const file = input.files?.[0]
    if (!file) return
    editorRef.value?.shapeTools.addImageFromFile(file)
  }
  input.click()
}

function onBgChange(v: BgValue) {
  if (props.readOnly) return
  canvasStore.bgValue = v
  // Apply to fabric canvas live
  const canvas = getCanvas()
  if (!canvas) return
  if (v.type === 'solid') {
    canvas.backgroundColor = v.color
  }
  canvas.requestRenderAll()
}

function scaleObjectForCanvasSize(obj: any, scaleX: number, scaleY: number) {
  if (typeof obj.left === 'number') obj.left *= scaleX
  if (typeof obj.top === 'number') obj.top *= scaleY
  if (typeof obj.width === 'number') obj.width *= scaleX
  if (typeof obj.height === 'number') obj.height *= scaleY
  if (typeof obj.rx === 'number') obj.rx *= scaleX
  if (typeof obj.ry === 'number') obj.ry *= scaleY
  if (typeof obj.radius === 'number') obj.radius *= Math.min(scaleX, scaleY)
  if (typeof obj.fontSize === 'number') obj.fontSize *= Math.min(scaleX, scaleY)
  if (typeof obj.scaleX === 'number') obj.scaleX *= scaleX
  if (typeof obj.scaleY === 'number') obj.scaleY *= scaleY
  if (Array.isArray(obj.points)) {
    obj.points = obj.points.map((point: any) => ({
      ...point,
      x: typeof point.x === 'number' ? point.x * scaleX : point.x,
      y: typeof point.y === 'number' ? point.y * scaleY : point.y,
    }))
  }
}

async function setCanvasSize(size: { width: number; height: number; label?: string }, scaleContent = true) {
  if (props.readOnly || pendingLoads.value || documentLoadError) return
  const current = editorRef.value?.getDocument() ?? slides.value[currentIndex.value]
  if (!current) return
  const prevW = current.artboard.width || size.width
  const prevH = current.artboard.height || size.height
  const next: AvnacDocumentV1 = cloneAvnacPlain(current)
  next.artboard = { width: size.width, height: size.height }

  if (scaleContent) {
    const sx = size.width / prevW
    const sy = size.height / prevH
    const objects = (next.fabric as { objects?: any[] }).objects ?? []
    objects.forEach(obj => scaleObjectForCanvasSize(obj, sx, sy))
  }

  slides.value[currentIndex.value] = next
  if (editorRef.value) {
    await queueDocumentLoad(next)
    setTimeout(() => editorRef.value?.fitToViewport(), 60)
  }
  scheduleChange()
}

async function insertSmartObject(kind: string) {
  if (props.readOnly) return
  if ((INFOGRAPHIC_SMART_OBJECTS as string[]).includes(kind)) {
    const { defaultInfographicData } = await import('@avnac/lib/avnac-infographic')
    onInsertInfographic(defaultInfographicData(kind as InfographicTemplate))
    return
  }

  if (kind === 'flowchart') {
    const { defaultFlowchart } = await import('@avnac/lib/avnac-diagram')
    onInsertDiagram(defaultFlowchart())
    return
  }

  if (kind === 'organogram') {
    const { defaultOrganogram } = await import('@avnac/lib/avnac-diagram')
    onInsertDiagram(defaultOrganogram())
  }
}

// ─── Toolbar event handlers ─────────────────────────────────────────────────
function getCanvas(): any {
  const fc = editorRef.value?.fabricCanvas
  if (!fc) return null
  return (fc as any).value ?? fc ?? null
}

function commitObjectModified(canvas: any, obj: any) {
  obj?.set?.('dirty', true)
  obj?.setCoords?.()
  canvas.fire?.('object:modified', { target: obj })
}

function onPaintChange(v: BgValue) {
  if (props.readOnly) return
  const canvas = getCanvas()
  if (!canvas) return
  const active = canvas.getActiveObject()
  if (!active) return
  Promise.all([import('@avnac/lib/avnac-fill-paint'), import('fabric')]).then(([{ applyBgValueToFill }, mod]) => {
    applyBgValueToFill(mod, active, v)
    canvas.requestRenderAll()
    canvasStore.selectedPaint = v
    commitObjectModified(canvas, active)
    scheduleChange()
  })
}

function onTextFormatChange(partial: Partial<TextFormatToolbarValues>) {
  const canvas = getCanvas()
  if (!canvas) return
  const active = canvas.getActiveObject() as any
  if (!active) return

  if (canvasStore.textToolbarValues) {
    canvasStore.textToolbarValues = { ...canvasStore.textToolbarValues, ...partial }
  }
  import('fabric').then((mod) => {
    void applyTextFormatChange(mod, canvas, active, partial).then(() => scheduleChange())
  })
}

function onShapePaintChange(v: BgValue) {
  onPaintChange(v)
}

function onCornerRadiusChange(v: number) {
  const canvas = getCanvas()
  if (!canvas) return
  const active = canvas.getActiveObject() as any
  if (!active) return
  import('@avnac/lib/fabric-corner-radius').then(({ setSceneCornerRadiusOnRect }) => {
    setSceneCornerRadiusOnRect(active, v)
    canvas.requestRenderAll()
    commitObjectModified(canvas, active)
    scheduleChange()
  })
}

function onImageCornerRadiusChange(v: number) {
  const canvas = getCanvas()
  if (!canvas) return
  const active = canvas.getActiveObject() as any
  if (!active) return
  Promise.all([import('@avnac/lib/fabric-corner-radius'), import('fabric')]).then(([{ setSceneCornerRadiusOnImage }, mod]) => {
    setSceneCornerRadiusOnImage(active, v, mod)
    canvas.requestRenderAll()
    commitObjectModified(canvas, active)
    scheduleChange()
  })
}

function onImageMaskChange(kind: ImageMaskKind) {
  const canvas = getCanvas()
  if (!canvas || !kind) return
  const active = canvas.getActiveObject() as any
  if (!active) return
  import('fabric').then((mod) => {
    if (!(active instanceof mod.FabricImage)) return
    applyFabricImageMask(active, mod, kind)
    canvas.requestRenderAll()
    commitObjectModified(canvas, active)
    scheduleChange()
  })
}

function onCropImage() {
  const canvas = getCanvas()
  if (!canvas) return
  const active = canvas.getActiveObject() as any
  if (!active?.getSrc) return
  const crop = getFabricImageSourceCrop(active)
  cropImageSrc.value = active.getSrc()
  cropInitial.value = { x: crop.cropX, y: crop.cropY, w: crop.width, h: crop.height }
  cropModalOpen.value = true
}

function onApplyImageCrop(rect: { cropX: number; cropY: number; width: number; height: number }) {
  const canvas = getCanvas()
  const active = canvas?.getActiveObject() as any
  if (!canvas || !active) return
  import('fabric').then((mod) => {
    if (!(active instanceof mod.FabricImage)) return
    const radius = canvasStore.imageCornerToolbar?.radius ?? 0
    applyFabricImageSourceCrop(active, rect, mod, radius)
    canvas.requestRenderAll()
    commitObjectModified(canvas, active)
    scheduleChange()
  })
  cropModalOpen.value = false
}

function updateActiveLine(partial: {
  arrowPathType?: ArrowPathType
  arrowHead?: number
  arrowHeadType?: ArrowHeadType
  arrowLineStyle?: ArrowLineStyle
}) {
  const canvas = getCanvas()
  const active = canvas?.getActiveObject() as any
  if (!canvas || !active) return
  import('fabric').then((mod) => {
    if (!(active instanceof mod.Group)) return
    const meta = getAvnacShapeMeta(active)
    if (!meta?.arrowEndpoints || (meta.kind !== 'line' && meta.kind !== 'arrow')) return
    const nextHeadType = partial.arrowHeadType ?? avnacStrokeLineHeadType(meta)
    const nextHead = partial.arrowHead ?? (isArrowHeadVisible(nextHeadType, meta.arrowHead) ? (meta.arrowHead ?? 1) || 1 : 0)
    const nextMeta = {
      ...meta,
      ...partial,
      kind: isArrowHeadVisible(nextHeadType, nextHead) ? 'arrow' as const : 'line' as const,
      arrowHead: nextHead,
      arrowHeadType: nextHeadType,
    }
    const stroke = getAvnacStroke(active)
    const color = stroke?.type === 'solid' ? stroke.color : arrowDisplayColor(active)
    layoutArrowGroup(active, meta.arrowEndpoints.x1, meta.arrowEndpoints.y1, meta.arrowEndpoints.x2, meta.arrowEndpoints.y2, {
      strokeWidth: nextMeta.arrowStrokeWidth ?? 6,
      headFrac: nextHead,
      headType: nextHeadType,
      color,
      lineStyle: nextMeta.arrowLineStyle,
      roundedEnds: nextMeta.arrowRoundedEnds,
      pathType: nextMeta.arrowPathType,
      curveBulge: nextMeta.arrowCurveBulge,
      curveT: nextMeta.arrowCurveT,
    } as any)
    setAvnacShapeMeta(active, nextMeta)
    canvas.requestRenderAll()
    commitObjectModified(canvas, active)
    scheduleChange()
  })
}

function onLinePathTypeChange(v: ArrowPathType) {
  updateActiveLine({ arrowPathType: v })
}

function onLineArrowHeadChange(v: ArrowHeadType | 'arrow') {
  const headType = v === 'arrow' ? 'triangle' : v
  updateActiveLine({ arrowHead: headType === 'none' ? 0 : 1, arrowHeadType: headType })
}

function onLineStyleChange(v: ArrowLineStyle) {
  updateActiveLine({ arrowLineStyle: v })
}

function onStrokeWidthChange(v: number) {
  const canvas = getCanvas()
  if (!canvas) return
  const active = canvas.getActiveObject()
  if (!active) return
  const targets = 'multiSelectionStacking' in active ? canvas.getActiveObjects() : [active]
  for (const o of targets) {
    o.set({ strokeWidth: v })
    o.set('dirty', true)
    o.setCoords()
    commitObjectModified(canvas, o)
  }
  canvas.requestRenderAll()
  canvasStore.selectionOutlineStrokeWidth = v
  scheduleChange()
}

function onStrokePaintChange(v: BgValue) {
  const canvas = getCanvas()
  if (!canvas) return
  const active = canvas.getActiveObject()
  if (!active) return
  const targets = 'multiSelectionStacking' in active ? canvas.getActiveObjects() : [active]
  Promise.all([import('@avnac/lib/avnac-fill-paint'), import('fabric')]).then(([{ applyBgValueToStroke }, mod]) => {
    for (const o of targets) {
      applyBgValueToStroke(mod, o, v)
      commitObjectModified(canvas, o)
    }
    canvas.requestRenderAll()
    canvasStore.selectionOutlineStrokePaint = v
    scheduleChange()
  })
}

function onBlurChange(v: number) {
  const canvas = getCanvas()
  if (!canvas) return
  const active = canvas.getActiveObject()
  if (!active) return
  const clamped = Math.max(0, Math.min(100, Math.round(v)))
  if ('multiSelectionStacking' in active) {
    for (const o of canvas.getActiveObjects()) {
      o.set({ avnacBlur: clamped } as any)
      o.set('dirty', true)
      commitObjectModified(canvas, o)
    }
  } else {
    active.set({ avnacBlur: clamped } as any)
    active.set('dirty', true)
    commitObjectModified(canvas, active)
  }
  canvas.requestRenderAll()
  canvasStore.selectionBlurPct = v
  scheduleChange()
}

function onOpacityChange(v: number) {
  const canvas = getCanvas()
  if (!canvas) return
  const active = canvas.getActiveObject()
  if (!active) return
  active.set('opacity', v / 100)
  canvas.requestRenderAll()
  canvasStore.selectionOpacityPct = v
  commitObjectModified(canvas, active)
  scheduleChange()
}

function onShadowChange(v: FabricShadowUi) {
  const canvas = getCanvas()
  if (!canvas) return
  const active = canvas.getActiveObject()
  if (!active) return
  Promise.all([import('@avnac/lib/avnac-fabric-shadow'), import('fabric')]).then(([{ buildFabricShadow }, mod]) => {
    const sh = buildFabricShadow(mod, v)
    const targets = 'multiSelectionStacking' in active ? canvas.getActiveObjects() : [active]
    for (const o of targets) {
      o.set('shadow', sh)
      commitObjectModified(canvas, o)
    }
    canvas.requestRenderAll()
    canvasStore.selectionShadowUi = v
    scheduleChange()
  })
}

function onShadowToggle() {
  const canvas = getCanvas()
  if (!canvas) return
  const active = canvas.getActiveObject()
  if (!active) return
  const newActive = !canvasStore.selectionShadowActive
  Promise.all([import('@avnac/lib/avnac-fabric-shadow'), import('fabric')]).then(([{ buildFabricShadow }, mod]) => {
    const sh = newActive ? buildFabricShadow(mod, canvasStore.selectionShadowUi) : null
    const targets = 'multiSelectionStacking' in active ? canvas.getActiveObjects() : [active]
    for (const o of targets) {
      o.set('shadow', sh)
      commitObjectModified(canvas, o)
    }
    canvas.requestRenderAll()
    canvasStore.selectionShadowActive = newActive
    scheduleChange()
  })
}

async function onInsertChart(data: AvnacChartData) {
  const canvas = getCanvas()
  if (!canvas) return
  const doc = editorRef.value?.getDocument()
  const artW = doc?.artboard.width ?? 4000
  const artH = doc?.artboard.height ?? 2250
  const targetW = Math.min(1500, artW * 0.46)
  const targetH = Math.min(880, artH * 0.46)
  const [{ FabricImage }, { renderChartToDataUrl }, { ensureAvnacLayerId }] = await Promise.all([
    import('fabric'),
    import('@avnac/composables/useChartRenderer'),
    import('@avnac/lib/ensure-avnac-layer-id'),
  ])
  const renderW = Math.round(targetW)
  const renderH = Math.round(targetH)
  const { url, pngW, pngH } = normalizeChartRenderResult(await renderChartToDataUrl(data, renderW, renderH), renderW, renderH)
  const img = await FabricImage.fromURL(url, { crossOrigin: 'anonymous' })
  img.set({
    left: artW / 2,
    top: artH / 2,
    originX: 'center',
    originY: 'center',
    scaleX: targetW / pngW,
    scaleY: targetH / pngH,
    avnacChart: cloneAvnacPlain(data),
    avnacGroupKind: 'chart',
    avnacLayerName: 'Chart',
  } as any)
  const id = ensureAvnacLayerId(img)
  canvas.add(img)
  canvas.setActiveObject(img)
  canvas.requestRenderAll()
  chartsStore.openChartEditor(id, cloneAvnacPlain(data))
  activePanel.value = 'charts'
  scheduleChange()
}

function findChartObject(id: string | null | undefined): any | null {
  const canvas = getCanvas()
  if (!canvas) return null
  const active = canvas.getActiveObject() as any
  if (active?.avnacChart && (!id || active.avnacLayerId === id || active.avnacGroupId === id)) return active
  const objects = canvas.getObjects?.() ?? []
  return objects.find((obj: any) => obj?.avnacChart && (!id || obj.avnacLayerId === id || obj.avnacGroupId === id)) ?? null
}

function openSelectedChartInPanel() {
  const canvas = getCanvas()
  if (!canvas) return
  const active = canvas.getActiveObject() as any
  if (!active?.avnacChart) return
  chartsStore.openChartEditor(active.avnacLayerId ?? 'chart', active.avnacChart)
}

watch(() => chartsStore.renderRev, async () => {
  const canvas = getCanvas()
  const data = chartsStore.editingChartData
  if (!canvas || !data) return
  const chart = findChartObject(chartsStore.editingChartId)
  if (!chart) return
  chart.avnacChart = cloneAvnacPlain(data)
  const w = Math.max(200, Math.round((chart.width ?? 400) * (chart.scaleX ?? 1)))
  const h = Math.max(150, Math.round((chart.height ?? 300) * (chart.scaleY ?? 1)))
  const { renderChartToDataUrl } = await import('@avnac/composables/useChartRenderer')
  const { url, pngW, pngH } = normalizeChartRenderResult(await renderChartToDataUrl(data, w, h), w, h)
  try {
    await chart.setSrc?.(url, { crossOrigin: 'anonymous' })
  } catch {
    chart.set?.('src', url)
  }
  chart.set?.({
    scaleX: w / pngW,
    scaleY: h / pngH,
    dirty: true,
  })
  chart.setCoords?.()
  canvas.requestRenderAll()
  commitObjectModified(canvas, chart)
  scheduleChange()
})

function onEditChartData() {
  const canvas = getCanvas()
  if (!canvas) return
  const active = canvas.getActiveObject() as any
  if (!active) return
  if (active.avnacChart) {
    chartsStore.openChartEditor(active.avnacLayerId ?? 'chart', active.avnacChart)
    activePanel.value = 'charts'
    return
  }
  // Find first group member with chart metadata for imported/grouped charts.
  const groupId = active.avnacGroupId
  if (groupId) {
    import('@avnac/lib/avnac-logical-group').then(({ findGroupMembers }) => {
      const members = findGroupMembers(canvas, groupId)
      const source = members.find((m: any) => m.avnacChart || m.avnacChartData)
      if (source) {
        chartsStore.openChartEditor(groupId, (source as any).avnacChart ?? (source as any).avnacChartData)
        activePanel.value = 'charts'
      }
    })
  } else if (active.avnacChartData) {
    chartsStore.openChartEditor(active.avnacLayerId ?? 'chart', active.avnacChartData)
    activePanel.value = 'charts'
  }
}

function onDeleteSelected() {
  const canvas = getCanvas()
  if (!canvas) return
  import('@avnac/lib/fabric-remove-selection').then(({ removeActiveObjectFromCanvas }) => {
    removeActiveObjectFromCanvas(canvas)
    canvas.requestRenderAll()
    canvasStore.clearSelection()
  })
}

// ─── Layer panel operations ─────────────────────────────────────────────────
function onSelectLayer(stackIndex: number) {
  editorRef.value?.layerPanel.selectByIndex(stackIndex)
}
function onToggleVisible(stackIndex: number) {
  if (props.readOnly) return
  editorRef.value?.layerPanel.toggleVisible(stackIndex)
}
function onBringForward(stackIndex: number) {
  editorRef.value?.layerPanel.bringForward(stackIndex)
}
function onSendBackward(stackIndex: number) {
  editorRef.value?.layerPanel.sendBackward(stackIndex)
}
function onReorderLayers(fromIndex: number, toIndex: number) {
  if (props.readOnly) return
  const lp = editorRef.value?.layerPanel
  if (!lp) return
  const rows = [...lp.layers.value]
  const [moved] = rows.splice(fromIndex, 1)
  rows.splice(toIndex, 0, moved)
  lp.reorderById(rows.map((r: any) => r.id as string))
}
function onRenameLayer(stackIndex: number, name: string) {
  editorRef.value?.layerPanel.renameLayer(stackIndex, name)
}

// ─── PPTX import / export (current slide only at this stage) ────────────────
async function onExportPptx() {
  await documentLoadQueue
  if (documentLoadError) return
  syncCurrentSlideFromEditor()
  await exportDocumentsToPptx(cloneAvnacPlain(slides.value))
}

async function onImportPptx() {
  if (props.readOnly) return
  try {
    const docs = await importPptxFromInput()
    if (!docs.length) return
    slides.value = cloneAvnacPlain(docs)
    currentIndex.value = 0
    initialDoc.value = slides.value[0]
    if (editorRef.value) {
      await queueDocumentLoad(slides.value[0])
      setTimeout(() => editorRef.value?.fitToViewport(), 60)
    }
    scheduleChange()
  } catch (err) {
    console.error('[avnac] PPTX import failed', err)
  }
}

// ─── Flat spec → Fabric object ──────────────────────────────────────────────
// Build a single Fabric object from a flat spec, applying all group-tag fields.
function specToFabricObject(s: any, mod: any): any | null {
  const commonTag = {
    avnacGroupId: s.avnacGroupId,
    avnacGroupKind: s.avnacGroupKind,
    avnacGroupRole: s.avnacGroupRole,
    avnacGroupItemIndex: s.avnacGroupItemIndex,
  }
  // Textbox children are selectable + evented (double-click enters editing)
  const textSelectable = { selectable: true, evented: true }
  // Shape/decoration children are non-interactive
  const shapeSelectable = { selectable: false, evented: false }

  if (s.type === 'Rect') {
    return new mod.Rect({ left: s.left, top: s.top, width: s.width, height: s.height, fill: s.fill ?? '#ccc', rx: s.rx ?? 0, ry: s.ry ?? 0, stroke: s.stroke, strokeWidth: s.strokeWidth ?? 0, ...shapeSelectable, ...commonTag })
  }
  if (s.type === 'Polygon' && s.points) {
    return new mod.Polygon(s.points, { fill: s.fill ?? '#ccc', stroke: s.stroke, strokeWidth: s.strokeWidth ?? 0, ...shapeSelectable, ...commonTag })
  }
  if (s.type === 'Ellipse') {
    return new mod.Ellipse({ left: s.left, top: s.top, rx: s.rx ?? s.width / 2, ry: s.ry ?? s.height / 2, fill: s.fill ?? '#ccc', stroke: s.stroke, strokeWidth: s.strokeWidth ?? 0, ...shapeSelectable, ...commonTag })
  }
  if (s.type === 'Circle') {
    return new mod.Circle({ left: s.left, top: s.top, radius: s.radius ?? 10, fill: s.fill ?? '#ccc', strokeWidth: 0, ...shapeSelectable, ...commonTag })
  }
  if (s.type === 'Textbox' && s.text) {
    return new mod.Textbox(s.text, { left: s.left, top: s.top, width: s.width, fontSize: s.fontSize ?? 12, fontWeight: s.fontWeight ?? 'normal', textAlign: s.textAlign ?? 'left', fill: s.fill ?? '#262626', padding: 0, ...textSelectable, ...commonTag })
  }
  if (s.type === 'Line' && s.x1 !== undefined) {
    return new mod.Line([s.x1, s.y1, s.x2, s.y2], { stroke: s.stroke ?? '#888', strokeWidth: s.strokeWidth ?? 1.5, ...shapeSelectable, ...commonTag })
  }
  return null
}

// Center flat group members so the group's bounding box lands at artboard center.
function centerFlatGroup(objects: any[], artW: number, artH: number): void {
  if (!objects.length) return
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const o of objects) {
    const l = o.left ?? 0, t = o.top ?? 0
    const w = o.width ?? 0, h = o.height ?? 0
    minX = Math.min(minX, l)
    minY = Math.min(minY, t)
    maxX = Math.max(maxX, l + w)
    maxY = Math.max(maxY, t + h)
  }
  const gw = maxX - minX, gh = maxY - minY
  const dx = artW / 2 - minX - gw / 2
  const dy = artH / 2 - minY - gh / 2
  for (const o of objects) {
    o.set({ left: (o.left ?? 0) + dx, top: (o.top ?? 0) + dy })
    o.setCoords?.()
  }
}

// ─── Insert infographic / diagram ───────────────────────────────────────────
function onInsertInfographic(data: AvnacInfographicData) {
  const canvas = getCanvas()
  if (!canvas) return
  const groupId = ulidGroupId()
  Promise.all([import('@avnac/lib/avnac-infographic-render'), import('fabric')]).then(([{ renderInfographic }, mod]) => {
    const specs = renderInfographic(data, groupId)
    const objects: any[] = []
    for (const s of specs) {
      const obj = specToFabricObject(s, mod)
      if (obj) objects.push(obj)
    }
    const doc = editorRef.value?.getDocument()
    const artW = doc?.artboard.width ?? 4000
    const artH = doc?.artboard.height ?? 2250
    centerFlatGroup(objects, artW, artH)

    // First member carries the source-of-truth data for re-renders
    if (objects[0]) objects[0].avnacInfographicData = data

    for (const obj of objects) canvas.add(obj)

    // Select all members as a logical group
    if (objects.length > 1) {
      const sel = new (mod as any).ActiveSelection(objects, { canvas })
      canvas.setActiveObject(sel)
    } else if (objects[0]) {
      canvas.setActiveObject(objects[0])
    }
    canvas.requestRenderAll()
    scheduleChange()
  })
}

function onInsertDiagram(data: AvnacDiagramData) {
  const canvas = getCanvas()
  if (!canvas) return
  const groupId = ulidGroupId()
  Promise.all([import('@avnac/lib/avnac-diagram-render'), import('fabric')]).then(([{ renderDiagram }, mod]) => {
    const specs = renderDiagram(data, groupId)
    const objects: any[] = []
    for (const s of specs) {
      const obj = specToFabricObject(s, mod)
      if (obj) objects.push(obj)
    }
    const doc = editorRef.value?.getDocument()
    const artW = doc?.artboard.width ?? 4000
    const artH = doc?.artboard.height ?? 2250
    centerFlatGroup(objects, artW, artH)

    // First member carries source-of-truth data
    if (objects[0]) objects[0].avnacDiagramData = data

    for (const obj of objects) canvas.add(obj)

    if (objects.length > 1) {
      const sel = new (mod as any).ActiveSelection(objects, { canvas })
      canvas.setActiveObject(sel)
    } else if (objects[0]) {
      canvas.setActiveObject(objects[0])
    }
    canvas.requestRenderAll()
    scheduleChange()
  })
}

// ─── Lifecycle ──────────────────────────────────────────────────────────────
function onGlobalKeydown(e: KeyboardEvent) {
  if (props.readOnly) return
  if (!(e.ctrlKey || e.metaKey)) return
  const target = e.target as HTMLElement
  // Don't intercept text inputs
  if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
  if ((target as HTMLElement).isContentEditable) return
  // CanvasEditor handles undo/redo when the canvas area is focused
  if (target.closest?.('.avnac-editor')) return
  if (e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return }
  if ((e.key === 'z' && e.shiftKey) || e.key === 'y') { e.preventDefault(); redo(); return }
}

onMounted(() => {
  const initial = props.initialSlides?.length ? props.initialSlides : []
  if (initial.length > 0) {
    slides.value = cloneAvnacPlain(initial)
    initialDoc.value = slides.value[0]
  } else {
    const def = createDefaultSlide()
    slides.value = [def]
    initialDoc.value = def
  }
  window.addEventListener('keydown', onGlobalKeydown, true)
})

// When parent loads initialSlides asynchronously (e.g. fetched deck),
// apply them to the canvas after the editor is ready.
watch(() => props.initialSlides, (next) => {
  if (!next || !next.length) return
  const cloned = cloneAvnacPlain(next)
  slides.value = cloned
  currentIndex.value = 0
  initialDoc.value = cloned[0]
  if (ready.value && editorRef.value) {
    void queueDocumentLoad(cloned[0])
  }
}, { deep: false })

onBeforeUnmount(() => {
  if (changeTimer) clearTimeout(changeTimer)
  window.removeEventListener('keydown', onGlobalKeydown, true)
})

defineExpose({
  async getSlidesForSave(): Promise<AvnacDocumentV1[]> {
    // Include loads queued while waiting (for example, a remote update).
    let pending: Promise<void>
    do { pending = documentLoadQueue; await pending } while (pending !== documentLoadQueue)
    if (documentLoadError) throw documentLoadError
    syncCurrentSlideFromEditor()
    return cloneAvnacPlain(slides.value)
  },
  getSlides(): AvnacDocumentV1[] {
    if (!deckMutationEventActive) syncCurrentSlideFromEditor()
    return cloneAvnacPlain(slides.value)
  },
  setSlides(docs: AvnacDocumentV1[], index = 0) {
    if (!docs.length) return
    slides.value = cloneAvnacPlain(docs)
    currentIndex.value = Math.max(0, Math.min(index, slides.value.length - 1))
    initialDoc.value = slides.value[currentIndex.value]
    if (editorRef.value) void queueDocumentLoad(slides.value[currentIndex.value])
  },
  setSlideAt(index: number, doc: AvnacDocumentV1) {
    if (index < 0 || !doc) return
    while (slides.value.length <= index) slides.value.push(createDefaultSlide())
    slides.value[index] = cloneAvnacPlain(doc)
    if (index === currentIndex.value && editorRef.value) {
      void queueDocumentLoad(slides.value[index])
    }
  },
  getCurrentIndex(): number {
    return currentIndex.value
  },
  addSlide,
  duplicateCurrentSlide: () => duplicateSlideAt(currentIndex.value),
  deleteCurrentSlide: deleteSlide,
  exportPptx: onExportPptx,
  importPptx: onImportPptx,
  present: () => { presentModeOpen.value = true },
  addText: onAddText,
  addImage: onAddImage,
  addShape: onShapePick,
  insertSmartObject,
  selectAll,
  setZoom: (pct: number) => editorRef.value?.setZoom(pct),
  fitToViewport: () => editorRef.value?.fitToViewport(),
  setCanvasSize,
  undo,
  redo,
})
</script>

<style scoped>
.avnac-host {
  width: 100%;
  height: 100%;
  display: flex;
  overflow: hidden;
  background: var(--bg-canvas, #f4f4f5);
  color: var(--fg, #18181b);
  color-scheme: light;
}

.avnac-slide-strip {
  display: flex;
  flex-direction: column;
  width: 88px;
  flex-shrink: 0;
  border-right: 1px solid var(--border, #e4e4e7);
  background: var(--surface, #fff);
  overflow: hidden;
}

.avnac-slide-strip__list {
  flex: 1;
  overflow-y: auto;
  padding: 8px 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}


.avnac-slide-strip__actions {
  display: flex;
  border-top: 1px solid var(--border, #e4e4e7);
  padding: 4px 6px;
  gap: 4px;
}

.avnac-slide-action-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 28px;
  border-radius: 6px;
  border: none;
  background: transparent;
  cursor: pointer;
  color: var(--fg-muted, #71717a);
}

.avnac-slide-action-btn:hover:not(:disabled) {
  background: var(--bg-subtle, #f4f4f5);
  color: var(--fg, #18181b);
}

.avnac-slide-action-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.avnac-host__editor-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.avnac-host__editor {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  position: relative;
  padding-top: 24px;
  box-sizing: border-box;
  background: var(--bg-canvas, #f4f4f5);
}

.avnac-readonly-shield {
  position: absolute;
  inset: 0;
  z-index: 20;
  cursor: default;
}

.avnac-host__loading {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: #71717a;
  font-size: 14px;
  background: var(--bg-canvas, #f4f4f5);
  z-index: 100;
}

.avnac-retry {
  padding: 8px 14px;
  border: 1px solid #dde5ed;
  border-radius: 8px;
  background: white;
  color: #212322;
  cursor: pointer;
}

.avnac-host__spinner {
  width: 28px;
  height: 28px;
  border: 2.5px solid #e4e4e7;
  border-top-color: #6366f1;
  border-radius: 50%;
  animation: avnac-spin 0.7s linear infinite;
}

@keyframes avnac-spin {
  to { transform: rotate(360deg); }
}
</style>

<!-- Non-scoped CSS — applies to slot children rendered into CanvasEditor -->
<style>
.avnac-host {
  --accent: #6366f1;
  --accent-subtle: #eef2ff;
  --surface: #ffffff;
  --surface-raised: #ffffff;
  --surface-subtle: #fafafa;
  --bg-subtle: #f4f4f5;
  --bg-canvas: #f4f4f5;
  --border: rgba(0,0,0,0.08);
  --border-default: #e4e4e7;
  --text: #0a0a0a;
  --text-muted: #525252;
  --text-subtle: #737373;
  --fg: #18181b;
  --fg-default: #262626;
  --fg-muted: #71717a;
  --fg-subtle: #a1a1aa;
  --hover: #f5f5f5;
  color: var(--fg, #18181b);
  color-scheme: light;
}

.avnac-host *,
.avnac-host input,
.avnac-host textarea,
.avnac-host select,
.avnac-host button {
  color-scheme: light;
}

.avnac-sidebar-stack {
  box-sizing: border-box;
  height: calc(100% - 64px);
  max-height: calc(100% - 64px);
  display: flex;
  gap: 8px;
  padding: 12px;
  align-items: flex-start;
  pointer-events: none;
}
.avnac-sidebar-stack > * {
  pointer-events: auto;
}

.avnac-side-panel {
  min-width: 260px;
  max-width: 320px;
  max-height: calc(100vh - 120px);
  overflow-y: auto;
  background: var(--surface-raised, #fff);
  border: 1px solid var(--border-default, #e0e0e0);
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.08);
}

.avnac-bottom-bar-content {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 12px;
  max-width: 100%;
  overflow-x: auto;
  overflow-y: visible;
  scrollbar-width: none;
}

.avnac-bottom-bar-content::-webkit-scrollbar {
  display: none;
}

.avnac-bottom-bar-content > * {
  flex: 0 0 auto;
}

.avnac-icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 32px;
  height: 32px;
  padding: 0 6px;
  border-radius: 6px;
  border: 1px solid var(--border-default, #e0e0e0);
  background: var(--surface-raised, #fff);
  cursor: pointer;
  font-weight: 600;
  font-size: 14px;
  color: var(--fg-default, #262626);
}
.avnac-icon-btn:hover {
  background: var(--bg-subtle, #f0f0f0);
}

.avnac-icon-btn:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.avnac-icon-btn:disabled:hover {
  background: var(--surface-raised, #fff);
}

@media (max-width: 640px) {
  .avnac-bottom-bar-content {
    justify-content: flex-start;
    gap: 6px;
    padding: 8px 6px;
  }

  .avnac-bottom-bar-content .avnac-zoom-bar {
    gap: 4px;
    padding: 4px 6px;
  }

  .avnac-bottom-bar-content .avnac-zoom-bar .w-24 {
    width: 4.5rem;
  }

  .avnac-bottom-bar-content .avnac-zoom-pct-btn,
  .avnac-bottom-bar-content .avnac-zoom-pct-text {
    min-width: 2.5rem;
    padding-inline: 4px;
  }

  .avnac-ai-panel {
    left: 0.75rem !important;
    top: 0.75rem !important;
  }
}
</style>

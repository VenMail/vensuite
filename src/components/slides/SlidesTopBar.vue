<template>
  <div class="stb">
    <!-- Row 1: main bar -->
    <div class="stb-main">
      <div class="stb-main__left">
        <button class="stb-icon-btn" :title="t('SlidesToolbar.back')" :aria-label="t('SlidesToolbar.back')" @click="$emit('back')">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
        <div class="stb-logo" title="VenMail">
          <img src="/manifest-icon-512.maskable.png" alt="VenMail" class="stb-logo__img" />
        </div>
        <div class="stb-title-block">
          <span
            ref="titleEl"
            class="stb-title"
            :contenteditable="!props.readOnly"
            spellcheck="false"
            @blur="onTitleBlur"
            @keydown.enter.prevent="(titleEl as HTMLElement)?.blur()"
          />
          <span class="stb-status" :class="statusClass">{{ statusText }}</span>
        </div>
      </div>
      <div class="stb-main__right">
        <div v-if="collaboratorList.length" class="stb-presence" role="status" aria-label="Active collaborators">
          <span
            v-for="(c, i) in collaboratorList"
            :key="c.id"
            class="stb-avatar"
            :style="{ background: avatarColor(i) }"
            :title="collaboratorTitle(c)"
          >{{ initials(c.name) }}</span>
        </div>
        <button v-if="props.showShare" class="stb-btn stb-btn--outline" @click="$emit('share')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="18" cy="5" r="3"/>
            <circle cx="6" cy="12" r="3"/>
            <circle cx="18" cy="19" r="3"/>
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
          </svg>
          {{ t('SlidesToolbar.share') }}
        </button>
        <button v-if="props.showChat" class="stb-btn stb-btn--outline relative" @click="$emit('toggle-chat')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
          </svg>
          {{ t('SlidesToolbar.chat') }}
          <span v-if="(props.unreadCount ?? 0) > 0" class="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center">
            {{ props.unreadCount }}
          </span>
        </button>
        <button class="stb-btn stb-btn--outline" :disabled="props.isSaving || props.readOnly" @click="$emit('save')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/>
            <polyline points="17 21 17 13 7 13 7 21"/>
            <polyline points="7 3 7 8 15 8"/>
          </svg>
          {{ t('SlidesToolbar.save') }}
        </button>
        <button class="stb-btn stb-btn--primary" @click="$emit('present')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="5 3 19 12 5 21 5 3"/>
          </svg>
          {{ t('SlidesToolbar.present') }}
        </button>
      </div>
    </div>

    <!-- Row 2: menu bar -->
    <div class="stb-menubar">
      <button
        v-for="(m, i) in MENUS"
        :key="m.id"
        :ref="(el) => { if (el) triggerEls[i] = el as HTMLButtonElement }"
        class="stb-menubar__item"
        :class="{ 'stb-menubar__item--active': activeMenu === m.id }"
        @click="toggleMenu(m.id, i)"
        @mouseenter="hoverMenu(m.id, i)"
      >{{ m.label }}</button>
    </div>
  </div>

  <!-- Dropdown + backdrop (teleported to body) -->
  <Teleport to="body">
    <div v-if="activeMenu" class="stb-bd" @click="closeMenu" />
    <div
      v-if="activeMenu"
      class="stb-dd"
      :style="{ top: ddY + 'px', left: ddX + 'px' }"
      @mouseenter="ddHovered = true"
      @mouseleave="ddHovered = false"
    >
      <template v-for="item in currentItems" :key="'sep' in item ? 'sep-' + Math.random() : item.id">
        <div v-if="'sep' in item" class="stb-dd__sep" />
        <button
          v-else
          class="stb-dd__item"
          :class="{ 'stb-dd__item--disabled': isActionDisabled(item.id) }"
          :disabled="isActionDisabled(item.id)"
          :aria-disabled="isActionDisabled(item.id)"
          @click="handleAction(item.id)"
        >
          <span class="stb-dd__label">{{ item.label }}</span>
          <span v-if="item.shortcut" class="stb-dd__shortcut">{{ item.shortcut }}</span>
        </button>
      </template>
    </div>
  </Teleport>
</template>

<script lang="ts" setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { t } from '@/i18n'

const props = defineProps<{
  title: string
  isSaving?: boolean
  hasUnsaved?: boolean
  isOffline?: boolean
  showShare?: boolean
  showChat?: boolean
  unreadCount?: number
  readOnly?: boolean
  collaborators?: Record<string, { name: string; slideIndex?: number; ts: number }>
}>()

// ─── Presence ───────────────────────────────────────────────────────────────
const collaboratorList = computed(() =>
  Object.entries(props.collaborators ?? {}).map(([id, info]) => ({ id, ...info })),
)

const AVATAR_COLORS = ['#6366f1', '#0d9488', '#d97706', '#e11d48', '#059669', '#7c3aed', '#0284c7', '#db2777']
function avatarColor(index: number): string {
  return AVATAR_COLORS[index % AVATAR_COLORS.length]
}

function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || '?'
  )
}

function collaboratorTitle(c: { name: string; slideIndex?: number }): string {
  return typeof c.slideIndex === 'number' ? `${c.name} — slide ${c.slideIndex + 1}` : c.name
}

const emit = defineEmits<{
  (e: 'back'): void
  (e: 'title-change', title: string): void
  (e: 'save'): void
  (e: 'present'): void
  (e: 'share'): void
  (e: 'toggle-chat'): void
  (e: 'new-deck'): void
  (e: 'import-pptx'): void
  (e: 'export-pptx'): void
  (e: 'select-all'): void
  (e: 'zoom', pct: number): void
  (e: 'fit'): void
  (e: 'canvas-size', size: { width: number; height: number; label: string }): void
  (e: 'add-text'): void
  (e: 'add-image'): void
  (e: 'add-shape', kind: string): void
  (e: 'insert-smart-object', kind: string): void
  (e: 'add-slide'): void
  (e: 'duplicate-slide'): void
  (e: 'delete-slide'): void
  (e: 'toggle-notes'): void
  (e: 'undo'): void
  (e: 'redo'): void
}>()

// ─── Title ──────────────────────────────────────────────────────────────────
const titleEl = ref<HTMLElement | null>(null)

onMounted(() => {
  if (titleEl.value) titleEl.value.innerText = props.title
})

watch(() => props.title, (v) => {
  if (titleEl.value && titleEl.value.innerText !== v) titleEl.value.innerText = v
})

function onTitleBlur() {
  if (props.readOnly) return
  const v = titleEl.value?.innerText.trim() || t('SlidesToolbar.untitled')
  emit('title-change', v)
}

function focusTitle() {
  titleEl.value?.focus()
  const sel = window.getSelection()
  const range = document.createRange()
  if (titleEl.value) {
    range.selectNodeContents(titleEl.value)
    sel?.removeAllRanges()
    sel?.addRange(range)
  }
}

// ─── Status ─────────────────────────────────────────────────────────────────
const statusText = computed(() => {
  if (props.isOffline) return t('SlidesToolbar.offline')
  if (props.isSaving) return t('SlidesToolbar.saving')
  if (props.hasUnsaved) return t('SlidesToolbar.unsaved')
  return t('SlidesToolbar.saved')
})

const statusClass = computed(() => ({
  'stb-status--saving': props.isSaving,
  'stb-status--unsaved': props.hasUnsaved && !props.isSaving,
  'stb-status--saved': !props.isOffline && !props.isSaving && !props.hasUnsaved,
  'stb-status--offline': props.isOffline,
}))

// ─── Menu definitions ────────────────────────────────────────────────────────
type MenuSep = { sep: true }
type MenuAction = { id: string; label: string; shortcut?: string }
type MenuItem = MenuSep | MenuAction

const MENUS = computed<Array<{ id: string; label: string; items: MenuItem[] }>>(() => [
  {
    id: 'file',
    label: t('SlidesToolbar.file'),
    items: [
      { id: 'new-deck', label: t('SlidesToolbar.new_deck') },
      { sep: true },
      { id: 'import-pptx', label: t('SlidesToolbar.import_pptx') },
      { id: 'export-pptx', label: t('SlidesToolbar.download_pptx') },
      { sep: true },
      { id: 'rename', label: t('SlidesToolbar.rename') },
    ],
  },
  {
    id: 'edit',
    label: t('SlidesToolbar.edit'),
    items: [
      { id: 'undo', label: t('SlidesToolbar.undo'), shortcut: 'Ctrl+Z' },
      { id: 'redo', label: t('SlidesToolbar.redo'), shortcut: 'Ctrl+Y' },
      { sep: true },
      { id: 'select-all', label: t('SlidesToolbar.select_all'), shortcut: 'Ctrl+A' },
    ],
  },
  {
    id: 'view',
    label: t('SlidesToolbar.view'),
    items: [
      { id: 'zoom-50', label: '50%' },
      { id: 'zoom-75', label: '75%' },
      { id: 'zoom-100', label: '100%' },
      { id: 'zoom-125', label: '125%' },
      { id: 'zoom-150', label: '150%' },
      { sep: true },
      { id: 'fit', label: t('SlidesToolbar.fit') },
      { sep: true },
      { id: 'toggle-notes', label: t('SlidesToolbar.notes'), shortcut: 'Ctrl+Alt+N' },
    ],
  },
  {
    id: 'design',
    label: t('SlidesToolbar.design'),
    items: [
      { id: 'size-wide', label: t('SlidesToolbar.wide') },
      { id: 'size-standard', label: t('SlidesToolbar.standard') },
      { id: 'size-square', label: t('SlidesToolbar.square') },
      { id: 'size-portrait', label: t('SlidesToolbar.portrait') },
      { id: 'size-a4', label: t('SlidesToolbar.a4') },
    ],
  },
  {
    id: 'insert',
    label: t('SlidesToolbar.insert'),
    items: [
      { id: 'add-text', label: t('SlidesToolbar.text_box') },
      { id: 'add-image', label: t('SlidesToolbar.image') },
      { sep: true },
      { id: 'add-rect', label: t('SlidesToolbar.rectangle') },
      { id: 'add-ellipse', label: t('SlidesToolbar.ellipse') },
      { id: 'add-polygon', label: t('SlidesToolbar.polygon') },
      { id: 'add-star', label: t('SlidesToolbar.star') },
      { id: 'add-line', label: t('SlidesToolbar.line') },
      { id: 'add-arrow', label: t('SlidesToolbar.arrow') },
      { sep: true },
      { id: 'smart-pyramid', label: t('SlidesToolbar.pyramid') },
      { id: 'smart-funnel', label: t('SlidesToolbar.funnel') },
      { id: 'smart-timeline-h', label: t('SlidesToolbar.timeline') },
      { id: 'smart-cycle', label: t('SlidesToolbar.cycle') },
      { id: 'smart-matrix-2x2', label: t('SlidesToolbar.matrix') },
      { id: 'smart-flowchart', label: t('SlidesToolbar.flowchart') },
      { id: 'smart-organogram', label: t('SlidesToolbar.org_chart') },
      { sep: true },
      { id: 'add-slide', label: t('SlidesToolbar.new_slide') },
    ],
  },
  {
    id: 'slide',
    label: t('SlidesToolbar.slide'),
    items: [
      { id: 'add-slide', label: t('SlidesToolbar.new_slide') },
      { id: 'dup-slide', label: t('SlidesToolbar.duplicate_slide') },
      { id: 'del-slide', label: t('SlidesToolbar.delete_slide') },
    ],
  },
])

// ─── Dropdown state ──────────────────────────────────────────────────────────
const activeMenu = ref<string | null>(null)
const ddX = ref(0)
const ddY = ref(0)
const ddHovered = ref(false)
const triggerEls: HTMLButtonElement[] = []

const currentItems = computed<MenuItem[]>(() => {
  if (!activeMenu.value) return []
  return MENUS.value.find(m => m.id === activeMenu.value)?.items ?? []
})

const mutatingActions = new Set([
  'undo',
  'redo',
  'import-pptx',
  'rename',
  'size-wide',
  'size-standard',
  'size-square',
  'size-portrait',
  'size-a4',
  'add-text',
  'add-image',
  'add-slide',
  'add-rect',
  'add-ellipse',
  'add-polygon',
  'add-star',
  'add-line',
  'add-arrow',
  'smart-pyramid',
  'smart-funnel',
  'smart-timeline-h',
  'smart-cycle',
  'smart-matrix-2x2',
  'smart-flowchart',
  'smart-organogram',
  'dup-slide',
  'del-slide',
])

function isActionDisabled(id: string): boolean {
  return Boolean(props.readOnly && mutatingActions.has(id))
}

function openMenu(id: string, index: number) {
  const el = triggerEls[index]
  if (!el) return
  const r = el.getBoundingClientRect()
  ddX.value = r.left
  ddY.value = r.bottom + 2
  activeMenu.value = id
  ddHovered.value = false
}

function toggleMenu(id: string, index: number) {
  if (activeMenu.value === id) { closeMenu(); return }
  openMenu(id, index)
}

function hoverMenu(id: string, index: number) {
  if (activeMenu.value && activeMenu.value !== id) openMenu(id, index)
}

function closeMenu() {
  activeMenu.value = null
}

// Close on Escape
function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') closeMenu()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

// ─── Action dispatch ─────────────────────────────────────────────────────────
function handleAction(id: string) {
  if (isActionDisabled(id)) return
  closeMenu()
  switch (id) {
    case 'undo':        emit('undo'); break
    case 'redo':        emit('redo'); break
    case 'new-deck':    emit('new-deck'); break
    case 'import-pptx': emit('import-pptx'); break
    case 'export-pptx': emit('export-pptx'); break
    case 'rename':      focusTitle(); break
    case 'select-all':  emit('select-all'); break
    case 'zoom-50':     emit('zoom', 50); break
    case 'zoom-75':     emit('zoom', 75); break
    case 'zoom-100':    emit('zoom', 100); break
    case 'zoom-125':    emit('zoom', 125); break
    case 'zoom-150':    emit('zoom', 150); break
    case 'fit':          emit('fit'); break
    case 'size-wide':     emit('canvas-size', { width: 4000, height: 2250, label: t('SlidesToolbar.wide') }); break
    case 'size-standard': emit('canvas-size', { width: 4000, height: 3000, label: t('SlidesToolbar.standard') }); break
    case 'size-square':   emit('canvas-size', { width: 3000, height: 3000, label: t('SlidesToolbar.square') }); break
    case 'size-portrait': emit('canvas-size', { width: 2250, height: 4000, label: t('SlidesToolbar.portrait') }); break
    case 'size-a4':       emit('canvas-size', { width: 3508, height: 2480, label: t('SlidesToolbar.a4') }); break
    case 'toggle-notes': emit('toggle-notes'); break
    case 'add-text':    emit('add-text'); break
    case 'add-image':   emit('add-image'); break
    case 'add-rect':    emit('add-shape', 'rect'); break
    case 'add-ellipse': emit('add-shape', 'ellipse'); break
    case 'add-polygon': emit('add-shape', 'polygon'); break
    case 'add-star':    emit('add-shape', 'star'); break
    case 'add-line':    emit('add-shape', 'line'); break
    case 'add-arrow':   emit('add-shape', 'arrow'); break
    case 'smart-pyramid':    emit('insert-smart-object', 'pyramid'); break
    case 'smart-funnel':     emit('insert-smart-object', 'funnel'); break
    case 'smart-timeline-h': emit('insert-smart-object', 'timeline-h'); break
    case 'smart-cycle':      emit('insert-smart-object', 'cycle'); break
    case 'smart-matrix-2x2': emit('insert-smart-object', 'matrix-2x2'); break
    case 'smart-flowchart':  emit('insert-smart-object', 'flowchart'); break
    case 'smart-organogram': emit('insert-smart-object', 'organogram'); break
    case 'add-slide':   emit('add-slide'); break
    case 'dup-slide':   emit('duplicate-slide'); break
    case 'del-slide':   emit('delete-slide'); break
  }
}
</script>

<style scoped>
.stb {
  width: 100%;
  flex-shrink: 0;
  background: #fff;
  border-bottom: 1px solid var(--border, #e4e4e7);
  user-select: none;
}

/* ── Row 1: main ── */
.stb-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 48px;
  padding: 0 10px;
  min-width: 0;
}

.stb-main__left,
.stb-main__right {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.stb-main__left {
  flex: 1 1 auto;
}

.stb-main__right {
  flex: 0 0 auto;
}

.stb-icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: none;
  background: transparent;
  border-radius: 6px;
  cursor: pointer;
  color: var(--fg-muted, #71717a);
  flex-shrink: 0;
}

.stb-icon-btn:hover { background: var(--bg-subtle, #f4f4f5); color: var(--fg, #18181b); }

.stb-logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex-shrink: 0;
}

.stb-logo__img {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  object-fit: cover;
}

.stb-title-block {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.stb-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--fg, #18181b);
  outline: none;
  border-radius: 4px;
  padding: 2px 5px;
  min-width: 80px;
  max-width: 320px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stb-title:focus {
  background: var(--bg-subtle, #f4f4f5);
  text-overflow: clip;
}

.stb-status {
  font-size: 11px;
  padding: 1px 7px;
  border-radius: 10px;
  font-weight: 500;
}

.stb-status--saving  { color: #2563eb; background: #eff6ff; }
.stb-status--unsaved { color: #d97706; background: #fffbeb; }
.stb-status--saved   { color: #16a34a; background: #f0fdf4; }
.stb-status--offline  { color: #b45309; background: #fef3c7; }

.stb-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 10px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}

.stb-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.stb-presence {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
}

.stb-avatar {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 2px solid #fff;
  margin-left: -7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  color: #fff;
  user-select: none;
}

.stb-avatar:first-child { margin-left: 0; }

.stb-btn--outline {
  border: 1px solid var(--border, #e4e4e7);
  background: #fff;
  color: var(--fg, #18181b);
}

.stb-btn--outline:hover:not(:disabled) { background: var(--bg-subtle, #f4f4f5); }

.stb-btn--primary {
  border: none;
  background: #6366f1;
  color: #fff;
}

.stb-btn--primary:hover { background: #4f46e5; }

/* ── Row 2: menu bar ── */
.stb-menubar {
  display: flex;
  align-items: center;
  padding: 0 14px;
  height: 28px;
  border-top: 1px solid var(--border, #e4e4e7);
  gap: 2px;
  overflow-x: auto;
  scrollbar-width: none;
}

.stb-menubar::-webkit-scrollbar {
  display: none;
}

.stb-menubar__item {
  height: 24px;
  padding: 0 8px;
  border: none;
  background: transparent;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
  color: var(--fg, #18181b);
  cursor: pointer;
  white-space: nowrap;
}

.stb-menubar__item:hover,
.stb-menubar__item--active {
  background: var(--bg-subtle, #f4f4f5);
}

@media (max-width: 640px) {
  .stb-main {
    align-items: stretch;
    flex-direction: column;
    gap: 6px;
    height: auto;
    min-height: 72px;
    padding: 7px 8px;
  }

  .stb-main__left,
  .stb-main__right {
    width: 100%;
  }

  .stb-main__right {
    overflow-x: auto;
    padding-bottom: 1px;
    scrollbar-width: none;
  }

  .stb-main__right::-webkit-scrollbar {
    display: none;
  }

  .stb-title-block {
    flex: 1;
  }

  .stb-title {
    flex: 1;
    min-width: 0;
    max-width: none;
  }

  .stb-status {
    flex-shrink: 0;
  }

  .stb-btn {
    flex: 0 0 auto;
  }
}
</style>

<style>
/* Non-scoped: dropdown lives in body via Teleport */
.stb-bd {
  position: fixed;
  inset: 0;
  z-index: 9990;
}

.stb-dd {
  position: fixed;
  z-index: 9991;
  min-width: 180px;
  background: #fff;
  border: 1px solid rgba(0,0,0,0.1);
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.12);
  padding: 4px;
  display: flex;
  flex-direction: column;
}

.stb-dd__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 7px 10px;
  border: none;
  background: transparent;
  border-radius: 5px;
  font-size: 13px;
  color: #18181b;
  cursor: pointer;
  text-align: left;
  gap: 16px;
}

.stb-dd__item:hover:not(:disabled) { background: #f4f4f5; }

.stb-dd__item:disabled,
.stb-dd__item--disabled {
  color: #a1a1aa;
  cursor: not-allowed;
  opacity: 0.58;
}

.stb-dd__label { flex: 1; }

.stb-dd__shortcut {
  font-size: 11px;
  color: #a1a1aa;
  white-space: nowrap;
}

.stb-dd__sep {
  height: 1px;
  background: #e4e4e7;
  margin: 3px 4px;
}
</style>

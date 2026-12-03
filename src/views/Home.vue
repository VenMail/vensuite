<template>
  <div v-if="isAuthenticated" :class="homeContainerClass">
    <div v-if="fileStore.isSyncing" class="loading-bar">
      <div class="loading-progress"></div>
    </div>

    <div class="flex-1 flex flex-col gap-4 sm:gap-6 p-3 sm:p-4 md:p-6 overflow-hidden">
      <WorkspaceTopBar
        :title="currentTitle"
        :subtitle="homeSubtitle"
        :breadcrumbs="breadcrumbs"
        :can-navigate-up="canNavigateUp"
        :actions="topBarActions"
        collapsible
        :has-selection="selectedFiles.size > 0"
        :selected-count="selectedFiles.size"
        @navigate-up="handleNavigateUp"
        @navigate-breadcrumb="handleBreadcrumbNavigate"
      >
        <template #stats>
          <div class="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
            <span>{{ $t('WorkspaceExtra.item_count', { count: sortedItems.length }) }}</span>
            <span v-if="selectedFiles.size > 0">&middot; {{ $t('WorkspaceExtra.selected_count', { count: selectedFiles.size }) }}</span>
          </div>
        </template>

        <template #extra>
          <div class="flex flex-col sm:flex-row md:flex-row lg:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto md:w-auto lg:w-auto">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" class="border-slate-200 bg-white/80 text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100 dark:hover:bg-slate-800">
                  <ArrowUpDown class="h-4 w-4 mr-2" />
                  {{ $t('Commons.button.sort') }}: {{ sortLabel }}
                  <ChevronDown class="h-4 w-4 ml-2" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  v-for="option in sortOptions"
                  :key="option.value"
                  @click="handleSort(option.value)"
                >
                  <Check v-if="sortBy === option.value" class="mr-2 h-4 w-4" />
                  <span>{{ option.label }}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <div class="flex items-center gap-1 rounded-[0.65rem] border border-slate-200/80 bg-slate-100/80 p-1 dark:border-slate-700/70 dark:bg-slate-800/70">
              <Button
                v-for="option in viewControls"
                :key="option.value"
                variant="ghost"
                size="sm"
                :class="option.active ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'"
                @click="handleViewChange(option.value)"
              >
                <component v-if="option.icon" :is="option.icon" class="h-4 w-4" />
                <span v-else>{{ option.label }}</span>
              </Button>
            </div>
          </div>
        </template>

        <template #insights>
          <section class="grid gap-4 rounded-xl border border-slate-200/80 bg-white/65 p-4 shadow-sm backdrop-blur-sm dark:border-slate-700/80 dark:bg-slate-950/45 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-xs font-extrabold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">{{ $t('WorkspaceExtra.file_summary') }}</span>
              <span
                class="rounded-full px-2.5 py-1 text-xs font-bold"
                :class="fileStore.isOnline ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200' : 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200'"
              >
                {{ workspaceStatusLabel }}
              </span>
            </div>

            <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div v-for="stat in workspaceStats" :key="stat.label" class="min-w-20 rounded-lg border border-slate-200/80 bg-white/75 px-3 py-2.5 dark:border-slate-700/70 dark:bg-slate-900/70">
                <span class="block text-lg font-extrabold text-slate-950 dark:text-white">{{ stat.value }}</span>
                <span class="mt-0.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{{ stat.label }}</span>
              </div>
              <div class="min-w-20 rounded-lg border border-slate-200/80 bg-white/75 px-3 py-2.5 dark:border-slate-700/70 dark:bg-slate-900/70">
                <span class="block text-lg font-extrabold text-slate-950 dark:text-white">{{ selectedFiles.size }}</span>
                <span class="mt-0.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{{ $t('WorkspaceExtra.selected') }}</span>
              </div>
            </div>
          </section>
        </template>

        <template #action-new>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon" :class="actionIconClass" :title="$t('WorkspaceExtra.create_item')" :aria-label="$t('WorkspaceExtra.create_item')">
                <Plus class="h-5 w-5 text-primary-600" />
              </Button>
            </DialogTrigger>
            <DialogContent
              :class="['rounded-lg shadow-2xl border', 'bg-white border-gray-200 dark:bg-gray-800 dark:border-gray-700']"
            >
              <DialogHeader>
                <DialogTitle class="text-xl font-semibold text-gray-800 dark:text-gray-100">
                  {{ $t('Views.Home.heading.create_in_workspace') }}
                </DialogTitle>
              </DialogHeader>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 p-2">
                <Button
                  variant="outline"
                  :class="['h-24 flex flex-col items-center justify-center', 'hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-primary-400']"
                  @click="createNewDocument"
                >
                  <FileText class="w-8 h-8 text-primary-600" />
                  <span class="mt-2 text-sm font-medium">{{ $t('Commons.button.new_document') }}</span>
                </Button>
                <Button
                  variant="outline"
                  :class="['h-24 flex flex-col items-center justify-center', 'hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-primary-400']"
                  @click="createNewSpreadsheet"
                >
                  <TableIcon class="w-8 h-8 text-primary-600" />
                  <span class="mt-2 text-sm font-medium">{{ $t('Commons.button.new_spreadsheet') }}</span>
                </Button>
                <Button
                  variant="outline"
                  :class="['h-24 flex flex-col items-center justify-center', 'hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-primary-400']"
                  @click="createNewPresentation"
                >
                  <Presentation class="w-8 h-8 text-primary-600" />
                  <span class="mt-2 text-sm font-medium">{{ $t('Commons.button.new_presentation') }}</span>
                </Button>
                <Button
                  variant="outline"
                  :class="['h-24 flex flex-col items-center justify-center', 'hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-primary-400']"
                  @click="createNewForm"
                >
                  <FolderKanban class="w-8 h-8 text-primary-600" />
                  <span class="mt-2 text-sm font-medium">{{ $t('Commons.button.new_form') }}</span>
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </template>
      </WorkspaceTopBar>

      <ScrollArea
        :class="[
          'flex-1 min-h-0 rounded-lg border overflow-hidden',
          'bg-white/90 border-slate-200/80 dark:bg-slate-900/80 dark:border-slate-700/80'
        ]"
      >
        <div v-if="sortedItems.length > 0">
          <div
            v-if="viewMode === 'list'"
            :class="['flex items-center gap-3 px-4 py-3 border-b', 'border-gray-200 dark:border-gray-700']"
          >
            <input
              type="checkbox"
              :checked="isAllSelected"
              :indeterminate="isSomeSelected"
              @change="toggleSelectAll"
              class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            <span class="text-sm font-medium text-gray-700 dark:text-gray-300">
              {{ isAllSelected ? $t('Commons.text.deselect_all') : $t('Commons.label.select_all') }}
            </span>
          </div>

          <div
            v-else
            :class="['flex items-center justify-between px-4 py-3 border-b', 'border-gray-200 dark:border-gray-700']"
          >
            <Button
              variant="ghost"
              size="sm"
              @click="toggleSelectAll"
              class="flex items-center gap-2 hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              <input
                type="checkbox"
                :checked="isAllSelected"
                :indeterminate="isSomeSelected"
                @click.stop
                class="rounded border-gray-300 text-primary-600 focus:ring-primary-500 pointer-events-none"
              />
              <span class="text-sm font-medium text-gray-700 dark:text-gray-300">
                {{ isAllSelected ? $t('Commons.text.deselect_all') : $t('Commons.label.select_all') }}
              </span>
            </Button>
            <span class="text-xs text-gray-500 dark:text-gray-400">
              {{ $t('WorkspaceExtra.item_count', { count: sortedItems.length }) }}
            </span>
          </div>

          <div class="p-2 sm:p-4 lg:p-6">
            <div
              :class="{
                'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4': viewMode === 'grid',
                'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3': viewMode === 'thumbnail',
                'space-y-1': viewMode === 'list'
              }"
            >
              <FileItem
                v-for="item in sortedItems"
                :key="item.id"
                :file="item"
                :view-mode="viewMode"
                :is-selected="selectedFiles.has(item.id || '')"
                @select-file="handleSelect"
                @open-file="openFile"
                @contextmenu-file="(e) => openContextMenu(e)"
              />
            </div>
          </div>
        </div>

        <div v-else class="empty-state">
          <div class="empty-icon-wrapper">
            <FolderOpen class="empty-icon" />
          </div>
          <h3 class="empty-title">{{ $t('Views.Home.heading.no_files_found') }}</h3>
          <p class="empty-description">{{ $t('Views.Home.text.get_started_by_creating') }}</p>
          <div class="empty-actions">
            <Button class="bg-primary-600 hover:bg-primary-700" @click="createNewDocument">
              <Plus class="mr-2 h-4 w-4" />
              {{ $t('Commons.button.new_document') }}
            </Button>
            <Button class="bg-green-600 hover:bg-green-700" @click="createNewSpreadsheet">
              <Plus class="mr-2 h-4 w-4" />
              {{ $t('Commons.button.new_spreadsheet') }}
            </Button>
            <Button variant="outline" class="border-gray-300 hover:border-gray-400" @click="openUploadDialog">
              <Upload class="mr-2 h-4 w-4" />
              {{ $t('Commons.button.upload_files') }}
            </Button>
          </div>
        </div>
      </ScrollArea>
    </div>

    <FileUploader
      v-if="isUploadDialogOpen"
      @close="isUploadDialogOpen = false"
      @upload="handleUploadComplete"
      :folder-id="currentFolderId"
      :file-type-filter="'all'"
    />

    <FileContextMenu
      v-if="contextMenuState.visible"
      :state="contextMenuState"
      :actions="contextMenuActions"
    />

    <!-- Media Viewer -->
    <MediaViewer
      :is-open="isMediaViewerOpen"
      :current-file="currentMediaFile"
      :files="viewableMediaFiles"
      :current-index="currentMediaIndex"
      @close="closeMediaViewer"
      @download="handleMediaDownload"
      @navigate="handleMediaViewerNavigate"
    />
  </div>

  <Landing v-else />
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { currentLocale, t } from '@/i18n'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/store/auth'
import { useFileStore } from '@/store/files'
import { useExplorerNavigation } from '@/composables/useExplorerNavigation'
import {
  useFileExplorer,
  type ContextMenuAction,
  type ContextMenuBuilderContext
} from '@/composables/useFileExplorer'
import { toast } from '@/composables/useToast'
import axios from 'axios'
import {
  Plus,
  FolderOpen,
  Upload,
  FolderPlus as FolderPlusIcon,
  FileText,
  FolderKanban,
  ChevronDown,
  ArrowUpDown,
  Grid,
  List,
  LayoutGrid,
  Check,
  Edit,
  Download,
  Trash2,
  X,
  TableIcon,
  Presentation
} from 'lucide-vue-next'
import Button from '@/components/ui/button/Button.vue'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { ScrollArea } from '@/components/ui/scroll-area'
import FileItem from '@/components/FileItem.vue'
import FileContextMenu from '@/components/FileContextMenu.vue'
import FileUploader from '@/components/FileUploader.vue'
import WorkspaceTopBar from '@/components/layout/WorkspaceTopBar.vue'
import MediaViewer from '@/components/media/MediaViewer.vue'
import Landing from './Landing.vue'
import type { FileData } from '@/types'
import { useMediaTypes } from '@/composables/useMediaTypes'
import { summarizeWorkspaceFiles } from '@/lib/workspaceInsights'

const router = useRouter()
const authStore = useAuthStore()
const fileStore = useFileStore()
const { isAuthenticated } = storeToRefs(authStore)
const { isMediaFile, isViewable } = useMediaTypes()

type HomeViewMode = 'grid' | 'list' | 'thumbnail'
type HomeSort = 'name' | 'date'

type SortOption = { value: HomeSort; label: string }
type ViewModeOption = { value: HomeViewMode; icon?: unknown; label: string; active: boolean }
type GlobalSearchPayload = {
  query?: string
  filters?: string[]
  context?: string
}

const viewMode = ref<HomeViewMode>('grid')
const sortBy = ref<HomeSort>('date')
const searchQuery = ref('')
const globalTypeFilters = ref<string[]>([])
const isUploadDialogOpen = ref(false)

// Media viewer state
const isMediaViewerOpen = ref(false)
const currentMediaFile = ref<FileData | null>(null)
const currentMediaIndex = ref(0)

const {
  currentFolderId,
  breadcrumbs,
  currentTitle,
  canNavigateUp,
  openFolder,
  navigateToBreadcrumb,
  navigateUp,
  refresh
} = useExplorerNavigation({
  rootTitle: t('WorkspaceExtra.all_files'),
  onNavigate: () => clearSelection()
})

watch(currentLocale, () => {
  if (breadcrumbs.value[0]?.id === null) breadcrumbs.value[0].title = t('WorkspaceExtra.all_files')
})

const homeSubtitle = ''

const itemsInCurrentFolder = computed(() => {
  const folderId = currentFolderId.value
  return fileStore.allFiles.filter((f: FileData) =>
    folderId ? f.folder_id === folderId : !f.folder_id
  )
})

const fileMatchesTypeFilter = (file: FileData, filter: string) => {
  const type = (file.file_type || '').toLowerCase()

  switch (filter) {
    case 'documents':
      return !file.is_folder && ['doc', 'docx', 'txt', 'rtf', 'pdf'].includes(type)
    case 'spreadsheets':
      return !file.is_folder && ['xls', 'xlsx', 'csv', 'ods'].includes(type)
    case 'media':
      return !file.is_folder && isMediaFile(type)
    case 'folders':
      return Boolean(file.is_folder)
    default:
      return !file.is_folder && type === filter
  }
}

const filteredItems = computed(() => {
  let files = [...itemsInCurrentFolder.value]
  const query = searchQuery.value.trim().toLowerCase()

  if (query) {
    files = files.filter((file) => {
      const title = (file.title || '').toLowerCase()
      const name = (file.file_name || '').toLowerCase()
      const type = (file.file_type || '').toLowerCase()
      return title.includes(query) || name.includes(query) || type.includes(query)
    })
  }

  if (globalTypeFilters.value.length > 0) {
    files = files.filter((file) =>
      globalTypeFilters.value.some((filter) => fileMatchesTypeFilter(file, filter))
    )
  }

  return files
})

// Filter media files that can be viewed in the media viewer
const viewableMediaFiles = computed(() => {
  return filteredItems.value.filter(file => 
    !file.is_folder && isMediaFile(file.file_type) && isViewable(file.file_type)
  )
})

const sortedItems = computed(() => {
  const list = [...filteredItems.value]
  if (sortBy.value === 'date') {
    return list.sort((a, b) => {
      const aTime = new Date(a.last_viewed || a.updated_at || a.created_at || 0).getTime()
      const bTime = new Date(b.last_viewed || b.updated_at || b.created_at || 0).getTime()
      return bTime - aTime
    })
  }
  return list.sort((a, b) => (a.title || '').localeCompare(b.title || ''))
})

const workspaceSummary = computed(() => summarizeWorkspaceFiles(fileStore.allFiles))

const workspaceStats = computed(() => [
  { label: t('Commons.text.files'), value: workspaceSummary.value.files },
  { label: t('Commons.text.documents'), value: workspaceSummary.value.documents },
  { label: t('Commons.text.sheets'), value: workspaceSummary.value.sheets }
])

const workspaceStatusLabel = computed(() => {
  if (fileStore.isSyncing) return t('WorkspaceExtra.syncing')
  return fileStore.isOnline ? t('WorkspaceExtra.online') : t('Commons.text.offline')
})

function buildContextMenuActions({
  selectedIds,
  selectedFiles: selectedFileItems,
  close
}: ContextMenuBuilderContext): ContextMenuAction[] {
  if (selectedIds.length === 0) return []
  const hasFiles = selectedFileItems.some((f) => f && !f.is_folder)
  const actions: ContextMenuAction[] = []

  if (selectedIds.length === 1) {
    actions.push(
      {
        label: t('Commons.button.open'),
        icon: FolderOpen,
        action: () => {
          if (selectedIds[0]) openFile(selectedIds[0])
          close()
        }
      },
      {
        label: t('Commons.button.rename'),
        icon: Edit,
        action: () => {
          handleRename()
          close()
        }
      }
    )
  }

  if (hasFiles) {
    actions.push({
      label: `${t('Commons.button.download')} ${selectedIds.length > 1 ? `(${selectedIds.length})` : ''}`.trim(),
      icon: Download,
      action: () => {
        handleBulkDownload()
        close()
      }
    })
  }

  actions.push({
    label: `${t('Commons.button.delete')} ${selectedIds.length > 1 ? `(${selectedIds.length})` : ''}`.trim(),
    icon: Trash2,
    action: () => {
      handleBulkDelete()
      close()
    }
  })

  return actions
}

const {
  selectedFiles,
  isAllSelected,
  isSomeSelected,
  handleSelect,
  toggleSelectAll,
  clearSelection,
  handleContextMenu: openContextMenu,
  contextMenuState,
  contextMenuActions,
  closeContextMenu
} = useFileExplorer({
  getFiles: () => sortedItems.value,
  buildContextMenuActions
})

const sortOptions = computed<SortOption[]>(() => [
  { value: 'name', label: t('Commons.button.name') },
  { value: 'date', label: t('Commons.button.date') }
])
const sortLabel = computed(() => (sortBy.value === 'date' ? t('Commons.button.date') : t('Commons.button.name')))

const viewControls = computed<ViewModeOption[]>(() => [
  { value: 'grid', icon: Grid, label: t('FormWorkspace.grid'), active: viewMode.value === 'grid' },
  { value: 'list', icon: List, label: t('FormWorkspace.list'), active: viewMode.value === 'list' },
  { value: 'thumbnail', icon: LayoutGrid, label: t('WorkspaceExtra.thumbnail'), active: viewMode.value === 'thumbnail' }
])

const actionIconClass =
  'relative group rounded-full transition-all duration-200 shrink-0 hover:bg-gray-100 dark:hover:bg-gray-700'

function iconActionProps(label: string) {
  return {
    variant: 'ghost' as const,
    size: 'icon' as const,
    class: actionIconClass,
    title: label,
    'aria-label': label
  }
}

const firstSelectedId = computed(() =>
  selectedFiles.value.size > 0 ? Array.from(selectedFiles.value)[0] : null
)

const topBarActions = computed(() => {
  const actions = [
    {
      key: 'create-folder',
      icon: FolderPlusIcon,
      component: Button,
      props: iconActionProps(t('WorkspaceExtra.create_folder')),
      onClick: createNewFolder,
      requiresSelection: false
    },
    {
      key: 'upload',
      icon: Upload,
      component: Button,
      props: iconActionProps(t('WorkspaceExtra.upload_files')),
      onClick: openUploadDialog,
      requiresSelection: false
    },
    {
      key: 'new',
      component: 'div',
      slot: 'new',
      requiresSelection: false
    }
  ]

  if (selectedFiles.value.size > 0) {
    if (selectedFiles.value.size === 1 && firstSelectedId.value) {
      actions.push(
        {
          key: 'open',
          icon: FolderOpen,
          component: Button,
          props: iconActionProps(t('WorkspaceExtra.open_selected')),
          onClick: () => openFile(firstSelectedId.value as string),
          requiresSelection: true
        },
        {
          key: 'rename',
          icon: Edit,
          component: Button,
          props: iconActionProps(t('WorkspaceExtra.rename_selected')),
          onClick: handleRename,
          requiresSelection: true
        }
      )
    }
    actions.push(
      {
        key: 'download',
        icon: Download,
        component: Button,
        props: iconActionProps(t('WorkspaceExtra.download_selected')),
        onClick: handleBulkDownload,
        requiresSelection: true
      },
      {
        key: 'delete',
        icon: Trash2,
        component: Button,
        props: iconActionProps(t('WorkspaceExtra.trash_selected')),
        onClick: handleBulkDelete,
        requiresSelection: true
      },
      {
        key: 'clear',
        icon: X,
        component: Button,
        props: iconActionProps(t('WorkspaceExtra.clear_selection')),
        onClick: () => clearSelection(),
        requiresSelection: true
      }
    )
  }

  return actions
})

const homeContainerClass = computed(() => [
  'h-full min-h-0 text-gray-900 transition-colors duration-200',
  'bg-transparent',
  'dark:text-slate-100',
  'flex flex-col'
])

function handleSort(sort: HomeSort) {
  sortBy.value = sort
  clearSelection()
}

function handleViewChange(mode: HomeViewMode) {
  viewMode.value = mode
}

async function handleNavigateUp() {
  await navigateUp()
}

async function handleBreadcrumbNavigate(index: number) {
  await navigateToBreadcrumb(index)
}

function createNewDocument() {
  router.push('/docs/new')
}

function createNewSpreadsheet() {
  router.push('/sheets/new')
}

function createNewPresentation() {
  router.push('/slides/new')
}

function createNewForm() {
  router.push({ name: 'form-template', params: { template: 'blank' } })
}

async function createNewFolder() {
  try {
    const result = await fileStore.makeFolder({
      title: t('Commons.text.new_folder'),
      is_folder: true,
      folder_id: currentFolderId.value,
      file_type: 'folder'
    } as FileData)
    if (result?.id) {
      toast.success(t('WorkspaceExtra.folder_created'))
      await refresh()
    }
  } catch {
    toast.error(t('Composables.UseFileManager.toast.failed_to_create_folder'))
  }
}

function openUploadDialog() {
  isUploadDialogOpen.value = true
}

async function handleUploadComplete() {
  isUploadDialogOpen.value = false
  await refresh()
}

async function openFile(id: string) {
  const file = fileStore.allFiles.find((f) => f.id === id)
  if (!file) return
  if (file.is_folder) {
    await openFolder(id, file.title)
    return
  }
  
  // Check if it's a viewable media file
  if (isMediaFile(file.file_type) && isViewable(file.file_type)) {
    const index = viewableMediaFiles.value.findIndex(f => f.id === id)
    if (index !== -1) {
      currentMediaFile.value = file
      currentMediaIndex.value = index
      isMediaViewerOpen.value = true
      return
    }
  }
  
  const ext = file.file_type?.toLowerCase()
  if (['doc', 'docx', 'txt', 'rtf'].includes(ext || '')) {
    router.push(`/docs/${id}`)
  } else if (['xls', 'xlsx', 'csv', 'ods'].includes(ext || '')) {
    router.push(`/sheets/${id}`)
  } else if (['ppt', 'pptx'].includes(ext || '')) {
    router.push(`/slides/${id}`)
  } else if (ext === 'pdf') {
    router.push({ name: 'file', params: { id } })
  } else if (file.file_public_url || file.file_url) {
    window.open(file.file_public_url || file.file_url || '', '_blank', 'noopener,noreferrer')
  } else {
    toast.error(t('WorkspaceExtra.cannot_open'))
  }
}

async function handleBulkDelete() {
  try {
    const results = await Promise.all(Array.from(selectedFiles.value).map((id) => fileStore.moveToTrash(id)))
    if (results.some((success) => !success)) throw new Error('Failed to move one or more items to trash')
    clearSelection()
    await refresh()
    toast.success(t('WorkspaceExtra.moved_to_trash'))
  } catch {
    toast.error(t('WorkspaceExtra.delete_failed'))
  }
}

function handleBulkDownload() {
  const files = Array.from(selectedFiles.value)
    .map(id => sortedItems.value.find(f => f.id === id))
    .filter((file): file is FileData => Boolean(file && !file.is_folder))

  files.forEach(file => {
    const url = file.download_url || file.file_public_url || file.file_url
    if (!url) return

    const token = fileStore.getToken()
    const isApiDownload = typeof url === 'string' && url.includes('/app-files/') && url.includes('/download')

    if (token && isApiDownload) {
      axios
        .get(url, {
          responseType: 'blob',
          headers: { Authorization: `Bearer ${token}` },
        })
        .then((res) => {
          const blob = res.data as Blob
          const blobUrl = URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.href = blobUrl
          link.download = file.file_name || file.title
          document.body.appendChild(link)
          link.click()
          document.body.removeChild(link)
          URL.revokeObjectURL(blobUrl)
        })
        .catch(() => {
          toast.error(t('WorkspaceExtra.download_failed', { name: file.title }))
        })
      return
    }

    const link = document.createElement('a')
    link.href = url
    link.download = file.file_name || file.title
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  })
  
  if (files.length > 0) {
    toast.success(t('WorkspaceExtra.downloading', { count: files.length }))
  }
}

function handleRename() {
  if (selectedFiles.value.size === 1) {
    const id = Array.from(selectedFiles.value)[0]
    const el = document.getElementById(`fileItem-${id}`)
    if (el) {
      el.dispatchEvent(new CustomEvent('start-rename'))
    }
  }
}

function handleGlobalSearch(event: Event) {
  const detail = (event as CustomEvent<GlobalSearchPayload>).detail || {}
  searchQuery.value = detail.query || ''
  globalTypeFilters.value = Array.isArray(detail.filters) ? detail.filters : []
  clearSelection()
}

// Media viewer handlers
function closeMediaViewer() {
  isMediaViewerOpen.value = false
  currentMediaFile.value = null
  currentMediaIndex.value = 0
}

function handleMediaViewerNavigate(index: number) {
  if (index >= 0 && index < viewableMediaFiles.value.length) {
    currentMediaIndex.value = index
    currentMediaFile.value = viewableMediaFiles.value[index]
  }
}

function handleMediaDownload(file: FileData) {
  const url = file.download_url || file.file_public_url || file.file_url
  if (!url) return

  const token = fileStore.getToken()
  const isApiDownload = typeof url === 'string' && url.includes('/app-files/') && url.includes('/download')

  if (token && isApiDownload) {
    axios
      .get(url, {
        responseType: 'blob',
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        const blob = res.data as Blob
        const blobUrl = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = blobUrl
        link.download = file.file_name || file.title
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(blobUrl)
        toast.success(t('WorkspaceExtra.downloaded', { name: file.title }))
      })
      .catch(() => {
        toast.error(t('WorkspaceExtra.download_failed', { name: file.title }))
      })
    return
  }

  const link = document.createElement('a')
  link.href = url
  link.download = file.file_name || file.title
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  toast.success(t('WorkspaceExtra.downloaded', { name: file.title }))
}

function handleOutsideClick(event: MouseEvent) {
  const target = event.target as HTMLElement
  if (!target.closest('.file-item') && !target.closest('.context-menu')) {
    clearSelection()
  }
  if (!target.closest('#context-menu')) {
    closeContextMenu()
  }
}

onMounted(async () => {
  document.title = currentTitle.value
  document.addEventListener('click', handleOutsideClick)
  window.addEventListener('global-search', handleGlobalSearch)
  
  const offline = fileStore.loadOfflineDocuments()
  if (!fileStore.isOnline) {
    fileStore.allFiles = offline
  }
  if (fileStore.isOnline) {
    const online = await fileStore.loadDocuments(true)
    const merged = new Map<string, FileData>()
    offline.forEach((d) => d.id && merged.set(d.id, d))
    online.forEach((d) => d.id && merged.set(d.id, d))
    fileStore.allFiles = Array.from(merged.values())
  }
  currentFolderId.value = null
  breadcrumbs.value = [{ id: null, title: t('WorkspaceExtra.all_files') }]
  clearSelection()
})

watch(currentTitle, (t) => {
  document.title = t
})

onUnmounted(() => {
  document.removeEventListener('click', handleOutsideClick)
  window.removeEventListener('global-search', handleGlobalSearch)
})
</script>

<style scoped>
.loading-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 0.25rem;
  z-index: 50;
  overflow: hidden;
  background-color: rgb(229 231 235);
}
.dark .loading-bar {
  background-color: rgb(55 65 81);
}
.loading-progress {
  height: 100%;
  background-color: rgb(37 99 235);
  width: 30%;
  animation: loading 2s infinite ease-in-out;
}
.dark .loading-progress {
  background-color: rgb(59 130 246);
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  text-align: center;
}

@media (min-width: 640px) {
  .empty-state {
    padding: 4rem;
  }
}
.empty-icon-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 4rem;
  height: 4rem;
  border-radius: 9999px;
  margin-bottom: 1.5rem;
  background-color: rgb(243 244 246);
}
@media (min-width: 640px) {
  .empty-icon-wrapper {
    width: 5rem;
    height: 5rem;
  }
}
.dark .empty-icon-wrapper {
  background-color: rgb(55 65 81);
}
.empty-icon {
  width: 2rem;
  height: 2rem;
  color: rgb(37 99 235);
}
@media (min-width: 640px) {
  .empty-icon {
    width: 2.5rem;
    height: 2.5rem;
  }
}
.dark .empty-icon {
  color: rgb(59 130 246);
}
.empty-title {
  font-size: 1.125rem;
  font-weight: 700;
  margin-bottom: 0.5rem;
  color: rgb(17 24 39);
}
@media (min-width: 640px) {
  .empty-title {
    font-size: 1.25rem;
  }
}
.dark .empty-title {
  color: rgb(243 244 246);
}
.empty-description {
  font-size: 0.875rem;
  margin-bottom: 1.5rem;
  max-width: 28rem;
  color: rgb(107 114 128);
}
@media (min-width: 640px) {
  .empty-description {
    margin-bottom: 2rem;
  }
}
.dark .empty-description {
  color: rgb(156 163 175);
}
.empty-actions {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  justify-content: center;
  width: 100%;
}
@media (min-width: 640px) {
  .empty-actions {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 1rem;
    width: auto;
  }
}

@keyframes loading {
  0% {
    transform: translateX(-100%);
  }
  50% {
    transform: translateX(100%);
  }
  100% {
    transform: translateX(300%);
  }
}
</style>

<template>
  <div
    :class="[
      'h-full min-h-0 flex flex-col overflow-hidden text-gray-900 transition-colors duration-200',
      'bg-gradient-to-br from-gray-50 to-gray-100',
      'dark:bg-gradient-to-br dark:from-gray-900 to-gray-800'
    ]"
  >
    <!-- Loading bar -->
    <div v-if="fileStore.isSyncing" class="loading-bar">
      <div class="loading-progress"></div>
    </div>

    <!-- File browser -->
    <div class="flex-1 min-h-0 flex flex-col gap-4 sm:gap-6 p-3 sm:p-4 md:p-6 overflow-hidden">
      <WorkspaceTopBar
        :title="currentTitle"
        :subtitle="documentsSubtitle"
        :breadcrumbs="breadcrumbs"
        :can-navigate-up="canNavigateUp"
        :actions="topBarActions"
        :has-selection="selectedFiles.size > 0"
        :selected-count="selectedFiles.size"
        @navigate-up="handleNavigateUp"
        @navigate-breadcrumb="handleBreadcrumbNavigate"
      >
        <template #stats>
          <div
            class="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300"
          >
            <span>{{ $t('SurfaceCopy.item_count', { count: sortedDocuments.length }) }}</span>
            <span v-if="selectedFiles.size > 0">&middot; {{ $t('WorkspaceMicrocopy.selected_count', { count: selectedFiles.size }) }}</span>
          </div>
        </template>

        <template #extra>
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  class="border-gray-300 dark:border-gray-600 dark:text-gray-100"
                >
                  <ArrowUpDown class="h-4 w-4 mr-2" />
                  {{ $t('SurfaceCopy.sort_by', { value: sortLabel }) }}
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

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  class="border-gray-300 dark:border-gray-600 dark:text-gray-100"
                >
                  <Filter class="h-4 w-4 mr-2" />
                  {{ activeFilterLabel }}
                  <ChevronDown class="h-4 w-4 ml-2" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  v-for="filter in filterOptions"
                  :key="filter.value"
                  @click="handleFilter(filter.value)"
                >
                  <Check v-if="currentFilter === filter.value" class="mr-2 h-4 w-4" />
                  <span>{{ filter.label }}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <div class="flex items-center gap-2 bg-gray-100 dark:bg-gray-800 rounded-lg p-1">
              <Button
                v-for="option in viewControls"
                :key="option.value"
                variant="ghost"
                size="sm"
                :class="option.active ? 'bg-white dark:bg-gray-700 shadow-sm' : ''"
                :aria-label="option.label"
                :title="option.label"
                @click="handleViewChange(option.value)"
              >
                <component v-if="option.icon" :is="option.icon" class="h-4 w-4" />
                <span v-else>{{ option.label }}</span>
              </Button>
            </div>
          </div>
        </template>

        <template #action-new-document>
          <Dialog>
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                :class="actionIconClass"
                :title="$t('Views.Documents.heading.create_new_document')"
                :aria-label="$t('Views.Documents.heading.create_new_document')"
              >
                <Plus class="h-5 w-5 text-primary-600" />
              </Button>
            </DialogTrigger>
            <DialogContent
              :class="[
                'rounded-lg shadow-2xl border',
                'bg-white border-gray-200 dark:bg-gray-800 dark:border-gray-700'
              ]"
            >
              <DialogHeader>
                <DialogTitle
                  :class="[
                    'text-xl font-semibold text-gray-800 dark:text-gray-100',
                  ]"
                >
                  {{$t('Views.Documents.heading.create_new_document')}}
                </DialogTitle>
              </DialogHeader>
              <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 gap-3 sm:gap-4 p-2">
                <Button
                  v-for="template in documentTemplates"
                  :key="template.name"
                  variant="outline"
                  :class="[
                    'h-24 flex flex-col items-center justify-center transition-all',
                    'hover:bg-gray-50 hover:border-primary-400 dark:hover:bg-gray-700 dark:hover:border-primary-400',
                  ]"
                  @click="createNewDocument(template.slug)"
                >
                  <component :is="template.icon" class="w-8 h-8 text-primary-600" />
                  <span class="mt-2 text-sm font-medium text-gray-800 dark:text-gray-100">{{ template.name }}</span>
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </template>
      </WorkspaceTopBar>

      <!-- Template previews -->
      <div
        class="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white/80 dark:bg-gray-900/70 backdrop-blur shadow-sm overflow-hidden group hover:shadow-lg transition-all duration-300"
      >
        <div class="flex items-center justify-between px-3 sm:px-4 md:px-6 py-2 sm:py-3 border-b border-gray-200/70 dark:border-gray-800/70">
          <div>
            <p class="text-xs uppercase tracking-wide text-primary-600 dark:text-primary-400 font-semibold">
              {{$t('Views.Documents.heading.start_a_new_document')}}
            </p>
            <p class="text-sm text-gray-600 dark:text-gray-300">{{$t('Views.Documents.text.choose_a_template_or_start_blank')}}</p>
          </div>
          <Button variant="ghost" size="sm" class="text-primary-600" @click="createNewDocument('blank')">
            <Plus class="h-4 w-4 mr-1" /> {{$t('Commons.button.blank')}}
          </Button>
        </div>
        <div class="relative">
          <div class="absolute inset-0 bg-gradient-to-r from-gray-50/90 via-white/70 to-gray-50/90 dark:from-gray-900/80 dark:via-gray-900/40 dark:to-gray-900/80 blur-xl opacity-70 group-hover:opacity-0 transition-opacity duration-300 pointer-events-none"></div>
          <div class="template-preview-scroll overflow-x-auto px-2 sm:px-3 md:px-5 py-3 sm:py-4 space-x-3 sm:space-x-4 flex">
            <div
              v-for="template in documentTemplates"
              :key="template.name"
              class="w-40 sm:w-44 min-w-[10rem] sm:min-w-[11rem] rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-lg"
              @click="createNewDocument(template.slug)"
            >
              <div
                class="h-32 relative overflow-hidden"
                :style="template.previewStyle"
              >
                <div class="absolute inset-0 mix-blend-overlay opacity-70"></div>
                <div class="absolute top-3 left-3 text-xs text-white/90 font-semibold bg-black/20 px-2 py-1 rounded">
                  {{ template.badge }}
                </div>
              </div>
              <div class="px-3 py-3 space-y-1">
                <p class="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">{{ template.name }}</p>
                <p class="text-xs text-gray-500 dark:text-gray-400 truncate">{{ template.subtitle }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Content area -->
      <ScrollArea
        :class="[
          'flex-1 min-h-0 rounded-lg shadow-sm border',
          'bg-white border-gray-200 dark:bg-gray-800 dark:border-gray-700',
        ]"
      >
        <div v-if="sortedDocuments.length > 0">
          <!-- Select All header for list view -->
          <div
            v-if="viewMode === 'list'"
            :class="[
              'flex items-center gap-3 px-4 py-3 border-b',
              'border-gray-200 dark:border-gray-700',
            ]"
          >
            <input
              type="checkbox"
              :checked="isAllSelected"
              :indeterminate="isSomeSelected"
              @change="toggleSelectAll"
              class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            <span
              :class="[
                'text-sm font-medium text-gray-800 dark:text-gray-100',
              ]"
            >
              {{ isAllSelected ? $t('Commons.text.deselect_all') : $t('Commons.label.select_all') }}
            </span>
          </div>

          <!-- Select All button for grid view -->
          <div
            v-else-if="viewMode === 'grid'"
            :class="[
              'flex items-center justify-between px-4 py-3 border-b',
              'border-gray-200 dark:border-gray-700',
            ]"
          >
            <Button
              variant="ghost"
              size="sm"
              @click="toggleSelectAll"
              :class="[
                'flex items-center gap-2',
                'hover:bg-gray-100 dark:hover:bg-gray-700',
              ]"
            >
              <input
                type="checkbox"
                :checked="isAllSelected"
                :indeterminate="isSomeSelected"
                @click.stop
                class="rounded border-gray-300 text-primary-600 focus:ring-primary-500 pointer-events-none"
              />
              <span
                :class="[
                  'text-sm font-medium text-gray-800 dark:text-gray-100',
                ]"
              >
                {{ isAllSelected ? $t('Commons.text.deselect_all') : $t('Commons.label.select_all') }}
              </span>
            </Button>

            <!-- Optional: Show count of total files -->
            <span
              :class="['text-xs', 'text-gray-500 dark:text-gray-400']"
            >
              {{ sortedDocuments.length }} document{{
                sortedDocuments.length !== 1 ? "s" : ""
              }}
            </span>
          </div>

          <div class="p-2 sm:p-4 lg:p-6">
            <div
              :class="{
                'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4':
                  viewMode === 'grid',
                'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3':
                  viewMode === 'thumbnail',
                'space-y-1': viewMode === 'list',
              }"
            >
              <FileItem
                v-for="item in sortedDocuments"
                :key="item.id"
                :file="item"
                :viewMode="viewMode"
                :isSelected="selectedFiles.has(item.id || '')"
                @select-file="handleSelect"
                @open-file="openFile"
                @contextmenu-file="(event) => openContextMenu(event)"
              />
            </div>
          </div>
        </div>

        <!-- Empty state -->
        <div v-else class="empty-state">
          <div class="empty-icon-wrapper">
            <FolderOpen class="empty-icon" />
          </div>
          <h3 class="empty-title">{{$t('Views.Documents.heading.no_documents_found')}}</h3>
          <p class="empty-description">
            {{$t('Views.Documents.text.get_started_by_creating')}}
          </p>
          <div class="empty-actions">
            <Button
              @click="createNewDocument('blank')"
              class="bg-primary-600 hover:bg-primary-700"
            >
              <Plus class="mr-2 h-4 w-4" />
              {{$t('Commons.button.new_document')}}
            </Button>
            <Button
              variant="outline"
              class="border-gray-300 hover:border-gray-400"
              @click="openUploadDialog"
            >
              <Upload class="mr-2 h-4 w-4" />
              {{$t('Commons.button.upload_document')}}
            </Button>
          </div>
        </div>
      </ScrollArea>
    </div>
  </div>

  <FileUploader
    v-if="isUploadDialogOpen"
    :file-type-filter="'documents'"
    :folder-id="currentFolderId"
    @close="isUploadDialogOpen = false"
    @upload="handleUploadComplete"
  />

  <FileContextMenu
    v-if="contextMenuState.visible"
    :state="contextMenuState"
    :actions="contextMenuActions"
  />
</template>

<script setup lang="ts">
import { currentLocale, t } from "@/i18n";
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useRouter } from "vue-router";
import { useExplorerNavigation } from "@/composables/useExplorerNavigation";
import axios from "axios";
import {
  ArrowUpDown,
  Grid,
  List,
  LayoutGrid,
  Plus,
  ChevronDown,
  FolderOpen,
  Upload,
  FolderPlus as FolderPlusIcon,
  Trash2,
  Edit,
  Download,
  Filter,
  Check,
  FileText,
  FileIcon,
  X,
  Wand2,
} from "lucide-vue-next";
import { useFileStore } from "@/store/files";
import Button from "@/components/ui/button/Button.vue";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import FileItem from "@/components/FileItem.vue";
import { toast } from "@/composables/useToast";
import FileUploader from "@/components/FileUploader.vue";
import * as defaultIcons from "@iconify-prerendered/vue-file-icons";
import {
  useFileExplorer,
  type ContextMenuAction,
  type ContextMenuBuilderContext,
} from "@/composables/useFileExplorer";
import FileContextMenu from "@/components/FileContextMenu.vue";
import WorkspaceTopBar from "@/components/layout/WorkspaceTopBar.vue";
import type { FileData } from "@/types";

const router = useRouter();
const fileStore = useFileStore();

type DocumentViewMode = "grid" | "list" | "thumbnail";
type DocumentSort = "name" | "date";
type DocumentFilter = "all" | "word" | "pdf" | "text" | "other";

type SortOption = {
  value: DocumentSort;
  label: string;
};

type FilterOption = {
  key: string;
  label: string;
  value: DocumentFilter;
  icon: any;
  active: boolean;
};

type ViewModeOption = {
  value: DocumentViewMode;
  icon?: any;
  label: string;
  active: boolean;
};
type GlobalSearchPayload = {
  query?: string;
  filters?: string[];
  context?: string;
};

const viewMode = ref<DocumentViewMode>("grid");
const sortBy = ref<DocumentSort>("date");
const isUploadDialogOpen = ref(false);
const searchQuery = ref("");
const currentFilter = ref<DocumentFilter>("all");
const globalTypeFilters = ref<string[]>([]);

// Initialize explorer navigation
const {
  currentFolderId,
  breadcrumbs,
  currentTitle,
  canNavigateUp,
  openFolder,
  navigateToBreadcrumb,
  navigateUp,
  refresh,
  initialize,
} = useExplorerNavigation({
  rootTitle: t('Commons.text.documents'),
  onNavigate: () => clearSelection(),
});

watch(currentLocale, () => {
  if (breadcrumbs.value[0]?.id === null) breadcrumbs.value[0].title = t('Commons.text.documents');
});

const documentsSubtitle = computed(() => {
  switch (currentFilter.value) {
    case "word":
      return t('DocumentsPolish.word_documents');
    case "pdf":
      return t('DocumentsPolish.pdf_files');
    case "text":
      return t('DocumentsPolish.text_documents');
    case "other":
      return t('DocumentsPolish.other_documents');
    default:
      return t('DocumentsPolish.all_documents');
  }
});

const documentTypeGroups: Record<Exclude<DocumentFilter, "all">, string[]> = {
  word: ["doc", "docx", "odt", "rtf"],
  pdf: ["pdf"],
  text: ["txt", "md", "markdown"],
  other: ["csv", "ppt", "pptx"],
};

const allDocumentTypes = computed(() => {
  const types = new Set<string>();
  Object.values(documentTypeGroups).forEach(group => group.forEach(type => types.add(type)));
  return Array.from(types);
});

function buildContextMenuActions({
  selectedIds,
  selectedFiles: selectedFileItems,
  close,
}: ContextMenuBuilderContext): ContextMenuAction[] {
  const numSelected = selectedIds.length;
  if (numSelected === 0) return [];

  const hasFiles = selectedFileItems.some((file) => file && !file.is_folder);

  const actions: ContextMenuAction[] = [];

  if (numSelected === 1) {
    actions.push(
      {
        label: t('Commons.button.open'),
        icon: FolderOpen,
        action: () => {
          const id = selectedIds[0];
          if (id) {
            openFile(id);
          }
          close();
        },
      },
      {
        label: t('Commons.button.rename'),
        icon: Edit,
        action: () => {
          handleRename();
          close();
        },
      },
    );
  }

  if (hasFiles) {
    actions.push({
      label: numSelected > 1 ? t('DocumentsPolish.download_count', { count: numSelected }) : t('Commons.button.download'),
      icon: Download,
      action: () => {
        handleBulkDownload();
        close();
      },
    });
  }

  actions.push({
    label: numSelected > 1 ? t('DocumentsPolish.delete_count', { count: numSelected }) : t('Commons.button.delete'),
    icon: Trash2,
    action: () => {
      handleBulkDelete();
      close();
    },
  });

  return actions;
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
  closeContextMenu,
} = useFileExplorer({
  getFiles: () => sortedDocuments.value,
  buildContextMenuActions,
});

type DocumentTemplate = {
  name: string;
  slug: string;
  subtitle: string;
  badge: string;
  icon: any;
  previewStyle: string;
};

const documentTemplates = computed<DocumentTemplate[]>(() => [
  {
    name: t('Commons.text.blank_document'),
    slug: "blank",
    subtitle: t('DocumentsPolish.blank_subtitle'),
    badge: t('Commons.button.blank'),
    icon: defaultIcons.IconMicrosoftWord,
    previewStyle: "background: linear-gradient(135deg, #2563eb 0%, #60a5fa 100%);",
  },
  {
    name: t('DocsTemplateTitles.notes'),
    slug: "notes",
    subtitle: t('DocumentsPolish.notes_subtitle'),
    badge: t('DocsTemplateTitles.notes'),
    icon: defaultIcons.IconMicrosoftWord,
    previewStyle: "background: linear-gradient(135deg, #0ea5e9 0%, #22d3ee 100%);",
  },
  {
    name: t('DocsTemplateTitles.proposal'),
    slug: "proposal",
    subtitle: t('DocumentsPolish.proposal_subtitle'),
    badge: t('DocsTemplateTitles.proposal'),
    icon: defaultIcons.IconMicrosoftWord,
    previewStyle: "background: linear-gradient(135deg, #10b981 0%, #6ee7b7 100%);",
  },
  {
    name: t('DocsTemplateTitles.report'),
    slug: "report",
    subtitle: t('DocumentsPolish.report_subtitle'),
    badge: t('DocsTemplateTitles.report'),
    icon: defaultIcons.IconMicrosoftWord,
    previewStyle: "background: linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%);",
  },
  {
    name: t('DocsTemplateTitles.letter'),
    slug: "letter",
    subtitle: t('DocumentsPolish.letter_subtitle'),
    badge: t('DocsTemplateTitles.letter'),
    icon: defaultIcons.IconMicrosoftWord,
    previewStyle: "background: linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%);",
  },
  {
    name: t('DocsTemplateTitles.resume'),
    slug: "resume",
    subtitle: t('DocumentsPolish.resume_subtitle'),
    badge: t('DocsTemplateTitles.resume'),
    icon: defaultIcons.IconMicrosoftWord,
    previewStyle: "background: linear-gradient(135deg, #ec4899 0%, #f472b6 100%);",
  },
  {
    name: t('DocsTemplateTitles.case_study'),
    slug: "case-study",
    subtitle: t('DocumentsPolish.case_subtitle'),
    badge: t('DocsTemplateTitles.case_study'),
    icon: defaultIcons.IconMicrosoftWord,
    previewStyle: "background: linear-gradient(135deg, #1d4ed8 0%, #22c55e 100%);",
  },
  {
    name: t('DocsTemplateTitles.sop'),
    slug: "sop",
    subtitle: t('DocumentsPolish.sop_subtitle'),
    badge: t('DocsTemplateTitles.sop'),
    icon: defaultIcons.IconMicrosoftWord,
    previewStyle: "background: linear-gradient(135deg, #0f172a 0%, #475569 100%);",
  },
]);

const folderItems = computed(() => []);

const documentFiles = computed(() => {
  return fileStore.allFiles.filter((file) => {
    if (file.is_folder) return false;
    const type = file.file_type?.toLowerCase();
    if (!type) return false;
    return allDocumentTypes.value.includes(type);
  });
});

const getDocumentCategory = (fileType?: string | null): DocumentFilter => {
  const type = fileType?.toLowerCase();
  if (!type) return "other";
  if (documentTypeGroups.word.includes(type)) return "word";
  if (documentTypeGroups.pdf.includes(type)) return "pdf";
  if (documentTypeGroups.text.includes(type)) return "text";
  return "other";
};

const filteredDocuments = computed(() => {
  let docs = [...documentFiles.value];

  if (currentFilter.value !== "all") {
    docs = docs.filter(file => getDocumentCategory(file.file_type) === currentFilter.value);
  }

  if (globalTypeFilters.value.length > 0) {
    docs = docs.filter(file => {
      const type = file.file_type?.toLowerCase() || "";
      return globalTypeFilters.value.some(filter => {
        if (filter === "docx") return documentTypeGroups.word.includes(type);
        if (filter === "txt") return documentTypeGroups.text.includes(type);
        return type === filter;
      });
    });
  }

  if (searchQuery.value.trim()) {
    const query = searchQuery.value.toLowerCase();
    docs = docs.filter(file => {
      const title = file.title?.toLowerCase() || "";
      const name = file.file_name?.toLowerCase() || "";
      return title.includes(query) || name.includes(query);
    });
  }

  return docs;
});

const sortedDocumentFiles = computed(() => {
  const docs = [...filteredDocuments.value];

  if (sortBy.value === "date") {
    return docs.sort((a, b) => {
      // Sort by most recently accessed (last_viewed), then updated_at, then created_at
      const aTime = new Date(a.last_viewed || a.updated_at || a.created_at || 0).getTime();
      const bTime = new Date(b.last_viewed || b.updated_at || b.created_at || 0).getTime();
      return bTime - aTime;
    });
  }

  return docs.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
});

const sortedDocuments = computed(() => [...folderItems.value, ...sortedDocumentFiles.value]);

const sortOptions = computed<SortOption[]>(() => [
  { value: "name", label: t('SurfaceCopy.name') },
  { value: "date", label: t('SurfaceCopy.date') },
]);

const sortLabel = computed(() => t(sortBy.value === "date" ? 'SurfaceCopy.date' : 'SurfaceCopy.name'));

const filterOptions = computed<FilterOption[]>(() => [
  { key: "all", label: t('SurfaceCopy.all'), value: "all", icon: FileIcon, active: currentFilter.value === "all" },
  { key: "word", label: "Word", value: "word", icon: FileText, active: currentFilter.value === "word" },
  { key: "pdf", label: "PDF", value: "pdf", icon: FileText, active: currentFilter.value === "pdf" },
  { key: "text", label: t('SurfaceCopy.text'), value: "text", icon: FileText, active: currentFilter.value === "text" },
  { key: "other", label: t('SurfaceCopy.other'), value: "other", icon: FileText, active: currentFilter.value === "other" },
]);

const activeFilterLabel = computed(() => {
  return filterOptions.value.find((option) => option.value === currentFilter.value)?.label || t('SurfaceCopy.all');
});

const viewControls = computed<ViewModeOption[]>(() => [
  { value: "grid", icon: Grid, label: t('FileFlowsExtra.grid'), active: viewMode.value === "grid" },
  { value: "list", icon: List, label: t('FileFlowsExtra.list'), active: viewMode.value === "list" },
  { value: "thumbnail", icon: LayoutGrid, label: t('WorkspaceExtra.thumbnail'), active: viewMode.value === "thumbnail" },
]);

const actionIconClass = computed(
  () =>
    "relative group rounded-full transition-all duration-200 shrink-0 hover:bg-gray-100 dark:hover:bg-gray-700",
);

function iconActionProps(label: string) {
  return {
    variant: "ghost" as const,
    size: "icon" as const,
    class: actionIconClass.value,
    title: label,
    "aria-label": label,
  };
}

const firstSelectedId = computed(() =>
  selectedFiles.value.size > 0 ? Array.from(selectedFiles.value)[0] : null,
);

const topBarActions = computed(() => {
  const actions = [
    {
      key: "create-folder",
      icon: FolderPlusIcon,
      component: Button,
      props: iconActionProps(t('WorkspaceExtra.create_folder')),
      onClick: createNewFolder,
      requiresSelection: false,
    },
    {
      key: "upload",
      icon: Upload,
      component: Button,
      props: iconActionProps(t('WorkspaceExtra.upload_files')),
      onClick: openUploadDialog,
      requiresSelection: false,
    },
    {
      key: "generate-from-docs",
      icon: Wand2,
      component: Button,
      props: iconActionProps(t('DocumentsPolish.open_assistant')),
      onClick: () => router.push("/assistant"),
      requiresSelection: false,
    },
    {
      key: "new-document",
      component: "div",
      slot: "new-document",
      requiresSelection: false,
    },
  ];

  if (selectedFiles.value.size > 0) {
    if (selectedFiles.value.size === 1 && firstSelectedId.value) {
      actions.push({
        key: "open",
        icon: FolderOpen,
        component: Button,
        props: iconActionProps(t('WorkspaceExtra.open_selected')),
        onClick: () => openFile(firstSelectedId.value as string),
        requiresSelection: true,
      });

      actions.push({
        key: "rename",
        icon: Edit,
        component: Button,
        props: iconActionProps(t('WorkspaceExtra.rename_selected')),
        onClick: handleRename,
        requiresSelection: true,
      });
    }

    actions.push(
      {
        key: "download",
        icon: Download,
        component: Button,
        props: iconActionProps(t('WorkspaceExtra.download_selected')),
        onClick: handleBulkDownload,
        requiresSelection: true,
      },
      {
        key: "delete",
        icon: Trash2,
        component: Button,
        props: iconActionProps(t('WorkspaceExtra.trash_selected')),
        onClick: handleBulkDelete,
        requiresSelection: true,
      },
      {
        key: "clear",
        icon: X,
        component: Button,
        props: iconActionProps(t('WorkspaceExtra.clear_selection')),
        onClick: () => clearSelection(),
        requiresSelection: true,
      }
    );
  }

  return actions;
});

const handleFilter = (filter: DocumentFilter) => {
  currentFilter.value = filter;
  clearSelection();
};

const handleSort = (sort: DocumentSort) => {
  sortBy.value = sort;
  clearSelection();
};

const handleViewChange = (mode: DocumentViewMode) => {
  viewMode.value = mode;
};

const handleNavigateUp = async () => {
  await navigateUp();
};

const handleBreadcrumbNavigate = async (index: number) => {
  await navigateToBreadcrumb(index);
};

function createNewDocument(template: string) {
  const selected = documentTemplates.value.find(
    (t) => t.name === template || t.slug === template
  );
  const slug = selected?.slug || template.toLowerCase();

  if (slug.includes("blank")) {
    router.push("/docs/new");
  } else {
    router.push(`/docs/t/${slug}`);
  }
}

async function createNewFolder() {
  try {
    const result = await fileStore.makeFolder({
      title: t("Commons.text.new_folder"),
      is_folder: true,
      folder_id: currentFolderId.value,
      file_type: "folder",
    } as FileData);
    if (result?.id) {
      toast.success(t("WorkspaceExtra.folder_created"));
      await refresh();
    }
  } catch (error) {
    console.error("Error creating document folder:", error);
    toast.error(t("Composables.UseFileManager.toast.failed_to_create_folder"));
  }
}

function openUploadDialog() {
  isUploadDialogOpen.value = true;
}

async function handleUploadComplete(files: any[]) {
  toast.success(t("FileActionFeedback.uploaded", { count: files.length }));
  await refresh();
}

async function openFile(id: string) {
  const file = fileStore.allFiles.find((f) => f.id === id);
  if (!file) return;

  if (file.is_folder) {
    await openFolder(id, file.title);
    return;
  }

  const ext = file.file_type?.toLowerCase();

  if (ext === "pdf") {
    router.push({ name: "file", params: { id } });
    return;
  }

  router.push(`/docs/${id}`);
}

async function handleBulkDelete() {
  try {
    const promises = Array.from(selectedFiles.value).map((id) =>
      fileStore.moveToTrash(id)
    );
    const results = await Promise.all(promises);
    if (results.some((success) => !success)) throw new Error("Failed to move one or more documents to trash");
    clearSelection();
    await refresh();
    toast.success(t("WorkspaceExtra.moved_to_trash"));
  } catch (error) {
    console.error("Error deleting documents:", error);
    toast.error(t("WorkspaceExtra.delete_failed"));
  }
}

function handleBulkDownload() {
  const files = Array.from(selectedFiles.value)
    .map(id => sortedDocuments.value.find(f => f.id === id))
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
          toast.error(t("WorkspaceExtra.download_failed", { name: file.title }))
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
    toast.success(t("WorkspaceExtra.downloading", { count: files.length }))
  }
}

function handleRename() {
  if (selectedFiles.value.size === 1) {
    const fileItemElement = document.getElementById(
      `fileItem-${Array.from(selectedFiles.value)[0]}`
    );
    if (fileItemElement) {
      const renameEvent = new CustomEvent("start-rename");
      fileItemElement.dispatchEvent(renameEvent);
    }
  }
}

function handleGlobalSearch(event: Event) {
  const detail = (event as CustomEvent<GlobalSearchPayload>).detail || {};
  searchQuery.value = detail.query || "";
  globalTypeFilters.value = Array.isArray(detail.filters) ? detail.filters : [];
  if (globalTypeFilters.value.length > 0) currentFilter.value = "all";
  clearSelection();
}

onMounted(async () => {
  document.title = currentTitle.value;

  document.addEventListener("click", handleOutsideClick);
  window.addEventListener("global-search", handleGlobalSearch);

  await initialize();
});

watch(currentTitle, (newTitle) => {
  document.title = newTitle;
});

onUnmounted(() => {
  document.removeEventListener("click", handleOutsideClick);
  window.removeEventListener("global-search", handleGlobalSearch);
});

function handleOutsideClick(event: MouseEvent) {
  const target = event.target as HTMLElement;
  if (!target.closest(".file-item") && !target.closest(".context-menu")) {
    clearSelection();
  }
  if (!target.closest("#context-menu")) {
    closeContextMenu();
  }
}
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
  padding: 4rem;
  text-align: center;
}

.empty-icon-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 5rem;
  height: 5rem;
  border-radius: 9999px;
  margin-bottom: 1.5rem;
  background-color: rgb(243 244 246);
}

.dark .empty-icon-wrapper {
  background-color: rgb(55 65 81);
}

.empty-icon {
  width: 2.5rem;
  height: 2.5rem;
  color: rgb(37 99 235);
}

.dark .empty-icon {
  color: rgb(59 130 246);
}

.empty-title {
  font-size: 1.25rem;
  font-weight: 700;
  margin-bottom: 0.5rem;
  color: rgb(17 24 39);
}

.dark .empty-title {
  color: rgb(243 244 246);
}

.empty-description {
  font-size: 0.875rem;
  margin-bottom: 2rem;
  max-width: 28rem;
  color: rgb(107 114 128);
}

.dark .empty-description {
  color: rgb(156 163 175);
}

.empty-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  justify-content: center;
}

.template-preview-scroll {
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.template-preview-scroll::-webkit-scrollbar {
  height: 0px;
}

.group:hover .template-preview-scroll {
  scrollbar-width: thin;
}

.group:hover .template-preview-scroll::-webkit-scrollbar {
  height: 6px;
}

.group:hover .template-preview-scroll::-webkit-scrollbar-track {
  background: transparent;
}

.group:hover .template-preview-scroll::-webkit-scrollbar-thumb {
  background: rgba(156, 163, 175, 0.55);
  border-radius: 9999px;
}

.dark .group:hover .template-preview-scroll::-webkit-scrollbar-thumb {
  background: rgba(107, 114, 128, 0.6);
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

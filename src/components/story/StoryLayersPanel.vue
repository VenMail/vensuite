<script setup lang="ts">
/**
 * StoryLayersPanel — Block layer management: reorder, lock, hide, rename, z-order.
 */
import { computed, inject, ref } from 'vue';
import {
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Trash2,
  Copy,
  Type,
  Heading,
  Image,
  Square,
  GripVertical,
  ArrowUpToLine,
  ArrowDownToLine,
} from 'lucide-vue-next';
import type { StoryStoreReturn } from '@/store/story';
import type { StoryBlock, StoryBlockType } from '@/types/story';
import { storyBlockKeys } from './storyLabels';

const store = inject<StoryStoreReturn>('storyStore')!;
const editor = computed(() => store.editor);

const blocks = computed(() => {
  const scene = editor.value.currentScene.value;
  if (!scene) return [];
  // Show in reverse z-order (top layer first)
  return [...scene.blocks].sort(
    (a, b) => (b.position.zIndex ?? 0) - (a.position.zIndex ?? 0),
  );
});

const selectedIds = computed(() => editor.value.selectedBlockIds.value);

const editingNameId = ref<string | null>(null);
const editingNameValue = ref('');

// Block type icon map
const typeIcons: Partial<Record<StoryBlockType, typeof Type>> = {
  text: Type,
  heading: Heading,
  image: Image,
  shape: Square,
};

function handleSelect(blockId: string, e: MouseEvent) {
  editor.value.selectBlock(blockId, e.shiftKey);
}

function toggleVisibility(block: StoryBlock) {
  editor.value.updateBlockVisibility(block.id, !block.hidden);
}

function toggleLock(block: StoryBlock) {
  editor.value.updateBlockLock(block.id, !block.locked);
}

function startRename(block: StoryBlock) {
  editingNameId.value = block.id;
  editingNameValue.value = block.name || '';
}

function commitRename(block: StoryBlock) {
  editor.value.updateBlockName(block.id, editingNameValue.value || undefined);
  editingNameId.value = null;
}

function handleMoveUp(blockId: string) {
  editor.value.bringToFront(blockId);
}

function handleMoveDown(blockId: string) {
  editor.value.sendToBack(blockId);
}

function handleDuplicate(blockId: string) {
  editor.value.duplicateBlock(blockId);
}

function handleDelete(blockId: string) {
  editor.value.deleteBlock(blockId);
}
</script>

<template>
  <div class="p-2">
    <div v-if="blocks.length === 0" class="p-4 text-center">
      <p class="text-xs text-gray-400 dark:text-gray-500">
        {{ $t('StoryEditor.no_blocks') }}
      </p>
    </div>

    <div class="space-y-0.5">
      <div
        v-for="block in blocks"
        :key="block.id"
        :class="[
          'group flex items-center gap-1.5 px-2 py-1.5 rounded-md cursor-pointer',
          'transition-colors duration-100',
          selectedIds.has(block.id)
            ? 'bg-primary-50 dark:bg-primary-900/30 ring-1 ring-primary-200 dark:ring-primary-700'
            : 'hover:bg-gray-50 dark:hover:bg-gray-800/50',
          block.hidden ? 'opacity-50' : '',
        ]"
        @click="handleSelect(block.id, $event)"
      >
        <!-- Grip handle -->
        <GripVertical class="w-3 h-3 text-gray-300 dark:text-gray-600 flex-shrink-0" />

        <!-- Type icon -->
        <component
          :is="typeIcons[block.type] || Square"
          class="w-3.5 h-3.5 text-gray-400 dark:text-gray-500 flex-shrink-0"
        />

        <!-- Name -->
        <div class="flex-1 min-w-0">
          <input
            v-if="editingNameId === block.id"
            v-model="editingNameValue"
            class="w-full text-xs bg-white dark:bg-gray-800 border border-primary-300 dark:border-primary-600
                   rounded px-1 py-0.5 outline-none"
            @blur="commitRename(block)"
            @keydown.enter="commitRename(block)"
            @keydown.escape="editingNameId = null"
            @click.stop
          />
          <span
            v-else
            class="text-xs text-gray-700 dark:text-gray-300 truncate block"
            @dblclick.stop="startRename(block)"
          >
            {{ block.name || $t(storyBlockKeys[block.type]) }}
          </span>
        </div>

        <!-- Action buttons (visible on hover) -->
        <div class="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
          <button
            class="p-0.5 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            :title="$t('StoryEditor.bring_front')"
            @click.stop="handleMoveUp(block.id)"
          >
            <ArrowUpToLine class="w-3 h-3" />
          </button>
          <button
            class="p-0.5 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            :title="$t('StoryEditor.send_back')"
            @click.stop="handleMoveDown(block.id)"
          >
            <ArrowDownToLine class="w-3 h-3" />
          </button>
          <button
            class="p-0.5 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            :title="$t(block.locked ? 'StoryEditor.unlock' : 'StoryEditor.lock')"
            @click.stop="toggleLock(block)"
          >
            <Lock v-if="block.locked" class="w-3 h-3 text-amber-500" />
            <Unlock v-else class="w-3 h-3" />
          </button>
          <button
            class="p-0.5 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            :title="$t(block.hidden ? 'Avnac.show' : 'Avnac.hide')"
            @click.stop="toggleVisibility(block)"
          >
            <EyeOff v-if="block.hidden" class="w-3 h-3 text-gray-400" />
            <Eye v-else class="w-3 h-3" />
          </button>
          <button
            class="p-0.5 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            :title="$t('Avnac.duplicate')"
            @click.stop="handleDuplicate(block.id)"
          >
            <Copy class="w-3 h-3" />
          </button>
          <button
            class="p-0.5 rounded text-gray-400 hover:text-red-500 dark:hover:text-red-400"
            :title="$t('Avnac.delete')"
            @click.stop="handleDelete(block.id)"
          >
            <Trash2 class="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

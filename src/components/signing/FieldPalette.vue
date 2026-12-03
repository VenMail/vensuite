<script setup lang="ts">
import { t } from '@/i18n';
import type { SigningFieldType } from '@/types/signing';

const props = defineProps<{
  activeSignerColor?: string;
  uploadingStamp?: boolean;
}>();

const emit = defineEmits<{
  addField: [type: SigningFieldType];
  addImage: [assigned: boolean];
}>();

const fieldTypes: Array<{ type: SigningFieldType; label: string; icon: string }> = [
  { type: 'signature', label: 'SigningGuest.signature', icon: 'S' },
  { type: 'initials', label: 'SigningEditorControls.initials', icon: 'I' },
  { type: 'date', label: 'Commons.text.date', icon: 'D' },
  { type: 'text', label: 'Commons.text.text', icon: 'T' },
  { type: 'checkbox', label: 'FormQuestionPicker.checkbox', icon: '~' },
];

function onDragStart(e: DragEvent, type: SigningFieldType) {
  e.dataTransfer?.setData('signing-field-type', type);
  e.dataTransfer!.effectAllowed = 'copy';
}
</script>

<template>
  <div class="field-palette space-y-3">
    <div class="px-1">
      <h3 class="text-xs font-semibold uppercase tracking-[0.22em] text-stone-500">{{ t('FormWorkspace.fields') }}</h3>
      <p class="mt-1 text-xs leading-5 text-stone-500">
        {{ t('SigningEditorControls.drag_fields') }}
      </p>
    </div>
    <div class="grid grid-cols-2 gap-2">
      <button
        v-for="ft in fieldTypes"
        :key="ft.type"
        class="cursor-grab rounded-2xl border border-stone-200 bg-white px-3 py-3 text-xs shadow-sm transition-colors hover:border-[#f09c89] hover:bg-[#fff7f4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e95437] active:cursor-grabbing"
        :draggable="true"
        @dragstart="onDragStart($event, ft.type)"
        @click="emit('addField', ft.type)"
      >
        <span
          aria-hidden="true"
          class="mx-auto flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white shadow-sm"
          :style="{ backgroundColor: activeSignerColor || '#cc432a' }"
        >
          {{ ft.icon }}
        </span>
        <span class="mt-2 block font-semibold text-slate-800">{{ t(ft.label) }}</span>
      </button>
    </div>

    <div class="mt-5 space-y-2">
      <h3 class="px-1 text-xs font-semibold uppercase tracking-[0.22em] text-stone-500">{{ t('SigningEditorControls.images') }}</h3>
      <button
        type="button"
        data-testid="add-image-field"
        class="w-full cursor-pointer rounded-2xl border border-stone-200 bg-white px-3 py-3 text-xs shadow-sm transition-colors hover:border-[#f09c89] hover:bg-[#fff7f4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e95437]"
        @click="emit('addImage', true)"
      >
        <span
          aria-hidden="true"
          class="mx-auto flex h-10 w-10 items-center justify-center rounded-xl text-xs font-bold text-white shadow-sm"
          :style="{ backgroundColor: activeSignerColor || '#cc432a' }"
        >
          IMG
        </span>
        <span class="mt-2 block font-semibold text-slate-800">{{ t('SigningEditorControls.image_signer') }}</span>
        <span class="mt-1 block text-[11px] leading-4 text-stone-500">
          {{ t('SigningEditorControls.image_signer_help') }}
        </span>
      </button>
      <button
        type="button"
        data-testid="add-stamp-field"
        :disabled="uploadingStamp"
        class="w-full cursor-pointer rounded-2xl border border-stone-200 bg-white px-3 py-3 text-xs shadow-sm transition-colors hover:border-[#f09c89] hover:bg-[#fff7f4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e95437] disabled:cursor-not-allowed disabled:opacity-60"
        @click="emit('addImage', false)"
      >
        <span aria-hidden="true" class="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-stone-700 text-xs font-bold text-white shadow-sm">
          IMG
        </span>
        <span class="mt-2 block font-semibold text-slate-800">
          {{ uploadingStamp ? t('SigningGuest.uploading') : t('SigningEditorControls.stamp') }}
        </span>
        <span class="mt-1 block text-[11px] leading-4 text-stone-500">
          {{ t('SigningEditorControls.stamp_help') }}
        </span>
      </button>
    </div>
  </div>
</template>

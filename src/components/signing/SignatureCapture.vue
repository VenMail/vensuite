<script setup lang="ts">
import { ref, onMounted, nextTick, computed, watch } from 'vue';
import { getLocale, t } from '@/i18n';
import { VueSignaturePad } from 'vue-signature-pad';
import { useSavedSignatures } from '@/composables/useSavedSignatures';

const props = defineProps<{
  modelValue: boolean;
  signerName?: string;
  signerEmail?: string;
  initialMode?: CaptureMode;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  save: [base64Png: string];
}>();

type CaptureMode = 'draw' | 'type' | 'upload' | 'saved';
const mode = ref<CaptureMode>('draw');

watch(() => props.modelValue, (open) => {
  if (open && props.initialMode) mode.value = props.initialMode;
});
interface SignaturePadInstance {
  clearSignature(): void;
  saveSignature(type?: string): { isEmpty: boolean; data: string };
  resizeCanvas(): void;
}
const signaturePad = ref<SignaturePadInstance | null>(null);
const typedName = ref(props.signerName || '');
const fileInput = ref<HTMLInputElement | null>(null);
const uploadPreview = ref<string | null>(null);
const uploadError = ref<string | null>(null);

const { savedSignatures, saveSignature, deleteSignature } = useSavedSignatures(
  () => props.signerEmail
);

const hasSavedSignatures = computed(() => savedSignatures.value.length > 0);

function close() {
  emit('update:modelValue', false);
}

function clear() {
  signaturePad.value?.clearSignature();
}

function saveDrawn() {
  if (!signaturePad.value) return;
  const { isEmpty, data } = signaturePad.value.saveSignature('image/png');
  if (isEmpty) return;
  saveSignature(data, 'drawn', t('SigningGuest.drawn_date', { date: new Date().toLocaleDateString(getLocale()) }));
  emit('save', data);
  close();
}

function saveTyped() {
  if (!typedName.value.trim()) return;

  // Render typed name to canvas with script font
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 100;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'transparent';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000';
  ctx.font = 'italic 48px "Georgia", "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(typedName.value, canvas.width / 2, canvas.height / 2);

  const dataUrl = canvas.toDataURL('image/png');
  saveSignature(dataUrl, 'typed', t('SigningGuest.typed_name', { name: typedName.value }));
  emit('save', dataUrl);
  close();
}

function handleFileSelect(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  uploadError.value = null;

  if (!file.type.startsWith('image/')) {
    uploadError.value = t('SigningGuest.image_invalid');
    return;
  }

  if (file.size > 2 * 1024 * 1024) {
    uploadError.value = t('SigningGuest.image_too_large');
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    const result = reader.result as string;
    // Convert to PNG via canvas for consistency
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      uploadPreview.value = canvas.toDataURL('image/png');
    };
    img.onerror = () => {
      uploadError.value = t('SigningGuest.image_load_failed');
    };
    img.src = result;
  };
  reader.onerror = () => {
    uploadError.value = t('SigningGuest.file_read_failed');
  };
  reader.readAsDataURL(file);
}

function saveUploaded() {
  if (!uploadPreview.value) return;
  saveSignature(uploadPreview.value, 'uploaded', t('SigningGuest.uploaded_date', { date: new Date().toLocaleDateString(getLocale()) }));
  emit('save', uploadPreview.value);
  close();
}

function useSavedSignature(dataUrl: string) {
  emit('save', dataUrl);
  close();
}

function handleDeleteSaved(id: string, e: Event) {
  e.stopPropagation();
  deleteSignature(id);
}

function triggerFileInput() {
  fileInput.value?.click();
}

onMounted(async () => {
  await nextTick();
  // Resize the signature pad after mount
  if (signaturePad.value) {
    signaturePad.value.resizeCanvas();
  }
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="modelValue"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      @click.self="close"
      @keydown.esc.stop.prevent="close"
    >
      <div role="dialog" aria-modal="true" :aria-label="t('SigningGuest.add_signature')" class="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-2xl dark:bg-gray-900 mx-4">
        <!-- Header -->
        <div class="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-800">
          <h3 class="font-semibold text-gray-900 dark:text-white">{{ t('SigningGuest.add_signature') }}</h3>
          <button :aria-label="t('SigningGuest.close')" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300" @click="close">
            <span class="text-xl">&times;</span>
          </button>
        </div>

        <!-- Mode tabs -->
        <div class="flex border-b border-gray-200 dark:border-gray-800">
          <button
            class="flex-1 px-3 py-2 text-sm font-medium transition-colors"
            :class="mode === 'draw' ? 'text-[#b73b25] dark:text-blue-400 border-b-2 border-[#cc432a] dark:border-blue-400' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'"
            @click="mode = 'draw'"
          >
            {{ t('SigningGuest.draw') }}
          </button>
          <button
            class="flex-1 px-3 py-2 text-sm font-medium transition-colors"
            :class="mode === 'type' ? 'text-[#b73b25] dark:text-blue-400 border-b-2 border-[#cc432a] dark:border-blue-400' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'"
            @click="mode = 'type'"
          >
            {{ t('SigningGuest.type') }}
          </button>
          <button
            class="flex-1 px-3 py-2 text-sm font-medium transition-colors"
            :class="mode === 'upload' ? 'text-[#b73b25] dark:text-blue-400 border-b-2 border-[#cc432a] dark:border-blue-400' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'"
            @click="mode = 'upload'"
          >
            {{ t('SigningGuest.upload') }}
          </button>
          <button
            v-if="hasSavedSignatures"
            class="flex-1 px-3 py-2 text-sm font-medium transition-colors"
            :class="mode === 'saved' ? 'text-[#b73b25] dark:text-blue-400 border-b-2 border-[#cc432a] dark:border-blue-400' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'"
            @click="mode = 'saved'"
          >
            {{ t('SigningGuest.saved') }}
          </button>
        </div>

        <!-- Content -->
        <div class="p-4">
          <!-- Draw mode -->
          <div v-if="mode === 'draw'" class="space-y-3">
            <div class="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800" style="height: 200px;">
              <VueSignaturePad
                ref="signaturePad"
                :options="{ penColor: '#000', minWidth: 1.5, maxWidth: 3 }"
                width="100%"
                height="200px"
              />
            </div>
            <div class="flex justify-between">
              <button
                class="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
                @click="clear"
              >
                {{ t('SigningGuest.clear') }}
              </button>
              <button
                class="px-4 py-1.5 text-sm bg-[#cc432a] text-white rounded-lg hover:bg-[#b73b25]"
                @click="saveDrawn"
              >
                {{ t('SigningGuest.apply_signature') }}
              </button>
            </div>
          </div>

          <!-- Type mode -->
          <div v-if="mode === 'type'" class="space-y-3">
            <input
              v-model="typedName"
              type="text"
              :aria-label="t('SigningGuest.type_name')"
              :placeholder="t('SigningGuest.type_name')"
              class="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg text-lg bg-white dark:bg-gray-800 text-slate-950 dark:text-white placeholder:text-slate-500 [color-scheme:light]"
            />
            <div
              class="h-24 flex items-center justify-center border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800"
            >
              <span class="text-3xl italic font-serif text-gray-800 dark:text-gray-200">{{ typedName || t('SigningGuest.your_name') }}</span>
            </div>
            <div class="flex justify-end">
              <button
                class="px-4 py-1.5 text-sm bg-[#cc432a] text-white rounded-lg hover:bg-[#b73b25]"
                :disabled="!typedName.trim()"
                @click="saveTyped"
              >
                {{ t('SigningGuest.apply_signature') }}
              </button>
            </div>
          </div>

          <!-- Upload mode -->
          <div v-if="mode === 'upload'" class="space-y-3">
            <input
              ref="fileInput"
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/gif,image/bmp,image/webp"
              class="hidden"
              @change="handleFileSelect"
            />
            <button
              type="button"
              v-if="!uploadPreview"
              class="w-full border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 dark:hover:bg-blue-900/20 transition-colors"
              style="height: 200px;"
              @click="triggerFileInput"
            >
              <svg class="w-10 h-10 text-gray-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <p class="text-sm text-gray-500 dark:text-gray-400">{{ t('SigningGuest.upload_signature') }}</p>
              <p class="text-xs text-gray-400 dark:text-gray-500 mt-1">{{ t('SigningGuest.image_limit') }}</p>
            </button>
            <div v-else class="space-y-3">
              <div class="border-2 border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 flex items-center justify-center overflow-hidden" style="height: 200px;">
                <img :src="uploadPreview" :alt="t('SigningGuest.signature_preview')" class="max-w-full max-h-full object-contain" />
              </div>
              <div class="flex justify-between">
                <button
                  class="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
                  @click="uploadPreview = null; uploadError = null"
                >
                  {{ t('SigningGuest.choose_different') }}
                </button>
                <button
                  class="px-4 py-1.5 text-sm bg-[#cc432a] text-white rounded-lg hover:bg-[#b73b25]"
                  @click="saveUploaded"
                >
                  {{ t('SigningGuest.apply_signature') }}
                </button>
              </div>
            </div>
            <p v-if="uploadError" class="text-sm text-red-600 dark:text-red-400">{{ uploadError }}</p>
          </div>

          <!-- Saved signatures mode -->
          <div v-if="mode === 'saved'" class="space-y-3">
            <div v-if="!hasSavedSignatures" class="text-center py-8 text-gray-500 dark:text-gray-400 text-sm">
              {{ t('SigningGuest.no_saved') }}
            </div>
            <div v-else class="grid grid-cols-2 gap-3 max-h-64 overflow-y-auto">
              <div
                v-for="sig in savedSignatures"
                :key="sig.id"
                class="relative group rounded-lg border-2 border-gray-200 bg-white p-2 dark:border-gray-700 dark:bg-gray-800"
              >
                <button type="button" class="w-full rounded-md text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#cc432a]" :title="sig.label" @click="useSavedSignature(sig.dataUrl)">
                  <img :src="sig.dataUrl" :alt="t('SigningGuest.remembered_signature')" class="h-16 w-full object-contain" />
                  <span class="mt-1 block truncate text-xs text-gray-500 dark:text-gray-400">{{ sig.label }}</span>
                </button>
                <button
                  class="absolute top-1 right-1 w-8 h-8 rounded-full bg-red-600 text-white text-xs flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                  :title="t('SigningGuest.delete')" :aria-label="`${t('SigningGuest.delete')}: ${sig.label}`"
                  @click="handleDeleteSaved(sig.id, $event)"
                >
                  &times;
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { t } from '@/i18n';
import {
  getApiErrorMessage,
  retryOnSigningLock,
  SIGNING_UPLOAD_RETRY_DEADLINE_MS,
  signingApi,
} from '@/services/signing';
import type { SigningField } from '@/types/signing';
import SignatureCapture from './SignatureCapture.vue';

const props = defineProps<{
  field: SigningField;
  value?: string | boolean;
  pageWidth: number;
  pageHeight: number;
  signerName?: string;
  signerEmail?: string;
  signerToken: string;
}>();

const emit = defineEmits<{
  updateValue: [fieldId: string, value: string | boolean];
}>();

function todayLocalDate(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const showSignaturePad = ref(false);
const todayValue = todayLocalDate();
// Keep the document visible beneath the entered value. The border and focus
// ring identify interactive fields without painting an opaque rectangle over it.
const formInputClass = 'w-full h-full px-1 text-xs border-2 border-blue-400 rounded bg-transparent text-slate-950 placeholder:text-slate-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:text-slate-950 dark:placeholder:text-slate-600 [color-scheme:light]';

const style = computed(() => ({
  left: `${(props.field.x / 100) * props.pageWidth}px`,
  top: `${(props.field.y / 100) * props.pageHeight}px`,
  width: `${(props.field.width / 100) * props.pageWidth}px`,
  height: `${(props.field.height / 100) * props.pageHeight}px`,
}));

const hasValue = computed(() => props.value !== undefined && props.value !== '');

function onSignatureSave(base64: string) {
  emit('updateValue', props.field.id, base64);
}

function onTextChange(e: Event) {
  emit('updateValue', props.field.id, (e.target as HTMLInputElement).value);
}

function onCheckboxChange(e: Event) {
  emit('updateValue', props.field.id, (e.target as HTMLInputElement).checked);
}

function onDateChange(e: Event) {
  emit('updateValue', props.field.id, (e.target as HTMLInputElement).value);
}

const isUploading = ref(false);
const uploadError = ref<string | null>(null);
const imageInputId = `signer-image-input-${props.field.id}`;
const ERROR_MAX_HEIGHT_PX = 96;

const uploadErrorPositionClass = computed(() => {
  const fieldTop = (props.field.y / 100) * props.pageHeight;
  const fieldBottom = ((props.field.y + props.field.height) / 100) * props.pageHeight;
  const roomBelow = props.pageHeight - fieldBottom;
  const roomAbove = fieldTop;
  const preferredRoom = Math.max(roomAbove, roomBelow);

  return roomBelow >= Math.min(ERROR_MAX_HEIGHT_PX + 8, preferredRoom)
    ? 'top-full mt-1'
    : 'bottom-full mb-1';
});

async function uploadWithRetry(file: File): Promise<{ path: string }> {
  return retryOnSigningLock(
    () => signingApi.uploadSignerImage(props.signerToken, props.field.id, file),
    SIGNING_UPLOAD_RETRY_DEADLINE_MS
  );
}

async function onImageSelected(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  isUploading.value = true;
  uploadError.value = null;
  try {
    const uploaded = await uploadWithRetry(file);
    emit('updateValue', props.field.id, uploaded.path);
  } catch (err: unknown) {
    uploadError.value = getApiErrorMessage(err, t('SigningGuest.upload_failed'));
  } finally {
    isUploading.value = false;
  }
}

onMounted(() => {
  if (props.field.type === 'date' && !hasValue.value) {
    emit('updateValue', props.field.id, todayValue);
  }
});
</script>

<template>
  <div class="signing-field-input absolute" :data-signing-field-id="field.id" :style="style">
    <!-- Signature / Initials -->
    <template v-if="field.type === 'signature' || field.type === 'initials'">
      <button
        v-if="hasValue && typeof value === 'string'"
        type="button"
        :aria-label="field.type === 'initials' ? t('SigningEditorControls.initials') : t('SigningGuest.signature')"
        class="w-full h-full border-2 border-blue-400 rounded bg-transparent cursor-pointer flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        @click="showSignaturePad = true"
      >
        <img :src="value as string" class="max-w-full max-h-full object-contain" :alt="t('SigningGuest.signature')" />
      </button>
      <button
        v-else
        class="w-full h-full border-2 border-dashed border-blue-400 rounded bg-blue-50 hover:bg-blue-100 transition-colors flex items-center justify-center text-blue-600 text-xs font-medium"
        @click="showSignaturePad = true"
      >
        {{ field.type === 'signature' ? t('SigningGuest.click_sign') : t('SigningGuest.click_initials') }}
      </button>

      <SignatureCapture
        v-model="showSignaturePad"
        :signer-name="signerName"
        :signer-email="signerEmail"
        @save="onSignatureSave"
      />
    </template>

    <!-- Date -->
    <template v-else-if="field.type === 'date'">
      <input
        type="date"
        :value="(value as string) || todayValue"
        :class="formInputClass"
        @change="onDateChange"
      />
    </template>

    <!-- Text -->
    <template v-else-if="field.type === 'text'">
      <input
        type="text"
        :value="(value as string) || ''"
        :placeholder="field.label || t('SigningGuest.enter_text')"
        :class="formInputClass"
        @input="onTextChange"
      />
    </template>

    <!-- Checkbox -->
    <template v-else-if="field.type === 'checkbox'">
      <label class="w-full h-full border-2 border-blue-400 rounded bg-transparent flex items-center justify-center cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-700">
        <input
          type="checkbox"
          :checked="!!value"
          class="w-4 h-4 accent-blue-600"
          @change="onCheckboxChange"
        />
      </label>
    </template>

    <!-- Image (signer upload) -->
    <template v-else-if="field.type === 'image'">
      <div class="relative w-full h-full overflow-visible">
        <div class="w-full h-full border-2 border-dashed border-blue-400 rounded flex items-center justify-center overflow-hidden focus-within:ring-2 focus-within:ring-inset focus-within:ring-blue-600" :class="hasValue ? 'bg-transparent' : 'bg-blue-50/60'">
          <!-- A failed preview load must not clear the uploaded path or block signing. -->
          <img
            v-if="hasValue && typeof value === 'string'"
            :src="signingApi.signerImageUrl(signerToken, field.id)"
            :alt="field.label || t('SigningGuest.uploaded_image')"
            class="max-w-full max-h-full object-contain"
          />
          <label
            v-else
            :for="imageInputId"
            class="w-full h-full flex flex-col items-center justify-center gap-1 text-xs font-medium text-blue-700 cursor-pointer peer-focus:ring-2 peer-focus:ring-inset peer-focus:ring-blue-600"
          >
            <span>{{ field.label || t('SigningGuest.upload_image') }}</span>
            <span class="text-[10px] font-normal text-blue-600">{{ t('SigningGuest.choose_file') }}</span>
          </label>
          <input
            v-if="!hasValue || typeof value !== 'string'"
            :id="imageInputId"
            type="file"
            accept="image/png,image/jpeg,image/gif"
            class="peer sr-only"
            data-testid="signer-image-input"
            @change="onImageSelected"
          />
        </div>
      </div>
      <p
        v-if="isUploading"
        class="absolute inset-0 flex items-center justify-center rounded bg-white/80 text-xs font-medium text-blue-700"
      >
        {{ t('SigningGuest.uploading') }}
      </p>
      <p
        v-if="uploadError"
        role="alert"
        class="absolute left-0 z-20 max-h-24 w-[min(20rem,calc(100vw-2rem))] overflow-y-auto whitespace-normal break-words rounded border border-red-200 bg-white/95 px-1.5 py-1 text-[10px] leading-4 text-red-700 shadow-sm"
        :class="uploadErrorPositionClass"
        aria-live="assertive"
      >
        {{ uploadError }}
      </p>
    </template>
  </div>
</template>

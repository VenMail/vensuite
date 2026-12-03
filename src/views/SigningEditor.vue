<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { t } from '@/i18n';
import { onBeforeRouteLeave, useRoute } from 'vue-router';
import { useSigningEditorStore } from '@/store/signingEditor';
import { usePdfRenderer } from '@/composables/usePdfRenderer';
import { useLibPdf } from '@/composables/useLibPdf';
import { getApiErrorMessage, signingApi } from '@/services/signing';
import PdfPageCanvas from '@/components/signing/PdfPageCanvas.vue';
import SigningFieldOverlay from '@/components/signing/SigningFieldOverlay.vue';
import FieldPalette from '@/components/signing/FieldPalette.vue';
import SignerList from '@/components/signing/SignerList.vue';
import type { SigningFieldType } from '@/types/signing';
import { toast } from '@/composables/useToast';
import { sendSigningCompletion } from '@/utils/signingCompletion.js';
import { suggestSigningFields } from '@/utils/signingFieldSuggestions.js';

const route = useRoute();
const store = useSigningEditorStore();
const pdf = usePdfRenderer();
const libpdf = useLibPdf();

const signingRequestId = computed(() => route.params.signingRequestId as string);
const token = computed(() => (route.query.token as string) || undefined);
const isSaving = ref(false);
const isDetecting = ref(false);
const suggestionNotice = ref<string | null>(null);
const saveError = ref<string | null>(null);
const containerWidth = ref(700);
const containerRef = ref<HTMLElement | null>(null);
const stampInputRef = ref<HTMLInputElement | null>(null);
const isUploadingStamp = ref(false);
const mobileToolsOpen = ref(false);
let resizeObserver: ResizeObserver | null = null;

function isAuthFailure(error: any): boolean {
  return error?.status === 401 || error?.status === 419 || error?.status === 403;
}

function hasUnsavedEditorChanges(): boolean {
  // The composer owns the lifecycle of its popup. Let it close the editor
  // normally rather than trapping the opener flow in a browser confirmation.
  return !window.opener && (store.isDirty || isUploadingStamp.value);
}

function handleBeforeUnload(event: BeforeUnloadEvent) {
  if (!hasUnsavedEditorChanges()) return;
  event.preventDefault();
  event.returnValue = '';
}

onBeforeRouteLeave(() => {
  if (!hasUnsavedEditorChanges()) return true;
  return window.confirm(t('SigningEditorControls.unsaved'));
});

// Field counts per signer for the signer list
const fieldCounts = computed(() => {
  const counts: Record<string, number> = {};
  for (const f of store.fields) {
    if (!f.signerEmail) continue;
    counts[f.signerEmail] = (counts[f.signerEmail] || 0) + 1;
  }
  return counts;
});

const activeSigner = computed(() =>
  store.signers.find(s => s.email === store.activeSignerEmail)
);

const activeSignerLabel = computed(() => {
  if (!activeSigner.value) {
    return t('SigningEditorControls.no_signer');
  }

  return `${activeSigner.value.name} - ${activeSigner.value.email}`;
});

// Load signing session on mount
onMounted(async () => {
  window.addEventListener('beforeunload', handleBeforeUnload);
  try {
    const data = await signingApi.fetchEditorSession(signingRequestId.value, token.value);
    store.initEditor({
      signingRequestId: data.id,
      documentUrl: data.documentUrl,
      documentName: data.documentName,
      fields: data.fields || [],
      signers: data.signers || [],
    });
    // Fetch PDF once and share with both renderers
    try {
      const response = await fetch(data.documentUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const pdfBuffer = await response.arrayBuffer();
      const libPdfBuffer = pdfBuffer.slice(0);
      await pdf.loadPdf(pdfBuffer);
      await libpdf.loadPdf(libPdfBuffer);
    } catch {
      // Fallback: load from URL independently
      await pdf.loadPdf(data.documentUrl);
      try { await libpdf.loadPdf(data.documentUrl); } catch { /* LibPDF optional */ }
    }
    if (pdf.error.value) {
      saveError.value = pdf.error.value;
    } else if (route.query.suggest_fields === '1' && !store.fields.length && store.signers.length) {
      try {
        const items = await pdf.getPositionedText();
        // The user may have begun editing while text extraction was in progress.
        if (!store.fields.length && !store.isDirty) {
          const added = store.addSuggestedFields(suggestSigningFields(items, store.signers));
          suggestionNotice.value = added ? t('SigningSuggestions.review', { count: added }) : t('SigningSuggestions.none');
        }
      } catch {
        suggestionNotice.value = t('SigningSuggestions.none');
      }
    }
  } catch (e: any) {
    if (isAuthFailure(e)) {
      saveError.value = getApiErrorMessage(
        e,
        t('SigningEditorControls.invalid_link')
      );
      return;
    }
    saveError.value = getApiErrorMessage(e, t('SigningGuest.unable_load'));
  }

  // Measure container width
  if (containerRef.value) {
    resizeObserver = new ResizeObserver(entries => {
      containerWidth.value = entries[0]?.contentRect.width || 700;
    });
    resizeObserver.observe(containerRef.value);
  }
});

onUnmounted(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload);
  resizeObserver?.disconnect();
});

// Handle dropping a field from the palette onto a PDF page
function handlePageDrop(e: DragEvent, pageIndex: number) {
  const type = e.dataTransfer?.getData('signing-field-type') as SigningFieldType;
  if (!type) return;

  const target = e.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 100;
  const y = ((e.clientY - rect.top) / rect.height) * 100;

  store.addField(type, pageIndex, x, y);
}

function handleAddFieldFromPalette(type: SigningFieldType) {
  // Add to center of current page
  store.addField(type, store.currentPage, 40, 40);
  mobileToolsOpen.value = false;
}

function handleAddImage(assigned: boolean) {
  if (!assigned) {
    stampInputRef.value?.click();
    return;
  }

  if (!store.activeSignerEmail) {
    toast.error(t('SigningEditorControls.select_signer'));
    return;
  }

  store.addImageField({
    pageIndex: store.currentPage,
    x: 40,
    y: 40,
    assigned: true,
  });
  mobileToolsOpen.value = false;
}

async function handleStampSelected(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  isUploadingStamp.value = true;
  try {
    const uploaded = await signingApi.uploadEditorImage(signingRequestId.value, file, token.value);
    store.addImageField({
      pageIndex: store.currentPage,
      x: 40,
      y: 40,
      assigned: false,
      src: uploaded.url,
      path: uploaded.path,
    });
    toast.success(t('SigningEditorControls.image_placed'));
  } catch (e: unknown) {
    toast.error(getApiErrorMessage(e, t('SigningGuest.upload_failed')));
  } finally {
    isUploadingStamp.value = false;
  }
}

async function handleDetectFormFields() {
  if (isDetecting.value) return;
  isDetecting.value = true;
  try {
    // Use LibPDF for form detection (better field type info than pdfjs)
    const libPdfFields = await libpdf.detectFormFields();
    if (libPdfFields.length > 0) {
      // Convert LibPDF field info to the PdfFormField format expected by the store
      const annotations = libPdfFields.map(f => {
        // Map LibPDF types to pdfjs field type codes
        let fieldType = 'Tx'; // default: text
        if (f.type === 'checkbox' || f.type === 'radio') fieldType = 'Btn';
        else if (f.type === 'signature') fieldType = 'Sig';

        return {
          fieldName: f.name,
          fieldType,
          fieldValue: typeof f.value === 'string' ? f.value : undefined,
          pageIndex: f.pageIndex,
          rect: f.rect,
          width: f.width,
          height: f.height,
          pageWidth: f.pageWidth,
          pageHeight: f.pageHeight,
        };
      });
      const added = store.addFieldsFromAnnotations(annotations);
      if (added > 0) {
        toast.success(t('SigningEditorControls.detected', { count: added }));
      } else {
        toast.info(t('SigningEditorControls.already_added'));
      }
      return;
    }

    // Fallback to pdfjs detection if LibPDF found nothing
    const pdfjsAnnotations = await pdf.detectFormFields();
    if (pdfjsAnnotations.length === 0) {
      toast.info(t('SigningEditorControls.none_detected'));
      return;
    }
    const added = store.addFieldsFromAnnotations(pdfjsAnnotations);
    if (added > 0) {
      toast.success(t('SigningEditorControls.detected', { count: added }));
    } else {
      toast.info(t('SigningEditorControls.already_added'));
    }
  } catch (e: any) {
    saveError.value = e?.message || t('SigningEditorControls.failed_detect');
  } finally {
    isDetecting.value = false;
  }
}

function handlePageDragOver(e: DragEvent) {
  e.preventDefault();
  e.dataTransfer!.dropEffect = 'copy';
}

async function handleSave() {
  if (isUploadingStamp.value) {
    toast.info(t('SigningEditorControls.wait_upload'));
    return;
  }
  if (store.fields.length === 0) {
    saveError.value = t('SigningEditorControls.add_signature');
    return;
  }
  if (store.signers.length === 0) {
    saveError.value = t('SigningEditorControls.add_signer');
    return;
  }

  isSaving.value = true;
  saveError.value = null;

  try {
    await signingApi.saveFields(
      signingRequestId.value,
      store.fields,
      store.signers.map(s => ({ email: s.email, name: s.name })),
      token.value
    );
    store.markSaved();

    const completion = {
      type: 'signing-editor-done',
      signingRequestId: signingRequestId.value,
      fieldCount: store.fields.length,
      signerCount: store.signers.length,
      signers: store.signers.map(s => ({ email: s.email, name: s.name })),
    };
    if (sendSigningCompletion(window, document.referrer, completion)) {
      return;
    }

    // Preserve compatibility with existing editor sessions.
    if (window.opener) {
      let openerOrigin = '*';
      try {
        if (document.referrer) {
          openerOrigin = new URL(document.referrer).origin;
        }
      } catch {
        openerOrigin = '*';
      }

      window.opener.postMessage(completion, openerOrigin);
      window.close();
    } else {
      saveError.value = null;
      toast.success(t('SigningEditorControls.saved'));
    }
  } catch (e: any) {
    if (isAuthFailure(e)) {
      saveError.value = getApiErrorMessage(
        e,
        t('SigningEditorControls.invalid_link')
      );
      return;
    }
    saveError.value = getApiErrorMessage(e, t('SigningEditorControls.failed_save'));
  } finally {
    isSaving.value = false;
  }
}
</script>

<template>
  <div class="signing-editor flex h-screen flex-col bg-[#f6f6f4] text-slate-900">
    <!-- Top bar -->
    <header class="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div class="min-w-0">
        <div class="flex items-center gap-3">
          <h1 class="truncate text-base font-semibold text-slate-900">
          {{ store.documentName || t('SigningEditorControls.prepare') }}
          </h1>
          <span class="whitespace-nowrap rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
            {{ store.fields.length === 1 ? t('SigningEditorControls.field_count_one') : t('SigningEditorControls.field_count', { count: store.fields.length }) }}
          </span>
        </div>
        <p class="mt-1 hidden text-xs text-slate-500 sm:block">
          {{ t('SigningEditorControls.place_fields') }}
        </p>
      </div>

      <div class="flex w-full flex-wrap items-center gap-2 text-slate-700 sm:w-auto">
        <button type="button" class="inline-flex min-h-10 shrink-0 items-center whitespace-nowrap rounded-lg border border-[#edb2a5] bg-[#fff6f3] px-3 text-sm font-semibold text-[#a93b27] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e95437] md:hidden"
          :aria-expanded="mobileToolsOpen" aria-controls="signing-tools" @click="mobileToolsOpen = !mobileToolsOpen">
          {{ mobileToolsOpen ? t('SigningEditorControls.close_tools') : t('SigningEditorControls.editor_tools') }}
        </button>
        <div class="hidden rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-medium text-stone-600 md:block">
          {{ activeSignerLabel }}
        </div>

        <!-- Zoom -->
        <button
          type="button"
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-lg font-semibold leading-none text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e95437]"
          :aria-label="t('Avnac.zoom_out')"
          @click="store.setZoom(store.zoom - 0.1)"
        >
          -
        </button>
        <span class="w-12 shrink-0 text-center text-sm font-medium tabular-nums text-slate-600">{{ Math.round(store.zoom * 100) }}%</span>
        <button
          type="button"
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-lg font-semibold leading-none text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e95437]"
          :aria-label="t('Avnac.zoom_in')"
          @click="store.setZoom(store.zoom + 0.1)"
        >
          +
        </button>

        <div class="hidden h-7 w-px bg-slate-200 sm:block" />

        <!-- Save -->
        <button
          class="ml-auto inline-flex min-h-10 items-center rounded-lg bg-[#cc432a] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#b73b25] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cc432a] disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="isSaving || isUploadingStamp || store.fields.length === 0"
          @click="handleSave"
        >
          {{ isSaving ? t('Commons.text.saving') : t('Avnac.done') }}
        </button>
      </div>
    </header>

    <div class="relative flex min-h-0 flex-1">
      <!-- Left sidebar -->
      <aside id="signing-tools" :class="mobileToolsOpen ? 'block' : 'hidden md:block'" class="absolute inset-y-0 left-0 z-20 w-[min(21rem,90%)] space-y-6 overflow-y-auto border-r border-slate-200 bg-[#fbfbfa] p-4 shadow-xl md:relative md:z-auto md:w-72 md:shrink-0 md:shadow-none">
        <SignerList
          :signers="store.signers"
          :active-signer-email="store.activeSignerEmail"
          :field-counts="fieldCounts"
          @select-signer="store.setActiveSigner"
          @add-signer="store.addSigner"
          @remove-signer="store.removeSigner"
        />

        <label v-if="store.selectedField && store.selectedField.signerEmail" class="block space-y-1 text-sm font-medium text-stone-700">
          <span>{{ t('SigningSuggestions.assign') }}</span>
          <select
            class="w-full rounded-lg border border-stone-300 bg-white px-3 py-2"
            :value="store.selectedField.signerEmail"
            @change="store.assignFieldSigner(store.selectedField.id, ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="signer in store.signers" :key="signer.email" :value="signer.email">{{ signer.name || signer.email }}</option>
          </select>
        </label>

        <input
          ref="stampInputRef"
          type="file"
          accept="image/png,image/jpeg,image/gif"
          class="hidden"
          data-testid="stamp-file-input"
          @change="handleStampSelected"
        />

        <FieldPalette
          :active-signer-color="activeSigner?.color"
          :uploading-stamp="isUploadingStamp"
          @add-field="handleAddFieldFromPalette"
          @add-image="handleAddImage"
        />

        <!-- Detect Form Fields -->
        <div class="space-y-2">
          <button
            type="button"
            class="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:border-[#ed9d8c] hover:bg-[#fff7f4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e95437] disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="isDetecting || pdf.isLoading.value"
            @click="handleDetectFormFields"
          >
            <svg v-if="isDetecting" class="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
            </svg>
            <span>{{ isDetecting ? t('SigningEditorControls.detecting') : t('SigningEditorControls.detect') }}</span>
          </button>
          <p class="px-1 text-xs leading-5 text-stone-500">
            {{ t('SigningEditorControls.detect_help') }}
          </p>
        </div>
      </aside>

      <!-- PDF area -->
      <main ref="containerRef" class="min-w-0 flex-1 overflow-auto p-3 sm:p-6">
        <div v-if="suggestionNotice" role="status" class="mb-4 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          {{ suggestionNotice }}
        </div>
        <!-- Error -->
        <div v-if="saveError" role="alert" class="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 shadow-sm">
          {{ saveError }}
        </div>

        <!-- Loading -->
        <div v-if="pdf.isLoading.value" class="flex items-center justify-center h-64">
          <div class="text-center">
            <div class="mx-auto mb-3 h-10 w-10 rounded-full border-2 border-[#cc432a] border-t-transparent animate-spin" />
            <p class="text-sm font-medium text-stone-600">{{ t('SigningGuest.loading_document') }}</p>
          </div>
        </div>

        <!-- PDF Pages -->
        <div v-else-if="pdf.pages.value.length > 0" class="flex flex-col items-center space-y-6">
          <div
            v-for="page in pdf.pages.value"
            :key="page.pageIndex"
            class="relative"
            @drop="handlePageDrop($event, page.pageIndex)"
            @dragover="handlePageDragOver"
            @click="store.setCurrentPage(page.pageIndex)"
          >
            <PdfPageCanvas
              :image-url="page.imageUrl"
              :page-index="page.pageIndex"
              :container-width="containerWidth * store.zoom"
              :original-width="page.width"
              :original-height="page.height"
            >
              <template #default="{ pageWidth, pageHeight }">
                <SigningFieldOverlay
                  v-for="field in store.fieldsByPage[page.pageIndex] || []"
                  :key="field.id"
                  :field="field"
                  :signer="store.signers.find(s => s.email === field.signerEmail)"
                  :page-width="pageWidth"
                  :page-height="pageHeight"
                  :is-selected="store.selectedFieldId === field.id"
                  @select="store.selectField"
                  @move="store.moveField"
                  @resize="store.resizeField"
                  @delete="store.removeField"
                />
              </template>
            </PdfPageCanvas>

            <!-- Page number -->
            <div class="mt-2 text-center text-xs font-medium text-stone-500">
              {{ t('FormResponseExtra.page_count', { page: page.pageIndex + 1, total: pdf.pageCount.value }) }}
            </div>
          </div>
        </div>

        <div v-else class="mx-auto mt-10 max-w-xl rounded-3xl border border-stone-200 bg-white/80 p-8 text-center shadow-sm">
          <p class="text-lg font-semibold text-slate-900">{{ t('SigningEditorControls.ready') }}</p>
          <p class="mt-2 text-sm leading-6 text-stone-600">
            {{ t('SigningEditorControls.preview_help') }}
          </p>
        </div>
      </main>
    </div>
  </div>
</template>

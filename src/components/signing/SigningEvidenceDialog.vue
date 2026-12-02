<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useTranslation } from '@/composables/useTranslation';
import { signingApi, type SigningEvidence, type SigningRequestSummary } from '@/services/signing';

const props = defineProps<{ request: Pick<SigningRequestSummary, 'id' | 'document_name' | 'signers'> | null; signerToken?: string }>();
const emit = defineEmits<{ close: [] }>();
const { t, locale } = useTranslation();
const evidence = ref<SigningEvidence | null>(null);
const loading = ref(false);
const failed = ref(false);
const downloading = ref(false);
const printing = ref(false);
const attempt = ref(0);

watch([() => props.request?.id, attempt], async ([id], _old, onCleanup) => {
  evidence.value = null; failed.value = false;
  if (!id) { loading.value = false; return; }
  const controller = new AbortController();
  onCleanup(() => controller.abort());
  loading.value = true;
  try {
    const result = await signingApi.getSigningEvidence(id, controller.signal, props.signerToken);
    if (!controller.signal.aborted) evidence.value = result;
  } catch {
    if (!controller.signal.aborted) failed.value = true;
  } finally {
    if (!controller.signal.aborted) loading.value = false;
  }
}, { immediate: true });

const signers = computed(() => {
  try { const snapshot = JSON.parse(evidence.value?.artifact?.manifest_json || '{}').signers; return Array.isArray(snapshot) ? snapshot : props.request?.signers ?? []; }
  catch { return props.request?.signers ?? []; }
});
function eventName(type: string) {
  return ['invitation_accepted', 'link_opened', 'signer_completed'].includes(type) ? t(`SigningEvidenceUI.${type}`) : type;
}
function actor(email: string) {
  const match = signers.value.find((s: any) => s.email?.toLowerCase() === email?.toLowerCase());
  const name = match?.declared_name || match?.name;
  return name ? `${name} · ${email}` : email || t('SigningEvidenceUI.unknown_signer');
}
function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(locale.value, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short' }).format(date);
}
function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function downloadReport() {
  if (!props.request || downloading.value) return;
  downloading.value = true; failed.value = false;
  try { saveBlob(await signingApi.getSigningEvidenceReport(props.request.id, props.signerToken), 'signing-evidence.pdf'); }
  catch { failed.value = true; }
  finally { downloading.value = false; }
}
async function openPrintable() {
  if (!props.request || printing.value) return;
  const preview = window.open('', '_blank');
  if (!preview) { failed.value = true; return; }
  preview.opener = null;
  printing.value = true; failed.value = false;
  try {
    const report = await signingApi.getSigningEvidencePrintable(props.request.id, props.signerToken);
    const url = URL.createObjectURL(new Blob([report], { type: 'text/html' }));
    preview.location.replace(url);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch { preview.close(); failed.value = true; }
  finally { printing.value = false; }
}
function downloadPackage() {
  const artifact = evidence.value?.artifact;
  if (!artifact?.proof_json || !artifact.manifest_json) return;
  try {
    // Keep the exact signed UTF-8 manifest string intact for independent verification.
    saveBlob(new Blob([JSON.stringify({ manifest: artifact.manifest_json, proof: JSON.parse(artifact.proof_json) }, null, 2)], { type: 'application/json' }), 'signing-evidence.json');
  } catch { failed.value = true; }
}
</script>

<template>
  <Dialog :open="Boolean(request)" @update:open="open => { if (!open) emit('close') }">
    <DialogContent class="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader><DialogTitle>{{ t('SigningEvidenceUI.title') }}</DialogTitle><DialogDescription>{{ t('SigningEvidenceUI.intro') }}</DialogDescription></DialogHeader>
      <p class="text-sm text-gray-600 dark:text-gray-300">{{ request?.document_name }}</p>
      <p class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">{{ t('SigningEvidenceUI.identity') }}</p>
      <p v-if="loading" role="status" class="text-sm">{{ t('SigningEvidenceUI.loading') }}</p>
      <p v-if="failed" role="alert" class="text-sm text-red-700">{{ t('SigningEvidenceUI.load_failed') }} <button type="button" class="underline" @click="attempt++">{{ t('SigningEvidenceUI.retry') }}</button></p>
      <template v-if="evidence">
        <section class="space-y-2"><h3 class="font-semibold">{{ t('SigningEvidenceUI.events') }}</h3>
          <ol v-if="evidence.events?.length" class="space-y-2">
            <li v-for="(event, index) in evidence.events" :key="`${event.event_type}-${event.actor_email}-${event.occurred_at}-${index}`" class="rounded-lg border p-3 text-sm">
              <p class="font-medium">{{ eventName(event.event_type) }}</p><p class="break-words text-gray-600 dark:text-gray-300">{{ actor(event.actor_email) }}</p>
              <time class="text-gray-500" :datetime="event.occurred_at">{{ formatTime(event.occurred_at) }}</time>
            </li>
          </ol><p v-else class="text-sm text-gray-500">{{ t('SigningEvidenceUI.no_events') }}</p>
        </section>
        <section v-if="evidence.artifact" class="space-y-2 rounded-lg border p-3 text-sm">
          <p :role="evidence.stored_file_matches_record === false ? 'alert' : undefined">{{ t(evidence.stored_file_matches_record === true ? 'SigningEvidenceUI.matches' : evidence.stored_file_matches_record === false ? 'SigningEvidenceUI.mismatch' : 'SigningEvidenceUI.unchecked') }}</p>
          <p>{{ t('SigningEvidenceUI.hash') }}: <code class="break-all">{{ evidence.artifact.final_sha256 }}</code></p>
          <p>{{ t(evidence.artifact.proof_json ? 'SigningEvidenceUI.proof_available' : 'SigningEvidenceUI.proof_unavailable') }}</p>
          <p v-if="evidence.artifact.proof_json">{{ t('SigningEvidenceUI.report_note') }}</p>
          <div class="flex flex-wrap gap-3">
            <button v-if="evidence.stored_file_matches_record === true" type="button" :disabled="downloading" class="text-blue-700 underline dark:text-blue-300 disabled:opacity-50" @click="downloadReport">{{ t('SigningEvidenceUI.download_report') }}</button>
            <button v-if="evidence.stored_file_matches_record === true" type="button" :disabled="printing" class="text-blue-700 underline dark:text-blue-300 disabled:opacity-50" @click="openPrintable">{{ t('SigningEvidenceUI.print_report') }}</button>
            <button v-if="evidence.artifact.proof_json" type="button" class="text-blue-700 underline dark:text-blue-300" @click="downloadPackage">{{ t('SigningEvidenceUI.download_package') }}</button>
          </div>
        </section>
        <p v-else class="text-sm text-gray-500">{{ t('SigningEvidenceUI.not_available') }}</p>
      </template>
    </DialogContent>
  </Dialog>
</template>

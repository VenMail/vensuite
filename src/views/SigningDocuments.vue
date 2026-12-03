<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { getLocale, t } from '@/i18n';
import { signingApi, type SigningRequestSummary } from '@/services/signing';
import { type SigningFilter } from '@/lib/signingDashboard';
import { toast } from '@/composables/useToast';
import { useAuthStore } from '@/store/auth';
import SigningEvidenceDialog from '@/components/signing/SigningEvidenceDialog.vue';
import {
  FileText,
  Upload,
  Trash2,
  Send,
  ExternalLink,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  PenTool,
  Download,
  Eye,
  UserRound,
} from 'lucide-vue-next';

const authStore = useAuthStore();
const currentUserEmail = computed(() => authStore.email || '');
const currentUserFullName = computed(() => {
  const first = authStore.firstName || '';
  const last = authStore.lastName || '';
  return (first + ' ' + last).trim() || currentUserEmail.value;
});

const requests = ref<SigningRequestSummary[]>([]);
const isLoading = ref(false);
const error = ref<string | null>(null);
const activeFilter = ref<SigningFilter>('all');
const currentPage = ref(1);
const lastPage = ref(1);
const evidenceRequest = ref<SigningRequestSummary | null>(null);
const stats = ref<{ total: number; draft: number; pending: number; completed: number } | null>(null);
let requestSequence = 0;

// Upload dialog state
const showUploadDialog = ref(false);
const uploadFile = ref<File | null>(null);
const uploadName = ref('');
const uploadSigners = ref<Array<{ name: string; email: string }>>([
  { name: '', email: '' },
]);
const uploadMessage = ref('');
const isUploading = ref(false);
const signSelfMode = ref(false);
const isSigningSelf = ref(false);

// Send dialog state
const showSendDialog = ref(false);
const sendTarget = ref<SigningRequestSummary | null>(null);
const sendSigners = ref<Array<{ name: string; email: string }>>([]);
const isSending = ref(false);
const sendSubject = ref('');
const sendMessage = ref('');

// Delete confirmation
const deleteTarget = ref<SigningRequestSummary | null>(null);
const isDeleting = ref(false);
const fileInputRef = ref<HTMLInputElement | null>(null);

const statusConfig: Record<string, { label: string; icon: typeof Clock; class: string }> = {
  draft: { label: 'SigningDashboard.draft', icon: FileText, class: 'bg-gray-100 text-gray-600' },
  pending: { label: 'FormResponseExtra.pending', icon: Clock, class: 'bg-amber-100 text-amber-700' },
  partially_signed: { label: 'SigningDashboard.partial', icon: Clock, class: 'bg-blue-100 text-blue-700' },
  completed: { label: 'SigningDashboard.completed', icon: CheckCircle2, class: 'bg-green-100 text-green-700' },
  declined: { label: 'SigningDashboard.declined', icon: AlertCircle, class: 'bg-red-100 text-red-700' },
  expired: { label: 'SigningDashboard.expired', icon: AlertCircle, class: 'bg-gray-100 text-gray-500' },
};

function getStatusConfig(status: string) {
  return statusConfig[status] || statusConfig.draft;
}

async function fetchRequests(page = 1) {
  const sequence = ++requestSequence;
  isLoading.value = true;
  error.value = null;
  try {
    const response = await signingApi.listSigningRequests(page, 20, activeFilter.value);
    if (sequence !== requestSequence) return;
    requests.value = response.data;
    currentPage.value = response.meta.current_page;
    lastPage.value = response.meta.last_page;
    stats.value = response.stats;
  } catch (e: any) {
    if (sequence !== requestSequence) return;
    error.value = e?.data?.message || e?.message || t('SigningDashboard.loading_error');
    stats.value = null;
  } finally {
    if (sequence === requestSequence) isLoading.value = false;
  }
}

function selectFilter(filter: SigningFilter) {
  if (filter === activeFilter.value) return;
  activeFilter.value = filter;
  void fetchRequests(1);
}

function openUploadDialog() {
  uploadFile.value = null;
  uploadName.value = '';
  uploadSigners.value = [{ name: '', email: '' }];
  uploadMessage.value = '';
  signSelfMode.value = false;
  showUploadDialog.value = true;
}

function toggleSignSelf() {
  signSelfMode.value = !signSelfMode.value;
  if (signSelfMode.value) {
    uploadSigners.value = [{
      name: currentUserFullName.value,
      email: currentUserEmail.value,
    }];
  } else {
    uploadSigners.value = [{ name: '', email: '' }];
  }
}

function handleFileSelect(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  uploadFile.value = file;
  if (!uploadName.value) {
    uploadName.value = file.name.replace(/\.[^.]+$/, '');
  }
}

function addSigner() {
  uploadSigners.value.push({ name: '', email: '' });
}

function removeSigner(index: number) {
  uploadSigners.value.splice(index, 1);
}

function addSendSigner() {
  sendSigners.value.push({ name: '', email: '' });
}

function removeSendSigner(index: number) {
  sendSigners.value.splice(index, 1);
}

async function handleUpload() {
  if (!uploadFile.value) {
    toast.error(t('SigningDashboard.upload_select'));
    return;
  }
  if (!uploadName.value.trim()) {
    toast.error(t('SigningDashboard.name_required'));
    return;
  }

  const validSigners = uploadSigners.value.filter(s => s.email.trim());
  if (validSigners.length === 0) {
    toast.error(t('SigningDashboard.signer_needed'));
    return;
  }
  for (const s of validSigners) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)) {
      toast.error(t('SigningDashboard.invalid_email', { email: s.email }));
      return;
    }
  }

  isUploading.value = true;
  try {
    const result = await signingApi.prepareSigningRequest({
      document: uploadFile.value,
      document_name: uploadName.value.trim(),
      signers: validSigners.map(s => ({ name: s.name.trim() || s.email.split('@')[0], email: s.email.trim() })),
      message: uploadMessage.value.trim() || undefined,
      send_email: false,
    });

    toast.success(t('SigningDashboard.upload_open'));
    showUploadDialog.value = false;

    // Open the signing editor in a new tab
    if (result.editor_url) {
      window.open(result.editor_url, '_blank');
    }

    // Refresh list
    await fetchRequests();
  } catch (e: any) {
    toast.error(e?.data?.message || t('SigningDashboard.upload_error'));
  } finally {
    isUploading.value = false;
  }
}

async function signSelf(req: SigningRequestSummary) {
  if (!currentUserEmail.value) {
    toast.error(t('SigningDashboard.login_needed'));
    return;
  }

  isSigningSelf.value = true;
  try {
    // Ensure the current user is in the signers list
    const existingSigners = req.signers || [];
    const hasSelf = existingSigners.some(s => s.email === currentUserEmail.value);
    const signers = hasSelf
      ? existingSigners
      : [...existingSigners, { name: currentUserFullName.value, email: currentUserEmail.value }];

    // Send the request without emailing signers
    await signingApi.sendSigningRequest(
      req.id,
      signers.map(s => ({ name: s.name || s.email.split('@')[0], email: s.email })),
      false
    );

    // Get the signer URL for the current user
    const result = await signingApi.getSignerUrl(req.id, currentUserEmail.value);
    if (result.signing_url) {
      toast.success(t('SigningDashboard.open_signing'));
      window.open(result.signing_url, '_blank');
    } else {
      toast.error(t('SigningDashboard.signing_url_error'));
    }

    await fetchRequests();
  } catch (e: any) {
    toast.error(e?.data?.message || t('SigningDashboard.self_error'));
  } finally {
    isSigningSelf.value = false;
  }
}

function openSendDialog(req: SigningRequestSummary) {
  sendTarget.value = req;
  sendSubject.value = req.invitation_subject || '';
  sendMessage.value = req.message || '';
  sendSigners.value = (req.signers || []).map(s => ({
    name: s.name || '',
    email: s.email || '',
  }));
  if (sendSigners.value.length === 0) {
    sendSigners.value = [{ name: '', email: '' }];
  }
  showSendDialog.value = true;
}

async function handleSend() {
  if (!sendTarget.value) return;

  const validSigners = sendSigners.value.filter(s => s.email.trim());
  if (validSigners.length === 0) {
    toast.error(t('SigningDashboard.signer_needed'));
    return;
  }
  for (const s of validSigners) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)) {
      toast.error(t('SigningDashboard.invalid_email', { email: s.email }));
      return;
    }
  }

  isSending.value = true;
  try {
    await signingApi.sendSigningRequest(
      sendTarget.value.id,
      validSigners.map(s => ({ name: s.name.trim() || s.email.split('@')[0], email: s.email.trim() })),
      true,
      { subject: sendSubject.value.trim() || null, message: sendMessage.value.trim() || null }
    );
    toast.success(t('SigningDashboard.sent'));
    showSendDialog.value = false;
    await fetchRequests();
  } catch (e: any) {
    toast.error(e?.data?.message || t('SigningDashboard.send_error'));
  } finally {
    isSending.value = false;
  }
}

async function handleDelete() {
  if (!deleteTarget.value) return;
  isDeleting.value = true;
  try {
    await signingApi.deleteSigningRequest(deleteTarget.value.id);
    toast.success(t('SigningDashboard.deleted'));
    deleteTarget.value = null;
    await fetchRequests();
  } catch (e: any) {
    toast.error(e?.data?.message || t('SigningDashboard.delete_error'));
  } finally {
    isDeleting.value = false;
  }
}

async function openEditor(req: SigningRequestSummary) {
  try {
    const editorUrl = new URL(req.editor_url || '', window.location.origin);
    if (!req.editor_url || editorUrl.origin !== window.location.origin || !editorUrl.pathname.startsWith('/signing/editor/')) throw new Error();
    window.open(editorUrl.href, '_blank', 'noopener,noreferrer');
  } catch {
    toast.error(t('SigningDashboard.loading_error'));
  }
}

async function openSignerUrl(req: SigningRequestSummary) {
  try {
    const result = await signingApi.getSignerUrl(req.id);
    if (result.signing_url) {
      window.open(result.signing_url, '_blank');
    }
  } catch (e: any) {
    toast.error(e?.data?.message || t('SigningDashboard.signing_url_error'));
  }
}

async function refreshStatus(req: SigningRequestSummary) {
  try {
    const updated = await signingApi.getSigningRequestStatus(req.id);
    const index = requests.value.findIndex(r => r.id === req.id);
    if (index >= 0) {
      requests.value[index] = updated;
    }
    toast.success(t('SigningDashboard.status_updated'));
  } catch (e: any) {
    toast.error(e?.data?.message || t('SigningDashboard.status_error'));
  }
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString(getLocale(), { year: 'numeric', month: 'short', day: 'numeric' });
}

function signerStatusSummary(signers: SigningRequestSummary['signers']): string {
  if (!signers || signers.length === 0) return t('SigningDashboard.no_signers');
  const completed = signers.filter(s => s.status === 'completed').length;
  const declined = signers.filter(s => s.status === 'declined').length;
  if (declined > 0) return t('SigningDashboard.declined_count', { count: declined });
  if (completed === signers.length) return t('SigningDashboard.all_signed');
  return t('SigningDashboard.signed_count', { completed, total: signers.length });
}

onMounted(() => {
  fetchRequests();
});
</script>

<template>
  <div
    :class="[
      'h-full min-h-0 flex flex-col overflow-hidden text-gray-900 transition-colors duration-200',
      'bg-gradient-to-br from-gray-50 to-gray-100',
      'dark:bg-gradient-to-br dark:from-gray-900 to-gray-800'
    ]"
  >
    <header class="flex flex-col gap-4 border-b border-gray-200 bg-white px-6 py-5 dark:border-gray-800 dark:bg-gray-900 sm:flex-row sm:items-center sm:justify-between shrink-0">
      <div>
        <h1 class="flex items-center gap-2 text-xl font-bold text-gray-900 dark:text-white">
          <PenTool class="h-5 w-5 text-[#bd432b]" />
          {{ t('SigningDashboard.title') }}
        </h1>
        <p class="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{{ t('SigningDashboard.subtitle') }}</p>
      </div>
      <div class="grid grid-cols-4 gap-2 sm:gap-3">
        <div class="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 dark:border-gray-700 dark:bg-gray-800">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{{ t('FormWorkspace.all') }}</p>
          <p class="text-lg font-bold text-gray-900 dark:text-white">{{ stats?.total ?? '—' }}</p>
        </div>
        <div class="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 dark:border-gray-700 dark:bg-gray-800">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{{ t('SigningDashboard.drafts') }}</p>
          <p class="text-lg font-bold text-gray-900 dark:text-white">{{ stats?.draft ?? '—' }}</p>
        </div>
        <div class="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 dark:border-gray-700 dark:bg-gray-800">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{{ t('FormResponseExtra.pending') }}</p>
          <p class="text-lg font-bold text-gray-900 dark:text-white">{{ stats?.pending ?? '—' }}</p>
        </div>
        <div class="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 dark:border-gray-700 dark:bg-gray-800">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{{ t('SigningDashboard.signed') }}</p>
          <p class="text-lg font-bold text-gray-900 dark:text-white">{{ stats?.completed ?? '—' }}</p>
        </div>
      </div>
    </header>

    <div class="flex-1 min-h-0 overflow-auto bg-gray-50 p-4 dark:bg-gray-950 sm:p-6">
      <!-- Loading -->
      <div v-if="isLoading" class="flex items-center justify-center py-20">
        <Loader2 class="w-8 h-8 text-[#bd432b] animate-spin" />
      </div>

      <!-- Error -->
      <div v-else-if="error" class="flex flex-col items-center justify-center py-20">
        <AlertCircle class="w-12 h-12 text-red-400 mb-3" />
        <p class="text-red-600 font-medium">{{ error }}</p>
        <button class="mt-4 px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg" @click="fetchRequests(currentPage)">
          {{ t('Avnac.retry') }}
        </button>
      </div>

      <div v-else class="mx-auto grid max-w-7xl grid-cols-1 gap-4 xl:grid-cols-[minmax(20rem,0.8fr)_minmax(0,2fr)]">
        <section class="h-fit rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-5">
          <h2 class="text-sm font-semibold text-gray-900 dark:text-white">{{ t('SigningDashboard.send_signing') }}</h2>
          <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">{{ t('SigningDashboard.signer_required') }}</p>
          <button
            class="mt-5 flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 px-5 py-8 text-center transition hover:border-[#e77961] hover:bg-cyan-50/50 dark:border-gray-700 dark:hover:bg-[#f58c76]/5"
            @click="openUploadDialog"
          >
            <span class="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-cyan-50 text-cyan-700 dark:bg-[#f1775d]/10 dark:text-cyan-300">
              <Upload class="h-5 w-5" />
            </span>
            <span class="text-sm font-semibold text-gray-900 dark:text-white">{{ t('SigningDashboard.upload_doc') }}</span>
            <span class="mt-1 text-xs text-gray-500 dark:text-gray-400">{{ t('SigningDashboard.doc_format') }}</span>
          </button>
          <div class="mt-5 rounded-lg border border-gray-100 bg-gray-50 p-3 text-sm text-gray-600 dark:border-gray-800 dark:bg-gray-800/70 dark:text-gray-300">
            <p class="font-medium text-gray-900 dark:text-white">{{ t('SigningDashboard.draft_docs') }}</p>
            <p class="mt-1">{{ t('SigningDashboard.draft_help') }}</p>
          </div>
        </section>

        <section class="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <div class="flex flex-col gap-3 border-b border-gray-200 px-4 py-4 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <h2 class="text-sm font-semibold text-gray-900 dark:text-white">{{ t('SigningDashboard.requests_title') }}</h2>
              <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">{{ t('SigningDashboard.requests_help') }}</p>
            </div>
            <div class="inline-flex rounded-lg border border-gray-200 p-1 text-sm dark:border-gray-700">
              <button
                v-for="filter in ([
                  { id: 'all', label: 'FormWorkspace.all' },
                  { id: 'in-progress', label: 'SigningDashboard.in_progress' },
                  { id: 'signed', label: 'SigningDashboard.signed' },
                ] as Array<{ id: SigningFilter; label: string }>)"
                :key="filter.id"
                class="rounded-md px-3 py-1.5 font-medium transition"
                :class="activeFilter === filter.id ? 'bg-slate-950 text-white dark:bg-[#f1775d] dark:text-slate-950' : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'"
                @click="selectFilter(filter.id)"
              >
                {{ t(filter.label) }}
              </button>
            </div>
          </div>

          <div v-if="requests.length === 0 && activeFilter === 'all'" class="flex flex-col items-center justify-center px-6 py-16 text-center">
            <span class="flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
              <PenTool class="h-7 w-7 text-gray-400" />
            </span>
            <h3 class="mt-4 text-base font-semibold text-gray-700 dark:text-gray-300">{{ t('SigningDashboard.no_requests') }}</h3>
            <button
              class="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-[#b73b25] dark:bg-[#f1775d] dark:text-slate-950 dark:hover:bg-[#f58c76]"
              @click="openUploadDialog"
            >
              <Upload class="h-4 w-4" />
              {{ t('SigningDashboard.upload_doc') }}
            </button>
          </div>

          <div v-else-if="requests.length === 0" class="px-5 py-12 text-center text-sm text-gray-500 dark:text-gray-400">
            {{ activeFilter === 'signed' ? t('SigningDashboard.none_signed') : t('SigningDashboard.none_progress') }}
          </div>

          <div v-else class="divide-y divide-gray-100 dark:divide-gray-800">
        <div
          v-for="req in requests"
          :key="req.id"
          class="group grid gap-3 px-4 py-4 transition hover:bg-gray-50 dark:hover:bg-gray-800/40 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5"
        >
          <div class="min-w-0">
            <div class="flex min-w-0 items-center gap-2">
              <FileText class="h-5 w-5 shrink-0 text-gray-400" />
              <h3 class="truncate text-sm font-semibold text-gray-900 dark:text-white" :title="req.document_name">
                {{ req.document_name }}
              </h3>
            </div>
            <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
              <span
                class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium"
              :class="getStatusConfig(req.status).class"
            >
              <component :is="getStatusConfig(req.status).icon" class="w-3 h-3" />
              {{ t(getStatusConfig(req.status).label) }}
              </span>
              <span>{{ signerStatusSummary(req.signers) }}</span>
              <span v-if="req.field_count != null">{{ t('SigningListInfo.fields', { count: req.field_count }) }}</span>
              <span>{{ formatDate(req.created_at) }}</span>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2 sm:justify-end">
            <button
              v-if="req.status === 'draft' && req.editor_url"
              class="inline-flex items-center gap-1.5 rounded-lg bg-cyan-50 dark:bg-[#f1775d]/10 px-3 py-1.5 text-xs font-medium text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-[#f58c76]/20 transition"
              @click="openEditor(req)"
            >
              <PenTool class="w-3.5 h-3.5" />
              {{ t('SigningDashboard.edit_fields') }}
            </button>
            <button
              v-if="req.status === 'draft'"
              class="inline-flex items-center gap-1.5 rounded-lg bg-green-50 dark:bg-green-400/10 px-3 py-1.5 text-xs font-medium text-green-700 dark:text-green-300 hover:bg-green-100 dark:hover:bg-green-400/20 transition"
              :disabled="isSigningSelf || !req.can_finalize"
              @click="signSelf(req)"
            >
              <Loader2 v-if="isSigningSelf" class="w-3.5 h-3.5 animate-spin" />
              <UserRound v-else class="w-3.5 h-3.5" />
              {{ t('SigningDashboard.sign_myself') }}
            </button>
            <button
              v-if="req.status === 'draft'"
              class="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 dark:bg-blue-400/10 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-400/20 transition"
              :disabled="!req.can_finalize"
              @click="openSendDialog(req)"
            >
              <Send class="w-3.5 h-3.5" />
              {{ t('Commons.button.send') }}
            </button>
            <button
              v-if="req.status === 'pending' || req.status === 'partially_signed'"
              class="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition"
              @click="refreshStatus(req)"
            >
              <Eye class="w-3.5 h-3.5" />
              {{ t('Commons.button.refresh') }}
            </button>
            <button
              v-if="req.status === 'pending' || req.status === 'partially_signed'"
              class="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition"
              @click="openSignerUrl(req)"
            >
              <ExternalLink class="w-3.5 h-3.5" />
              {{ t('SigningDashboard.sign') }}
            </button>
            <a
              v-if="req.download_url"
              :href="req.download_url"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1.5 rounded-lg bg-green-50 dark:bg-green-400/10 px-3 py-1.5 text-xs font-medium text-green-700 dark:text-green-300 hover:bg-green-100 dark:hover:bg-green-400/20 transition"
            >
              <Download class="w-3.5 h-3.5" />
              {{ t('Commons.button.download') }}
            </a>
            <button
              v-if="req.status === 'completed'"
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              @click="evidenceRequest = req"
            >
              <FileText class="w-3.5 h-3.5" /> {{ t('SigningEvidenceUI.title') }}
            </button>
            <button
              class="inline-flex items-center gap-1.5 rounded-lg bg-red-50 dark:bg-red-400/10 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-400/20 transition ml-auto"
              @click="deleteTarget = req"
            >
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
          </div>
          <nav v-if="lastPage > 1" class="flex items-center justify-center gap-3 border-t border-gray-100 px-4 py-4" :aria-label="t('SigningListInfo.pagination')">
            <button class="rounded-md border px-3 py-1.5 text-sm disabled:opacity-40" :disabled="currentPage <= 1 || isLoading" @click="fetchRequests(currentPage - 1)">{{ t('Commons.button.previous') }}</button>
            <span class="text-sm text-gray-600">{{ currentPage }} / {{ lastPage }}</span>
            <button class="rounded-md border px-3 py-1.5 text-sm disabled:opacity-40" :disabled="currentPage >= lastPage || isLoading" @click="fetchRequests(currentPage + 1)">{{ t('Commons.button.next') }}</button>
          </nav>
        </section>
      </div>
    </div>

    <SigningEvidenceDialog :request="evidenceRequest" @close="evidenceRequest = null" />

    <!-- Upload Dialog -->
    <Teleport to="body">
      <div
        v-if="showUploadDialog"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
        @click.self="showUploadDialog = false"
      >
        <div class="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-800">
            <h3 class="font-semibold text-gray-900 dark:text-white">{{ t('SigningDashboard.upload_doc') }}</h3>
            <button type="button" :aria-label="t('SigningGuest.close')" class="flex h-10 w-10 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800" @click="showUploadDialog = false">
              <span class="text-xl">&times;</span>
            </button>
          </div>
          <div class="p-5 space-y-4">
            <!-- File input -->
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{{ t('SigningDashboard.document_file') }}</label>
              <input
                  ref="fileInputRef"
                  type="file"
                  accept=".pdf,.docx,.odt"
                  class="hidden"
                  @change="handleFileSelect"
                />
              <button type="button" class="w-full rounded-lg border-2 border-dashed border-gray-300 p-4 text-center hover:border-[#cc432a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#cc432a] dark:border-gray-700" @click="fileInputRef?.click()">
                <Upload class="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <p v-if="!uploadFile" class="text-sm text-gray-500">{{ t('SigningDashboard.choose_document') }}</p>
                <p v-else class="text-sm text-[#bd432b] font-medium">{{ uploadFile.name }}</p>
              </button>
            </div>

            <!-- Document name -->
            <div>
              <label for="signing-document-name" class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{{ t('SigningDashboard.document_name') }}</label>
              <input
                id="signing-document-name"
                v-model="uploadName"
                type="text"
                :placeholder="t('SigningDashboard.name_example')"
                class="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
              />
            </div>

            <!-- Sign myself toggle -->
            <div class="flex items-center gap-3 rounded-lg border border-gray-200 dark:border-gray-700 p-3 bg-gray-50 dark:bg-gray-800/50">
              <button
                type="button"
                role="switch"
                :aria-checked="signSelfMode"
                :aria-label="t('SigningDashboard.sign_myself')"
                class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#cc432a]"
                @click="toggleSignSelf"
              >
                <span aria-hidden="true" class="inline-flex h-5 w-9 rounded-full transition-colors" :class="signSelfMode ? 'bg-[#cc432a]' : 'bg-gray-300 dark:bg-gray-600'">
                  <span class="mt-0.5 inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform" :class="signSelfMode ? 'translate-x-4' : 'translate-x-0.5'" />
                </span>
              </button>
              <div class="flex items-center gap-1.5">
                <UserRound class="w-4 h-4 text-gray-400" />
                <span class="text-sm text-gray-600 dark:text-gray-300">{{ t('SigningDashboard.sign_myself') }}</span>
              </div>
            </div>

            <!-- Signers (hidden in self-sign mode) -->
            <div v-if="!signSelfMode">
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{{ t('SigningEditorControls.signers') }}</label>
              <div class="space-y-2">
                <div
                  v-for="(signer, i) in uploadSigners"
                  :key="i"
                  class="flex items-center gap-2"
                >
                  <input
                    v-model="signer.name"
                    type="text"
                    :aria-label="t('Commons.button.name')"
                    :placeholder="t('Commons.button.name')"
                    class="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  />
                  <input
                    v-model="signer.email"
                    type="email"
                    :aria-label="t('FormQuestionPicker.email')"
                    :placeholder="t('FormQuestionPicker.email')"
                    class="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  />
                  <button
                    v-if="uploadSigners.length > 1"
                    type="button" :aria-label="t('SigningEditorControls.remove_signer')"
                    class="text-red-400 hover:text-red-600 p-1"
                    @click="removeSigner(i)"
                  >
                    <Trash2 class="w-4 h-4" />
                  </button>
                </div>
              </div>
              <button
                class="mt-2 text-sm text-[#bd432b] hover:text-[#9b3220] font-medium"
                @click="addSigner"
              >
                + {{ t('SigningEditorControls.add_signer_action') }}
              </button>
            </div>

            <!-- Self-sign info -->
            <div v-if="signSelfMode" class="rounded-lg bg-green-50 dark:bg-green-400/10 border border-green-200 dark:border-green-400/20 p-3">
              <div class="flex items-center gap-2 text-sm text-green-700 dark:text-green-300">
                <UserRound class="w-4 h-4 shrink-0" />
                <span>{{ t('SigningDashboard.only_signer', { email: currentUserEmail }) }}</span>
              </div>
              <p class="text-xs text-green-600 dark:text-green-400 mt-1">{{ t('SigningDashboard.self_help') }}</p>
            </div>

            <!-- Message (only when sending to others) -->
            <div v-if="!signSelfMode">
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{{ t('DocsEditorExtra.message_optional') }}</label>
              <textarea
                v-model="uploadMessage"
                rows="2"
                :placeholder="t('SigningDashboard.note_placeholder')"
                class="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white resize-none"
              />
            </div>
          </div>

          <div class="flex justify-end gap-3 px-5 py-4 border-t border-gray-200 dark:border-gray-800">
            <button
              class="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
              @click="showUploadDialog = false"
            >
              {{ t('Avnac.cancel') }}
            </button>
            <button
              class="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#cc432a] rounded-lg hover:bg-[#b73b25] disabled:opacity-50 disabled:cursor-not-allowed"
              :disabled="isUploading || !uploadFile"
              @click="handleUpload"
            >
              <Loader2 v-if="isUploading" class="w-4 h-4 animate-spin" />
              <Upload v-else class="w-4 h-4" />
              {{ isUploading ? t('SigningGuest.uploading') : t('SigningDashboard.upload_prepare') }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Send Dialog -->
    <Teleport to="body">
      <div
        v-if="showSendDialog"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
        @click.self="showSendDialog = false"
      >
        <div class="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-2xl dark:bg-gray-900 mx-4">
          <div class="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-800">
            <h3 class="font-semibold text-gray-900 dark:text-white">{{ t('SigningDashboard.send_signature') }}</h3>
            <button type="button" :aria-label="t('SigningGuest.close')" class="flex h-10 w-10 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800" @click="showSendDialog = false">
              <span class="text-xl">&times;</span>
            </button>
          </div>
          <div class="p-5 space-y-4">
            <p class="text-sm text-gray-500 dark:text-gray-400">
              {{ t('SigningDashboard.sending_doc', { name: sendTarget?.document_name || '' }) }}
            </p>
            <fieldset class="space-y-3 rounded-lg border border-gray-200 dark:border-gray-700 p-3">
              <legend class="px-1 text-sm font-semibold">{{ t('SigningInvitation.customize') }}</legend>
              <p class="text-xs text-gray-500">{{ t('SigningInvitation.help') }}</p>
              <label class="block text-sm font-medium">{{ t('SigningInvitation.subject') }}
                <input v-model="sendSubject" maxlength="150" class="mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm" />
              </label>
              <label class="block text-sm font-medium">{{ t('SigningInvitation.message') }}
                <textarea v-model="sendMessage" maxlength="2000" rows="4" class="mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm" />
              </label>
            </fieldset>
            <div>
              <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{{ t('SigningEditorControls.signers') }}</label>
              <div class="space-y-2">
                <div
                  v-for="(signer, i) in sendSigners"
                  :key="i"
                  class="flex items-center gap-2"
                >
                  <input
                    v-model="signer.name"
                    type="text"
                    :aria-label="t('Commons.button.name')"
                    :placeholder="t('Commons.button.name')"
                    class="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  />
                  <input
                    v-model="signer.email"
                    type="email"
                    :aria-label="t('FormQuestionPicker.email')"
                    :placeholder="t('FormQuestionPicker.email')"
                    class="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  />
                  <button
                    v-if="sendSigners.length > 1"
                    type="button" :aria-label="t('SigningEditorControls.remove_signer')"
                    class="text-red-400 hover:text-red-600 p-1"
                    @click="removeSendSigner(i)"
                  >
                    <Trash2 class="w-4 h-4" />
                  </button>
                </div>
              </div>
              <button
                class="mt-2 text-sm text-[#bd432b] hover:text-[#9b3220] font-medium"
                @click="addSendSigner"
              >
                + {{ t('SigningEditorControls.add_signer_action') }}
              </button>
            </div>
          </div>
          <div class="flex justify-end gap-3 px-5 py-4 border-t border-gray-200 dark:border-gray-800">
            <button
              class="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
              @click="showSendDialog = false"
            >
              {{ t('Avnac.cancel') }}
            </button>
            <button
              class="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#cc432a] rounded-lg hover:bg-[#b73b25] disabled:opacity-50 disabled:cursor-not-allowed"
              :disabled="isSending"
              @click="handleSend"
            >
              <Loader2 v-if="isSending" class="w-4 h-4 animate-spin" />
              <Send v-else class="w-4 h-4" />
              {{ isSending ? t('SigningGuest.submitting') : t('SigningDashboard.send_invites') }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Delete Confirmation -->
    <Teleport to="body">
      <div
        v-if="deleteTarget"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
        @click.self="deleteTarget = null"
      >
        <div class="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-sm mx-4">
          <div class="p-5">
            <div class="flex items-center gap-3 mb-3">
              <div class="w-10 h-10 rounded-full bg-red-100 dark:bg-red-400/10 flex items-center justify-center">
                <Trash2 class="w-5 h-5 text-red-600" />
              </div>
              <h3 class="font-semibold text-gray-900 dark:text-white">{{ t('SigningDashboard.delete_request') }}</h3>
            </div>
            <p class="text-sm text-gray-500 dark:text-gray-400">
              {{ t('SigningDashboard.delete_confirm', { name: deleteTarget.document_name }) }}
            </p>
          </div>
          <div class="flex justify-end gap-3 px-5 py-4 border-t border-gray-200 dark:border-gray-800">
            <button
              class="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
              @click="deleteTarget = null"
            >
              {{ t('Avnac.cancel') }}
            </button>
            <button
              class="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50"
              :disabled="isDeleting"
              @click="handleDelete"
            >
              <Loader2 v-if="isDeleting" class="w-4 h-4 animate-spin" />
              <Trash2 v-else class="w-4 h-4" />
              {{ isDeleting ? t('SigningGuest.submitting') : t('SigningGuest.delete') }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

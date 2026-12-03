<script setup lang="ts">
import { ref } from 'vue';
import { t } from '@/i18n';
import type { SigningSigner } from '@/types/signing';

defineProps<{
  signers: SigningSigner[];
  activeSignerEmail: string | null;
  fieldCounts: Record<string, number>;
}>();

const emit = defineEmits<{
  selectSigner: [email: string];
  addSigner: [email: string, name: string];
  removeSigner: [email: string];
}>();

const showAddForm = ref(false);
const newEmail = ref('');
const newName = ref('');

function getInitials(name: string, email: string) {
  const source = name.trim() || email.split('@')[0] || 'S';
  const parts = source.split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || '').join('') || 'S';
}

function handleAdd() {
  if (!newEmail.value.trim()) return;
  emit('addSigner', newEmail.value.trim(), newName.value.trim() || newEmail.value.split('@')[0]);
  newEmail.value = '';
  newName.value = '';
  showAddForm.value = false;
}
</script>

<template>
  <div class="signer-list space-y-3">
    <div class="px-1">
      <h3 class="text-xs font-semibold uppercase tracking-[0.22em] text-stone-500">{{ t('SigningEditorControls.signers') }}</h3>
      <p class="mt-1 text-xs leading-5 text-stone-500">
        {{ t('SigningEditorControls.signers_help') }}
      </p>
    </div>

    <div
      v-for="signer in signers"
      :key="signer.email"
      class="signer-row flex items-center gap-1 rounded-xl border bg-white p-1 shadow-sm"
      :class="activeSignerEmail === signer.email ? 'border-[#f06950] ring-2 ring-[#f06950]/15' : 'border-slate-200'"
    >
      <button type="button" class="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e95437]"
        :aria-pressed="activeSignerEmail === signer.email" :title="signer.email" @click="emit('selectSigner', signer.email)">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-semibold text-white" :style="{ backgroundColor: signer.color }">
          {{ getInitials(signer.name, signer.email) }}
        </span>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-sm font-semibold text-slate-900">{{ signer.name || signer.email }}</span>
          <span class="block truncate text-xs text-slate-500">{{ signer.email }}</span>
        </span>
        <span class="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">{{ fieldCounts[signer.email] || 0 }}</span>
      </button>
      <button type="button" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e95437]"
        @click="emit('removeSigner', signer.email)" :title="t('SigningEditorControls.remove_signer')" :aria-label="`${t('SigningEditorControls.remove_signer')}: ${signer.name || signer.email}`">×</button>
    </div>

    <div v-if="showAddForm" class="space-y-2 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
      <label class="block text-xs font-medium text-slate-700">{{ t('Commons.button.name') }}
      <input
        v-model="newName"
        type="text"
        :aria-label="t('Commons.button.name')"
        :placeholder="t('Commons.button.name')"
        class="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#e95437] focus:ring-2 focus:ring-[#e95437]/15"
      />
      </label>
      <label class="block text-xs font-medium text-slate-700">{{ t('FormQuestionPicker.email') }}
      <input
        v-model="newEmail"
        type="email"
        :aria-label="t('FormQuestionPicker.email')"
        :placeholder="t('FormQuestionPicker.email')"
        class="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#e95437] focus:ring-2 focus:ring-[#e95437]/15"
        @keydown.enter="handleAdd"
      />
      </label>
      <div class="flex gap-2">
        <button
          class="flex-1 rounded-xl bg-[#cc432a] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#bd3f27]"
          @click="handleAdd"
        >
          {{ t('Avnac.add') }}
        </button>
        <button
          class="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-50"
          @click="showAddForm = false"
        >
          {{ t('Avnac.cancel') }}
        </button>
      </div>
    </div>

    <button
      v-if="!showAddForm"
      class="w-full rounded-2xl border border-dashed border-[#f0b5a8] bg-[#fff7f4] px-3 py-3 text-xs font-semibold text-[#b73f29] transition hover:bg-[#ffede7]"
      @click="showAddForm = true"
    >
      + {{ t('SigningEditorControls.add_signer_action') }}
    </button>
  </div>
</template>

<template>
  <div class="flex h-full flex-col items-center justify-center px-4 py-10">
    <span
      class="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 shadow-lg shadow-violet-500/20"
    >
      <Sparkles class="h-7 w-7 text-white" />
    </span>
    <h2 class="text-xl font-semibold text-gray-900 dark:text-gray-100">
      {{ $t('AssistantExtra.headline') }}
    </h2>
    <p class="mt-1.5 max-w-md text-center text-sm text-gray-500 dark:text-gray-400">
      {{ $t('AssistantExtra.intro') }}
    </p>

    <div class="mt-8 grid w-full max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
      <button
        v-for="workflow in workflows"
        :key="workflow.title"
        type="button"
        class="group rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 text-left shadow-sm transition-all hover:border-violet-300 dark:hover:border-violet-600 hover:shadow-md motion-safe:hover:-translate-y-0.5"
        @click="onPick(workflow)"
      >
        <span
          class="mb-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-300 transition-colors group-hover:bg-violet-100 dark:group-hover:bg-violet-500/25"
        >
          <component :is="workflow.icon" class="h-4 w-4" />
        </span>
        <span class="block text-sm font-medium text-gray-900 dark:text-gray-100">
          {{ workflow.title }}
        </span>
        <span class="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">
          {{ workflow.description }}
        </span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue';
import { t } from '@/i18n';
import { Sparkles, FileEdit, ScrollText, PenLine, Languages } from 'lucide-vue-next';
import { toast } from '@/composables/useToast';

interface Workflow {
  title: string;
  description: string;
  prompt: string;
  icon: Component;
  needsAttachments?: boolean;
}

const emit = defineEmits<{
  (e: 'pick', prompt: string): void;
}>();

const workflows = computed<Workflow[]>(() => [
  {
    title: t('AssistantExtra.update'),
    description: t('AssistantExtra.update_desc'),
    prompt: t('AssistantControls.prompt_update'),
    icon: FileEdit,
    needsAttachments: true,
  },
  {
    title: t('AssistantExtra.summary'),
    description: t('AssistantExtra.summary_desc'),
    prompt: t('AssistantControls.prompt_summary'),
    icon: ScrollText,
    needsAttachments: true,
  },
  {
    title: t('AssistantExtra.draft'),
    description: t('AssistantExtra.draft_desc'),
    prompt: t('AssistantControls.prompt_draft'),
    icon: PenLine,
  },
  {
    title: t('AssistantExtra.translate'),
    description: t('AssistantExtra.translate_desc'),
    prompt: t('AssistantControls.prompt_translate'),
    icon: Languages,
  },
]);

function onPick(workflow: Workflow) {
  emit('pick', workflow.prompt);
  if (workflow.needsAttachments) {
    toast.info(t('AssistantExtra.attach_hint'));
  }
}
</script>

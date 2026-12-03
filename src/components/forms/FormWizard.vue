<template>
  <div class="form-wizard-overlay fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50 p-4">
    <div
      class="form-wizard flex flex-col bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
       
      <div class="form-wizard__header px-6 py-5 border-b border-gray-200 dark:border-gray-700">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-2xl font-bold text-gray-900 dark:text-gray-100">
              {{ currentStep === 'describe' ? $t('Forms.FormWizard.heading.create_your_form') : currentStep === 'generating' ? $t('FormWizardPolish.generating') :
              $t('Forms.FormWizard.heading.review_your_form') }}
            </h2>
            <p class="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {{ currentStep === 'describe' ? $t('Forms.FormWizard.text.describe_what_you_want') : currentStep ===
                'generating' ? $t('Forms.FormWizard.text.ai_is_building_your') : $t('Forms.FormWizard.text.review_and_customize_your') }}
            </p>
          </div>
          <button v-if="currentStep !== 'generating'"
            class="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400"
            :aria-label="$t('FormWizardPolish.close')" @click="$emit('close')">
            <X class="w-5 h-5" />
          </button>
        </div>
      </div>

       
      <div class="form-wizard__content p-6 flex-1 overflow-y-auto">
         
        <div v-if="currentStep === 'describe'" class="space-y-6">
          <div>
            <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {{$t('Forms.FormWizard.label.what_kind_of_form')}}
            </label>
            <textarea ref="descriptionInput" v-model="description" rows="3"
              :placeholder="$t('FormWizardPolish.example')"
              class="w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 focus:border-transparent resize-none"
              @keydown.meta.enter="handleGenerate" @keydown.ctrl.enter="handleGenerate" />
            <p class="text-xs text-gray-500 dark:text-gray-400 mt-2">
              {{$t('Commons.text.less')}} <kbd
                class="px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 rounded border border-gray-300 dark:border-gray-600 text-xs">Ctrl+Enter</kbd>
              {{$t('Commons.text.to_generate')}}
            </p>
            <p v-if="generationError" class="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
              {{ generationError }}
            </p>
          </div>

           
          <div>
            <p class="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
              {{$t('Forms.FormWizard.text.or_choose_a_template')}}
            </p>
            <div class="grid grid-cols-2 gap-3">
              <button v-for="template in quickTemplates" :key="template.name"
                class="p-4 rounded-lg border-2 border-gray-200 dark:border-gray-700 hover:border-primary-500 dark:hover:border-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-all text-left"
                @click="useTemplate(template)">
                <component :is="template.icon" class="w-5 h-5 text-gray-600 dark:text-gray-400 mb-2" />
                <div class="text-sm font-medium text-gray-900 dark:text-gray-100">{{ template.name }}</div>
                <div class="text-xs text-gray-500 dark:text-gray-400 mt-1">{{ template.description }}</div>
              </button>
            </div>
          </div>
        </div>

         
        <div v-else-if="currentStep === 'generating'" class="py-12 text-center">
          <div
            class="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary-100 dark:bg-primary-900/30 mb-4 motion-safe:animate-pulse">
            <Sparkles class="w-8 h-8 text-primary-600 dark:text-primary-400" />
          </div>
          <h3 class="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
            {{ $t('FormWizardPolish.creating') }}
          </h3>
          <p class="text-sm text-gray-600 dark:text-gray-400">
            {{$t('Forms.FormWizard.text.ai_is_analyzing_your')}}
          </p>
          <div class="mt-6 flex justify-center">
            <div class="flex gap-1">
              <div class="w-2 h-2 bg-primary-600 dark:bg-primary-400 rounded-full motion-safe:animate-bounce"
                style="animation-delay: 0ms"></div>
              <div class="w-2 h-2 bg-primary-600 dark:bg-primary-400 rounded-full motion-safe:animate-bounce"
                style="animation-delay: 150ms"></div>
              <div class="w-2 h-2 bg-primary-600 dark:bg-primary-400 rounded-full motion-safe:animate-bounce"
                style="animation-delay: 300ms"></div>
            </div>
          </div>
        </div>

         
        <div v-else-if="currentStep === 'preview'" class="space-y-6">
          <div class="bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">
            <div class="flex items-start justify-between gap-3 border-b border-gray-200 dark:border-gray-700 px-5 py-4">
              <div class="flex-1 space-y-1">
                <input
                  v-model="generatedForm.title"
                  type="text"
                  class="text-xl font-semibold w-full bg-transparent border-none outline-none text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                  :placeholder="$t('FormWizardPolish.form_title')"
                />
                <input
                  v-model="generatedForm.description"
                  type="text"
                  class="text-sm w-full bg-transparent border-none outline-none text-gray-600 dark:text-gray-400 placeholder-gray-400 dark:placeholder-gray-500"
                  :placeholder="$t('FormWizardPolish.form_description')"
                />
              </div>
              <button
                class="p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400"
                :title="$t('FormWizardPolish.regenerate')"
                :aria-label="$t('FormWizardPolish.regenerate')"
                @click="handleRegenerate"
              >
                <RefreshCw class="w-4 h-4" />
              </button>
            </div>

            <div class="max-h-64 overflow-y-auto space-y-3 px-5 py-4">
              <div
                v-for="(block, index) in generatedForm.blocks"
                :key="index"
                class="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4"
              >
                <div class="flex items-start justify-between gap-3">
                  <div class="flex-1 space-y-1">
                    <div class="flex items-center gap-2">
                      <component :is="getBlockIcon(block.type)" class="w-4 h-4 text-gray-500 dark:text-gray-400" />
                      <span class="text-sm font-medium text-gray-900 dark:text-gray-100">{{ block.question }}</span>
                      <span v-if="block.required" class="text-xs text-red-500">*</span>
                    </div>
                    <p v-if="block.description" class="text-xs text-gray-500 dark:text-gray-400">{{ block.description }}</p>
                    <div v-if="block.options && block.options.length" class="space-y-1 mt-1">
                      <div
                        v-for="(option, optIndex) in block.options.slice(0, 3)"
                        :key="optIndex"
                        class="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400"
                      >
                        <div class="w-3 h-3 rounded-full border-2 border-gray-300 dark:border-gray-600"></div>
                        {{ option }}
                      </div>
                      <div v-if="block.options.length > 3" class="text-xs text-gray-500 dark:text-gray-400 ml-5">
                        {{ $t('FormWizardPolish.more', { count: block.options.length - 3 }) }}
                      </div>
                    </div>
                  </div>
                  <span class="text-xs px-2 py-1 rounded bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                    {{ getBlockTypeLabel(block.type) }}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div class="bg-primary-50 dark:bg-primary-900/20 rounded-lg p-4 border border-primary-200 dark:border-primary-800">
            <div class="flex gap-3">
              <Lightbulb class="w-5 h-5 text-primary-600 dark:text-primary-400 flex-shrink-0 mt-0.5" />
              <div>
                <p class="text-sm font-medium text-primary-900 dark:text-primary-100">
                  {{ $t('FormWizardPolish.draft_ready') }}
                </p>
                <p class="text-xs text-primary-700 dark:text-primary-300 mt-1">
                  {{ $t('FormWizardPolish.edit_after') }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

       
      <div
        class="form-wizard__footer px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
        <div class="flex items-center justify-between">
          <button
            v-if="currentStep === 'preview'"
            class="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100"
            @click="currentStep = 'describe'"
          >
            {{$t('Commons.button.back')}}
          </button>
          <div v-else></div>

          <div class="flex gap-3">
            <button
              v-if="currentStep === 'describe'"
              class="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
              @click="createBlankForm"
            >
              {{$t('Forms.FormWizard.button.skip_create_blank')}}
            </button>
            <button
              v-if="currentStep === 'describe'"
              class="px-6 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 dark:bg-primary-500 dark:hover:bg-primary-600 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
              :disabled="!description.trim()"
              @click="handleGenerate"
            >
              {{$t('Forms.FormWizard.button.generate_form')}}
            </button>
            <button
              v-if="currentStep === 'preview'"
              class="px-6 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 dark:bg-primary-500 dark:hover:bg-primary-600 rounded-lg"
              @click="handleCreateForm"
            >
              {{$t('Commons.button.create_form')}}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, nextTick } from "vue";
import {
  X,
  Sparkles,
  RefreshCw,
  Lightbulb,
  FileText,
  UserCheck,
  MessageSquare,
  ShoppingCart,
  Type,
  Mail,
  Phone,
  Calendar,
  Star,
  CheckSquare,
  ChevronDown,
  Upload,
} from "lucide-vue-next";
import type { FormBlock } from "./blocks/types";
import { t } from '@/i18n';
import { generateCompleteForm } from "@/services/ai";

const props = defineProps<{
  initialDescription?: string
}>()

const emit = defineEmits<{
  (e: "create", data: { title: string; description: string; blocks: FormBlock[] }): void;
  (e: "create-blank"): void;
  (e: "close"): void;
}>();

const currentStep = ref<"describe" | "generating" | "preview">("describe");
const description = ref("");
const descriptionInput = ref<HTMLTextAreaElement | null>(null);
const generationError = ref("");

const generatedForm = ref<{
  title: string;
  description: string;
  blocks: FormBlock[];
}>({
  title: "",
  description: "",
  blocks: [],
});

const makeBlock = (block: Omit<FormBlock, "id">): FormBlock => ({
  id: crypto.randomUUID(),
  ...block,
});

const quickTemplates = computed(() => [
  {
    name: t('FormWizardPolish.contact'),
    description: t('FormWizardPolish.contact_summary'),
    icon: FileText,
    form: {
      title: t('FormWizardPolish.contact'),
      description: t('Forms.FormWizard.text.get_in_touch_with'),
      blocks: [
        makeBlock({ type: "short", category: "text", question: t('FormWizardPolish.full_name'), placeholder: t('FormWizardPolish.full_name'), required: true }),
        makeBlock({ type: "email", category: "text", question: t('FormWizardPolish.email'), placeholder: "name@example.com", required: true }),
        makeBlock({ type: "phone", category: "text", question: t('FormWizardPolish.phone'), placeholder: "+1 (555) 000-0000", required: false }),
        makeBlock({ type: "long", category: "text", question: t('FormWizardPolish.message'), placeholder: t('FormWizardPolish.help'), required: true }),
      ],
    },
  },
  {
    name: t('FormWizardPolish.feedback'),
    description: t('Forms.FormWizard.text.rating_and_comments'),
    icon: MessageSquare,
    form: {
      title: t('FormWizardPolish.feedback'),
      description: t('Forms.FormWizard.text.help_us_improve_by'),
      blocks: [
        makeBlock({ type: "rating", category: "rating", question: t('FormWizardPolish.rate'), required: true, max: 5 }),
        makeBlock({ type: "long", category: "text", question: t('FormWizardPolish.liked'), required: false }),
        makeBlock({ type: "long", category: "text", question: t('FormWizardPolish.improve'), required: false }),
        makeBlock({ type: "yesno", category: "switch", question: t('FormWizardPolish.recommend'), required: true }),
      ],
    },
  },
  {
    name: t('FormWizardPolish.registration'),
    description: t('Forms.FormWizard.text.user_signup_details'),
    icon: UserCheck,
    form: {
      title: t('FormWizardPolish.registration_form'),
      description: t('Forms.FormWizard.text.create_your_account'),
      blocks: [
        makeBlock({ type: "short", category: "text", question: t('FormWizardPolish.first_name'), required: true }),
        makeBlock({ type: "short", category: "text", question: t('FormWizardPolish.last_name'), required: true }),
        makeBlock({ type: "email", category: "text", question: t('FormWizardPolish.email'), required: true }),
        makeBlock({ type: "phone", category: "text", question: t('FormWizardPolish.phone'), required: false }),
        makeBlock({ type: "short", category: "text", question: t('FormWizardPolish.company'), required: false }),
      ],
    },
  },
  {
    name: t('FormWizardPolish.order'),
    description: t('Forms.FormWizard.text.product_and_shipping_info'),
    icon: ShoppingCart,
    form: {
      title: t('FormWizardPolish.order'),
      description: t('Forms.FormWizard.text.product_and_shipping_info'),
      blocks: [
        makeBlock({ type: "short", category: "text", question: t('FormWizardPolish.customer'), required: true }),
        makeBlock({ type: "email", category: "text", question: t('FormWizardPolish.email'), required: true }),
        makeBlock({ type: "long", category: "text", question: t('FormWizardPolish.shipping'), required: true }),
        makeBlock({ type: "select", category: "choice", question: t('FormWizardPolish.product'), options: [t('FormWizardPolish.core'), t('FormWizardPolish.team'), t('FormWizardPolish.enterprise')], required: true }),
        makeBlock({ type: "short", category: "text", question: t('FormWizardPolish.quantity'), placeholder: "1", required: true }),
        makeBlock({ type: "long", category: "text", question: t('FormWizardPolish.instructions'), required: false }),
      ],
    },
  },
]);

const iconMap: Record<string, any> = {
  short: Type,
  long: FileText,
  email: Mail,
  phone: Phone,
  date: Calendar,
  time: Calendar,
  radio: CheckSquare,
  checkbox: CheckSquare,
  select: ChevronDown,
  rating: Star,
  slider: Star,
  file: Upload,
  yesno: CheckSquare,
};

const getBlockIcon = (type: string) => {
  return iconMap[type] || Type;
};

const getBlockTypeLabel = (type: string): string => {
  const labels: Record<string, string> = {
    short: t('FormWizardPolish.short_text'),
    long: t('FormWizardPolish.long_text'),
    email: t('FormWizardPolish.email'),
    phone: t('FormWizardPolish.phone'),
    date: t('FormWizardPolish.date'),
    time: t('FormWizardPolish.time'),
    radio: t('FormWizardPolish.multiple_choice'),
    checkbox: t('FormWizardPolish.checkboxes'),
    select: t('FormWizardPolish.dropdown'),
    rating: t('FormWizardPolish.rating'),
    slider: t('FormWizardPolish.slider'),
    file: t('FormWizardPolish.file_upload'),
    yesno: t('FormWizardPolish.yes_no'),
  };
  return labels[type] || type;
};

const useTemplate = (template: typeof quickTemplates.value[number]) => {
  generatedForm.value = {
    title: template.form.title,
    description: template.form.description,
    blocks: template.form.blocks.map((block) => ({
      ...block,
      id: crypto.randomUUID(),
    })),
  };
  generationError.value = "";
  currentStep.value = "preview";
};

const handleGenerate = async () => {
  if (!description.value.trim()) return;

  generationError.value = "";
  currentStep.value = "generating";

  try {
    const result = await generateFormFromDescription(description.value);
    generatedForm.value = result;
    currentStep.value = "preview";
  } catch (error) {
    console.error("Failed to generate form:", error);
    generationError.value = error instanceof Error && error.message
      ? error.message
      : t('FormWizardPolish.generation_error');
    currentStep.value = "describe";
  }
};

const handleRegenerate = () => {
  currentStep.value = "describe";
};

const handleCreateForm = () => {
  emit("create", generatedForm.value);
};

const createBlankForm = () => {
  emit("create-blank");
};

async function generateFormFromDescription(description: string): Promise<{
  title: string;
  description: string;
  blocks: FormBlock[];
}> {
  return generateCompleteForm(description);
}

onMounted(() => {
  if (props.initialDescription) {
    description.value = props.initialDescription;
  }
  nextTick(() => {
    if (descriptionInput.value) {
      descriptionInput.value.focus();
    }
  });
});

</script>

<style scoped>
@keyframes bounce {

  0%,
  100% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(-0.5rem);
  }
}

@media (prefers-reduced-motion: no-preference) {
.motion-safe\:animate-bounce {
  animation: bounce 0.6s infinite;
}
}
</style>

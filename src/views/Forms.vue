<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, computed, toRef } from "vue";
import { t } from "@/i18n";
import { useFormStore } from "@/store/forms";
import { useFormTemplates } from "@/composables/useFormTemplates";
import { useFormFilters } from "@/composables/useFormFilters";
import { useFormWizard } from "@/composables/useFormWizard";
import { premiumFormTemplates } from '@/utils/premiumFormTemplates.js';
import { FileText, Grid, List, MessageSquare, Plus, UserPlus } from "lucide-vue-next";
import FormWizard from "@/components/forms/FormWizard.vue";
import Button from "@/components/ui/button/Button.vue";
import { router } from "@/main";
import WorkspaceTopBar from "@/components/layout/WorkspaceTopBar.vue";
import ShareModal from "@/components/forms/ShareModal.vue";
import TemplateDialog from "@/components/forms/TemplateDialog.vue";
import TemplatePreview from "@/components/forms/TemplatePreview.vue";
import FormsList from "@/components/forms/FormsList.vue";
import type { AppForm } from "@/types";
import type { FormTemplate } from "@/composables/useFormTemplates";
import { useMobileDetection } from '@/composables/useMobileDetection'

type GlobalSearchPayload = {
  query?: string;
  filters?: string[];
  context?: string;
};

const viewMode = ref<"grid" | "list">("grid");
const showShareModal = ref(false);
const shareTarget = ref<AppForm | null>(null);
const showTemplateDialog = ref(false);
const { } = useMobileDetection({ breakpoint: 1024 });

const formStore = useFormStore();
const formsSource = toRef(formStore, 'allForms');
const { formTemplates } = useFormTemplates();
const { 
  sortedForms, 
  formsSubtitle, 
  computeFieldCount, 
  computeResponseCount,
  searchValue,
  currentFilter,
  setFilter
} = useFormFilters(formsSource);
const { 
  showWizard, 
  wizardPreset, 
  handleWizardCreate, 
  handleWizardCreateBlank, 
  openWizard 
} = useFormWizard();

const loading = computed(() => formStore.loading);
const hasMore = computed(() => formStore.pagination.hasMore);

const handleQuickViewResponses = (form: AppForm) => {
  if (!form.id) return;
  router.push({ name: "form-responses", params: { id: form.id } });
};

const handleQuickViewShare = (form: AppForm) => {
  shareTarget.value = form;
  showShareModal.value = true;
};

const closeShareModal = () => {
  showShareModal.value = false;
  shareTarget.value = null;
};

const fetchMoreForms = async () => {
  if (loading.value || !hasMore.value) return;
  await formStore.fetchForms();
};

const createNewForm = (preset?: string) => {
  openWizard(preset);
};

const createNewFormFromTemplate = (template: FormTemplate) => {
  const premium = premiumFormTemplates.find((item) => item.slug === template.slug);
  if (premium) {
    const prefix = `FormTemplates.${premium.slug.replaceAll('-', '_')}`;
    const translated = (key: string, fallback: string) => {
      const value = t(`${prefix}.${key}`);
      return value === `${prefix}.${key}` ? fallback : value;
    };
    void handleWizardCreate({
      title: translated('title', premium.title), description: premium.description, theme: premium.theme,
      blocks: premium.blocks.map((block, index) => ({
        ...block,
        id: crypto.randomUUID(),
        question: translated(`questions.${index}`, block.question),
        ...(block.options ? { options: block.options.map((option, optionIndex) => translated(`options.${index}.${optionIndex}`, option)) } : {}),
      })),
    });
    return;
  }
  createNewForm(template.preset || "");
};

const handleViewChange = (mode: "grid" | "list") => {
  viewMode.value = mode;
};

const currentTitle = computed(() => t("FormWorkspace.forms"));
const breadcrumbs = computed(() => [{ id: null, title: currentTitle.value }]);
const canNavigateUp = computed(() => false);
const topBarActions = computed(() => [
  {
    key: "new-form",
    component: "div",
    slot: "new-form",
    requiresSelection: false,
  },
]);
const stats = computed(() => [
  { value: sortedForms.value.length, label: sortedForms.value.length === 1 ? t("FormWorkspace.form") : t("FormWorkspace.forms").toLowerCase() },
]);
const filterOptions = computed(() => [
  { key: "all", label: t("FormWorkspace.all"), value: "all", icon: FileText, active: currentFilter.value === "all" },
  { key: "contact", label: t("FormWorkspace.contact"), value: "contact", icon: UserPlus, active: currentFilter.value === "contact" },
  { key: "feedback", label: t("FormWorkspace.feedback"), value: "feedback", icon: MessageSquare, active: currentFilter.value === "feedback" },
  { key: "registration", label: t("FormWorkspace.registration"), value: "registration", icon: FileText, active: currentFilter.value === "registration" },
  { key: "survey", label: t("FormWorkspace.survey"), value: "survey", icon: FileText, active: currentFilter.value === "survey" },
]);
const viewOptions = computed(() => [
  { value: "grid", icon: Grid, label: t("FormWorkspace.grid"), active: viewMode.value === "grid" },
  { value: "list", icon: List, label: t("FormWorkspace.list"), active: viewMode.value === "list" },
]);
const handleFilter = (filter: string) => {
  setFilter(filter);
};

const actionIconClass = computed(
  () =>
    "relative group rounded-full transition-all duration-200 shrink-0 hover:bg-gray-100 dark:hover:bg-gray-700",
);

function handleGlobalSearch(event: Event) {
  const detail = (event as CustomEvent<GlobalSearchPayload>).detail || {};
  const filter = detail.filters?.[0] || "all";
  const validFilters = new Set(["contact", "feedback", "registration", "survey"]);

  searchValue.value = detail.query || "";
  setFilter(validFilters.has(filter) ? filter : "all");
}

onMounted(() => {
  document.title = currentTitle.value;
  formStore.fetchForms(true);
  window.addEventListener("global-search", handleGlobalSearch);
});

onBeforeUnmount(() => {
  window.removeEventListener("global-search", handleGlobalSearch);
});
</script>

<template>
  <div
    :class="[
      'h-full min-h-0 flex flex-col overflow-hidden text-gray-900 transition-colors duration-200',
      'bg-[#f7f9fb]',
      'dark:bg-gradient-to-br dark:from-gray-900 to-gray-800'
    ]"
  >
    <!-- Workspace Top Bar -->
    <WorkspaceTopBar
      :title="currentTitle"
      :subtitle="formsSubtitle"
      :breadcrumbs="breadcrumbs"
      :can-navigate-up="canNavigateUp"
      :actions="topBarActions"
      :stats="stats"
      :filters="filterOptions"
      :view-options="viewOptions"
      @filter-select="handleFilter"
      @view-change="handleViewChange"
    >
      <template #action-new-form>
        <Button
          variant="ghost"
          size="icon"
          :class="actionIconClass"
          :title="t('FormWorkspace.create_form')"
          :aria-label="t('FormWorkspace.create_form')"
          @click="showTemplateDialog = true"
        >
          <Plus class="h-5 w-5 text-primary-600" />
        </Button>
      </template>
    </WorkspaceTopBar>

    <!-- Main Content -->
    <div class="forms-content flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8" data-forms-scroll-root>
      <div class="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
      <!-- Template previews -->
      <TemplatePreview
        :templates="formTemplates"
        @select-template="createNewFormFromTemplate"
        @create-blank="createNewForm"
      />

      <!-- Forms List -->
      <FormsList
        :forms="sortedForms"
        :view-mode="viewMode"
        :loading="loading"
        :error="formStore.error"
        :has-more="hasMore"
        :has-active-filter="currentFilter !== 'all' || Boolean(searchValue.trim())"
        :compute-field-count="computeFieldCount"
        :compute-response-count="computeResponseCount"
        @view-responses="handleQuickViewResponses"
        @share="handleQuickViewShare"
        @load-more="fetchMoreForms"
        @retry="fetchMoreForms"
        @create-blank="createNewForm"
        @create-template="() => createNewFormFromTemplate(formTemplates.find((template) => template.slug === 'contact')!)"
      />
      </div>
    </div>

    <!-- Share Modal -->
    <ShareModal
      :is-open="showShareModal"
      :form="shareTarget"
      @close="closeShareModal"
    />

    <!-- Template Dialog -->
    <TemplateDialog
      :is-open="showTemplateDialog"
      :templates="formTemplates"
      @close="showTemplateDialog = false"
      @select-template="createNewFormFromTemplate"
      @create-blank="createNewForm"
    />

    <!-- Form Wizard -->
    <FormWizard
      v-if="showWizard"
      :initial-description="wizardPreset"
      @create="handleWizardCreate"
      @create-blank="handleWizardCreateBlank"
      @close="showWizard = false"
    />
  </div>
</template>

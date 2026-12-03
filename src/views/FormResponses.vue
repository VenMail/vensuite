<template>
  <div class="flex h-full w-full flex-col gap-6 overflow-y-auto bg-background text-foreground">
    <div class="relative shrink-0 overflow-hidden border-b border-border/80 bg-gradient-to-br from-background via-background to-background dark:from-background dark:via-background">
      <div class="pointer-events-none absolute inset-y-0 right-0 hidden w-2/5 -z-10 rounded-l-full bg-primary/10 blur-3xl dark:bg-primary/15 lg:block" aria-hidden="true" />
      <div class="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-10">
        <div class="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div class="space-y-5">
             
            <div class="space-y-2">
              <div class="flex flex-wrap items-center gap-3">
                <Button variant="ghost" size="sm" class="gap-2 text-muted-foreground" @click="goBack">
                  <ArrowLeft class="h-4 w-4" />
                  {{$t('Views.FormResponses.button.back_to_forms')}}
                </Button>
                <Badge variant="outline" class="rounded-full border-muted-foreground/40 bg-muted/50 px-3 py-1 text-xs font-medium uppercase tracking-wide">
                  {{$t('Commons.text.responses_dashboard')}}
                </Badge>
              </div>
              <h1 class="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
                {{ formTitle }}
              </h1>
              <p class="max-w-2xl text-sm text-muted-foreground">
                {{ formDescription || $t('Views.FormResponses.text.monitor_how_respondents_engage') }}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <div class="flex items-center gap-2">
                <span class="inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
                {{$t('Commons.text.completed_3')}} <span class="font-semibold text-foreground">{{ responseMeta.completed_responses }}</span>
              </div>
              <div class="flex items-center gap-2">
                <span class="inline-flex h-2 w-2 rounded-full bg-amber-500"></span>
                {{ $t('Commons.text.incomplete') }}: <span class="font-semibold text-foreground">{{ responseMeta.incomplete_responses }}</span>
              </div>
              <Separator orientation="vertical" class="hidden h-5 lg:block" />
              <div class="flex items-center gap-2">
                <span class="text-xs uppercase tracking-wide text-muted-foreground">{{$t('Commons.text.last_refreshed')}}</span>
                <span class="rounded-full bg-muted px-2 py-1 text-xs font-medium text-foreground">{{$t('Commons.text.just_now')}}</span>
              </div>
            </div>
          </div>

          <div class="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
            <Button variant="outline" size="sm" class="min-w-[110px]" :disabled="isLoading" @click="refresh">
              {{$t('Commons.button.refresh')}}
            </Button>
            <Button size="sm" class="min-w-[140px]" :disabled="isExporting || !responseRows.length" @click="exportCsv">
              <Download class="mr-2 h-4 w-4" />
              {{ isExporting ? $t('Commons.button.exporting') : $t('Commons.button.export_csv') }}
            </Button>
            <Button size="sm" class="min-w-[160px]" :disabled="isExporting || !responseRows.length" @click="exportToSheet">
              <FileSpreadsheet class="mr-2 h-4 w-4" />
              {{$t('Views.FormResponses.button.export_to_sheet')}}
            </Button>
            <div class="flex items-center gap-3 rounded-full border border-border/60 bg-muted/40 px-3 py-2">
              <Label for="auto-sync-switch" class="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{{ $t('FormResponseExtra.auto_sync') }}</Label>
              <Switch id="auto-sync-switch" :checked="sheetSettings.autoSync" @update:checked="toggleAutoSync" />
              <div class="hidden h-4 w-px bg-border/60 sm:block" />
              <Button size="sm" variant="ghost" class="px-2 text-sm" :disabled="!sheetSettings.sheetId" @click="openSheet">
                {{$t('Commons.button.open')}}
              </Button>
              <Button size="sm" variant="ghost" class="px-2 text-sm" @click="clearSheetMapping">
                {{$t('Commons.button.change')}}
              </Button>
            </div>
            <Button
              variant="ghost"
              size="sm"
              class="min-w-[48px] rounded-full border border-transparent text-muted-foreground hover:border-border"
              @click="toggleTheme"
            >
              <SunMedium v-if="!isDarkMode" class="h-4 w-4" />
              <MoonStar v-else class="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div class="grid gap-4 lg:grid-cols-[2fr,1fr]">
          <div class="grid gap-4 sm:grid-cols-3">
            <Card class="border-none bg-gradient-to-br from-primary/10 via-primary/5 to-background shadow-sm ring-1 ring-primary/20 dark:via-primary/10 dark:to-background">
              <CardContent class="flex items-center justify-between gap-4 p-5">
                <div>
                  <span class="text-xs font-medium uppercase tracking-wide text-muted-foreground">{{$t('FormResponseExtra.total_responses')}}</span>
                  <p class="mt-2 text-3xl font-semibold text-foreground">
                    {{ responseMeta.total_responses.toLocaleString() }}
                  </p>
                </div>
                <div class="flex h-12 w-12 items-center justify-center rounded-full bg-primary/20 text-primary dark:bg-primary/20 dark:text-primary-foreground">
                  <PieChart class="h-6 w-6" />
                </div>
              </CardContent>
            </Card>
            <Card class="border-none bg-gradient-to-br from-emerald-500/15 via-emerald-500/10 to-background shadow-sm ring-1 ring-emerald-500/20 dark:to-muted/20">
              <CardContent class="flex items-center justify-between gap-4 p-5">
                <div>
                  <span class="text-xs font-medium uppercase tracking-wide text-muted-foreground">{{$t('Commons.text.completed')}}</span>
                  <p class="mt-2 text-3xl font-semibold text-emerald-600 dark:text-emerald-400">
                    {{ responseMeta.completed_responses.toLocaleString() }}
                  </p>
                </div>
                <div class="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
                  <CheckCircle2 class="h-6 w-6" />
                </div>
              </CardContent>
            </Card>
            <Card class="border-none bg-gradient-to-br from-amber-500/15 via-amber-500/10 to-background shadow-sm ring-1 ring-amber-500/20 dark:to-muted/20">
              <CardContent class="flex items-center justify-between gap-4 p-5">
                <div>
                  <span class="text-xs font-medium uppercase tracking-wide text-muted-foreground">{{$t('Commons.text.incomplete')}}</span>
                  <p class="mt-2 text-3xl font-semibold text-amber-600 dark:text-amber-400">
                    {{ responseMeta.incomplete_responses.toLocaleString() }}
                  </p>
                </div>
                <div class="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300">
                  <AlertTriangle class="h-6 w-6" />
                </div>
              </CardContent>
            </Card>
          </div>

          <Card class="flex flex-col border-none bg-card/90 shadow-sm ring-1 ring-border/60">
            <CardHeader class="pb-2">
              <CardTitle class="text-base font-semibold">{{$t('Commons.text.response_breakdown')}}</CardTitle>
              <CardDescription>{{$t('Views.FormResponses.text.visualize_completion_ratio_at')}}</CardDescription>
            </CardHeader>
            <CardContent class="flex flex-1 items-center justify-center">
              <div class="relative h-48 w-48">
                <Doughnut :data="doughnutData" :options="doughnutOptions" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>

    <div class="mx-auto flex w-full max-w-6xl shrink-0 flex-col gap-6 px-4 pb-10 sm:px-6">
      <section class="space-y-4" aria-labelledby="response-analysis-title">
        <div class="space-y-1">
          <h2 id="response-analysis-title" class="text-xl font-semibold">{{ $t('FormAnalytics.title') }}</h2>
          <p class="text-sm text-muted-foreground">{{ $t('FormAnalytics.description') }}</p>
        </div>
        <div v-if="analyticsLoading" class="rounded-xl border border-border p-6 text-sm text-muted-foreground" role="status">{{ $t('FormAnalytics.loading') }}</div>
        <div v-else-if="analyticsError" class="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/30 p-6 text-sm" role="alert">
          <span>{{ $t('FormAnalytics.failed') }}</span><Button size="sm" variant="outline" @click="loadAnalytics">{{ $t('Commons.button.retry') }}</Button>
        </div>
        <div v-else-if="!analysisCharts.length" class="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">{{ $t('FormAnalytics.empty') }}</div>
        <div v-else class="grid gap-4 md:grid-cols-2">
          <article v-for="chart in analysisCharts" :key="chart.id" class="min-w-0 rounded-xl border border-border bg-card p-5 shadow-sm">
            <h3 class="break-words font-semibold">{{ chart.title }}</h3>
            <p class="mt-1 text-xs text-muted-foreground">{{ $t('FormAnalytics.answered', { count: chart.answered }) }}</p>
            <ul class="mt-5 space-y-3" :aria-label="$t('FormAnalytics.chart_label', { question: chart.title })">
              <li v-for="(bucket, index) in chart.buckets" :key="index" class="space-y-1">
                <div class="flex items-baseline justify-between gap-3 text-sm"><span class="min-w-0 break-words">{{ bucket.label }}</span><span class="shrink-0 tabular-nums">{{ bucket.count }} <span class="text-muted-foreground">({{ bucket.percent }}%)</span></span></div>
                <div class="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div class="h-full rounded-full bg-primary" :style="{ width: `${bucket.percent}%` }" /></div>
              </li>
            </ul>
            <p v-if="chart.other" class="mt-4 text-xs text-muted-foreground">{{ $t('FormAnalytics.additional', { count: chart.other }) }}</p>
          </article>
        </div>
      </section>

      <Card class="flex-1 overflow-hidden border-none bg-card/95 shadow-lg shadow-primary/5 ring-1 ring-border/60">
        <CardHeader class="flex flex-col gap-6 border-b border-border/60 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div class="space-y-1.5">
            <CardTitle class="text-xl font-semibold">{{$t('Commons.text.responses')}}</CardTitle>
            <CardDescription class="text-sm text-muted-foreground">
              {{$t('Views.FormResponses.text.manage_submissions_monitor_payment')}}
            </CardDescription>
          </div>
          <div class="flex flex-wrap items-center gap-4">
            <div class="flex items-center gap-3 rounded-full border border-muted-foreground/30 bg-muted/40 px-3 py-2">
              <Label class="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground" for="status-filter">
                {{$t('Commons.label.status_filter')}}
              </Label>
              <Select :model-value="filters.status || 'all'" @update:model-value="handleStatusChange">
                <SelectTrigger id="status-filter" class="w-44 border-none bg-background/60 text-sm shadow-none">
                  <SelectValue :placeholder="$t('Commons.placeholder.all_responses')" />
                </SelectTrigger>
                <SelectContent class="rounded-lg border border-border bg-card shadow-md">
                  <SelectItem value="all">{{$t('Commons.placeholder.all_responses')}}</SelectItem>
                  <SelectItem value="submitted">{{$t('Commons.text.submitted')}}</SelectItem>
                  <SelectItem value="pending_payment">{{$t('Commons.text.pending_payment')}}</SelectItem>
                  <SelectItem value="draft">{{$t('Commons.text.draft')}}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div class="hidden h-10 w-px bg-border/70 sm:block" />
            <div class="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{{ $t('FormResponseExtra.showing_count', { shown: responseRows.length, total: responseMeta.total_responses }) }}</span>
            </div>
          </div>
        </CardHeader>

        <CardContent class="flex h-full flex-col gap-4 overflow-hidden p-0">
          <div v-if="isLoading" class="flex flex-1 items-center justify-center rounded-none border-none bg-muted/30 py-16 text-sm text-muted-foreground">
            {{$t('commons.text.loading_responses')}}
          </div>

          <div v-else-if="loadError" class="flex flex-1 flex-col items-center justify-center gap-4 rounded-none border-none bg-destructive/5 py-20 text-center">
            <p class="max-w-sm text-sm font-medium text-destructive">{{ loadError }}</p>
            <Button variant="outline" size="sm" @click="refresh">{{$t('Commons.button.retry')}}</Button>
          </div>

          <div v-else class="flex flex-1 flex-col overflow-hidden">
            <div v-if="!responseRows.length" class="flex flex-1 items-center justify-center bg-muted/10 py-20 text-sm text-muted-foreground">
              {{$t('Views.FormResponses.text.no_responses_yet_share')}}
            </div>

            <div v-else class="flex h-full flex-col overflow-hidden">
              <div class="overflow-x-auto">
                <table class="min-w-full divide-y divide-border/80 text-sm">
                  <thead class="bg-muted/60 text-muted-foreground">
                    <tr>
                      <th scope="col" class="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wide">ID</th>
                      <th scope="col" class="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wide">{{$t('Commons.text.status')}}</th>
                      <th scope="col" class="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wide">{{$t('Commons.text.submitted')}}</th>
                      <th scope="col" class="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wide">{{ $t('FormBuilderControls.payment') }}</th>
                      <th scope="col" class="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wide"></th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-border/80 bg-card text-card-foreground">
                    <tr
                      v-for="response in responseRows"
                      :key="response.id"
                      class="transition-colors hover:bg-muted/40"
                    >
                      <td class="px-6 py-4 text-sm font-semibold text-foreground">#{{ response.id }}</td>
                      <td class="px-6 py-4">
                        <Badge variant="outline" :class="statusBadgeClasses(response.status)">
                          {{ response.statusLabel }}
                        </Badge>
                      </td>
                      <td class="px-6 py-4 text-sm text-muted-foreground">{{ response.submittedAtLabel }}</td>
                      <td class="px-6 py-4 text-sm text-muted-foreground">{{ response.paymentStatusLabel }}</td>
                      <td class="px-6 py-4 text-right">
                        <Button variant="ghost" size="sm" class="gap-1 text-primary" @click="openDetail(response.id)">
                          {{$t('Commons.button.view_details')}}
                        </Button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div v-if="hasPagination" class="flex flex-col gap-3 border-t border-border/70 bg-muted/30 px-6 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span class="text-muted-foreground">{{ $t('FormResponseExtra.page_count', { page: pagination.page, total: totalPages }) }}</span>
                <div class="flex items-center gap-3">
                  <Button variant="outline" size="sm" class="min-w-[90px]" :disabled="pagination.page === 1" @click="changePage(pagination.page - 1)">
                    {{$t('Commons.button.previous')}}
                  </Button>
                  <Button variant="outline" size="sm" class="min-w-[90px]" :disabled="pagination.page === totalPages" @click="changePage(pagination.page + 1)">
                    {{$t('Commons.button.next')}}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>

    <Dialog v-model:open="detailDialogOpen">
      <DialogContent class="max-w-3xl border-none bg-card/95 p-0 shadow-xl shadow-primary/10 ring-1 ring-border/60">
        <DialogHeader class="space-y-1 rounded-t-xl border-b border-border/60 bg-muted/30 px-6 py-5">
          <DialogTitle class="text-lg font-semibold">
            {{ $t('FormResponseExtra.response_id', { id: detailState.response?.id ?? activeResponseId ?? '' }) }}
          </DialogTitle>
          <DialogDescription class="text-sm text-muted-foreground">
            {{$t('Views.FormResponses.heading.review_submission_metadata_and')}}
          </DialogDescription>
        </DialogHeader>

        <div class="px-6 py-5">
          <div v-if="detailState.isLoading" class="flex items-center justify-center rounded-lg bg-muted/30 py-12 text-sm text-muted-foreground">
            {{$t('commons.text.loading_response')}}
          </div>
          <div v-else-if="detailState.error" class="flex flex-col items-center justify-center gap-4 rounded-lg bg-destructive/5 py-12 text-center">
            <p class="max-w-sm text-sm font-medium text-destructive">{{ detailState.error }}</p>
            <Button variant="outline" size="sm" @click="retryDetail">{{$t('Commons.button.retry')}}</Button>
          </div>
          <div v-else-if="detailState.response" class="space-y-6">
            <div class="grid gap-4 rounded-xl border border-border/60 bg-muted/20 p-4 sm:grid-cols-3">
              <div class="space-y-1">
                <span class="text-xs font-medium uppercase tracking-wide text-muted-foreground">{{$t('Commons.text.status')}}</span>
                <Badge
                  variant="outline"
                  :class="statusBadgeClasses(detailState.response.status ?? 'draft')"
                >
                  {{ formatStatus(detailState.response.status ?? 'draft') }}
                </Badge>
              </div>
              <div class="space-y-1">
                <span class="text-xs font-medium uppercase tracking-wide text-muted-foreground">{{$t('Commons.text.submitted')}}</span>
                <p class="text-sm text-foreground">
                  {{ detailState.response.submitted_at ? formatDate(detailState.response.submitted_at) : '—' }}
                </p>
              </div>
              <div class="space-y-1">
                <span class="text-xs font-medium uppercase tracking-wide text-muted-foreground">{{ $t('FormBuilderControls.payment') }}</span>
                <p class="text-sm text-foreground">{{ formatPaymentStatus(detailState.response.payment_status ?? null) }}</p>
              </div>
            </div>

            <div v-if="respondentDetails.length" class="space-y-3">
              <h3 class="text-sm font-semibold text-foreground">{{$t('Commons.heading.respondent')}}</h3>
              <dl class="grid gap-2 rounded-xl border border-border/60 bg-muted/15 p-4 text-sm text-foreground">
                <div v-for="detail in respondentDetails" :key="detail.key" class="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <dt class="text-muted-foreground">{{ detail.key }}</dt>
                  <dd class="font-medium">{{ detail.value }}</dd>
                </div>
              </dl>
            </div>

            <div class="space-y-4">
              <h3 class="text-sm font-semibold text-foreground">{{$t('Commons.heading.answers')}}</h3>
              <div v-if="detailAnswers.length" class="grid gap-3">
                <article
                  v-for="answer in detailAnswers"
                  :key="answer.id"
                  class="rounded-xl border border-border/60 bg-card/80 p-4 shadow-sm"
                >
                  <header class="flex flex-col gap-1">
                    <h4 class="text-sm font-semibold text-foreground">{{ answer.questionTitle }}</h4>
                    <p v-if="answer.description" class="text-xs text-muted-foreground">{{ answer.description }}</p>
                  </header>
                  <div class="mt-3 text-sm">
                    <ul v-if="answer.attachments.length" class="grid gap-2">
                      <li v-for="file in answer.attachments" :key="file.url">
                        <a :href="file.url" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 break-all font-medium underline underline-offset-2">
                          <Download class="h-4 w-4 shrink-0" aria-hidden="true" />{{ file.name }}
                        </a>
                      </li>
                    </ul>
                    <pre v-else-if="answer.isMultiline" class="rounded-lg bg-muted/40 p-3 text-sm leading-relaxed text-foreground">{{ answer.formatted }}</pre>
                    <p v-else class="text-foreground">{{ answer.formatted }}</p>
                  </div>
                </article>
              </div>
              <p v-else class="rounded-xl border border-dashed border-muted-foreground/40 bg-muted/20 p-6 text-center text-sm text-muted-foreground">
                {{$t('Views.FormResponses.text.no_answers_captured_for')}}
              </p>
            </div>
          </div>
        </div>

        <DialogFooter class="flex items-center justify-end gap-2 border-t border-border/60 bg-muted/30 px-6 py-4">
          <Button variant="ghost" @click="closeDetail">{{$t('Commons.button.close')}}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, onMounted, reactive, ref, watch } from 'vue';
import { t, getLocale } from '@/i18n';
import {
  useRoute,
  useRouter,
  type LocationQueryRaw,
  type LocationQueryValueRaw,
} from 'vue-router';
import { useFormStore } from '@/store/forms';
import { useFileStore } from '@/store/files';
import { useAuthStore } from '@/store/auth';
import { fetchResponseAnalytics, fetchResponseDetail, type FormResponseAnalytics } from '@/services/forms';
import { getChoiceLabels } from '@/utils/formOptions.js';
import type {
  AppFormResponseDetail,
  AppFormResponseAnswer,
  FormDefinition,
  FormQuestion,
  FormResponsesPage,
  FormResponseSummary,
} from '@/types';
import { saveAs } from 'file-saver';
import { toast } from '@/composables/useToast';
import { DEFAULT_WORKBOOK_DATA } from '@/assets/default-workbook-data';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  MoonStar,
  PieChart,
  SunMedium,
  FileSpreadsheet,
} from 'lucide-vue-next';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Doughnut } from 'vue-chartjs';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import Switch from '@/components/ui/switch/Switch.vue';

ChartJS.register(ArcElement, Tooltip, Legend);

interface ResponsesMeta {
  total_responses: number;
  completed_responses: number;
  incomplete_responses: number;
}

interface ResponseRow {
  id: number;
  status: string;
  statusLabel: string;
  submittedAt: string | null;
  submittedAtLabel: string;
  paymentStatusLabel: string;
}

interface PaginationState {
  page: number;
  perPage: number;
  total: number;
}

const route = useRoute();
const router = useRouter();
const formStore = useFormStore();
const fileStore = useFileStore();
const authStore = useAuthStore();

const formId = computed(() => route.params.id as string);

const isLoading = ref(false);
const isExporting = ref(false);
const loadError = ref<string | null>(null);
const rawFormTitle = ref('');
const formTitle = computed(() => rawFormTitle.value || t('Commons.heading.form_responses'));
const formDescription = ref<string>('');
const formSettings = ref<any>(null);
const sheetSettings = reactive<{ sheetId: string | null; autoSync: boolean }>({ sheetId: null, autoSync: false });
const hasAutoSynced = ref(false);

const questionLookup = ref<Record<string, string>>({});
const questionDefinitions = ref<Record<string, FormQuestion>>({});
const questionOrder = ref<string[]>([]);

const themeContext = inject<{
  isDark?: { value: boolean };
  toggleTheme?: () => void;
} | null>('theme', null);
const fallbackDarkMode = ref<boolean>(
  typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false,
);
const isDarkMode = computed(() => themeContext?.isDark?.value ?? fallbackDarkMode.value);
const toggleTheme = () => {
  if (themeContext?.toggleTheme) {
    themeContext.toggleTheme();
  } else {
    fallbackDarkMode.value = !fallbackDarkMode.value;
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', fallbackDarkMode.value);
    }
  }
};

const SHEET_MAP_PREFIX = 'VENX_FORM_RESP_SHEET_';

const analytics = ref<FormResponseAnalytics | null>(null);
const analyticsLoading = ref(false);
const analyticsError = ref(false);
let analyticsRequest = 0;
const loadAnalytics = async () => {
  if (!formId.value) return;
  const request = ++analyticsRequest;
  analyticsLoading.value = true;
  analyticsError.value = false;
  try {
    const token = authStore.getToken();
    const result = await fetchResponseAnalytics(formId.value, { auth: token ? { token } : undefined });
    if (request === analyticsRequest) analytics.value = result;
  } catch {
    if (request === analyticsRequest) { analytics.value = null; analyticsError.value = true; }
  } finally {
    if (request === analyticsRequest) analyticsLoading.value = false;
  }
};
const analysisCharts = computed(() => {
  const questions = analytics.value?.questions ?? {};
  return questionOrder.value.flatMap((id) => {
    const data = questions[id];
    const question = questionDefinitions.value[id];
    if (!data?.answered || !question || !Array.isArray(data.buckets)) return [];
    const buckets = data.buckets.map((bucket) => {
      let label: string;
      if (question.type === 'yesno') {
        label = ['true', '1'].includes(bucket.value) ? t('Commons.button.yes') : ['false', '0'].includes(bucket.value) ? t('Commons.button.no') : bucket.value;
      } else {
        const result = getChoiceLabels(bucket.value, 'options' in question ? question.options : undefined, false);
        label = typeof result === 'string' ? result : bucket.value;
      }
      return { label, count: bucket.count, percent: Math.min(100, Math.round(bucket.count / data.answered * 100)) };
    }).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    return [{ id, title: questionLookup.value[id], answered: data.answered, buckets, other: data.other }];
  });
});

const responsesPage = ref<FormResponsesPage | null>(null);
const summary = reactive<ResponsesMeta>({
  total_responses: 0,
  completed_responses: 0,
  incomplete_responses: 0,
});

const pagination = reactive<PaginationState>({
  page: 1,
  perPage: 25,
  total: 0,
});

const filters = reactive({
  status: '',
});

const detailState = reactive({
  isOpen: false,
  isLoading: false,
  error: null as string | null,
  response: null as AppFormResponseDetail | null,
});

const detailRequestId = ref(0);

const activeResponseId = computed(() => {
  const responseParam = route.query.response;
  const value = Array.isArray(responseParam) ? responseParam[0] : responseParam;
  return value ? String(value) : null;
});

const detailDialogOpen = computed<boolean>({
  get: () => detailState.isOpen,
  set: (open) => {
    detailState.isOpen = open;
  },
});

const responseRows = computed<ResponseRow[]>(() => {
  if (!responsesPage.value?.data) return [];
  return responsesPage.value.data.map(mapResponseRow);
});

const responseMeta = computed<ResponsesMeta>(() => summary);

const hasPagination = computed(() => pagination.total > pagination.perPage);
const totalPages = computed(() => (pagination.total ? Math.ceil(pagination.total / pagination.perPage) : 1));

const doughnutData = computed(() => {
  const completed = summary.completed_responses || 0;
  const incomplete = Math.max((summary.total_responses || 0) - completed, 0);
  return {
    labels: [t('Commons.text.completed'), t('Commons.text.incomplete')],
    datasets: [
      {
        data: [completed, incomplete],
        backgroundColor: ['#10b981', '#f59e0b'],
        borderWidth: 1,
      },
    ],
  } as unknown as any;
});

const doughnutOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: 'bottom' as const },
  },
}));

interface DetailAnswerItem {
  id: number;
  questionTitle: string;
  description?: string;
  formatted: string;
  attachments: { name: string; url: string }[];
  isMultiline: boolean;
}

interface RespondentDetailItem {
  key: string;
  value: string;
}

const detailAnswers = computed<DetailAnswerItem[]>(() => {
  if (!detailState.response?.answers?.length) return [];

  return detailState.response.answers.map((answer) => {
    const questionTitle = getQuestionTitle(answer.question_id, answer.question?.question);
    const formatted = formatAnswerValue(answer);

    return {
      id: answer.id,
      questionTitle,
      description: answer.question?.description,
      formatted,
      attachments: responseAttachments(answer),
      isMultiline: formatted.includes('\n'),
    };
  });
});

const respondentDetails = computed<RespondentDetailItem[]>(() => {
  const respondent = detailState.response?.respondent;
  if (!respondent || typeof respondent !== 'object') return [];

  return Object.entries(respondent as Record<string, unknown>)
    .map(([key, value]) => ({
      key: humanizeKey(key),
      value: formatBasicValue(value),
    }))
    .filter((item) => item.value && item.value !== '—');
});

const mapResponseRow = (response: FormResponseSummary): ResponseRow => {
  const status = (response as any).status ?? (response.completed ? 'submitted' : 'draft');
  const submittedAt = (response as any).submitted_at ?? null;
  const paymentStatus = (response as any).payment_status ?? null;

  return {
    id: response.id,
    status,
    statusLabel: formatStatus(status),
    submittedAt,
    submittedAtLabel: submittedAt ? formatDate(submittedAt) : '—',
    paymentStatusLabel: formatPaymentStatus(paymentStatus),
  };
};

const formatStatus = (status: string) => {
  switch (status) {
    case 'submitted':
      return t('Commons.text.submitted');
    case 'pending_payment':
      return t('Commons.text.pending_payment');
    case 'draft':
      return t('Commons.text.draft');
    default:
      return status || t('FileActionFeedback.unknown');
  }
};

function statusBadgeClasses(status: string): string {
  switch (status) {
    case 'submitted':
      return 'border-emerald-200 text-emerald-700 bg-emerald-50 dark:border-emerald-800/50 dark:text-emerald-300 dark:bg-emerald-500/10';
    case 'pending_payment':
      return 'border-amber-200 text-amber-700 bg-amber-50 dark:border-amber-800/50 dark:text-amber-300 dark:bg-amber-500/10';
    case 'draft':
      return 'border-slate-200 text-slate-600 bg-slate-50 dark:border-slate-700/50 dark:text-slate-300 dark:bg-slate-800/40';
    default:
      return 'border-slate-200 text-slate-600 bg-slate-50 dark:border-slate-700/50 dark:text-slate-300 dark:bg-slate-800/40';
  }
}

const formatDate = (value: string) => {
  try {
    const date = new Date(value);
    return date.toLocaleString(getLocale());
  } catch (error) {
    return value;
  }
};

const formatPaymentStatus = (status: string | null) => {
  switch (status) {
    case 'paid':
      return t('FormResponseExtra.paid');
    case 'requires_action':
      return t('FormResponseExtra.requires_action');
    case 'pending':
      return t('FormResponseExtra.pending');
    case 'canceled':
      return t('FormResponseExtra.cancelled');
    default:
      return status ? status.replace(/_/g, ' ') : '—';
  }
};

const responseAttachments = (answer: AppFormResponseAnswer): DetailAnswerItem['attachments'] => {
  const value = answer.meta?.attachments;
  const candidates = Array.isArray(value)
    ? value
    : [{ name: answer.file_path?.split('/').pop() || t('FormResponseExtra.download_file'), url: answer.file_url }];
  return candidates.filter((file) => {
    if (!file || typeof file.name !== 'string' || typeof file.url !== 'string') return false;
    try {
      return ['https:', 'http:'].includes(new URL(file.url).protocol);
    } catch {
      return false;
    }
  });
};

const formatAnswerValue = (answer: AppFormResponseAnswer): string => {
  if (answer.file_url) {
    const fileName = answer.file_path?.split('/').pop();
    return fileName ?? t('FormResponseExtra.download_file');
  }

  const attachments = answer.meta?.attachments;
  if (Array.isArray(attachments) && attachments.length
      && attachments.every((file) => file && typeof file.name === 'string')) {
    return attachments.map((file) => file.name).join(', ');
  }

  const snapshot = answer.meta?.choice_label;
  if (typeof snapshot === 'string' || (Array.isArray(snapshot) && snapshot.every((label) => typeof label === 'string'))) {
    return formatBasicValue(snapshot);
  }

  const question = answer.question ?? questionDefinitions.value[String(answer.question_id)];
  if (question?.type === 'yesno') {
    if ([true, 'true', 1, '1'].includes(answer.value as string | number | boolean)) return t('Commons.button.yes');
    if ([false, 'false', 0, '0'].includes(answer.value as string | number | boolean)) return t('Commons.button.no');
  }
  if (question && 'options' in question) {
    const labels = getChoiceLabels(answer.value, question.options, question.type === 'checkbox' || question.type === 'tags');
    if (labels !== undefined) return formatBasicValue(labels);
  }
  return formatBasicValue(answer.value);
};

const registerQuestion = (id: string, title?: string | null) => {
  const normalizedTitle = title?.trim() || t('FormResponseExtra.question_id', { id });
  if (questionLookup.value[id] !== normalizedTitle) {
    questionLookup.value = { ...questionLookup.value, [id]: normalizedTitle };
  }
  if (!questionOrder.value.includes(id)) {
    questionOrder.value = [...questionOrder.value, id];
  }
};

const getQuestionTitle = (questionId: number | string | undefined, fallback?: string | null) => {
  const idString = questionId ? String(questionId) : null;
  if (idString) {
    if (questionLookup.value[idString]) {
      return questionLookup.value[idString];
    }
    registerQuestion(idString, fallback ?? undefined);
    return questionLookup.value[idString];
  }
  return fallback ?? t('FormResponseExtra.untitled_question');
};

const buildQuestionLookup = (definition: FormDefinition | null | undefined) => {
  if (!definition) return;
  const map: Record<string, string> = {};
  const definitions: Record<string, FormQuestion> = {};
  const order: string[] = [];

  const pushQuestion = (question: FormQuestion | undefined) => {
    if (!question?.id) return;
    const id = String(question.id);
    if (!map[id]) {
      map[id] = question.question ?? t('FormResponseExtra.question_id', { id });
      definitions[id] = question;
      order.push(id);
    }
  };

  if (Array.isArray(definition.questions)) {
    definition.questions.forEach((question) => pushQuestion(question));
  }

  if (Array.isArray(definition.pages)) {
    definition.pages.forEach((page) => {
      if (Array.isArray(page?.questions)) {
        page.questions.forEach((question) => pushQuestion(question as FormQuestion));
      }
    });
  }

  questionLookup.value = map;
  questionDefinitions.value = definitions;
  questionOrder.value = order;
};

const formatBasicValue = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? t('Commons.button.yes') : t('Commons.button.no');
  if (Array.isArray(value)) {
    return value.length ? value.map((item) => formatBasicValue(item)).join(', ') : '—';
  }
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, val]) => `${humanizeKey(key)}: ${formatBasicValue(val)}`)
      .join('\n');
  }
  return String(value);
};

const humanizeKey = (key: string) =>
  key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());

let responseRequest = 0;
const loadResponses = async (): Promise<void> => {
  if (!formId.value) return;
  const request = ++responseRequest;
  isLoading.value = true;
  loadError.value = null;

  try {
    const page = await formStore.fetchResponses(formId.value, {
      page: pagination.page,
      per_page: pagination.perPage,
      status: filters.status || undefined,
    });

    if (request !== responseRequest) return;
    if (!page) {
      responsesPage.value = null;
      pagination.total = 0;
      const errorMessage = formStore.error || t('FormResidual.responses_load_failed');
      loadError.value = errorMessage;
      throw new Error(errorMessage);
    }

    responsesPage.value = page;
    const total = page.meta?.total ?? 0;
    const perPage = page.meta?.per_page ?? pagination.perPage;
    pagination.total = total;
    pagination.perPage = perPage;

    const computedTotalPages = total && perPage ? Math.ceil(total / perPage) : 1;
    if (pagination.page > computedTotalPages && computedTotalPages > 0) {
      pagination.page = computedTotalPages;
      await loadResponses();
    }
  } catch (error: any) {
    if (request === responseRequest) {
      const message = error?.data?.message ?? error?.message ?? t('FormResidual.responses_load_failed');
      loadError.value = message;
    }
  } finally {
    if (request === responseRequest) isLoading.value = false;
  }
};

const loadSummary = async () => {
  if (!formId.value) return;

  try {
    const [allResponses, completedResponses] = await Promise.all([
      formStore.fetchResponses(formId.value, { per_page: 1 }),
      formStore.fetchResponses(formId.value, { per_page: 1, status: 'submitted' }),
    ]);

    const total = allResponses?.meta?.total ?? 0;
    const completed = completedResponses?.meta?.total ?? 0;
    summary.total_responses = total;
    summary.completed_responses = completed;
    summary.incomplete_responses = Math.max(total - completed, 0);
  } catch (error) {
    // Ignore summary errors; table already reports main error state
  }
};

const loadFormInfo = async () => {
  if (!formId.value) return;
  try {
    const form = await formStore.fetchForm(formId.value);
    if (form) {
      rawFormTitle.value = form.title ?? '';
      formDescription.value = form.description ?? '';
      formSettings.value = (form as any).settings || null;
      const sheetsCfg = (formSettings.value?.integrations?.sheets) || {};
      sheetSettings.sheetId = typeof sheetsCfg.sheet_id === 'string' && sheetsCfg.sheet_id ? sheetsCfg.sheet_id : null;
      sheetSettings.autoSync = !!sheetsCfg.auto_sync;
      buildQuestionLookup(form as unknown as FormDefinition);
    }
  } catch (error) {
    // Fallback to default titles if form metadata cannot be loaded.
  }
};

const changePage = (page: number) => {
  pagination.page = page;
  loadResponses();
};

const refresh = () => {
  pagination.page = 1;
  Promise.all([loadResponses(), loadSummary(), loadAnalytics()]).then(() => {
    if (sheetSettings.autoSync && !isExporting.value) {
      exportToSheet();
    }
  });
};

const handleStatusChange = (value: string) => {
  filters.status = value === 'all' ? '' : value;
  pagination.page = 1;
  loadResponses();
};

const openDetail = (responseId: number) => {
  const baseQuery = { ...route.query, response: String(responseId) };
  const routeName = typeof route.name === 'string' ? route.name : 'form-responses';
  router.push({ name: routeName, params: { ...route.params }, query: baseQuery });
};

const closeDetail = () => {
  detailDialogOpen.value = false;
};

const goBack = () => {
  router.push({ name: 'forms' });
};

const exportCsv = async () => {
  if (!responseRows.value.length || !formId.value) return;

  isExporting.value = true;
  try {
    const promise = (async () => {
    if (!questionOrder.value.length && Object.keys(questionLookup.value).length === 0) {
      await loadFormInfo();
    }

    const rows: ResponseRow[] = hasPagination.value
      ? await fetchAllResponsesRows()
      : responseRows.value;

    const token = authStore.getToken?.();
    const answersByResponse: Record<number, Record<string, string>> = {};

    for (const row of rows) {
      try {
        const detail = await fetchResponseDetail(formId.value, String(row.id), {
          auth: token ? { token } : undefined,
        });

        const answerMap: Record<string, string> = {};
        detail?.answers?.forEach((answer) => {
          const id = answer.question?.id ?? answer.question_id;
          if (id == null) return;
          const idString = String(id);
          registerQuestion(idString, answer.question?.question ?? null);
          answerMap[idString] = formatAnswerValue(answer);
        });

        answersByResponse[row.id] = answerMap;
      } catch (error) {
        answersByResponse[row.id] = {};
      }
    }

    const orderedQuestionIds = questionOrder.value.length
      ? questionOrder.value
      : Object.keys(questionLookup.value);

    const header = [
      'ID',
      t('Commons.text.status'),
      t('FormResponseExtra.submitted_at'),
      t('FormResponseExtra.payment_status'),
      ...orderedQuestionIds.map((id) => questionLookup.value[id] ?? t('FormResponseExtra.question_id', { id })),
    ];

    const csvRows = [
      header,
      ...rows.map((row) => {
        const answerMap = answersByResponse[row.id] ?? {};
        const answerCells = orderedQuestionIds.map((id) => answerMap[id] ?? '—');
        return [
          String(row.id),
          row.statusLabel,
          row.submittedAtLabel,
          row.paymentStatusLabel,
          ...answerCells,
        ];
      }),
    ];

    const csvContent = csvRows.map((cells) => cells.map((cell) => escapeCsvValue(cell)).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const timestamp = new Date().toISOString().replace(/[:T]/g, '-').split('.')[0];
    saveAs(blob, `form-${formId.value}-responses-${timestamp}.csv`);
    })();

    await toast.promise(promise, {
      loading: t('FormResidual.exporting_responses'),
      success: t('FormResidual.csv_exported'),
      error: (e: any) => e?.message || t('FormResidual.csv_failed'),
    });
  } finally {
    isExporting.value = false;
  }
};

const exportToSheet = async () => {
  if (!responseRows.value.length || !formId.value) return;

  isExporting.value = true;
  try {
    const promise = (async () => {
      if (!questionOrder.value.length && Object.keys(questionLookup.value).length === 0) {
        await loadFormInfo();
      }

      const rows: ResponseRow[] = hasPagination.value
        ? await fetchAllResponsesRows()
        : responseRows.value;

      const token = authStore.getToken?.();
      const answersByResponse: Record<number, Record<string, string>> = {};

      for (const row of rows) {
        try {
          const detail = await fetchResponseDetail(formId.value, String(row.id), {
            auth: token ? { token } : undefined,
          });
          const map: Record<string, string> = {};
          detail?.answers?.forEach((answer) => {
            const qid = String(answer.question?.id ?? answer.question_id);
            registerQuestion(qid, answer.question?.question ?? null);
            map[qid] = formatAnswerValue(answer);
          });
          answersByResponse[row.id] = map;
        } catch {
          answersByResponse[row.id] = {};
        }
      }

      const orderedQuestionIds = questionOrder.value.length
        ? questionOrder.value
        : Object.keys(questionLookup.value);

      const header = [
        'ID',
        t('Commons.text.status'),
        t('FormResponseExtra.submitted_at'),
        t('FormResponseExtra.payment_status'),
        ...orderedQuestionIds.map((id) => questionLookup.value[id] ?? t('FormResponseExtra.question_id', { id })),
      ];

      const matrix: string[][] = [
        header,
        ...rows.map((row) => {
          const map = answersByResponse[row.id] ?? {};
          return [
            String(row.id),
            row.statusLabel,
            row.submittedAtLabel,
            row.paymentStatusLabel,
            ...orderedQuestionIds.map((id) => map[id] ?? '—'),
          ];
        }),
      ];

      // Build VTable workbook from DEFAULT_WORKBOOK_DATA
      const workbook: any = JSON.parse(JSON.stringify(DEFAULT_WORKBOOK_DATA));
      workbook.id = workbook.id || 'ven-wkbook-strt-01';
      workbook.name = formTitle.value || t('Commons.text.responses');
      if (!Array.isArray(workbook.sheets) || !workbook.sheets[0]) {
        workbook.sheets = [{
          sheetKey: 'sheet-01',
          sheetTitle: 'Sheet1',
          columnCount: 26,
          rowCount: 1000,
          data: [],
          active: true,
        }];
      }
      const data = matrix.map((row) => row.map((val) => {
        const asNum = Number(val);
        const isNum = !Number.isNaN(asNum) && val.trim() !== '' && /^-?\d+(\.\d+)?$/.test(val);
        return isNum ? asNum : val;
      }));
      workbook.sheets[0].data = data;
      workbook.sheets[0].sheetTitle = workbook.name;
      workbook.sheets[0].rowCount = Math.max(data.length, workbook.sheets[0].rowCount ?? 1000);
      workbook.sheets[0].columnCount = Math.max(data[0]?.length ?? 0, workbook.sheets[0].columnCount ?? 26);

      const mapKey = `${SHEET_MAP_PREFIX}${formId.value}`;
      const lsId = localStorage.getItem(mapKey);
      let targetId: string | null = null;
      const preferredId = sheetSettings.sheetId || lsId || null;

      if (preferredId) {
        const existing = await fileStore.loadDocument(preferredId, 'xlsx');
        if (existing?.id) {
          const savedExisting = await fileStore.saveDocument({ ...(existing as any), content: JSON.stringify(workbook) } as any);
          const tid = (savedExisting?.document?.id as string | undefined)
            ?? (savedExisting?.document?.server_id as string | undefined)
            ?? (existing.id as string | undefined)
            ?? null;
          targetId = tid;
        } else {
          localStorage.removeItem(mapKey);
          if (preferredId === sheetSettings.sheetId) {
            sheetSettings.sheetId = null;
          }
        }
      }

      if (!targetId) {
        const title = t('FormResidual.sheet_title', { title: formTitle.value });
        const newDoc = await fileStore.createNewDocument('xlsx', title);
        const savedNew = await fileStore.saveDocument({ ...newDoc, content: JSON.stringify(workbook) } as any);
        const tid = (savedNew?.document?.id as string | undefined)
          ?? (savedNew?.document?.server_id as string | undefined)
          ?? (newDoc.id as string | undefined)
          ?? null;
        targetId = tid;
        if (targetId) {
          localStorage.setItem(mapKey, targetId);
          if (targetId !== sheetSettings.sheetId) {
            sheetSettings.sheetId = targetId;
            // Persist to form settings so it syncs across devices/users
            const current = formSettings.value || {};
            const nextSettings = {
              ...current,
              integrations: {
                ...(current.integrations || {}),
                sheets: {
                  ...((current.integrations && current.integrations.sheets) || {}),
                  sheet_id: targetId,
                  auto_sync: true,
                },
              },
            };
            await formStore.updateForm(formId.value, { settings: nextSettings } as any).catch(() => undefined);
            formSettings.value = nextSettings;
            sheetSettings.autoSync = true;
          }
        }
      }

      if (targetId) router.push(`/sheets/${targetId}`);
    })();

    await toast.promise(promise, {
      loading: t('FormResidual.preparing_sheet'),
      success: t('FormResidual.sheet_updated'),
      error: (e: any) => e?.message || t('FormResidual.sheet_failed'),
    });
  } finally {
    isExporting.value = false;
  }
};

const escapeCsvValue = (value: string) => {
  if (value.includes('"') || value.includes(',') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
};

const fetchAllResponsesRows = async (): Promise<ResponseRow[]> => {
  if (!formId.value) return [];
  const rows: ResponseRow[] = [];
  const baseParams = {
    per_page: pagination.perPage,
    status: filters.status || undefined,
  } as const;

  const first = await formStore.fetchResponses(formId.value, { page: 1, ...baseParams });
  if (!first) return rows;

  rows.push(...first.data.map(mapResponseRow));
  const total = first.meta?.total ?? 0;
  const per = first.meta?.per_page ?? baseParams.per_page;
  const totalPagesLocal = total && per ? Math.ceil(total / per) : 1;

  for (let p = 2; p <= totalPagesLocal; p++) {
    const next = await formStore.fetchResponses(formId.value, { page: p, ...baseParams });
    if (next?.data?.length) {
      rows.push(...next.data.map(mapResponseRow));
    }
  }

  return rows;
};

const loadResponseDetail = async (responseId: string) => {
  if (!formId.value) return;

  const requestId = ++detailRequestId.value;
  detailState.isLoading = true;
  detailState.error = null;
  detailState.response = null;

  try {
    const token = authStore.getToken?.();
    const detail = await fetchResponseDetail(formId.value, responseId, {
      auth: token ? { token } : undefined,
    });

    // Only update if this is still the latest request
    if (detailRequestId.value === requestId) {
      detailState.response = detail;
      detailState.error = null;
    }
  } catch (error: any) {
    // Only update if this is still the latest request
    if (detailRequestId.value === requestId) {
      const message = error?.data?.message ?? error?.message ?? t('FormResidual.response_detail_failed');
      detailState.error = message;
      detailState.response = null;
    }
  } finally {
    // Only update if this is still the latest request
    if (detailRequestId.value === requestId) {
      detailState.isLoading = false;
    }
  }
};

const clearResponseQuery = () => {
  if (!route.query.response) return;
  const nextQuery: LocationQueryRaw = {};
  Object.entries(route.query).forEach(([key, value]) => {
    if (key === 'response') return;
    nextQuery[key] = value as LocationQueryValueRaw | LocationQueryValueRaw[];
  });
  const routeName = typeof route.name === 'string' ? route.name : undefined;
  if (routeName) {
    router.replace({ name: routeName, params: { ...route.params }, query: nextQuery });
  } else {
    router.replace({ path: route.path, query: nextQuery });
  }
};

const retryDetail = () => {
  if (activeResponseId.value) {
    loadResponseDetail(activeResponseId.value);
  }
};

onMounted(async () => {
  await Promise.all([loadFormInfo(), loadResponses(), loadSummary(), loadAnalytics()]);
  if (sheetSettings.autoSync && !hasAutoSynced.value && !isExporting.value && responseRows.value.length) {
    hasAutoSynced.value = true;
    exportToSheet();
  }
});

watch(
  () => route.query.response,
  (responseIdParam) => {
    const responseId = Array.isArray(responseIdParam) ? responseIdParam[0] : responseIdParam;
    if (responseId) {
      detailDialogOpen.value = true;
      loadResponseDetail(String(responseId));
    } else {
      detailState.response = null;
      detailState.error = null;
      detailDialogOpen.value = false;
    }
  },
  { immediate: true },
);

watch(
  () => detailDialogOpen.value,
  (isOpen, wasOpen) => {
    if (!isOpen && wasOpen) {
      detailState.response = null;
      detailState.error = null;
      clearResponseQuery();
    }
  },
);

const toggleAutoSync = async (checked: boolean) => {
  sheetSettings.autoSync = !!checked;
  const current = formSettings.value || {};
  const nextSettings = {
    ...current,
    integrations: {
      ...(current.integrations || {}),
      sheets: {
        ...((current.integrations && current.integrations.sheets) || {}),
        sheet_id: sheetSettings.sheetId || null,
        auto_sync: sheetSettings.autoSync,
      },
    },
  };
  await formStore.updateForm(formId.value, { settings: nextSettings } as any).catch(() => undefined);
  formSettings.value = nextSettings;
  if (sheetSettings.autoSync && responseRows.value.length && !isExporting.value) {
    exportToSheet();
  }
};

const openSheet = () => {
  if (sheetSettings.sheetId) {
    router.push(`/sheets/${sheetSettings.sheetId}`);
  }
};

const clearSheetMapping = async () => {
  const mapKey = `${SHEET_MAP_PREFIX}${formId.value}`;
  localStorage.removeItem(mapKey);
  sheetSettings.sheetId = null;
  const current = formSettings.value || {};
  const nextSettings = {
    ...current,
    integrations: {
      ...(current.integrations || {}),
      sheets: {
        ...((current.integrations && current.integrations.sheets) || {}),
        sheet_id: null,
        auto_sync: false,
      },
    },
  };
  await formStore.updateForm(formId.value, { settings: nextSettings } as any).catch(() => undefined);
  formSettings.value = nextSettings;
  sheetSettings.autoSync = false;
};
</script>

<style scoped>
.responses-view {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding: 2rem;
  color: #111827;
}

.responses-view__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
}

.responses-view__back {
  background: none;
  border: none;
  color: #2563eb;
  cursor: pointer;
  font-weight: 500;
}

.responses-view__heading h1 {
  font-size: 1.75rem;
  font-weight: 600;
  margin: 0;
}

.responses-view__heading p {
  margin: 0.25rem 0 0;
  color: #4b5563;
}

.responses-view__actions {
  display: flex;
  gap: 0.75rem;
}

.responses-view__button {
  border-radius: 0.5rem;
  padding: 0.5rem 1.25rem;
  border: 1px solid #d1d5db;
  background: white;
  color: #1f2937;
  font-weight: 500;
  transition: background 0.2s ease;
}

.responses-view__button--primary {
  background: #2563eb;
  border-color: #2563eb;
  color: white;
}

.responses-view__button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.summary-chart {
  width: 220px;
  height: 220px;
}

.responses-view__table table {
  width: 100%;
  border-collapse: collapse;
}

.responses-view__table th,
.responses-view__table td {
  border-bottom: 1px solid #e5e7eb;
  padding: 0.65rem 0.75rem;
  text-align: left;
}

.summary-card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 0.5rem;
  padding: 0.75rem 1rem;
}
</style>

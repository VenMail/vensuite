<template>
  <div
    class="player-host bg-[var(--player-bg)] text-[var(--player-text-color)] dark:bg-slate-950 dark:text-slate-100"
    :style="rootStyle"
  >
    <div class="player-host__shell">
      <header class="player-host__topline">
        <div class="player-host__brand" :class="`player-host__brand--${logoAlignment}`">
          <img v-if="showBrand" :src="logoSrc" :style="logoStyle" :alt="t('FormPlayer.organization_logo')" @error="logoFailed = true" />
        </div>
        <label class="player-host__language">
          <span class="sr-only">{{ t('FormPlayer.language') }}</span>
          <Globe2 :size="16" aria-hidden="true" />
          <select :value="currentLocale" @change="setLocale(($event.target as HTMLSelectElement).value)">
            <option v-for="language in languages" :key="language.code" :value="language.code">{{ language.nativeLabel }}</option>
          </select>
        </label>
      </header>

      <div
        v-if="emailRequired"
        class="player-host__callout player-host__callout--accent"
      >
        <h3>{{$t('Commons.heading.email_required')}}</h3>
        <p>{{$t('Views.FormPlayerHost.text.we_will_ask_for')}}</p>
      </div>

      <header v-if="stage === 'playing' && (!isClassicMode || isPreview)" class="player-host__context">
        <div v-if="!isClassicMode">
          <h1>{{ formTitle }}</h1>
          <p v-if="formDescription">{{ formDescription }}</p>
        </div>
        <span v-if="isPreview" class="player-host__preview">{{ t('FormPlayer.preview') }}</span>
      </header>

      <div
        v-if="showPaymentReminder"
        class="player-host__callout player-host__callout--payment border border-emerald-200/60 bg-emerald-50/70 text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100"
      >
        <h3>{{$t('Commons.heading.payment_due')}}</h3>
        <p>{{ paymentSummaryText }}</p>
      </div>

      <main
        :class="[
          'player-host__body',
          stage === 'completed' || stage === 'welcome' ? 'player-host__body--standalone' : '',
          isClassicMode
            ? 'player-host__body--classic'
            : 'player-host__body--focus'
        ]"
      >
        <section v-if="stage === 'loading'" class="player-host__state" role="status" aria-live="polite">
          <span class="player-host__spinner" aria-hidden="true"></span>
          <span>{{ t('FormPlayer.loading_form') }}</span>
        </section>

        <section v-else-if="stage === 'error'" class="player-host__state player-host__state--error">
          <p>{{ loadError }}</p>
          <button type="button" class="player-host__button player-host__button--secondary" @click="reload">{{$t('Commons.button.retry')}}</button>
        </section>

        <section v-else-if="stage === 'welcome' && showResumePrompt" class="player-host__welcome">
          <div class="welcome-card welcome-card--intro">
            <p class="welcome-card__form">{{ formTitle }}</p>
            <h1>{{ t('FormPlayer.continue_response') }}</h1>
            <p class="welcome-card__description">{{ t('FormPlayer.draft_saved') }}</p>
            <div class="welcome-card__actions">
              <button type="button" class="player-host__button player-host__button--primary" @click="resumeForm">
                {{ t('FormPlayer.resume') }}
                <ArrowRight :size="17" aria-hidden="true" />
              </button>
              <button type="button" class="player-host__button player-host__button--secondary" @click="startFresh">
                {{ t('FormPlayer.start_over') }}
              </button>
            </div>
          </div>
        </section>

        <section v-else-if="stage === 'welcome'" class="player-host__welcome">
          <div class="welcome-card welcome-card--intro">
            <img v-if="welcomeImage && !welcomeImageFailed" class="welcome-card__image" :src="welcomeImage" alt="" @error="welcomeImageFailed = true" />
            <span v-if="isPreview" class="player-host__preview">{{ t('FormPlayer.preview') }}</span>
            <p v-if="welcomeTitle !== formTitle" class="welcome-card__form">{{ formTitle }}</p>
            <h1>{{ welcomeTitle }}</h1>
            <p v-if="welcomeDescription" class="welcome-card__description">{{ welcomeDescription }}</p>
            <button type="button" class="player-host__button player-host__button--primary" @click="startForm">
              {{ welcomeButtonText }}
              <ArrowRight :size="17" aria-hidden="true" />
            </button>
          </div>
        </section>

        <FocusPlayer
          v-else-if="stage === 'playing' && mode === 'focus'"
          :is-submitting="isSubmitting"
          :submission-error="loadError"
          :label-placement="labelPlacement"
          :density="formDensity"
          @complete="handleCompletionRequest"
        />

        <ClassicPlayer
          v-else-if="stage === 'playing' && mode === 'classic'"
          :is-submitting="isSubmitting"
          :submission-error="loadError"
          :label-placement="labelPlacement"
          :density="formDensity"
          @submit="handleCompletionRequest"
        />

        <PaymentStep
          v-else-if="stage === 'payment' && formDefinition"
          :form="formDefinition"
          :client="paymentClient"
          :is-submitting="isSubmitting"
          :response-id="playerState.responseId"
          :success-url="paymentSuccessUrl"
          @success="handlePaymentSuccess"
          @cancel="handlePaymentCancel"
          @retry="handlePaymentRetry"
        />

        <section v-else-if="stage === 'completed'" class="player-host__completion" aria-labelledby="completion-title">
          <div class="completion-card">
            <span class="completion-card__mark" aria-hidden="true">
              <Check :size="21" :stroke-width="2.5" />
            </span>
            <p v-if="isPreview" class="completion-card__mode">{{ t('FormPlayer.preview') }}</p>
            <h2 id="completion-title" ref="completionHeading" tabindex="-1">{{ completionTitle }}</h2>
            <p v-if="completionMessage" class="completion-card__message">{{ completionMessage }}</p>
            <a v-if="completionButtonText && completionUrl" class="completion-card__action" :href="completionUrl">
              {{ completionButtonText }} <ArrowRight :size="16" aria-hidden="true" />
            </a>
            <button v-else-if="completionButtonText" type="button" class="completion-card__action" @click="reload">
              {{ completionButtonText }} <ArrowRight :size="16" aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>
      <footer v-if="footerImage && !footerImageFailed && stage !== 'loading' && stage !== 'error'" class="player-host__footer">
        <img :src="footerImage" alt="" @error="footerImageFailed = true" />
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ArrowRight, Check, Globe2 } from 'lucide-vue-next';
import { currentLocale, setLocale, t } from '@/i18n';
import { languages } from '@/i18n/languages';
import { useRoute, useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import FocusPlayer from '@/components/forms/player/FocusPlayer.vue';
import ClassicPlayer from '@/components/forms/player/ClassicPlayer.vue';
import PaymentStep from '@/components/forms/player/PaymentStep.vue';
import { fetchPublicForm, submitResponse, updateResponseDraft, finalizeResponseSubmission, uploadFormAnswer } from '@/services/responses';
import { getChoiceLabels } from '@/utils/formOptions.js';
import { getFormPattern } from '@/utils/formPatterns';
import { previewCompletion } from '@/utils/formPreview.js';
import { fetchForm } from '@/services/forms';
import { useFormPlayerStore } from '@/store/formPlayer';
import { usePaymentClient } from '@/composables/usePaymentClient';
import { useFormProgressCache } from '@/composables/useFormProgressCache';
import { toast } from '@/composables/useToast';
import type { FormCompletionScreen, FormDefinition, FormWelcomeScreen, FormDensity, FormLabelPlacement, FormResponse } from '@/types';
import { useAuthStore } from '@/store/auth';

const props = defineProps<{ previewDefinition?: FormDefinition }>();

const route = useRoute();
const router = useRouter();
const slug = computed(() => route.params.slug as string | undefined);
const formIdParam = computed(() => route.params.id as string | undefined);
const isPreview = computed(() => Boolean(props.previewDefinition || formIdParam.value));

const playerStore = useFormPlayerStore();
const { state: playerState, mode } = storeToRefs(playerStore);
const authStore = useAuthStore();

const submissionSlug = computed(() => formDefinition.value?.sharing?.share_slug ?? slug.value ?? '');
const paymentSlug = computed(() => submissionSlug.value);
const paymentClient = usePaymentClient({ slug: paymentSlug });

const progressCache = useFormProgressCache();

const formDefinition = ref<FormDefinition | null>(null);
const isSubmitting = ref(false);
const loadError = ref<string | null>(null);
const stage = ref<'loading' | 'welcome' | 'playing' | 'payment' | 'completed' | 'error'>('loading');
const showResumePrompt = ref(false);

const welcomeScreen = computed<FormWelcomeScreen | null>(() => {
  const screen = formDefinition.value?.welcome_screen;
  return screen?.enabled ? screen : null;
});
const completionScreen = computed<FormCompletionScreen | null>(() => {
  const screen = formDefinition.value?.completion_screen;
  return screen?.enabled ? screen : null;
});

const completionUrl = computed(() => {
  if (isPreview.value || !completionScreen.value?.button_url) return '';
  try {
    const url = new URL(completionScreen.value.button_url, window.location.href);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
});
const completionTitle = computed(() => {
  const title = completionScreen.value?.title?.trim();
  return !title || title === 'Thank you!' ? t('FormPlayer.thank_you') : title;
});
const completionMessage = computed(() => {
  if (isPreview.value) return t('FormPlayer.preview_complete');
  const message = completionScreen.value?.message?.trim();
  return !message || message === 'We’ve received your response.' ? t('FormPlayer.response_recorded') : message;
});
const completionButtonText = computed(() => {
  if (isPreview.value) return t('FormPlayer.restart_preview');
  const label = completionScreen.value?.button_text?.trim();
  if (label && label !== 'Continue') return label;
  if (completionUrl.value) return t('FormPlayer.continue');
  return formDefinition.value?.sharing?.allow_resubmit ? t('FormPlayer.submit_another') : null;
});
const completionHeading = ref<HTMLHeadingElement | null>(null);
watch(stage, (nextStage) => {
  if (nextStage === 'completed') completionHeading.value?.focus();
}, { flush: 'post' });
const formTitle = computed(() => formDefinition.value?.title || t('Commons.heading.untitled_form'));
const formDescription = computed(() => formDefinition.value?.description || '');
const welcomeTitle = computed(() => {
  const title = welcomeScreen.value?.title?.trim();
  return title && title !== 'Welcome' ? title : formTitle.value;
});
const welcomeDescription = computed(() => {
  const subtitle = welcomeScreen.value?.subtitle?.trim();
  return subtitle && subtitle !== 'Let’s get to know you better' ? subtitle : formDescription.value;
});

const welcomeButtonText = computed(() => {
  const text = welcomeScreen.value?.button_text?.trim();
  return !text || text === 'Start' ? t('Commons.text.start') : text;
});
const theme = computed(() => formDefinition.value?.theme);
const typography = computed(() => formDefinition.value?.typography);
const header = computed(() => formDefinition.value?.header);
const settings = computed(() => formDefinition.value?.settings);
const paymentSettings = computed(() => formDefinition.value?.payment);

const labelPlacement = computed<FormLabelPlacement>(() => {
  const setting = formDefinition.value?.navigation?.label_placement ?? settings.value?.label_placement;
  return setting === 'inline' ? 'inline' : 'stacked';
});

const formDensity = computed<FormDensity>(() => {
  const setting = formDefinition.value?.navigation?.form_density ?? settings.value?.form_density;
  return setting === 'compact' ? 'compact' : 'comfortable';
});

const isClassicMode = computed(() => mode.value === 'classic');

const adjustColor = (hex: string | undefined, percent: number): string | undefined => {
  if (!hex) return undefined;
  const sanitized = hex.replace('#', '');
  const normalized = sanitized.length === 3
    ? sanitized.split('').map((char) => `${char}${char}`).join('')
    : sanitized;
  if (normalized.length !== 6) return hex;

  const num = parseInt(normalized, 16);
  const amt = Math.round(2.55 * percent);
  const r = Math.min(255, Math.max(0, (num >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amt));
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + amt));

  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
};

const accentColor = computed(() => theme.value?.primary_color || '#FF5C39');
const accentColorStrong = computed(() => {
  if (theme.value?.secondary_color) return theme.value.secondary_color;
  return adjustColor(accentColor.value, -12) || '#BF452B';
});

const apiOrigin = computed(() => {
  const base = import.meta.env.VITE_API_BASE_URL;
  if (typeof base !== 'string' || !base) return null;
  try {
    return new URL(base).origin;
  } catch {
    return null;
  }
});

const resolveAssetUrl = (value?: string | null): string => {
  if (!value) return '';
  const raw = value.trim();
  if (!raw) return '';
  if (raw.startsWith('data:image/') || raw.startsWith('blob:')) return raw;

  try {
    const absolute = new URL(raw);
    return ['http:', 'https:'].includes(absolute.protocol) ? absolute.toString() : '';
  } catch {
    // continue
  }

  const origin = apiOrigin.value ?? (typeof window !== 'undefined' ? window.location.origin : '');
  if (!origin) return raw;

  if (raw.startsWith('//')) {
    const protocol = typeof window !== 'undefined' ? window.location.protocol : 'https:';
    return `${protocol}${raw}`;
  }
  if (raw.startsWith('/')) return `${origin}${raw}`;
  return `${origin}/${raw}`;
};

const welcomeImage = computed(() => resolveAssetUrl(welcomeScreen.value?.background_url));
const welcomeImageFailed = ref(false);
watch(welcomeImage, () => { welcomeImageFailed.value = false; });

// Pick readable text for a solid custom accent; unknown CSS colors retain the
// form's text/surface pairing rather than guessing at contrast.
function contrastTextForColor(color: string, fallback: string): string {
  const hex = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
  if (!hex) return fallback;
  const value = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
  const rgb = [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16) / 255)
    .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  const luminance = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  return luminance > 0.179 ? '#111211' : '#ffffff';
}

const rootStyle = computed(() => {
  const backgroundColor = theme.value?.background_color ?? '#F7F9FB';
  const textColor = theme.value?.text_color ?? '#212322';
  const surfaceColor = theme.value?.surface_color ?? 'rgba(255, 255, 255, 0.96)';
  const surfaceBorder = (theme.value as any)?.surface_border_color ?? 'rgba(100, 116, 139, 0.26)';
  const mutedSurface = (theme.value as any)?.muted_surface_color ?? 'rgba(248, 250, 252, 0.88)';
  const mutedBorder = (theme.value as any)?.muted_border_color ?? 'rgba(148, 163, 184, 0.36)';
  const progressTrack = (theme.value as any)?.progress_track_color ?? 'rgba(226, 232, 240, 0.95)';
  const elevation = (theme.value as any)?.elevation ?? '0 24px 70px rgba(15, 23, 42, 0.13)';
  const mutedElevation = (theme.value as any)?.muted_elevation ?? '0 14px 36px rgba(15, 23, 42, 0.08)';

  const buttonStyle = theme.value?.button_style ?? 'solid';
  const solid = buttonStyle === 'solid';
  const actionBg = solid ? accentColor.value : surfaceColor;
  const actionText = solid ? contrastTextForColor(accentColor.value, textColor) : textColor;
  const hoverBase = actionText === '#111211' ? '#ffffff' : '#000000';
  const styles: Record<string, string> = {
    '--player-action-bg': actionBg,
    '--player-action-text': actionText,
    '--player-action-border': buttonStyle === 'ghost' ? 'transparent' : (solid ? accentColor.value : textColor),
    '--player-action-hover': `color-mix(in srgb, ${accentColor.value} ${solid ? 78 : 10}%, ${solid ? hoverBase : surfaceColor})`,
    '--player-control-radius': theme.value?.border_radius || '0.75rem',
    '--player-bg': backgroundColor,
    '--player-pattern': getFormPattern(theme.value?.background_pattern).image,
    '--player-pattern-size': getFormPattern(theme.value?.background_pattern).size,
    '--player-text-color': textColor,
    '--player-accent': accentColor.value,
    '--player-accent-strong': accentColorStrong.value,
    '--player-surface': surfaceColor,
    '--player-surface-border': surfaceBorder,
    '--player-muted-surface': mutedSurface,
    '--player-muted-border': mutedBorder,
    '--player-progress-track': progressTrack,
    '--player-elevation': elevation,
    '--player-muted-elevation': mutedElevation,
    '--player-accent-soft': adjustColor(accentColor.value, 42) || '#dbeafe',
  };

  if (typography.value?.body_font_family) {
    styles.fontFamily = typography.value.body_font_family;
    styles['--player-body-font'] = typography.value.body_font_family;
  }

  if (typography.value?.heading_font_weight) styles['--player-heading-weight'] = typography.value.heading_font_weight;
  if (typography.value?.line_height) styles['--player-body-line-height'] = String(typography.value.line_height);

  if (typography.value?.heading_font_family) {
    styles['--player-heading-font'] = typography.value.heading_font_family;
  }

  return styles;
});

const footerImage = computed(() => resolveAssetUrl(header.value?.footer_image_url));
const footerImageFailed = ref(false);
watch(footerImage, () => { footerImageFailed.value = false; });
const logoSrc = computed(() => resolveAssetUrl(header.value?.logo_url ?? ''));
const logoFailed = ref(false);
watch(logoSrc, () => { logoFailed.value = false; });
const showBrand = computed(() => Boolean(header.value?.enabled && logoSrc.value && !logoFailed.value));
const logoWidth = computed(() => header.value?.logo_width ?? 120);
const logoStyle = computed(() => ({
  width: `${Math.min(Math.max(40, logoWidth.value), 220)}px`,
}));
const logoAlignment = computed(() => header.value?.alignment ?? 'center');

const emailRequired = computed(() => Boolean(settings.value?.collect_email));

const showPaymentReminder = computed(() => Boolean(!isPreview.value && ['welcome', 'playing'].includes(stage.value) && paymentSettings.value?.enabled && paymentSettings.value.amount_cents));
const paymentSummaryText = computed(() => {
  if (!paymentSettings.value?.amount_cents) return '';
  const currency = paymentSettings.value.currency ?? 'USD';
  let amount: string;
  try {
    amount = new Intl.NumberFormat(currentLocale.value, { style: 'currency', currency }).format(paymentSettings.value.amount_cents / 100);
  } catch {
    amount = `${currency.toUpperCase()} ${(paymentSettings.value.amount_cents / 100).toFixed(2)}`;
  }
  return t('FormPlayer.payment_reminder', { amount });
});

const findCustomerEmail = (): string | null => {
  const definition = formDefinition.value;
  if (!definition) return null;

  const emailQuestion = definition.questions?.find((question) => question.type === 'email');
  if (emailQuestion) {
    const answer = playerState.value.answers[emailQuestion.id];
    if (typeof answer === 'string' && answer.includes('@')) {
      return answer;
    }
  }

  const maybeEmail = Object.values(playerState.value.answers).find(
    (value) => typeof value === 'string' && value.includes('@'),
  );
  return typeof maybeEmail === 'string' ? maybeEmail : null;
};

const ensureWelcomeStage = () => {
  if (welcomeScreen.value) {
    stage.value = 'welcome';
  } else {
    stage.value = 'playing';
  }
};

const resetState = () => {
  progressCache.stopWatching();
  playerStore.reset();
  paymentClient.clearPayment();
  loadError.value = null;
  stage.value = 'loading';
  formDefinition.value = null;
  showResumePrompt.value = false;
};

const resolveAuthOptions = () => {
  const token = authStore.getToken?.() ?? authStore.token ?? null;
  return token ? { auth: { token } } : undefined;
};

const applyDefinition = (definition: FormDefinition) => {
  formDefinition.value = definition;
  playerStore.setFormDefinition(
    definition,
    definition.sharing?.share_slug ?? definition.slug ?? slug.value ?? formIdParam.value ?? ''
  );
  const paymentEnabled = Boolean(definition.payment?.enabled && (definition.payment?.amount_cents ?? 0) > 0);
  playerStore.setPaymentRequired(paymentEnabled);

  // Check for cached progress
  const savePartial = definition.settings?.save_partial_responses !== false;
  if (!isPreview.value && savePartial && progressCache.hasProgress()) {
    showResumePrompt.value = true;
    stage.value = 'welcome';
    return;
  }

  ensureWelcomeStage();
  watchDraft();
};

const customFontLinkId = 'form-player-custom-font';
let customFontLinkEl: HTMLLinkElement | null = null;

const removeCustomFontLink = () => {
  if (customFontLinkEl && customFontLinkEl.parentNode) {
    customFontLinkEl.parentNode.removeChild(customFontLinkEl);
  }
  customFontLinkEl = null;
};

const attachCustomFontLink = (href: string) => {
  removeCustomFontLink();
  const link = document.createElement('link');
  link.id = customFontLinkId;
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
  customFontLinkEl = link;
};

const isValidGoogleFontUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    return host === 'fonts.googleapis.com' || host === 'fonts.gstatic.com';
  } catch {
    return false;
  }
};

const customFontUrl = computed(() => {
  const query = route.query.fontUrl ?? route.query.font_url;
  if (typeof query === 'string' && isValidGoogleFontUrl(query)) {
    return query;
  }
  return null;
});

watch(customFontUrl, (url) => {
  if (url) {
    attachCustomFontLink(url);
  } else {
    removeCustomFontLink();
  }
}, { immediate: true });

const loadForm = async () => {
  resetState();

  try {
    let definition: FormDefinition;
    if (props.previewDefinition) {
      definition = props.previewDefinition;
    } else if (slug.value) {
      definition = await fetchPublicForm(slug.value);
    } else if (formIdParam.value) {
      const authOptions = resolveAuthOptions();
      if (!authOptions) {
        toast.error(t('FormPlayer.auth_required'));
        throw { data: { message: t('FormPlayer.auth_required') } };
      }
      definition = await fetchForm(formIdParam.value, authOptions);
    } else {
      throw new Error('Missing form identifier');
    }
    applyDefinition(definition);
  } catch (error: any) {
    loadError.value = error?.data?.message ?? t('FormPlayer.load_error');
    stage.value = 'error';
  }
};

const watchDraft = () => {
  if (stage.value === 'playing' && !isPreview.value && formDefinition.value?.settings?.save_partial_responses !== false) {
    progressCache.startWatching();
  }
};

const startForm = () => {
  showResumePrompt.value = false;
  stage.value = 'playing';
  watchDraft();
};

const resumeForm = () => {
  const restored = progressCache.restoreProgress();
  showResumePrompt.value = false;
  if (restored) stage.value = 'playing';
  else ensureWelcomeStage();
  watchDraft();
};

const startFresh = () => {
  progressCache.clearProgress();
  showResumePrompt.value = false;
  ensureWelcomeStage();
  watchDraft();
};

const startPaymentFlow = async (responseId: string) => {
  if (!responseId || Number(responseId) <= 0) {
    toast.error(t('FormPlayer.payment_invalid'));
    stage.value = 'playing';
    return;
  }
  if (!formDefinition.value?.payment) return;

  try {
    if (playerState.value.paymentIntentId) {
      await paymentClient.cancelPayment();
    }
    const customerEmail = findCustomerEmail();
    await paymentClient.loadPaymentIntent({
      response_id: responseId,
      amount_cents: formDefinition.value.payment.amount_cents,
      currency: formDefinition.value.payment.currency,
      customer_email: customerEmail ?? undefined,
      metadata: {
        form_id: formDefinition.value.id,
        layout_mode: formDefinition.value.layout_mode,
        responder_email: customerEmail ?? undefined,
      },
      captcha_token: playerState.value.captchaToken ?? undefined,
    });
    stage.value = 'payment';
  } catch (error) {
    toast.error(t('FormPlayer.payment_start_error'));
    stage.value = 'playing';
  }
};

const uploadedFiles = new WeakMap<File, Map<string, string>>();
const uploadAnswerFiles = async (slug: string, questionId: string, files: File[]) => {
  const key = `${slug}/${questionId}`;
  const attachments = [];
  for (const file of files) {
    let uploads = uploadedFiles.get(file);
    if (!uploads) {
      uploads = new Map();
      uploadedFiles.set(file, uploads);
    }
    const url = uploads.get(key) ?? await uploadFormAnswer(slug, questionId, file);
    uploads.set(key, url);
    attachments.push({ name: file.name, url });
  }
  return attachments;
};

const submissionErrorMessage = (error: any): string => {
  const errors = error?.data?.errors;
  if (errors && typeof errors === 'object') {
    if ('form_pattern_invalid' in errors) return t('FormPattern.invalid');
    if ('form_pattern_too_long' in errors) return t('FormPattern.too_long');
    if ('form_pattern_mismatch' in errors) return t('FormPlayer.format_error');
  }
  return error?.data?.message ?? t('FormPlayer.submit_error');
};

const submitAnswers = async () => {
  if (!formDefinition.value || isSubmitting.value) return;
  isSubmitting.value = true;
  loadError.value = null;

  const currentSlug = submissionSlug.value;
  if (!currentSlug) {
    loadError.value = t('FormPlayer.unavailable');
    isSubmitting.value = false;
    return;
  }

  try {
    const { visible, answers } = playerStore.resolvedPath;
    const definition = formDefinition.value;
    const questions = new Map(definition.questions?.map((question) => [question.id, question]));
    const payload = {
      answers: await Promise.all(visible.filter((id) => !definition.logic_rules?.length || id in answers).map(async (id) => {
        const question = questions.get(id);
        const value = answers[id] ?? null;
        if (question?.type === 'file') {
          const files = (Array.isArray(value) ? value : [value]).filter((item): item is File => item instanceof File);
          if (files.length) {
            const attachments = await uploadAnswerFiles(currentSlug, id, files);
            return {
              question_id: id,
              value: attachments.length === 1 ? attachments[0].url : JSON.stringify(attachments.map(({ url }) => url)),
              meta: { attachments },
            };
          }
        }
        const multiple = question?.type === 'checkbox' || question?.type === 'tags';
        const choiceLabel = question && (multiple || question.type === 'select' || question.type === 'radio') && 'options' in question
          ? getChoiceLabels(value, question.options, multiple)
          : undefined;
        return {
          question_id: id,
          value,
          ...(choiceLabel !== undefined ? { meta: { choice_label: choiceLabel } } : {}),
        };
      })),
      captcha_token: playerState.value.captchaToken ?? undefined,
    };

    const responseResult = playerState.value.responseId
      ? await updateResponseDraft(currentSlug, playerState.value.responseId, payload)
      : await submitResponse(currentSlug, payload);

    const responseId = String(responseResult.response.id);
    if (!responseId || Number(responseId) <= 0) {
      loadError.value = t('FormPlayer.submit_error');
      stage.value = 'playing';
      return;
    }
    playerStore.setResponseId(responseId);

    if (responseResult.nextType === 'question' && responseResult.nextQuestionId) {
      playerStore.advanceToQuestion(responseResult.nextQuestionId);
      return;
    }

    if (responseResult.nextType === 'payment') {
      if (responseResult.paymentIntentId) {
        playerStore.setPaymentIntent(responseResult.paymentIntentId);
      }
      await startPaymentFlow(responseId);
      return;
    }

    let finalizedResponse: FormResponse | null = null;
    try {
      finalizedResponse = await finalizeResponseSubmission(currentSlug, responseId, {
        captcha_token: playerState.value.captchaToken ?? undefined,
      });
    } catch (error: any) {
      const message = submissionErrorMessage(error);
      loadError.value = message;
      stage.value = 'playing';
      return;
    }

    const finalStatus =
      finalizedResponse && typeof finalizedResponse === 'object' && 'status' in finalizedResponse
        ? (finalizedResponse as { status?: unknown }).status
        : undefined;
    let paymentIntentFromFinal: string | undefined;
    if (finalizedResponse && typeof finalizedResponse === 'object' && 'payment_intent_id' in finalizedResponse) {
      const candidate = (finalizedResponse as { payment_intent_id?: unknown }).payment_intent_id;
      if (typeof candidate === 'string') {
        paymentIntentFromFinal = candidate;
      } else if (candidate != null) {
        paymentIntentFromFinal = String(candidate);
      }
    }
    if (!responseResult.paymentIntentId && paymentIntentFromFinal) {
      playerStore.setPaymentIntent(paymentIntentFromFinal);
    }

    let requiresPayment = Boolean(
      responseResult.requiresPayment ?? finalStatus === 'pending_payment',
    );

    playerStore.setPaymentRequired(requiresPayment);

    if (requiresPayment) {
      if (responseResult.paymentIntentId) {
        playerStore.setPaymentIntent(responseResult.paymentIntentId);
      }
      await startPaymentFlow(responseId);
      return;
    }

    paymentClient.clearPayment();
    playerStore.advanceToQuestion(null);
    progressCache.clearProgress();
    progressCache.stopWatching();
    stage.value = 'completed';
  } catch (error: any) {
    const message = submissionErrorMessage(error);
    loadError.value = message;
    stage.value = 'playing';
  } finally {
    isSubmitting.value = false;
  }
};

const handleCompletionRequest = async () => {
  const result = await previewCompletion(isPreview.value, async () => { await submitAnswers(); return 'submitted' as const; });
  if (result === 'preview') stage.value = 'completed';
};

const buildSuccessRoute = () => {
  const baseQuery: Record<string, string> = { payment: 'succeeded' };
  if (playerState.value.responseId) {
    baseQuery.responseId = String(playerState.value.responseId);
  }
  if (playerState.value.paymentIntentId) {
    baseQuery.intentId = String(playerState.value.paymentIntentId);
  }
  const paymentSettings = formDefinition.value?.payment;
  if (paymentSettings?.amount_cents) {
    baseQuery.amountCents = String(paymentSettings.amount_cents);
  }
  if (paymentSettings?.currency) {
    baseQuery.currency = paymentSettings.currency;
  }

  if (route.name === 'form-player-by-id' || formIdParam.value) {
    const idTarget = formIdParam.value ?? formDefinition.value?.id;
    if (idTarget) {
      return { name: 'form-success-by-id', params: { id: idTarget }, query: baseQuery } as const;
    }
  }

  if (submissionSlug.value) {
    return { name: 'form-success', params: { slug: submissionSlug.value }, query: baseQuery } as const;
  }

  return null;
};

const paymentSuccessUrl = computed(() => {
  const target = buildSuccessRoute();
  if (!target) {
    // Fallback: use current URL with payment=succeeded query param
    const url = new URL(window.location.href);
    url.searchParams.set('payment', 'succeeded');
    return url.toString();
  }
  try {
    const resolved = router.resolve(target);
    return `${window.location.origin}${resolved.href}`;
  } catch (error) {
    console.error('Failed to resolve payment success URL', error);
    const url = new URL(window.location.href);
    url.searchParams.set('payment', 'succeeded');
    return url.toString();
  }
});

const handlePaymentSuccess = () => {
  playerStore.setPaymentState('succeeded');
  playerStore.advanceToQuestion(null);
  progressCache.clearProgress();
  progressCache.stopWatching();
  stage.value = 'completed';
  toast.success(t('FormPlayer.payment_confirmed'));
  const target = buildSuccessRoute();
  paymentClient.clearPayment();
  if (target) {
    router.replace(target);
  }
};

const handlePaymentCancel = () => {
  paymentClient.cancelPayment().finally(() => {
    stage.value = 'playing';
  });
};

const handlePaymentRetry = async () => {
  const responseId = playerState.value.responseId;
  if (!responseId || !formDefinition.value?.payment) return;
  await startPaymentFlow(responseId);
};

const reload = () => {
  loadForm();
};

watch(formDefinition, (newDefinition) => {
  if (newDefinition?.title) {
    document.title = newDefinition.title;
  }
});

onMounted(() => {
  loadForm();
});

onBeforeUnmount(() => {
  progressCache.stopWatching();
  removeCustomFontLink();
});

watch(
  () => [slug.value, formIdParam.value],
  ([newSlug, newId], [oldSlug, oldId]) => {
    if ((newSlug && newSlug !== oldSlug) || (newId && newId !== oldId)) {
      loadForm();
    }
  },
);

watch(
  () => paymentClient.paymentStatus.value,
  (status) => {
    if (status === 'succeeded' && stage.value === 'payment') {
      handlePaymentSuccess();
    }
  },
);
</script>

<style scoped>
.player-host {
  min-height: 100vh;
  padding: clamp(2rem, 4vw, 3.5rem) clamp(1rem, 4vw, 3rem);
  display: flex;
  justify-content: center;
  position: relative;
  isolation: isolate;
  overflow: hidden;
  line-height: var(--player-body-line-height, 1.5);
  background:
    linear-gradient(135deg, color-mix(in srgb, var(--player-accent, #2563eb) 7%, transparent), transparent 38%),
    linear-gradient(180deg, color-mix(in srgb, var(--player-accent-strong, #1d4ed8) 5%, transparent), transparent 62%),
    var(--player-bg);
}

.player-host::before {
  content: "";
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  color: var(--player-text-color, #0f172a);
  background-image: var(--player-pattern);
  background-size: var(--player-pattern-size);
  mask-image: linear-gradient(180deg, rgba(0,0,0,0.38), transparent 72%);
  opacity: 0.12;
}

.player-host__shell {
  width: min(1040px, 100%);
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.player-host__topline {
  display: flex;
  align-items: center;
  gap: 1rem;
  min-height: 2.75rem;
}
.player-host__brand {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
}
.player-host__language {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.6rem;
  border: 1px solid var(--player-surface-border);
  border-radius: 999px;
  background: var(--player-surface);
  color: var(--player-text-color);
  font-size: 0.8rem;
  font-weight: 600;
}
.player-host__language select { max-width: min(9.5rem, 40vw); background: transparent; cursor: pointer; }
.player-host__language:focus-within { outline: 2px solid var(--player-accent); outline-offset: 3px; }

.player-host__brand img {
  max-height: 72px;
  max-width: 100%;
  object-fit: contain;
}
.player-host__footer { width: min(100%, 46rem); margin: 0 auto; }
.player-host__footer img { display: block; width: 100%; max-height: 14rem; object-fit: contain; border-radius: 1rem; }

.player-host__brand { direction: ltr; }

.player-host__brand--left {
  justify-content: flex-start;
}

.player-host__brand--center {
  justify-content: center;
}

.player-host__brand--right {
  justify-content: flex-end;
}

.player-host__header {
  text-align: center;
  padding: 1.25rem clamp(1rem, 4vw, 2.5rem);
  background: rgba(255, 255, 255, 0.85);
  border-radius: 1.5rem;
  border: 1px solid rgba(148, 163, 184, 0.25);
  box-shadow: 0 10px 40px rgba(15, 23, 42, 0.08);
}

.player-host__header h1 {
  font-size: clamp(2rem, 5vw, 3rem);
  font-weight: 700;
  margin-bottom: 0.75rem;
}

.player-host__header p {
  max-width: 640px;
  margin: 0 auto;
  color: rgba(15, 23, 42, 0.72);
}

.player-host__callout {
  border-radius: 1.25rem;
  padding: 1rem 1.5rem;
  display: grid;
  gap: 0.25rem;
}

.player-host__callout h3 {
  font-weight: 600;
  font-size: 0.95rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.player-host__callout p {
  font-size: 0.925rem;
}

.player-host__callout--accent {
  border: 1px solid color-mix(in srgb, var(--player-accent, #2563eb) 20%, transparent);
  background: color-mix(in srgb, var(--player-accent, #2563eb) 7%, rgba(248, 250, 252, 0.9));
  color: var(--player-text-color, #0f172a);
}

.player-host__context {
  display: flex;
  width: min(100%, 46rem);
  min-width: 0;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin: 0 auto;
  padding-inline: 0.15rem;
  color: var(--player-text-color);
}

.player-host__context h1 {
  color: inherit;
  font-family: var(--player-heading-font, inherit);
  font-size: clamp(1.15rem, 2vw, 1.4rem);
  font-weight: var(--player-heading-weight, 720);
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.player-host__context p {
  margin-top: 0.4rem;
  font-size: 0.95rem;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.player-host__preview {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  width: fit-content;
  margin-inline-start: auto;
  padding: 0.25rem 0.6rem;
  border: 1px solid var(--player-surface-border);
  border-radius: 0.45rem;
  background: var(--player-surface);
  color: var(--player-text-color);
  font-size: 0.8rem;
  font-weight: 650;
}

.player-host__body {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding: 0;
}

.player-host__body--classic {
  width: min(100%, 52rem);
  margin: 0 auto;
  border: 1px solid var(--player-surface-border);
  border-radius: 1.25rem;
  padding: clamp(1.5rem, 4vw, 3rem);
  background: var(--player-surface);
  box-shadow: var(--player-elevation);
  backdrop-filter: blur(18px);
}

.player-host__body--focus {
  background: transparent;
  border-radius: 0;
  border: 0;
  box-shadow: none;
}

.player-host__state {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 240px;
  border-radius: 1rem;
  padding: 2rem;
}

.player-host__spinner {
  width: 1.25rem;
  height: 1.25rem;
  border: 2px solid color-mix(in srgb, var(--player-accent) 22%, transparent);
  border-top-color: var(--player-accent);
  border-radius: 50%;
  animation: player-spin 800ms linear infinite;
}
.player-host__state { gap: 0.75rem; }
@keyframes player-spin { to { transform: rotate(360deg); } }

.player-host__state--error {
  flex-direction: column;
  border: 1px solid var(--player-surface-border);
  background: var(--player-surface);
  gap: 1.5rem;
  text-align: center;
}

.player-host__button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.8rem 1.75rem;
  border-radius: 9999px;
  font-weight: 600;
  transition: background 0.2s ease, transform 0.2s ease;
}

.player-host__button:hover {
  background: rgba(248, 250, 252, 0.85);
  transform: translateY(-1px);
}

.player-host__button--primary {
  border: 1px solid transparent;
  background: var(--player-accent, #2563eb);
  color: #fff;
  box-shadow: 0 10px 25px -8px color-mix(in srgb, var(--player-accent, #2563eb) 35%, transparent);
}

.player-host__button--primary:hover {
  background: var(--player-accent-strong, #1d4ed8);
  transform: translateY(-2px);
}

.player-host__button--primary:focus {
  outline: none;
  box-shadow: 0 0 0 2px var(--player-bg, #fff), 0 0 0 4px var(--player-accent, #2563eb);
}

.player-host__button--secondary {
  border: 1px solid rgba(148, 163, 184, 0.4);
  background: rgba(255, 255, 255, 0.9);
  color: var(--player-text-color, #334155);
}

.player-host__button--secondary:hover {
  background: rgba(248, 250, 252, 0.95);
  transform: translateY(-1px);
}

.player-host__button--secondary:focus {
  outline: none;
  box-shadow: 0 0 0 2px var(--player-bg, #fff), 0 0 0 4px var(--player-accent, #2563eb);
}

.player-host__welcome {
  display: grid;
  place-items: center;
  min-height: clamp(22rem, 64svh, 44rem);
}

.welcome-card {
  width: min(480px, 100%);
  text-align: center;
  padding: 2.5rem 2rem;
  border: 1px solid var(--player-surface-border);
  border-radius: 12px;
  display: grid;
  gap: 2rem;
  background: var(--player-surface);
  color: var(--player-text-color);
  box-shadow: var(--player-elevation);
  backdrop-filter: blur(18px);
}

.welcome-card h2 {
  font-size: clamp(1.8rem, 3.5vw, 2.4rem);
  margin-bottom: 0.75rem;
}

.welcome-card p {
  margin-bottom: 1.5rem;
}

.welcome-card--intro {
  position: relative;
  overflow: hidden;
  width: min(42rem, 100%);
  gap: 1rem;
  padding: clamp(2rem, 6.5vw, 4.5rem);
  border-top: 4px solid var(--player-accent);
  border-radius: 1.25rem;
  text-align: start;
}

.welcome-card--intro::after {
  content: '';
  position: absolute;
  width: 13rem;
  height: 13rem;
  right: -7rem;
  top: -7rem;
  border: 1px solid color-mix(in srgb, var(--player-accent) 20%, transparent);
  border-radius: 50%;
  box-shadow: 0 0 0 1.6rem color-mix(in srgb, var(--player-accent) 4%, transparent), 0 0 0 3.2rem color-mix(in srgb, var(--player-accent) 3%, transparent);
  pointer-events: none;
}
.welcome-card__image { width: 100%; max-height: 12rem; object-fit: cover; border-radius: 0.85rem; }
.welcome-card--intro .player-host__preview { margin-inline-start: 0; }
.welcome-card--intro .welcome-card__form { margin: 0; font-size: 0.875rem; font-weight: 650; }
.welcome-card--intro h1 {
  max-width: 18ch;
  font-family: var(--player-heading-font, inherit);
  font-size: clamp(2rem, 6vw, 3.25rem);
  font-weight: var(--player-heading-weight, 720);
  letter-spacing: -0.035em;
  line-height: 1.1;
  overflow-wrap: anywhere;
}
.welcome-card--intro .welcome-card__description { max-width: 42ch; margin: 0; line-height: var(--player-body-line-height, 1.6); }
.welcome-card__actions { display: flex; flex-wrap: wrap; gap: 0.6rem; }
.welcome-card--intro .player-host__button {
  justify-self: start;
  margin-top: 0.5rem;
  border: 1px solid var(--player-action-border);
  border-radius: var(--player-control-radius);
  background: var(--player-action-bg);
  color: var(--player-action-text);
  box-shadow: none;
}
.welcome-card--intro .player-host__button--primary:hover { background: var(--player-action-hover); }
.welcome-card--intro .player-host__button--secondary { background: var(--player-surface); color: var(--player-text-color); }

.player-host__body--standalone {
  padding: 0;
  border: 0;
  background: none;
  box-shadow: none;
  backdrop-filter: none;
}

.player-host__completion {
  display: grid;
  place-items: center;
  min-height: clamp(23rem, 72svh, 49rem);
}

.completion-card {
  position: relative;
  width: min(42rem, 100%);
  overflow: hidden;
  padding: clamp(2rem, 6.5vw, 4.5rem);
  border: 1px solid var(--player-surface-border);
  border-radius: 1.25rem;
  background: var(--player-surface);
  color: var(--player-text-color);
  box-shadow: 0 18px 60px rgba(15, 23, 42, 0.08);
}

.completion-card::before {
  position: absolute;
  inset: 0 0 auto;
  height: 3px;
  background: var(--player-accent);
  content: '';
}

.completion-card__mark {
  display: grid;
  width: 2.75rem;
  height: 2.75rem;
  margin-bottom: 1.75rem;
  place-items: center;
  border-radius: 50%;
  background: color-mix(in srgb, var(--player-accent) 13%, var(--player-surface));
  color: var(--player-text-color);
}

.completion-card__mode {
  margin-bottom: 0.65rem;
  font-size: 0.875rem;
  font-weight: 650;
}

.completion-card h2 {
  max-width: 19ch;
  color: inherit;
  font-family: var(--player-heading-font, inherit);
  font-size: clamp(2rem, 6vw, 3.25rem);
  font-weight: var(--player-heading-weight, 720);
  letter-spacing: -0.035em;
  line-height: 1.1;
  overflow-wrap: anywhere;
}

.completion-card h2:focus-visible {
  outline: 2px solid var(--player-accent);
  outline-offset: 5px;
}

.completion-card__message {
  max-width: 42ch;
  margin-top: 1rem;
  color: inherit;
  font-size: 1.0625rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.completion-card__action {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  gap: 0.65rem;
  margin-top: 1.5rem;
  padding: 0.55rem 0.85rem;
  border: 1px solid var(--player-surface-border);
  border-radius: 0.55rem;
  font-weight: 650;
  text-align: start;
}

.completion-card__action:hover {
  background: color-mix(in srgb, var(--player-accent) 8%, var(--player-surface));
}

.completion-card__action:focus-visible {
  outline: 2px solid var(--player-accent);
  outline-offset: 3px;
}

@media (prefers-reduced-motion: reduce) {
  .player-host__spinner { animation: none; }
  .player-host__button { transition: none; }
  .player-host__button:hover { transform: none; }
}

@media (max-width: 720px) {
  .player-host {
    padding: 1rem;
  }

}
</style>

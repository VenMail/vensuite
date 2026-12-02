<template>
  <Transition name="design-panel-slide">
    <div
      v-if="open"
      class="fixed inset-y-0 right-0 z-50 flex"
      @click.self="emit('close')"
    >
      <div
        class="relative ml-auto flex h-full w-[380px] max-w-[90vw] flex-col border-l bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-950"
      >
        <!-- Header -->
        <div class="flex items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-gray-800">
          <h2 class="text-base font-semibold text-gray-900 dark:text-gray-100">{{ t('FormDesign.design') }}</h2>
          <button
            class="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
            :aria-label="t('FormDesign.close')"
            @click="emit('close')"
          >
            <X class="h-4 w-4" />
          </button>
        </div>

        <!-- Tabs -->
        <div class="flex border-b border-gray-200 dark:border-gray-800">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            class="flex-1 px-3 py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors"
            :class="activeTab === tab.id
              ? 'border-b-2 border-primary-600 text-primary-600 dark:border-primary-400 dark:text-primary-400'
              : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'"
            :aria-pressed="activeTab === tab.id"
            @click="activeTab = tab.id"
          >
            {{ t(`FormDesign.${tab.id === 'typography' ? 'fonts' : tab.id}`) }}
          </button>
        </div>

        <!-- Scrollable content -->
        <div class="flex-1 overflow-y-auto px-5 py-5">
          <!-- THEME TAB -->
          <div v-if="activeTab === 'theme'" class="space-y-6">
            <FieldGroup :label="t('FormDesign.presets')">
              <div class="grid grid-cols-2 gap-2">
                <button v-for="preset in themePresets" :key="preset.id" type="button"
                  class="theme-preset rounded-xl border border-gray-200 p-2.5 text-left transition hover:border-primary-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600 dark:border-gray-700"
                  :aria-pressed="settingsStore.state.theme.primary_color === preset.theme.primary_color && settingsStore.state.theme.background_color === preset.theme.background_color && settingsStore.state.theme.background_pattern === preset.theme.background_pattern"
                  @click="updateTheme(preset.theme)">
                  <span class="theme-preset__swatch" :style="{ backgroundColor: preset.theme.background_color, color: preset.theme.primary_color }" aria-hidden="true"><span /></span>
                  <span class="mt-2 block text-xs font-semibold text-gray-800 dark:text-gray-100">{{ t(`FormDesign.${preset.id}`) }}</span>
                </button>
              </div>
            </FieldGroup>

            <!-- Primary Color -->
            <FieldGroup :label="t('FormDesign.primary_color')">
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="preset in colorPresets"
                  :key="preset.value"
                  class="h-8 w-8 rounded-full border-2 transition-transform hover:scale-110"
                  :class="settingsStore.state.theme.primary_color === preset.value ? 'border-gray-900 dark:border-white scale-110 ring-2 ring-offset-2 ring-primary-500' : 'border-transparent'"
                  :style="{ background: preset.value }"
                  :title="t(`FormDesign.${preset.label.toLowerCase()}`)" :aria-label="t(`FormDesign.${preset.label.toLowerCase()}`)" :aria-pressed="settingsStore.state.theme.primary_color === preset.value"
                  @click="updateTheme({ primary_color: preset.value })"
                />
                <label
                  class="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-dashed border-gray-300 text-gray-400 transition hover:border-gray-400 dark:border-gray-600 dark:hover:border-gray-500"
                  :title="t('FormDesign.custom_color')"
                >
                  <Plus class="h-3.5 w-3.5" />
                  <input
                    type="color"
                    class="absolute inset-0 cursor-pointer opacity-0"
                    :aria-label="t('FormDesign.custom_color')"
                    :value="settingsStore.state.theme.primary_color"
                    @input="updateTheme({ primary_color: ($event.target as HTMLInputElement).value })"
                  />
                </label>
              </div>
            </FieldGroup>

            <!-- Background Color -->
            <FieldGroup :label="t('FormDesign.background')">
              <div class="flex items-center gap-3">
                <label class="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-gray-300 dark:border-gray-600">
                  <div class="h-6 w-6 rounded" :style="{ background: settingsStore.state.theme.background_color || '#FFFFFF' }" />
                  <input
                    type="color"
                    class="absolute inset-0 cursor-pointer opacity-0"
                    :aria-label="t('FormDesign.background')"
                    :value="settingsStore.state.theme.background_color || '#FFFFFF'"
                    @input="updateTheme({ background_color: ($event.target as HTMLInputElement).value })"
                  />
                </label>
                <input
                  type="text"
                  class="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-mono text-gray-700 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-300"
                  :aria-label="t('FormDesign.background')"
                  :value="settingsStore.state.theme.background_color || '#FFFFFF'"
                  @change="updateTheme({ background_color: ($event.target as HTMLInputElement).value })"
                />
              </div>
            </FieldGroup>

            <FieldGroup :label="t('FormDesign.background_pattern')">
              <div class="grid grid-cols-3 gap-2">
                <button
                  v-for="pattern in formPatterns"
                  :key="pattern.value"
                  type="button"
                  class="overflow-hidden rounded-lg border text-left text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600"
                  :class="(settingsStore.state.theme.background_pattern || 'grid') === pattern.value ? 'border-primary-600 ring-1 ring-primary-600' : 'border-gray-200 dark:border-gray-700'"
                  :aria-pressed="(settingsStore.state.theme.background_pattern || 'grid') === pattern.value"
                  @click="updateTheme({ background_pattern: pattern.value })"
                >
                  <span class="block h-12 bg-slate-50 text-slate-300" :style="{ backgroundImage: pattern.image, backgroundSize: pattern.size }" aria-hidden="true" />
                  <span class="block px-2 py-2 text-gray-700 dark:text-gray-200">{{ t(`FormDesign.pattern_${pattern.value}`) }}</span>
                </button>
              </div>
            </FieldGroup>

            <!-- Button Style -->
            <FieldGroup :label="t('FormDesign.button_style')">
              <div class="grid grid-cols-3 gap-2">
                <button
                  v-for="style in buttonStyles"
                  :key="style.value"
                  class="rounded-lg border px-3 py-2 text-xs font-medium transition-colors"
                  :class="(settingsStore.state.theme.button_style || 'solid') === style.value
                    ? 'border-primary-500 bg-primary-50 text-primary-700 dark:border-primary-400 dark:bg-primary-900/30 dark:text-primary-300'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:text-gray-400 dark:hover:border-gray-600'"
                  :aria-pressed="(settingsStore.state.theme.button_style || 'solid') === style.value"
                  @click="updateTheme({ button_style: style.value })"
                >
                  {{ t(`FormDesign.${style.value}`) }}
                </button>
              </div>
            </FieldGroup>

            <!-- Border Radius -->
            <FieldGroup :label="t('FormDesign.corner_radius')">
              <div class="grid grid-cols-3 gap-2">
                <button
                  v-for="radius in borderRadii"
                  :key="radius.value"
                  class="flex flex-col items-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors"
                  :class="(settingsStore.state.theme.border_radius || '0.75rem') === radius.value
                    ? 'border-primary-500 bg-primary-50 text-primary-700 dark:border-primary-400 dark:bg-primary-900/30 dark:text-primary-300'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:text-gray-400 dark:hover:border-gray-600'"
                  :aria-pressed="(settingsStore.state.theme.border_radius || '0.75rem') === radius.value"
                  @click="updateTheme({ border_radius: radius.value })"
                >
                  <div class="h-5 w-8 border-2 border-current" :style="{ borderRadius: radius.value }" />
                  {{ t(`FormDesign.${radius.label.toLowerCase()}`) }}
                </button>
              </div>
            </FieldGroup>
          </div>

          <!-- TYPOGRAPHY TAB -->
          <div v-if="activeTab === 'typography'" class="space-y-6">
            <!-- Heading Font -->
            <FieldGroup :label="t('FormDesign.heading_font')">
              <select
                class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
                :aria-label="t('FormDesign.heading_font')" :value="settingsStore.state.typography.heading_font_family"
                @change="updateTypography({ heading_font_family: ($event.target as HTMLSelectElement).value })"
              >
                <option v-for="font in fontOptions" :key="font.value" :value="font.value" :style="{ fontFamily: font.value }">
                  {{ font.value === 'system-ui' ? t('FormDesign.system_default') : font.label }}
                </option>
              </select>
              <p class="mt-1.5 text-lg font-semibold text-gray-800 dark:text-gray-200" :style="{ fontFamily: settingsStore.state.typography.heading_font_family }">
                {{ t('FormDesign.font_sample') }}
              </p>
            </FieldGroup>

            <!-- Body Font -->
            <FieldGroup :label="t('FormDesign.body_font')">
              <select
                class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
                :aria-label="t('FormDesign.body_font')" :value="settingsStore.state.typography.body_font_family"
                @change="updateTypography({ body_font_family: ($event.target as HTMLSelectElement).value })"
              >
                <option v-for="font in fontOptions" :key="font.value" :value="font.value" :style="{ fontFamily: font.value }">
                  {{ font.value === 'system-ui' ? t('FormDesign.system_default') : font.label }}
                </option>
              </select>
              <p class="mt-1.5 text-sm text-gray-600 dark:text-gray-400" :style="{ fontFamily: settingsStore.state.typography.body_font_family }">
                {{ t('FormDesign.font_sample') }}
              </p>
            </FieldGroup>

            <!-- Font Weight -->
            <FieldGroup :label="t('FormDesign.heading_weight')">
              <div class="grid grid-cols-3 gap-2">
                <button
                  v-for="weight in fontWeights"
                  :key="weight.value"
                  class="rounded-lg border px-3 py-2 text-xs font-medium transition-colors"
                  :class="(settingsStore.state.typography.heading_font_weight || '600') === weight.value
                    ? 'border-primary-500 bg-primary-50 text-primary-700 dark:border-primary-400 dark:bg-primary-900/30 dark:text-primary-300'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:text-gray-400 dark:hover:border-gray-600'"
                  @click="updateTypography({ heading_font_weight: weight.value })"
                >
                  {{ t(`FormDesign.${weight.value === '400' ? 'regular' : weight.value === '600' ? 'semibold' : 'bold'}`) }}
                </button>
              </div>
            </FieldGroup>

            <!-- Line Height -->
            <FieldGroup :label="t('FormDesign.line_height')">
              <div class="flex items-center gap-3">
                <input
                  type="range"
                  min="1.2"
                  max="2.0"
                  step="0.1"
                  class="flex-1 accent-primary-600"
                  :aria-label="t('FormDesign.line_height')" :value="settingsStore.state.typography.line_height ?? 1.6"
                  @input="updateTypography({ line_height: parseFloat(($event.target as HTMLInputElement).value) })"
                />
                <span class="w-10 text-right text-xs font-mono text-gray-500 dark:text-gray-400">
                  {{ (settingsStore.state.typography.line_height ?? 1.6).toFixed(1) }}
                </span>
              </div>
            </FieldGroup>
          </div>

          <!-- LAYOUT TAB -->
          <div v-if="activeTab === 'layout'" class="space-y-6">
            <!-- Layout Mode -->
            <FieldGroup :label="t('FormDesign.player_mode')">
              <div class="grid grid-cols-3 gap-2">
                <button
                  v-for="mode in layoutModes"
                  :key="mode.value"
                  class="flex flex-col items-center gap-1.5 rounded-lg border px-3 py-3 text-xs font-medium transition-colors"
                  :class="settingsStore.state.layoutMode === mode.value
                    ? 'border-primary-500 bg-primary-50 text-primary-700 dark:border-primary-400 dark:bg-primary-900/30 dark:text-primary-300'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:text-gray-400 dark:hover:border-gray-600'"
                  :aria-pressed="settingsStore.state.layoutMode === mode.value"
                  @click="settingsStore.setLayoutMode(mode.value); triggerSave()"
                >
                  <component :is="mode.icon" class="h-5 w-5" />
                  {{ t(`FormDesign.${mode.value}`) }}
                </button>
              </div>
            </FieldGroup>

            <!-- Label Placement -->
            <FieldGroup :label="t('FormDesign.label_placement')">
              <div class="grid grid-cols-2 gap-2">
                <button
                  v-for="placement in labelPlacements"
                  :key="placement.value"
                  class="rounded-lg border px-3 py-2 text-xs font-medium transition-colors"
                  :class="(settingsStore.state.settings.label_placement || 'stacked') === placement.value
                    ? 'border-primary-500 bg-primary-50 text-primary-700 dark:border-primary-400 dark:bg-primary-900/30 dark:text-primary-300'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:text-gray-400 dark:hover:border-gray-600'"
                  :aria-pressed="(settingsStore.state.settings.label_placement || 'stacked') === placement.value"
                  @click="settingsStore.updateSettings({ label_placement: placement.value }); triggerSave()"
                >
                  {{ t(`FormDesign.${placement.value}`) }}
                </button>
              </div>
            </FieldGroup>

            <!-- Density -->
            <FieldGroup :label="t('FormDesign.density')">
              <div class="grid grid-cols-2 gap-2">
                <button
                  v-for="d in densities"
                  :key="d.value"
                  class="rounded-lg border px-3 py-2 text-xs font-medium transition-colors"
                  :class="(settingsStore.state.settings.form_density || 'comfortable') === d.value
                    ? 'border-primary-500 bg-primary-50 text-primary-700 dark:border-primary-400 dark:bg-primary-900/30 dark:text-primary-300'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:text-gray-400 dark:hover:border-gray-600'"
                  :aria-pressed="(settingsStore.state.settings.form_density || 'comfortable') === d.value"
                  @click="settingsStore.updateSettings({ form_density: d.value }); triggerSave()"
                >
                  {{ t(`FormDesign.${d.value}`) }}
                </button>
              </div>
            </FieldGroup>

            <!-- Progress Bar -->
            <FieldGroup :label="t('FormDesign.progress_bar')">
              <label class="flex cursor-pointer items-center justify-between">
                <span class="text-sm text-gray-700 dark:text-gray-300">{{ t('FormDesign.show_progress') }}</span>
                <button
                  type="button"
                  role="switch"
                  :aria-checked="settingsStore.state.navigation.show_progress ?? true" :aria-label="t('FormDesign.show_progress')"
                  class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
                  :class="(settingsStore.state.navigation.show_progress ?? true) ? 'bg-primary-600' : 'bg-gray-200 dark:bg-gray-700'"
                  @click="toggleProgressBar"
                >
                  <span
                    class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform"
                    :class="(settingsStore.state.navigation.show_progress ?? true) ? 'translate-x-5' : 'translate-x-0'"
                  />
                </button>
              </label>
            </FieldGroup>

            <!-- Question Numbers -->
            <FieldGroup :label="t('FormDesign.question_numbers')">
              <label class="flex cursor-pointer items-center justify-between">
                <span class="text-sm text-gray-700 dark:text-gray-300">{{ t('FormDesign.show_numbers') }}</span>
                <button
                  type="button"
                  role="switch"
                  :aria-checked="settingsStore.state.settings.show_question_number ?? false" :aria-label="t('FormDesign.show_numbers')"
                  class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
                  :class="(settingsStore.state.settings.show_question_number ?? false) ? 'bg-primary-600' : 'bg-gray-200 dark:bg-gray-700'"
                  @click="settingsStore.updateSettings({ show_question_number: !(settingsStore.state.settings.show_question_number ?? false) }); triggerSave()"
                >
                  <span
                    class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform"
                    :class="(settingsStore.state.settings.show_question_number ?? false) ? 'translate-x-5' : 'translate-x-0'"
                  />
                </button>
              </label>
            </FieldGroup>
          </div>

          <!-- SCREENS TAB -->
          <div v-if="activeTab === 'screens'" class="space-y-6">
            <!-- Welcome Screen -->
            <div class="space-y-4">
              <div class="flex items-center justify-between">
                <h3 class="text-sm font-semibold text-gray-900 dark:text-gray-100">{{ t('FormDesign.welcome_screen') }}</h3>
                <button
                  type="button"
                  role="switch"
                  :aria-checked="settingsStore.state.welcomeScreen.enabled" :aria-label="t('FormDesign.welcome_screen')"
                  class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
                  :class="settingsStore.state.welcomeScreen.enabled ? 'bg-primary-600' : 'bg-gray-200 dark:bg-gray-700'"
                  @click="settingsStore.updateWelcomeScreen({ enabled: !settingsStore.state.welcomeScreen.enabled }); triggerSave()"
                >
                  <span
                    class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform"
                    :class="settingsStore.state.welcomeScreen.enabled ? 'translate-x-5' : 'translate-x-0'"
                  />
                </button>
              </div>

              <template v-if="settingsStore.state.welcomeScreen.enabled">
                <div class="space-y-3">
                  <div>
                    <label class="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400" for="welcome-title">{{ t('FormDesign.title') }}</label>
                    <input id="welcome-title"
                      type="text"
                      class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
                      :value="settingsStore.state.welcomeScreen.title || ''"
                      :placeholder="t('FormDesign.welcome_example')"
                      @input="settingsStore.updateWelcomeScreen({ title: ($event.target as HTMLInputElement).value }); debouncedSave()"
                    />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400" for="welcome-subtitle">{{ t('FormDesign.subtitle') }}</label>
                    <input id="welcome-subtitle"
                      type="text"
                      class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
                      :value="settingsStore.state.welcomeScreen.subtitle || ''"
                      :placeholder="t('FormDesign.subtitle_example')"
                      @input="settingsStore.updateWelcomeScreen({ subtitle: ($event.target as HTMLInputElement).value }); debouncedSave()"
                    />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400" for="welcome-button-text">{{ t('FormDesign.button_text') }}</label>
                    <input id="welcome-button-text"
                      type="text"
                      class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
                      :value="settingsStore.state.welcomeScreen.button_text || ''"
                      :placeholder="t('FormDesign.start_example')"
                      @input="settingsStore.updateWelcomeScreen({ button_text: ($event.target as HTMLInputElement).value }); debouncedSave()"
                    />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400" for="welcome-image-url">{{ t('FormDesign.welcome_image') }}</label>
                    <input id="welcome-image-url" type="url" class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
                      :value="settingsStore.state.welcomeScreen.background_url || ''" :placeholder="t('FormDesign.url_hint')"
                      @input="settingsStore.updateWelcomeScreen({ background_url: ($event.target as HTMLInputElement).value }); debouncedSave()" />
                  </div>
                </div>
              </template>
            </div>

            <div class="border-t border-gray-200 dark:border-gray-800" />

            <!-- Completion Screen -->
            <div class="space-y-4">
              <div class="flex items-center justify-between">
                <h3 class="text-sm font-semibold text-gray-900 dark:text-gray-100">{{ t('FormDesign.completion_screen') }}</h3>
                <button
                  type="button"
                  role="switch"
                  :aria-checked="settingsStore.state.completionScreen.enabled" :aria-label="t('FormDesign.completion_screen')"
                  class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
                  :class="settingsStore.state.completionScreen.enabled ? 'bg-primary-600' : 'bg-gray-200 dark:bg-gray-700'"
                  @click="settingsStore.updateCompletionScreen({ enabled: !settingsStore.state.completionScreen.enabled }); triggerSave()"
                >
                  <span
                    class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform"
                    :class="settingsStore.state.completionScreen.enabled ? 'translate-x-5' : 'translate-x-0'"
                  />
                </button>
              </div>

              <template v-if="settingsStore.state.completionScreen.enabled">
                <div class="space-y-3">
                  <div>
                    <label class="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400" for="completion-title-input">{{ t('FormDesign.title') }}</label>
                    <input id="completion-title-input"
                      type="text"
                      class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
                      :value="settingsStore.state.completionScreen.title || ''"
                      :placeholder="t('FormPlayer.thank_you')"
                      @input="settingsStore.updateCompletionScreen({ title: ($event.target as HTMLInputElement).value }); debouncedSave()"
                    />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400" for="completion-message-input">{{ t('FormDesign.message') }}</label>
                    <textarea id="completion-message-input"
                      rows="2"
                      class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200 resize-none"
                      :value="settingsStore.state.completionScreen.message || ''"
                      :placeholder="t('FormDesign.message_example')"
                      @input="settingsStore.updateCompletionScreen({ message: ($event.target as HTMLTextAreaElement).value }); debouncedSave()"
                    />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400" for="completion-button-text">{{ t('FormDesign.button_text') }}</label>
                    <input id="completion-button-text"
                      type="text"
                      class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
                      :value="settingsStore.state.completionScreen.button_text || ''"
                      :placeholder="t('FormDesign.continue_example')"
                      @input="settingsStore.updateCompletionScreen({ button_text: ($event.target as HTMLInputElement).value }); debouncedSave()"
                    />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400" for="completion-url">{{ t('FormDesign.completion_url') }}</label>
                    <input id="completion-url" type="url" class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
                      :value="settingsStore.state.completionScreen.button_url || ''" :placeholder="t('FormDesign.url_hint')"
                      @input="settingsStore.updateCompletionScreen({ button_url: ($event.target as HTMLInputElement).value }); debouncedSave()" />
                  </div>
                </div>
              </template>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { defineComponent, h, ref } from 'vue';
import { t } from '@/i18n';
import { formPatterns } from '@/utils/formPatterns';
import { X, Plus, Maximize2, Columns, Wand2 } from 'lucide-vue-next';
import { useFormSettingsStore } from '@/store/formSettings';
import type { FormTheme, FormTypography, FormLabelPlacement, FormDensity, FormLayoutMode } from '@/types';

defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'save'): void;
}>();

const settingsStore = useFormSettingsStore();

const activeTab = ref<'theme' | 'typography' | 'layout' | 'screens'>('theme');

const tabs = [
  { id: 'theme' as const, label: 'Theme' },
  { id: 'typography' as const, label: 'Fonts' },
  { id: 'layout' as const, label: 'Layout' },
  { id: 'screens' as const, label: 'Screens' },
];

const themePresets: { id: string; theme: Partial<FormTheme> }[] = [
  { id: 'signature', theme: { primary_color: '#FF5C39', secondary_color: '#BF452B', background_color: '#FFF1EB', text_color: '#212322', surface_color: '#FFFFFF', background_pattern: 'dots' } },
  { id: 'coastal', theme: { primary_color: '#307FE2', secondary_color: '#245FAA', background_color: '#F3F9FF', text_color: '#212322', surface_color: '#FFFFFF', background_pattern: 'lines' } },
  { id: 'botanical', theme: { primary_color: '#1C9C5D', secondary_color: '#13683E', background_color: '#F3FFF9', text_color: '#212322', surface_color: '#FFFFFF', background_pattern: 'orbits' } },
  { id: 'ink', theme: { primary_color: '#212322', secondary_color: '#595A59', background_color: '#F7F9FB', text_color: '#212322', surface_color: '#FFFFFF', background_pattern: 'grid' } },
];

const colorPresets = [
  { value: '#2563EB', label: 'Blue' },
  { value: '#7C3AED', label: 'Purple' },
  { value: '#059669', label: 'Green' },
  { value: '#DC2626', label: 'Red' },
  { value: '#FF5C39', label: 'Orange' },
  { value: '#DB2777', label: 'Pink' },
  { value: '#0D9488', label: 'Teal' },
  { value: '#0F172A', label: 'Slate' },
];

const buttonStyles: { value: FormTheme['button_style']; label: string }[] = [
  { value: 'solid', label: 'Solid' },
  { value: 'outline', label: 'Outline' },
  { value: 'ghost', label: 'Ghost' },
];

const borderRadii = [
  { value: '0', label: 'Sharp' },
  { value: '0.75rem', label: 'Rounded' },
  { value: '9999px', label: 'Pill' },
];

const fontOptions = [
  { value: 'Inter', label: 'Inter' },
  { value: 'Poppins', label: 'Poppins' },
  { value: 'Roboto', label: 'Roboto' },
  { value: 'DM Sans', label: 'DM Sans' },
  { value: 'Space Grotesk', label: 'Space Grotesk' },
  { value: 'Playfair Display', label: 'Playfair Display' },
  { value: 'system-ui', label: 'System Default' },
];

const fontWeights = [
  { value: '400', label: 'Regular' },
  { value: '600', label: 'Semi-bold' },
  { value: '700', label: 'Bold' },
];

const layoutModes: { value: FormLayoutMode; label: string; icon: typeof Maximize2 }[] = [
  { value: 'focus', label: 'Focus', icon: Maximize2 },
  { value: 'classic', label: 'Classic', icon: Columns },
  { value: 'auto', label: 'Auto', icon: Wand2 },
];

const labelPlacements: { value: FormLabelPlacement; label: string }[] = [
  { value: 'stacked', label: 'Stacked' },
  { value: 'inline', label: 'Inline' },
];

const densities: { value: FormDensity; label: string }[] = [
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'compact', label: 'Compact' },
];

const triggerSave = () => {
  emit('save');
};

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
const debouncedSave = () => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => triggerSave(), 500);
};

const updateTheme = (partial: Partial<FormTheme>) => {
  settingsStore.updateTheme(partial);
  triggerSave();
};

const updateTypography = (partial: Partial<FormTypography>) => {
  settingsStore.updateTypography(partial);
  triggerSave();
};

const toggleProgressBar = () => {
  const current = settingsStore.state.navigation.show_progress ?? true;
  settingsStore.updateSettings({
    progress_bar: {
      ...(settingsStore.state.settings.progress_bar ?? { type: 'percentage' as const }),
      show: !current,
    },
  });
  settingsStore.updateNavigation({ show_progress: !current });
  triggerSave();
};

// Simple field group component
const FieldGroup = defineComponent({
  props: { label: String },
  setup(props, { slots }) {
    return () => h('div', { class: 'space-y-2' }, [
      h('p', { class: 'block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400' }, props.label),
      slots.default?.(),
    ]);
  },
});
</script>

<style scoped>
.theme-preset[aria-pressed="true"] { border-color: #ff5c39; box-shadow: 0 0 0 1px #ff5c39; }
.theme-preset__swatch { display: flex; align-items: center; height: 3.25rem; padding: 0.65rem; border-radius: 0.55rem; }
.theme-preset__swatch span { width: 2.4rem; height: 0.55rem; border-radius: 1rem; background: currentColor; box-shadow: 0 0.9rem 0 -0.15rem currentColor; }

.design-panel-slide-enter-active,
.design-panel-slide-leave-active {
  transition: all 0.25s ease;
}

.design-panel-slide-enter-active > div,
.design-panel-slide-leave-active > div {
  transition: transform 0.25s ease;
}

.design-panel-slide-enter-from,
.design-panel-slide-leave-to {
  opacity: 0;
}

.design-panel-slide-enter-from > div,
.design-panel-slide-leave-to > div {
  transform: translateX(100%);
}
</style>

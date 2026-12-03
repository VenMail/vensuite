<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { t } from '@/i18n'
import { Button } from '@/components/ui/button'
import LanguageSwitcher from '@/components/LanguageSwitcher.vue'
import {
  ArrowRight,
  Check,
  FileSignature,
  FolderKanban,
  Github,
  Globe2,
  LockKeyhole,
  Presentation,
  Pause,
  Play,
  Table2,
} from 'lucide-vue-next'

const demoOrder = ['forms', 'slides', 'signing', 'sheets'] as const
const activeDemo = ref<(typeof demoOrder)[number]>('forms')
const playing = ref(true)
const reducedMotion = ref(false)
const hovering = ref(false)
const focused = ref(false)
let demoTimer: ReturnType<typeof setInterval> | undefined
let motionQuery: MediaQueryList | undefined
const syncMotionPreference = () => { reducedMotion.value = motionQuery?.matches ?? false }
const selectDemo = (demo: (typeof demoOrder)[number]) => {
  activeDemo.value = demo
  playing.value = false
}
const handleDemoFocusOut = (event: FocusEvent) => {
  focused.value = (event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)
}

onMounted(() => {
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  syncMotionPreference()
  motionQuery.addEventListener('change', syncMotionPreference)
  demoOrder.forEach(demo => { const image = new Image(); image.src = deviceScreens.value[demo].image })
  demoTimer = setInterval(() => {
    if (!playing.value || reducedMotion.value || hovering.value || focused.value || document.hidden) return
    activeDemo.value = demoOrder[(demoOrder.indexOf(activeDemo.value) + 1) % demoOrder.length]
  }, 7000)
})
onUnmounted(() => {
  if (demoTimer) clearInterval(demoTimer)
  motionQuery?.removeEventListener('change', syncMotionPreference)
})

const deviceScreens = computed(() => ({
  forms: { label: t('LandingDemo.forms'), title: t('LandingDemo.forms_head'), description: t('LandingDemo.forms_sub'), image: '/landing/forms-workspace.jpg' },
  slides: { label: t('LandingDemo.slides'), title: t('LandingDevices.slides_title'), description: t('LandingDemo.slides_desc'), image: '/landing/slides-workspace.jpg' },
  signing: { label: t('LandingDevices.signing'), title: t('LandingDevices.signing_title'), description: t('LandingDevices.signing_description'), image: '/landing/signing-workspace.jpg' },
  sheets: { label: t('LandingDemo.sheets'), title: t('LandingDemo.sheets_head'), description: t('LandingDemo.sheets_sub'), image: '/landing/sheets-workspace.jpg' },
}))

const productPillars = computed(() => [
  { icon: FolderKanban, title: t('LandingDemo.forms'), description: t('LandingDemo.forms_desc'), accent: 'bg-amber-500' },
  { icon: Presentation, title: t('LandingDemo.slides'), description: t('LandingDemo.slides_desc'), accent: 'bg-violet-500' },
  { icon: FileSignature, title: t('LandingDevices.signing'), description: t('LandingDevices.signing_description'), accent: 'bg-sky-500' },
  { icon: Table2, title: t('LandingDemo.sheets'), description: t('LandingDemo.sheets_desc'), accent: 'bg-emerald-500' },
])

const securityNotes = computed(() => [
  t('LandingDemo.open_source'),
  t('LandingDemo.hosted'),
  t('LandingDemo.permissions'),
])

const goToApp = () => {
  window.location.href = 'https://venia.cloud'
}

const goToLogin = () => {
  window.location.href = '/login?action=login'
}

const goToGithub = () => {
  window.open('https://github.com/venmail/vensuite', '_blank', 'noopener,noreferrer')
}
</script>

<template>
  <main class="landing-shell min-h-screen overflow-hidden bg-[#f7f8f4] text-slate-950">
    <header class="sticky top-0 z-40 border-b border-slate-900/10 bg-[rgba(247,248,244,0.82)] backdrop-blur-xl">
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <button class="flex items-center gap-3" type="button" @click="goToApp">
          <img src="/manifest-icon-512.maskable.png" alt="Venmail" class="h-9 w-9 rounded-lg" />
          <div class="text-left leading-tight">
            <span class="block text-sm font-semibold text-slate-500">VENMAIL</span>
            <span class="block text-lg font-bold text-slate-950">{{ $t('LandingExtra.office') }}</span>
          </div>
        </button>

        <nav class="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex" :aria-label="t('WorkspaceAccount.primary_navigation')">
          <a href="#workspace" class="transition hover:text-slate-950">{{ $t('LandingExtra.workspace') }}</a>
          <a href="#suite" class="transition hover:text-slate-950">{{ $t('LandingExtra.suite') }}</a>
          <a href="#security" class="transition hover:text-slate-950">{{ $t('LandingExtra.trust') }}</a>
        </nav>

        <div class="flex items-center gap-2">
          <LanguageSwitcher class="landing-language" />
          <Button variant="ghost" class="hidden text-slate-700 hover:bg-white/70 dark:text-slate-700 dark:hover:bg-white/70 dark:hover:text-slate-950 sm:inline-flex" @click="goToGithub">
            <Github class="mr-2 h-4 w-4" />
            GitHub
          </Button>
          <Button class="bg-slate-950 text-white hover:bg-slate-800 dark:bg-slate-950 dark:hover:bg-slate-800" @click="goToLogin">
            {{ $t('LandingExtra.open') }}
            <ArrowRight class="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </header>

    <section class="relative mx-auto flex max-w-7xl flex-col px-4 pb-14 pt-8 sm:px-6 lg:min-h-[820px] lg:px-8 lg:pt-10">
      <div class="hero-grid" aria-hidden="true"></div>

      <div class="relative z-10 mx-auto max-w-4xl text-center">
        <div class="hero-eyebrow mb-5 inline-flex items-center gap-2 rounded-full border border-slate-900/10 bg-white/80 px-3 py-2 text-slate-700 shadow-sm">
          {{ $t('LandingExtra.hero_label') }}
        </div>

        <h1 class="landing-title mx-auto max-w-4xl text-slate-950">
          {{ $t('LandingExtra.hero_title') }}
        </h1>

        <p class="hero-copy mx-auto mt-5 max-w-2xl text-slate-650">
          {{ $t('LandingExtra.hero_copy') }}
        </p>

        <div class="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Button size="lg" class="h-12 bg-cyan-600 px-6 text-base font-semibold text-white hover:bg-cyan-700 dark:bg-cyan-600 dark:hover:bg-cyan-700" @click="goToLogin">
            <ArrowRight class="mr-2 h-5 w-5" />
            {{ $t('LandingExtra.start') }}
          </Button>
          <Button size="lg" variant="outline" class="landing-secondary h-12 border-slate-300 bg-white/75 px-6 text-base font-semibold text-slate-900 hover:bg-white" @click="goToGithub">
            <Github class="mr-2 h-5 w-5" />
            {{ $t('LandingExtra.self_host') }}
          </Button>
        </div>
      </div>

      <div id="workspace" class="device-showcase relative z-10 mx-auto mt-12 w-full max-w-6xl" @mouseenter="hovering = true" @mouseleave="hovering = false" @focusin="focused = true" @focusout="handleDemoFocusOut">
        <div class="device-showcase-header">
          <div>
            <p class="device-eyebrow">{{ t('LandingDemo.sample') }}</p>
            <h2>{{ deviceScreens[activeDemo].title }}</h2>
            <p class="device-description">{{ deviceScreens[activeDemo].description }}</p>
          </div>
          <div class="device-tabs" role="group" :aria-label="t('LandingSamples.workflows')">
            <button v-for="demo in demoOrder" :key="demo" type="button" :aria-pressed="activeDemo === demo" :class="{ selected: activeDemo === demo }" @click="selectDemo(demo)">{{ deviceScreens[demo].label }}</button>
            <button v-if="!reducedMotion" type="button" class="demo-playback" :aria-label="playing ? t('StoryEditor.pause') : t('StoryEditor.play')" :title="playing ? t('StoryEditor.pause') : t('StoryEditor.play')" @click="playing = !playing"><Pause v-if="playing" :size="16" aria-hidden="true" /><Play v-else :size="16" aria-hidden="true" /></button>
          </div>
        </div>
        <div class="device-scene">
          <div class="laptop">
            <div class="laptop-screen">
              <Transition name="demo-fade" mode="out-in"><img :key="activeDemo" :src="deviceScreens[activeDemo].image" :alt="t('LandingDevices.screenshot', { product: deviceScreens[activeDemo].label })" width="1440" height="900" /></Transition>
            </div>
            <div class="laptop-base" aria-hidden="true"><span></span></div>
          </div>
          <div class="phone" aria-hidden="true">
            <div class="phone-camera"></div>
            <img src="/landing/signing-mobile.jpg" alt="" width="390" height="844" />
          </div>
        </div>
        <p class="device-caption">{{ t('LandingDevices.sample_note') }}</p>
      </div>
    </section>

    <section id="suite" class="border-y border-slate-900/10 bg-white py-16">
      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div class="mb-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p class="text-sm font-extrabold uppercase text-cyan-700">{{ $t('LandingExtra.one_suite') }}</p>
            <h2 class="section-title mt-3 max-w-2xl text-slate-950">
              {{ $t('LandingExtra.tools') }}
            </h2>
          </div>

        </div>

        <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <article v-for="pillar in productPillars" :key="pillar.title" class="suite-card">
            <div class="mb-6 flex items-center justify-between">
              <div class="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100">
                <component :is="pillar.icon" class="h-6 w-6 text-slate-900" />
              </div>
              <span :class="['h-3 w-3 rounded-full', pillar.accent]"></span>
            </div>
            <h3 class="text-xl font-extrabold text-slate-950">{{ pillar.title }}</h3>
            <p class="mt-3 text-sm leading-6 text-slate-600">{{ pillar.description }}</p>
          </article>
        </div>
      </div>
    </section>

    <section id="security" class="bg-[#eef5f1] py-16">
      <div class="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
        <div>
          <p class="text-sm font-extrabold uppercase text-emerald-700">{{ $t('LandingExtra.trust_model') }}</p>
          <h2 class="section-title mt-3 text-slate-950">{{ $t('LandingExtra.trust_title') }}</h2>
          <p class="mt-5 text-base leading-7 text-slate-650">
            {{ $t('LandingExtra.trust_copy') }}
          </p>
        </div>

        <div class="grid gap-4 sm:grid-cols-3">
          <div v-for="note in securityNotes" :key="note" class="rounded-lg border border-slate-900/10 bg-white p-5 shadow-sm">
            <div class="mb-5 flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50">
              <Check class="h-5 w-5 text-emerald-700" />
            </div>
            <p class="font-bold leading-6 text-slate-850">{{ note }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="bg-slate-950 px-4 py-16 text-white sm:px-6 lg:px-8">
      <div class="mx-auto grid max-w-7xl items-center gap-8 md:grid-cols-[1fr_auto]">
        <div>
          <div class="mb-5 flex items-center gap-3 text-sm font-bold text-cyan-300">
            <LockKeyhole class="h-5 w-5" />
            <span>{{ $t('LandingExtra.private') }}</span>
          </div>
          <h2 class="section-title max-w-3xl">{{ $t('LandingExtra.best') }}</h2>
        </div>
        <div class="flex flex-col gap-3 sm:flex-row">
          <Button size="lg" class="h-12 bg-cyan-500 px-6 text-base font-semibold text-slate-950 hover:bg-cyan-400 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400" @click="goToLogin">
            {{ $t('LandingExtra.open') }}
            <ArrowRight class="ml-2 h-5 w-5" />
          </Button>
          <Button size="lg" variant="outline" class="h-12 border-white/25 bg-white/10 px-6 text-base font-semibold text-white hover:bg-white hover:text-slate-950 dark:border-white/25 dark:bg-white/10 dark:text-white dark:hover:bg-white dark:hover:text-slate-950" @click="goToGithub">
            <Globe2 class="mr-2 h-5 w-5" />
            {{ $t('LandingExtra.deploy') }}
          </Button>
        </div>
      </div>
    </section>

    <footer class="bg-slate-950 px-4 pb-10 text-white sm:px-6 lg:px-8">
      <div class="mx-auto flex max-w-7xl flex-col justify-between gap-4 border-t border-white/10 pt-8 text-sm text-slate-400 md:flex-row md:items-center">
        <p>{{ t('LandingDevices.copyright', { year: new Date().getFullYear() }) }}</p>
        <div class="flex flex-wrap gap-5">
          <a href="#workspace" class="hover:text-white">{{ $t('LandingExtra.workspace') }}</a>
          <a href="#suite" class="hover:text-white">{{ $t('LandingExtra.suite') }}</a>
          <button type="button" class="hover:text-white" @click="goToGithub">{{ $t('LandingExtra.source') }}</button>
        </div>
      </div>
    </footer>
  </main>
</template>

<style scoped>
.landing-secondary { color: #0f172a !important; background: #fff !important; }
.landing-language :deep(> button) { background: #f8fafc; border-color: #e2e8f0; color: #475569; }
.landing-language :deep(> button > svg) { color: #475569; }
.landing-language :deep(> button > span) { background: #334155; border-color: #475569; color: white; }

.landing-shell {
  --grid-line: rgba(15, 23, 42, 0.08);
}

.hero-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(var(--grid-line) 1px, transparent 1px),
    linear-gradient(90deg, var(--grid-line) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: linear-gradient(to bottom, black, transparent 88%);
}

.text-slate-650 {
  color: #475569;
}

.text-slate-850 {
  color: #172033;
}

.landing-title,
.section-title {
  font-family: Onest, Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-weight: 720;
  letter-spacing: 0;
}

.landing-title {
  font-size: 2.75rem;
  line-height: 1.08;
}

.section-title {
  font-size: 2rem;
  line-height: 1.18;
}

.hero-eyebrow {
  font-size: 0.875rem;
  font-weight: 650;
  line-height: 1.25rem;
}

.hero-copy {
  font-size: 1.0625rem;
  line-height: 1.75rem;
  font-weight: 400;
}

.device-showcase { overflow: hidden; border: 1px solid #dae5e2; border-radius: 24px; background: #fff; box-shadow: 0 28px 80px rgba(15,23,42,.14); }
.device-showcase-header { display:flex; align-items:end; justify-content:space-between; gap:2rem; padding: 28px 32px; }
.device-eyebrow { color:#0f766e; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:.12em; }
.device-showcase-header h2 { margin-top:8px; color:#0f172a; font-size:clamp(1.35rem,2.5vw,2rem); font-weight:750; line-height:1.15; }
.device-description { margin-top:8px; max-width:38rem; color:#64748b; line-height:1.55; font-size:.875rem; }
.device-tabs { display:flex; flex-wrap:wrap; gap:4px; flex-shrink:0; padding:4px; border:1px solid #e2e8e6; border-radius:12px; background:#f7faf8; }
.device-tabs button { border-radius:8px; padding:8px 14px; color:#52677a; font-size:.8125rem; font-weight:700; transition:background .15s,color .15s,box-shadow .15s; }
.device-tabs button:hover, .device-tabs button.selected { background:#fff; color:#0f766e; box-shadow:0 2px 7px #0f172a12; }
.device-tabs button:focus-visible { outline:2px solid #0d9488; outline-offset:2px; }
.device-scene { position:relative; display:flex; justify-content:center; overflow:hidden; padding:44px 8% 22px 5%; background:radial-gradient(circle at 75% 35%,#bde4d5,transparent 38%),linear-gradient(135deg,#e9f4ee,#edf4f7); }
.laptop { position:relative; width:min(100%,900px); margin-inline-end:4%; filter:drop-shadow(0 20px 24px #173c3c27); }
.laptop-screen { position:relative; overflow:hidden; border:8px solid #233344; border-bottom-width:10px; border-radius:17px 17px 6px 6px; background:#fff; aspect-ratio: 1440 / 900; }
.laptop-screen img { position:absolute; inset:0; display:block; width:100%; height:100%; object-fit:cover; object-position:top; }
.demo-fade-enter-active, .demo-fade-leave-active { transition: opacity 450ms ease; }
.demo-fade-enter-from, .demo-fade-leave-to { opacity:0; }
.demo-playback { display:flex; align-items:center; justify-content:center; min-width:40px; }
@media (prefers-reduced-motion: reduce) { .demo-fade-enter-active, .demo-fade-leave-active { transition:none; } }
.laptop-base { position:relative; height:15px; margin-inline:-2%; border-radius:3px 3px 14px 14px; background:linear-gradient(#cbd5dc,#eef3f6 45%,#aabac4); }
.laptop-base span { display:block; width:14%; height:4px; margin:auto; border-radius:0 0 5px 5px; background:#a5b4bf; }
.phone { position:absolute; right:4%; bottom:13px; width:clamp(92px,15%,168px); overflow:hidden; border:6px solid #253344; border-radius:23px; background:#fff; aspect-ratio:390 / 844; box-shadow:0 16px 30px #0f172a38; }
.phone img { display:block; width:100%; height:100%; object-fit:cover; object-position:top; }
.phone-camera { position:absolute; z-index:1; top:0; left:35%; width:30%; height:9px; border-radius:0 0 8px 8px; background:#253344; }
.device-caption { padding:11px 24px 15px; color:#64748b; text-align:center; font-size:.75rem; }
@media(max-width:700px) { .device-showcase-header { align-items:start; flex-direction:column; gap:18px; padding:24px 20px; } .device-tabs { max-width:100%; } .device-scene { padding:26px 7% 18px 5%; } .laptop { margin-inline-end:7%; } .laptop-screen { border-width:5px; border-bottom-width:6px; border-radius:10px 10px 4px 4px; } .laptop-base { height:9px; } .phone { right:3%; bottom:9px; width:23%; border-width:4px; border-radius:16px; } .phone-camera { height:6px; } }

.suite-card {
  min-height: 240px;
  border: 1px solid rgba(15, 23, 42, 0.1);
  border-radius: 0.75rem;
  background: #ffffff;
  padding: 1.25rem;
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
  transition: transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease;
}

.suite-card:hover {
  border-color: rgba(8, 145, 178, 0.28);
  box-shadow: 0 18px 42px rgba(15, 23, 42, 0.1);
  transform: translateY(-3px);
}

@media (min-width: 1024px) {
  .landing-title {
    font-size: 4rem;
    line-height: 1;
  }

  .section-title {
    font-size: 2.75rem;
    line-height: 1.18;
  }

  .hero-copy {
    font-size: 1.125rem;
    line-height: 1.75rem;
  }
}
</style>

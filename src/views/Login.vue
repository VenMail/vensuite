<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/auth/index'
import { useTranslation } from '@/composables/useTranslation'
import { languages } from '@/i18n/languages'
import { Button } from '@/components/ui/button'
import { ArrowRight, LoaderCircle } from 'lucide-vue-next'
import { toast } from '@/composables/useToast'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const processing = ref(false)
const error = ref<string | null>(null)

const { t, locale, setLocale } = useTranslation()

const redirectUri = `${window.location.origin}/oauth/callback`
const authUrl = ref(authStore.getAuthUrl(redirectUri))

function loginWithVenmail() {
  processing.value = true
  error.value = null
  const currentPath = route.query.redirect as string || '/'
  // Don't redirect back to login page
  const redirectPath = currentPath === '/login' ? '/' : currentPath
  localStorage.setItem('loginRedirect', redirectPath)
  
  // Build OAuth URL with redirect parameter
  const oauthUrl = new URL(authUrl.value)
  oauthUrl.searchParams.set('redirect', redirectPath)
  
  window.location.href = oauthUrl.toString()
}

function parseAuthenticatedAccounts(raw: unknown): unknown[] {
  if (typeof raw !== 'string' || !raw) return []

  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object'
        ? Object.values(parsed)
        : []
  } catch (err) {
    console.warn('Unable to parse authenticated accounts:', err)
    return []
  }
}

onMounted(async () => {
  // Show a minimal toast if we arrived here because the session expired
  const reason = route.query.reason as string | undefined
  if (reason === 'session-expired') {
    toast.info(t('SurfaceCopy.session_expired'))
  }

  const existingToken = authStore.getToken()
  const action = (route.query.action as string | undefined)?.toLowerCase()
  const instant = route.query.instant === 'true'
  
  // Handle instant login or action=login
  if (!existingToken && (action === 'login' || instant)) {
    loginWithVenmail()
    return
  }

  try {
    const token = existingToken || (route.query.token as string)
    if (!token) return

    await authStore.login(token)
    const accounts = parseAuthenticatedAccounts(route.query.authenticated_accounts)
    if (accounts.length > 0) {
      authStore.setAuthenticatedAccounts(accounts)
    }
    const redirect = route.query.redirect as string || localStorage.getItem('loginRedirect') || '/'
    localStorage.removeItem('loginRedirect')
    await router.push(redirect)
  } catch (err) {
    error.value = 'SurfaceCopy.authentication_failed'
    console.error('Login error:', err)
  } finally {
    processing.value = false
  }
})
</script>

<template>
  <div class="venia-login flex min-h-screen flex-col bg-[#faf8f5] text-[#241b18]">
    <header class="flex min-h-20 items-center justify-between gap-4 border-b border-[#ede4dd] bg-white px-5 sm:px-8">
      <img src="/logo-black.png" alt="Venmail" class="h-6 w-auto object-contain" />
      <label>
        <span class="sr-only">{{ $t('components.LanguageSwitcher.aria_label.change_language') }}</span>
        <select :value="locale" class="min-h-11 max-w-40 rounded-xl border border-[#e7ded6] bg-white px-3 text-sm text-[#493a32] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b83b17]" @change="setLocale(($event.target as HTMLSelectElement).value)">
          <option v-for="language in languages" :key="language.code" :value="language.code">{{ language.nativeLabel }}</option>
        </select>
      </label>
    </header>

    <main class="flex flex-1 items-center justify-center px-4 py-12 sm:py-16">
      <section class="w-full max-w-md rounded-[1.5rem] border border-[#eee2d8] bg-white p-7 shadow-[0_18px_55px_-32px_rgba(78,40,22,0.25)] sm:p-10">
        <div class="mb-7 grid h-12 w-12 place-items-center rounded-2xl bg-[#fff0e9]">
          <img src="/manifest-icon-512.maskable.png" alt="" class="h-10 w-10" />
        </div>
        <h1 class="text-3xl font-semibold tracking-tight text-[#241b18] sm:text-4xl">{{ $t('Views.Login.heading.welcome_to_venmail_files') }}</h1>
        <div v-if="error" role="alert" class="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-700">{{ $t(error) }}</div>
        <Button class="mt-8 flex min-h-12 w-full items-center justify-between rounded-xl bg-[#b83b17] px-5 text-white hover:bg-[#982e12] focus-visible:ring-[#b83b17] disabled:cursor-not-allowed disabled:opacity-50" @click="loginWithVenmail" :disabled="processing" size="lg">
          <span class="flex items-center gap-2"><LoaderCircle v-if="processing" class="h-5 w-5 animate-spin" />{{ processing ? $t('SurfaceCopy.logging_in') : $t('Views.Login.button.login_with_venmail') }}</span>
          <ArrowRight v-if="!processing" aria-hidden="true" class="h-4 w-4" />
        </Button>
      </section>
    </main>

    <footer class="flex flex-wrap justify-center gap-x-4 gap-y-2 px-5 pb-7 text-sm text-[#705e53]">
      <a href="https://venmail.io/resources/privacy-policy" target="_blank" rel="noopener noreferrer" class="hover:text-[#a73315] hover:underline">{{ $t('Views.Login.link.privacy_terms') }}</a>
      <a href="https://venmail.io/resources/cookie-policy" target="_blank" rel="noopener noreferrer" class="hover:text-[#a73315] hover:underline">{{ $t('Commons.link.cookie_policy') }}</a>
      <a href="https://venmail.io/resources/cookie_ccpa-policy" target="_blank" rel="noopener noreferrer" class="hover:text-[#a73315] hover:underline">{{ $t('Views.Login.link.cookie_ccpa_preferences') }}</a>
      <a href="https://venmail.io/resources/ai-principles" target="_blank" rel="noopener noreferrer" class="hover:text-[#a73315] hover:underline">{{ $t('Commons.link.ai_principles') }}</a>
    </footer>
  </div>
</template>

<style scoped>
.venia-login { font-family: Onest, ui-sans-serif, system-ui, sans-serif; }
</style>

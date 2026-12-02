<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Button from '@/components/ui/button/Button.vue'
import { t } from '@/i18n'
import {
  shareLevelToLabel,
  labelToShareLevel,
  resolveScopeFromPrivacy,
  resolveLevelFromPrivacy,
  type ShareMember,
  type ShareLevel,
  type ShareLevelLabel,
} from '@/utils/sharing'

type GeneralPermission = 'restricted' | 'organization' | 'link' | 'public'
type SharePermissionLabel = ShareLevelLabel

type DisplayMember = ShareMember & { permissionLabel: SharePermissionLabel }

const props = defineProps<{
  mode?: 'doc' | 'sheet'
  shareLink: string
  privacyType: number // 1=everyone_view,2=everyone_edit,3=link_view,4=link_edit,5=org_view,6=org_edit,7=explicit
  members?: ShareMember[]
  canEditPrivacy?: boolean
  owner?: ShareMember
  organizationDomain?: string
  documentTitle?: string
  fileId?: string
  // Permission settings
  allowEditorsToChangePermissions?: boolean
  allowEditorsToDownload?: boolean
  allowCommentersToDownload?: boolean
}>()

const emit = defineEmits<{
  (e: 'copy-link'): void
  (e: 'change-privacy', value: number): void
  (e: 'update-member', payload: { email: string; shareLevel: ShareLevel; label: SharePermissionLabel }): void
  (e: 'remove-member', payload: { email: string }): void
  (e: 'invite', payload: { email: string; shareLevel: ShareLevel; label: SharePermissionLabel; note?: string }): void
  (e: 'done'): void
  (e: 'settings'): void
  (e: 'close'): void
  // New permission settings events
  (e: 'update-permission-settings', payload: {
    allowEditorsToChangePermissions: boolean
    allowEditorsToDownload: boolean
    allowCommentersToDownload?: boolean
  }): void
}>()

// Permission helpers
type PermissionAction = 'view' | 'edit'

// Current page state
const currentPage = ref<'main' | 'invite' | 'settings'>('main')

// General permission dropdown state
const showGeneralPermissionDropdown = ref(false)
const localPrivacyType = ref<number | null>(null)

// Form states for invite page
type Invitee = { email: string; label: SharePermissionLabel }

const inviteEmails = ref<Invitee[]>([])
const newInviteEmail = ref('')
const inviteNote = ref('')

// Settings form state
const settingsForm = ref({
  allowEditorsToChangePermissions: props.allowEditorsToChangePermissions ?? false,
  allowEditorsToDownload: props.allowEditorsToDownload ?? true,
  allowCommentersToDownload: props.allowCommentersToDownload ?? true
})

watch(() => props.privacyType, value => {
  localPrivacyType.value = value
}, { immediate: true })

const effectivePrivacyType = computed(() => localPrivacyType.value ?? props.privacyType)

const generalPermission = computed<GeneralPermission>(() => {
  return resolveScopeFromPrivacy(effectivePrivacyType.value)
})

const generalPermissionLevel = computed<PermissionAction>(() => {
  return resolveLevelFromPrivacy(effectivePrivacyType.value)
})

const generalPermissionDescription = computed<string>(() => {
  switch (generalPermission.value) {
    case 'organization': return t('ShareAccessExtra.org_desc', { organization: props.organizationDomain || t('Commons.text.your_organization') })
    case 'link': return t('ShareAccessExtra.link_desc')
    case 'public': return t('ShareAccessExtra.public_desc')
    default: return t('ShareAccessExtra.restricted_desc')
  }
})

function onClickOutside(event: MouseEvent) {
  if (!showGeneralPermissionDropdown.value) return
  if (!(event.target instanceof HTMLElement)) return
  const dropdown = dropdownRef.value
  if (!dropdown) return
  if (!dropdown.contains(event.target)) {
    showGeneralPermissionDropdown.value = false
  }
}

const dropdownRef = ref<HTMLDivElement | null>(null)

onMounted(() => {
  document.addEventListener('click', onClickOutside)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onClickOutside)
})

// Watch for prop changes to update settings form
watch(() => [props.allowEditorsToChangePermissions, props.allowEditorsToDownload, props.allowCommentersToDownload], () => {
  settingsForm.value = {
    allowEditorsToChangePermissions: props.allowEditorsToChangePermissions ?? false,
    allowEditorsToDownload: props.allowEditorsToDownload ?? true,
    allowCommentersToDownload: props.allowCommentersToDownload ?? true
  }
}, { immediate: true })

// Get document display title
const documentDisplayTitle = computed(() => {
  return props.documentTitle || t(props.mode === 'sheet' ? 'ShareAccessExtra.sheet' : 'ShareAccessExtra.document')
})

function normalizeMember(member: Partial<ShareMember> | (Partial<ShareMember> & { permission?: string })): DisplayMember {
  const explicitShareLevel = member.shareLevel
  const permission = (member as any).permission as string | undefined
  const shareLevel: ShareLevel = explicitShareLevel ?? (permission ? labelToShareLevel(permission === 'owner' ? 'edit' : permission as SharePermissionLabel) : 'v')
  return {
    email: member.email ?? '',
    name: member.name,
    avatarUrl: member.avatarUrl,
    shareLevel,
    status: member.status,
    domain: member.domain,
    isOwner: member.isOwner ?? permission === 'owner',
    permissionLabel: shareLevelToLabel(shareLevel),
  }
}

const normalizedMembers = computed<DisplayMember[]>(() => (props.members || []).map(normalizeMember))

const ownerMember = computed<DisplayMember | undefined>(() => {
  if (props.owner) return normalizeMember(props.owner)
  return normalizedMembers.value.find(member => member.isOwner)
})

const otherMembers = computed<DisplayMember[]>(() => {
  const ownerEmail = ownerMember.value?.email
  return normalizedMembers.value.filter(member => member.email !== ownerEmail)
})

const getPermissionLabel = (scope: GeneralPermission): string => {
  if (scope === 'restricted') return t('ShareAccessExtra.restricted')
  const level = generalPermissionLevel.value === 'edit' ? 'edit' : 'view'
  const prefix = scope === 'organization' ? 'org' : scope
  return t(`ShareAccessExtra.${prefix}_${level}`, { organization: props.organizationDomain || t('Commons.text.your_organization') })
}

const accessSummaryTitle = computed(() => generalPermission.value === 'restricted'
  ? t('ShareAccessExtra.private') : getPermissionLabel(generalPermission.value))
const privacySummary = computed(() => generalPermissionDescription.value)

function setPrivacyType(type: number) {
  localPrivacyType.value = type
  emit('change-privacy', type)
  showGeneralPermissionDropdown.value = false
}

// Navigation functions
function goBackToMain() {
  currentPage.value = 'main'
  // Reset invite form
  inviteEmails.value = []
  newInviteEmail.value = ''
  inviteNote.value = ''
}

function openInvitePage() {
  currentPage.value = 'invite'
}

function openSettingsPage() {
  currentPage.value = 'settings'
}

function saveSettings() {
  emit('update-permission-settings', {
    allowEditorsToChangePermissions: settingsForm.value.allowEditorsToChangePermissions,
    allowEditorsToDownload: settingsForm.value.allowEditorsToDownload,
    allowCommentersToDownload: settingsForm.value.allowCommentersToDownload
  })
  currentPage.value = 'main'
}

function addInvitee() {
  const email = newInviteEmail.value.trim()
  if (email && !inviteEmails.value.find(inv => inv.email === email)) {
    inviteEmails.value.push({
      email: email,
      label: 'view'
    })
    newInviteEmail.value = ''
  }
}

function removeInvitee(index: number) {
  inviteEmails.value.splice(index, 1)
}

function updateInviteePermission(index: number, label: SharePermissionLabel) {
  if (inviteEmails.value[index]) {
    inviteEmails.value[index].label = label
  }
}

// FIXED: Use correct event emission and maintain full permission names
function sendInvites() {
  inviteEmails.value.forEach(invitee => {
    const shareLevel = labelToShareLevel(invitee.label)
    emit('invite', {
      email: invitee.email,
      shareLevel,
      label: invitee.label,
      note: inviteNote.value.trim() || undefined
    })
  })

  // Return to main page
  goBackToMain()
}

function updateMemberAccess(email: string, label: SharePermissionLabel) {
  const shareLevel = labelToShareLevel(label)
  emit('update-member', { email, shareLevel, label })
}

function removeMember(email: string) {
  emit('remove-member', { email })
}

function copyLink() {
  emit('copy-link')
}

function handleDone() {
  emit('close')
}

function handleSettings() {
  openSettingsPage()
}

// Get status badge color
function getStatusColor(status?: string) {
  switch (status) {
    case 'accepted': return 'text-green-600 bg-green-100 dark:text-green-400 dark:bg-green-900/30'
    case 'pending': return 'text-yellow-600 bg-yellow-100 dark:text-yellow-400 dark:bg-yellow-900/30'
    case 'declined': return 'text-red-600 bg-red-100 dark:text-red-400 dark:bg-red-900/30'
    default: return 'text-gray-600 bg-gray-100 dark:text-gray-400 dark:bg-gray-800'
  }
}
</script>

<template>
  <div class="w-full max-w-2xl">
     
    <div v-if="currentPage === 'main'" class="space-y-6">
       
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-semibold text-gray-900 dark:text-gray-100">{{ $t('ShareAccessExtra.share_title', { title: documentDisplayTitle }) }}</h3>
        <div class="flex items-center gap-2">
          <button
            @click="handleSettings"
            class="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
            :title="$t('Commons.heading.settings')" :aria-label="$t('Commons.heading.settings')"
          >
            <svg class="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
        </div>
      </div>

       
      <div class="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
        <h4 class="text-sm font-medium text-gray-900 dark:text-gray-100 mb-3">{{$t('ShareCard.heading.people_with_access')}}</h4>
        
         
        <div class="mb-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
          <p class="text-sm text-blue-900 dark:text-blue-100 font-medium mb-1">{{ accessSummaryTitle }}</p>
          <p class="text-xs text-blue-700 dark:text-blue-300">{{ privacySummary }}</p>
        </div>
        
         
        <div v-if="ownerMember" class="mb-3">
          <div class="flex items-center gap-3 py-2">
            <div class="w-10 h-10 rounded-full bg-primary-600/10 text-primary-700 dark:text-primary-300 flex items-center justify-center overflow-hidden">
              <img v-if="ownerMember.avatarUrl" :src="ownerMember.avatarUrl" class="w-full h-full object-cover" alt="" />
              <span v-else class="text-sm font-semibold">{{ (ownerMember.name || ownerMember.email).charAt(0).toUpperCase() }}</span>
            </div>
            <div class="flex-1">
              <p class="text-sm font-medium text-gray-900 dark:text-gray-100">{{ ownerMember.name || ownerMember.email }}</p>
              <p class="text-xs text-gray-600 dark:text-gray-400" v-if="ownerMember.name">{{ ownerMember.email }}</p>
            </div>
            <span class="text-sm text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 px-3 py-1 rounded-full">{{$t('ShareAccessExtra.owner')}}</span>
          </div>
        </div>

         
        <div v-if="otherMembers.length > 0" class="space-y-2">
          <div v-for="member in otherMembers" :key="member.email" class="flex items-center justify-between py-2">
            <div class="flex items-center gap-3 flex-1 min-w-0">
              <div class="w-8 h-8 rounded-full bg-primary-600/10 text-primary-700 dark:text-primary-300 flex items-center justify-center overflow-hidden">
                <img v-if="member.avatarUrl" :src="member.avatarUrl" class="w-full h-full object-cover" alt="" />
                <span v-else class="text-xs font-semibold">{{ (member.name || member.email).charAt(0).toUpperCase() }}</span>
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <p class="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{{ member.name || member.email }}</p>
                  <span v-if="member.status" :class="getStatusColor(member.status)" class="text-xs px-2 py-0.5 rounded-full">
                    {{ ['accepted', 'pending', 'declined'].includes(member.status) ? $t(`ShareAccessExtra.${member.status}`) : member.status }}
                  </span>
                </div>
                <p class="text-xs text-gray-600 dark:text-gray-400 truncate" v-if="member.name">{{ member.email }}</p>
              </div>
            </div>
            <div class="flex items-center gap-2 ml-4">
              <select
                :aria-label="$t('Commons.heading.permissions')"
                :value="member.permissionLabel"
                @change="updateMemberAccess(member.email, ($event.target as HTMLSelectElement).value as SharePermissionLabel)"
                class="text-sm border rounded px-2 py-1 bg-white dark:bg-gray-950 border-gray-300 dark:border-gray-700 text-gray-900 dark:text-gray-100"
              >
                <option value="view">{{$t('Commons.text.view')}}</option>
                <option value="comment">{{$t('Commons.text.comment')}}</option>
                <option value="edit">{{$t('Commons.text.edit')}}</option>
              </select>
              <button
                class="text-sm text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 px-2 py-1 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                @click="removeMember(member.email)"
              >
                {{$t('Commons.button.remove')}}
              </button>
            </div>
          </div>
        </div>
      </div>

       
      <div class="border-t border-gray-200 dark:border-gray-700 pt-4">
        <h4 class="text-sm font-medium text-gray-900 dark:text-gray-100 mb-3">{{$t('Commons.heading.general_permissions')}}</h4>
        
        <div class="flex items-center gap-3">
          <div class="relative flex-1" ref="dropdownRef">
            <button
              @click="showGeneralPermissionDropdown = !showGeneralPermissionDropdown"
              class="w-full flex items-center justify-between p-3 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-950 text-left"
            >
              <span class="text-sm font-medium text-gray-900 dark:text-gray-100">
                {{ getPermissionLabel(generalPermission) }}
              </span>
              <svg class="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

             
            <div v-if="showGeneralPermissionDropdown" class="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-gray-950 border border-gray-300 dark:border-gray-700 rounded-lg shadow-lg z-10 max-h-96 overflow-y-auto">
              <div class="p-1">
                <button
                  @click="setPrivacyType(7)"
                  class="w-full text-left p-3 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md text-sm text-gray-900 dark:text-gray-100"
                  :class="{ 'bg-gray-100 dark:bg-gray-800 font-semibold': props.privacyType === 7 }"
                >
                  <div class="font-medium">{{$t('ShareAccessExtra.restricted')}}</div>
                  <div class="text-xs text-gray-600 dark:text-gray-400 mt-0.5">{{$t('ShareCard.text.only_people_with_access')}}</div>
                </button>

                <div class="border-t border-gray-200 dark:border-gray-700 my-1"></div>

                <button
                  @click="setPrivacyType(5)"
                  class="w-full text-left p-3 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md text-sm text-gray-900 dark:text-gray-100"
                  :class="{ 'bg-gray-100 dark:bg-gray-800 font-semibold': props.privacyType === 5 }"
                >
                  <div class="font-medium">{{ $t('ShareAccessExtra.org_view', { organization: props.organizationDomain || $t('Commons.text.your_organization') }) }}</div>
                  <div class="text-xs text-gray-600 dark:text-gray-400 mt-0.5">{{$t('ShareCard.text.anyone_in_your_org')}}</div>
                </button>

                <button
                  @click="setPrivacyType(6)"
                  class="w-full text-left p-3 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md text-sm text-gray-900 dark:text-gray-100"
                  :class="{ 'bg-gray-100 dark:bg-gray-800 font-semibold': props.privacyType === 6 }"
                >
                  <div class="font-medium">{{ $t('ShareAccessExtra.org_edit', { organization: props.organizationDomain || $t('Commons.text.your_organization') }) }}</div>
                  <div class="text-xs text-gray-600 dark:text-gray-400 mt-0.5">{{$t('ShareCard.text.anyone_in_your_org_2')}}</div>
                </button>

                <div class="border-t border-gray-200 dark:border-gray-700 my-1"></div>

                <button
                  @click="setPrivacyType(3)"
                  class="w-full text-left p-3 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md text-sm text-gray-900 dark:text-gray-100"
                  :class="{ 'bg-gray-100 dark:bg-gray-800 font-semibold': props.privacyType === 3 }"
                >
                  <div class="font-medium">{{$t('ShareCard.text.anyone_with_the_link')}}</div>
                  <div class="text-xs text-gray-600 dark:text-gray-400 mt-0.5">{{$t('ShareCard.text.anyone_with_link_can')}}</div>
                </button>

                <button
                  @click="setPrivacyType(4)"
                  class="w-full text-left p-3 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md text-sm text-gray-900 dark:text-gray-100"
                  :class="{ 'bg-gray-100 dark:bg-gray-800 font-semibold': props.privacyType === 4 }"
                >
                  <div class="font-medium">{{$t('ShareCard.text.anyone_with_the_link_2')}}</div>
                  <div class="text-xs text-gray-600 dark:text-gray-400 mt-0.5">{{$t('ShareCard.text.anyone_with_link_can_2')}}</div>
                </button>

                <div class="border-t border-gray-200 dark:border-gray-700 my-1"></div>

                <button
                  @click="setPrivacyType(1)"
                  class="w-full text-left p-3 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md text-sm text-gray-900 dark:text-gray-100"
                  :class="{ 'bg-gray-100 dark:bg-gray-800 font-semibold': props.privacyType === 1 }"
                >
                  <div class="font-medium">{{$t('ShareCard.text.anyone_on_the_internet')}}</div>
                  <div class="text-xs text-gray-600 dark:text-gray-400 mt-0.5">{{$t('ShareCard.text.public_on_the_web')}}</div>
                </button>

                <button
                  @click="setPrivacyType(2)"
                  class="w-full text-left p-3 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md text-sm text-gray-900 dark:text-gray-100"
                  :class="{ 'bg-gray-100 dark:bg-gray-800 font-semibold': props.privacyType === 2 }"
                >
                  <div class="font-medium">{{$t('ShareCard.text.anyone_on_the_internet_2')}}</div>
                  <div class="text-xs text-gray-600 dark:text-gray-400 mt-0.5">{{$t('ShareCard.text.public_and_editable')}}</div>
                </button>
              </div>
            </div>
          </div>
          
        </div>

         
        <div class="ml-3 text-xs text-gray-600 dark:text-gray-400 mt-2">
          {{ generalPermissionDescription }}
        </div>
      </div>

       
      <div class="border-t border-gray-200 dark:border-gray-700 pt-4">
        <Button variant="outline" @click="openInvitePage" class="w-full justify-center">
          <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          {{$t('ShareCard.button.add_people_by_email')}}
        </Button>
      </div>

       
      <div class="flex justify-between items-center pt-4 border-t border-gray-200 dark:border-gray-700 gap-4">
        <Button variant="outline" @click="copyLink" class="flex items-center">
          <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          {{$t('Commons.button.copy_link')}}
        </Button>
        <Button variant="default" @click="handleDone">{{$t('Commons.button.done')}}</Button>
      </div>
    </div>

     
    <div v-else-if="currentPage === 'settings'" class="space-y-6">
       
      <div class="flex items-center gap-3">
        <button
          @click="goBackToMain"
          :aria-label="$t('ShareAccessExtra.back')"
          class="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h3 class="text-lg font-semibold text-gray-900 dark:text-gray-100">{{$t('Commons.heading.settings')}}</h3>
      </div>

       
      <div class="space-y-6">
         
        <div class="space-y-4">
          <h4 class="text-sm font-medium text-gray-900 dark:text-gray-100">{{$t('Commons.heading.permissions')}}</h4>
          <label class="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              v-model="settingsForm.allowEditorsToChangePermissions"
              class="mt-1 h-4 w-4 text-primary-600 border-gray-300 dark:border-gray-700 rounded focus:ring-primary-500 dark:focus:ring-primary-400 dark:bg-gray-950"
            />
            <div>
              <span class="text-sm font-medium text-gray-900 dark:text-gray-100">{{$t('ShareCard.text.allow_editors_to_change')}}</span>
              <p class="text-xs text-gray-600 dark:text-gray-400 mt-1">{{$t('ShareAccessExtra.editors_help')}}</p>
            </div>
          </label>
        </div>

         
        <div class="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
          <h4 class="text-sm font-medium text-gray-900 dark:text-gray-100">{{$t('ShareAccessExtra.download_heading')}}</h4>
          
          <div class="space-y-3">
             
            <label class="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                v-model="settingsForm.allowEditorsToDownload"
                class="mt-1 h-4 w-4 text-primary-600 border-gray-300 dark:border-gray-700 rounded focus:ring-primary-500 dark:focus:ring-primary-400 dark:bg-gray-950"
              />
              <div>
                <span class="text-sm font-medium text-gray-900 dark:text-gray-100">{{$t('Commons.text.editors')}}</span>
                <p class="text-xs text-gray-600 dark:text-gray-400 mt-1">{{$t('ShareAccessExtra.edit_download')}}</p>
              </div>
            </label>

             
            <label class="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                v-model="settingsForm.allowCommentersToDownload"
                class="mt-1 h-4 w-4 text-primary-600 border-gray-300 dark:border-gray-700 rounded focus:ring-primary-500 dark:focus:ring-primary-400 dark:bg-gray-950"
              />
              <div>
                <span class="text-sm font-medium text-gray-900 dark:text-gray-100">{{$t('ShareCard.text.commenters_and_viewers')}}</span>
                <p class="text-xs text-gray-600 dark:text-gray-400 mt-1">{{$t('ShareAccessExtra.comment_download')}}</p>
              </div>
            </label>
          </div>
        </div>
      </div>

       
      <div class="flex justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
        <Button variant="outline" @click="goBackToMain">{{$t('Commons.button.cancel')}}</Button>
        <Button variant="default" @click="saveSettings">{{$t('Commons.button.save_settings')}}</Button>
      </div>
    </div>

     
    <div v-else-if="currentPage === 'invite'" class="space-y-6">
       
      <div class="flex items-center gap-3">
        <button
          @click="goBackToMain"
          :aria-label="$t('ShareAccessExtra.back')"
          class="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h3 class="text-lg font-semibold text-gray-900 dark:text-gray-100">{{$t('ShareCard.heading.share_with_others')}}</h3>
      </div>

       
      <div>
        <h4 class="text-sm font-medium text-gray-900 dark:text-gray-100 mb-3">{{$t('Commons.heading.add_people')}}</h4>
        
         
        <div v-if="inviteEmails.length > 0" class="space-y-3 mb-4">
          <div v-for="(invitee, index) in inviteEmails" :key="index" class="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <div class="w-8 h-8 rounded-full bg-primary-600/10 text-primary-700 dark:text-primary-300 flex items-center justify-center">
              <span class="text-xs font-semibold">{{ invitee.email.charAt(0).toUpperCase() }}</span>
            </div>
            <div class="flex-1 min-w-0">
              <span class="text-sm text-gray-900 dark:text-gray-100 truncate">{{ invitee.email }}</span>
            </div>
             
            <select
              :aria-label="$t('Commons.heading.permissions')"
              :value="invitee.label"
              @change="updateInviteePermission(index, ($event.target as HTMLSelectElement).value as SharePermissionLabel)"
              class="text-sm border rounded px-2 py-1 bg-white dark:bg-gray-950 border-gray-300 dark:border-gray-700 text-gray-900 dark:text-gray-100"
            >
              <option value="view">{{$t('Commons.text.view')}}</option>
              <option value="comment">{{$t('Commons.text.comment')}}</option>
              <option value="edit">{{$t('Commons.text.edit')}}</option>
            </select>
            <button :aria-label="$t('ShareAccessExtra.remove_invitee')" @click="removeInvitee(index)" class="text-red-600 hover:text-red-700 p-1 hover:bg-red-50 dark:hover:bg-red-900/20 rounded ml-1">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

         
        <div class="flex gap-2">
          <input
            v-model="newInviteEmail"
            type="email"
            :placeholder="$t('ShareAccessExtra.email_placeholder')"
            class="flex-1 border rounded-lg px-3 py-2 bg-white dark:bg-gray-950 border-gray-300 dark:border-gray-700 text-gray-900 dark:text-gray-100"
            @keyup.enter="addInvitee"
          />
          <Button variant="outline" @click="addInvitee" :disabled="!newInviteEmail.trim()">{{$t('Commons.button.add')}}</Button>
        </div>
      </div>

       
      <div>
        <h4 class="text-sm font-medium text-gray-900 dark:text-gray-100 mb-2">{{$t('Components.ShareCard.heading.add_a_note_optional')}}</h4>
        <textarea
          v-model="inviteNote"
          :placeholder="$t('ShareAccessExtra.note_placeholder')"
          rows="4"
          class="w-full border rounded-lg px-3 py-2 bg-white dark:bg-gray-950 border-gray-300 dark:border-gray-700 text-gray-900 dark:text-gray-100 resize-none"
        />
      </div>

       
      <div class="flex justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
        <Button variant="outline" @click="goBackToMain">{{$t('Commons.button.cancel')}}</Button>
        <Button variant="default" @click="sendInvites" :disabled="inviteEmails.length === 0">
          {{$t('Commons.button.share')}} ({{ inviteEmails.length }})
        </Button>
      </div>
    </div>
  </div>
</template>

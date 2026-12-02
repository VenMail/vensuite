<template>
  <div class="p-6 text-center">
    <p class="text-sm text-gray-600" role="status">{{ t('FormTemplateCreation.preparing') }}</p>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useFormStore } from '@/store/forms'
import { t } from '@/i18n';

const route = useRoute()
const router = useRouter()
const formStore = useFormStore()

function normalize(name: string | undefined): string {
  return (name || '').toLowerCase().replace(/\s+/g, '-')
}

async function createFromTemplate() {
  const raw = String(route.params.template || '')
  const key = normalize(raw)

  let payload: Record<string, unknown> = { title: t('Commons.button.new_form') }

  if (key.includes('blank')) {
    payload = { title: t('Commons.heading.blank_form') }
  } else if (key.includes('signup')) {
    payload = {
      title: t('FormTemplateCreation.signup'),
      description: t('Views.FormTemplateHandler.text.collect_user_signups'),
      definition: {
        questions: [
          { id: 'q1', type: 'short_text', label: t('FormWizardPolish.full_name'), required: true },
          { id: 'q2', type: 'email', label: t('FormWizardPolish.email'), required: true },
          { id: 'q3', type: 'short_text', label: t('FormWizardPolish.company'), required: false },
        ]
      }
    }
  } else if (key.includes('survey')) {
    payload = {
      title: t('FormTemplateCreation.survey'),
      description: t('Views.FormTemplateHandler.text.quick_feedback_survey'),
      definition: {
        questions: [
          { id: 'q1', type: 'rating', label: t('FormTemplateCreation.satisfied'), required: true, scale: 5 },
          { id: 'q2', type: 'long_text', label: t('FormTemplateCreation.improve'), required: false },
        ]
      }
    }
  }

  const form = await formStore.createForm(payload as any)
  if (form?.id) {
    await router.replace({ name: 'form-edit', params: { id: form.id } })
  } else {
    await router.replace({ name: 'forms' })
  }
}

onMounted(() => {
  void createFromTemplate()
})
</script>

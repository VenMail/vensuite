<template>
  <Dialog v-model:open="isOpenModel">
    <DialogContent class="max-w-md">
      <DialogHeader>
        <DialogTitle>{{ $t('SheetControlsExtra.data_validation') }}</DialogTitle>
      </DialogHeader>

      <div class="space-y-4 py-4">
        <!-- Validation Type -->
        <div class="space-y-2">
          <Label for="validation-type">{{ $t('SheetControlsExtra.validation_type') }}</Label>
          <Select v-model="validationType" @update:model-value="resetValidationValues">
            <SelectTrigger id="validation-type">
              <SelectValue :placeholder="$t('SheetDialogs.select_validation')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="list">{{ $t('SheetDialogs.list_values') }}</SelectItem>
              <SelectItem value="whole">{{ $t('SheetControlsExtra.whole_number') }}</SelectItem>
              <SelectItem value="decimal">{{ $t('SheetControlsExtra.decimal') }}</SelectItem>
              <SelectItem value="date">{{ $t('Commons.button.date') }}</SelectItem>
              <SelectItem value="textLength">{{ $t('SheetControlsExtra.text_length') }}</SelectItem>
              <SelectItem value="custom">{{ $t('SheetControlsExtra.custom_formula') }}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <!-- Operator (for numeric/date validations) -->
        <div v-if="showOperator" class="space-y-2">
          <Label for="validation-operator">{{ $t('SheetControlsExtra.operator') }}</Label>
          <Select v-model="validationOperator">
            <SelectTrigger id="validation-operator">
              <SelectValue :placeholder="$t('SheetControlsExtra.operator')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="between">{{ $t('SheetControlsExtra.between') }}</SelectItem>
              <SelectItem value="notBetween">{{ $t('SheetControlsExtra.not_between') }}</SelectItem>
              <SelectItem value="equal">{{ $t('SheetControlsExtra.equal') }}</SelectItem>
              <SelectItem value="notEqual">{{ $t('SheetControlsExtra.not_equal') }}</SelectItem>
              <SelectItem value="greaterThan">{{ $t('SheetControlsExtra.greater_than') }}</SelectItem>
              <SelectItem value="lessThan">{{ $t('SheetControlsExtra.less_than') }}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <!-- Validation Values -->
        <div class="space-y-2">
          <Label v-if="validationType === 'list'" for="validation-list">
            {{ $t('SheetDialogs.list_comma') }}
          </Label>
          <Label v-else-if="validationType === 'custom'" for="validation-formula">
            {{ $t('SheetControlsExtra.custom_formula') }}
          </Label>
          <Label v-else-if="showOperator && validationOperator === 'between'" for="validation-value1">
            {{ $t('SheetDialogs.minimum') }}
          </Label>
          <Label v-else-if="showOperator" for="validation-value1">
            {{ $t('Avnac.value') }}
          </Label>

          <Input
            v-if="validationType === 'list'"
            id="validation-list"
            v-model="validationValue1"
            :placeholder="$t('SheetDialogs.example', { value: 'Option1, Option2, Option3' })"
          />
          <Input
            v-else-if="validationType === 'custom'"
            id="validation-formula"
            v-model="validationValue1"
            :placeholder="$t('SheetDialogs.example', { value: '=A1>100' })"
          />
          <Input
            v-else
            id="validation-value1"
            v-model="validationValue1"
            :type="validationType === 'date' ? 'date' : 'text'"
            :placeholder="getValuePlaceholder()"
          />
        </div>

        <!-- Second value for "between" operator -->
        <div v-if="showOperator && validationOperator === 'between'" class="space-y-2">
          <Label for="validation-value2">{{ $t('SheetDialogs.maximum') }}</Label>
          <Input
            id="validation-value2"
            v-model="validationValue2"
            :type="validationType === 'date' ? 'date' : 'text'"
            :placeholder="getValuePlaceholder()"
          />
        </div>

        <!-- Input Message -->
        <div class="space-y-2">
          <Label for="input-message">{{ $t('SheetDialogs.input_label') }}</Label>
          <Textarea
            id="input-message"
            v-model="validationInputMessage"
            :placeholder="$t('SheetDialogs.guide_message')"
            rows="2"
          />
        </div>

        <!-- Error Message -->
        <div class="space-y-2">
          <Label for="error-message">{{ $t('SheetDialogs.error_label') }}</Label>
          <Textarea
            id="error-message"
            v-model="validationErrorMessage"
            :placeholder="$t('SheetDialogs.enter_error')"
            rows="2"
          />
        </div>

        <!-- Options -->
        <div class="space-y-3">
          <label class="flex items-center gap-2">
            <Checkbox
              v-model:checked="validationShowInputMessage"
              id="show-input-message"
            />
            <Label for="show-input-message" class="text-sm">{{ $t('SheetDialogs.show_input') }}</Label>
          </label>
          <label class="flex items-center gap-2">
            <Checkbox
              v-model:checked="validationShowErrorMessage"
              id="show-error-message"
            />
            <Label for="show-error-message" class="text-sm">{{ $t('SheetDialogs.show_error') }}</Label>
          </label>
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" @click="closeDialog">
          {{ $t('Commons.button.cancel') }}
        </Button>
        <Button @click="applyValidation" :disabled="!isValidConfig">
          {{ $t('SheetDialogs.apply_validation') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import Button from '@/components/ui/button/Button.vue'
import Input from '@/components/ui/input/Input.vue'
import Textarea from '@/components/ui/textarea/Textarea.vue'
import Label from '@/components/ui/label/Label.vue'
import Checkbox from '@/components/ui/checkbox/Checkbox.vue'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { toast } from '@/composables/useToast'
import { t } from '@/i18n'

interface Props {
  isOpen: boolean
  initialType?: string
  initialOperator?: string
  initialValue1?: string
  initialValue2?: string
  initialInputMessage?: string
  initialErrorMessage?: string
  initialShowInputMessage?: boolean
  initialShowErrorMessage?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  initialType: 'list',
  initialOperator: 'between',
  initialValue1: '',
  initialValue2: '',
  initialInputMessage: '',
  initialErrorMessage: '',
  initialShowInputMessage: true,
  initialShowErrorMessage: true
})

const emit = defineEmits<{
  'update:isOpen': [value: boolean]
  apply: [config: ValidationConfig]
}>()

interface ValidationConfig {
  type: string
  operator: string
  value1: string
  value2: string
  inputMessage: string
  errorMessage: string
  showInputMessage: boolean
  showErrorMessage: boolean
}

const isOpenModel = computed({
  get: () => props.isOpen,
  set: (v: boolean) => emit('update:isOpen', v)
})

const validationType = ref(props.initialType)
const validationOperator = ref(props.initialOperator)
const validationValue1 = ref(props.initialValue1)
const validationValue2 = ref(props.initialValue2)
const validationInputMessage = ref(props.initialInputMessage)
const validationErrorMessage = ref(props.initialErrorMessage || t('SheetOperations.invalid_input'))
const validationShowInputMessage = ref(props.initialShowInputMessage)
const validationShowErrorMessage = ref(props.initialShowErrorMessage)

const showOperator = computed(() => {
  return ['whole', 'decimal', 'date', 'textLength'].includes(validationType.value)
})

const isValidConfig = computed(() => {
  if (validationType.value === 'list') {
    return validationValue1.value.trim().length > 0
  }
  if (validationType.value === 'custom') {
    return validationValue1.value.trim().length > 0
  }
  if (showOperator.value) {
    if (validationOperator.value === 'between') {
      return validationValue1.value.trim().length > 0 && validationValue2.value.trim().length > 0
    }
    return validationValue1.value.trim().length > 0
  }
  return false
})

function getValuePlaceholder(): string {
  switch (validationType.value) {
    case 'whole':
    case 'decimal':
      return t('SheetDialogs.example', { value: '100' })
    case 'date':
      return t('SheetDialogs.example', { value: '2024-01-01' })
    case 'textLength':
      return t('SheetDialogs.example', { value: '10' })
    default:
      return t('SheetDialogs.enter_value')
  }
}

function resetValidationValues() {
  validationValue1.value = ''
  validationValue2.value = ''
  validationOperator.value = 'between'
}

function closeDialog() {
  emit('update:isOpen', false)
}

function applyValidation() {
  if (!isValidConfig.value) {
    toast.error(t('SheetDialogs.complete_validation'))
    return
  }

  const config: ValidationConfig = {
    type: validationType.value,
    operator: validationOperator.value,
    value1: validationValue1.value,
    value2: validationValue2.value,
    inputMessage: validationInputMessage.value,
    errorMessage: validationErrorMessage.value,
    showInputMessage: validationShowInputMessage.value,
    showErrorMessage: validationShowErrorMessage.value
  }

  emit('apply', config)
  closeDialog()
  toast.success(t('SheetDialogs.validation_applied'))
}

// Reset form when dialog opens
watch(() => props.isOpen, (isOpen) => {
  if (isOpen) {
    validationType.value = props.initialType
    validationOperator.value = props.initialOperator
    validationValue1.value = props.initialValue1
    validationValue2.value = props.initialValue2
    validationInputMessage.value = props.initialInputMessage
    validationErrorMessage.value = props.initialErrorMessage || t('SheetOperations.invalid_input')
    validationShowInputMessage.value = props.initialShowInputMessage
    validationShowErrorMessage.value = props.initialShowErrorMessage
  }
})
</script>

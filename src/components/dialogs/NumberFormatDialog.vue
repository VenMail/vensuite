<template>
  <Dialog v-model:open="isOpenModel">
    <DialogContent class="max-w-md">
      <DialogHeader>
        <DialogTitle>{{ $t('SheetDialogs.format_cells') }}</DialogTitle>
      </DialogHeader>

      <div class="space-y-4 py-4">
        <!-- Format Category -->
        <div class="space-y-2">
          <Label for="format-category">{{ $t('SheetDialogs.category') }}</Label>
          <Select v-model="numberFormatType" @update:model-value="resetFormatValues">
            <SelectTrigger id="format-category">
              <SelectValue :placeholder="$t('SheetDialogs.select_category')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="general">{{ $t('SheetControlsExtra.general') }}</SelectItem>
              <SelectItem value="number">{{ $t('FormQuestionPicker.number') }}</SelectItem>
              <SelectItem value="currency">{{ $t('SheetControlsExtra.currency') }}</SelectItem>
              <SelectItem value="accounting">{{ $t('SheetControlsExtra.accounting') }}</SelectItem>
              <SelectItem value="percentage">{{ $t('SheetControlsExtra.percentage') }}</SelectItem>
              <SelectItem value="fraction">{{ $t('SheetControlsExtra.fraction') }}</SelectItem>
              <SelectItem value="scientific">{{ $t('SheetControlsExtra.scientific') }}</SelectItem>
              <SelectItem value="text">{{ $t('Commons.text.text') }}</SelectItem>
              <SelectItem value="custom">{{ $t('FormWebhookExtra.custom') }}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <!-- Decimal Places (for numeric formats) -->
        <div v-if="showDecimalPlaces" class="space-y-2">
          <Label for="decimal-places">{{ $t('SheetControlsExtra.decimal_places') }}</Label>
          <Input
            id="decimal-places"
            v-model.number="numberFormatDecimals"
            type="number"
            min="0"
            max="30"
            class="w-24"
          />
        </div>

        <!-- Symbol (for currency/accounting) -->
        <div v-if="showSymbol" class="space-y-2">
          <Label for="currency-symbol">{{ $t('SheetControlsExtra.currency_symbol') }}</Label>
          <Select v-model="numberFormatSymbol">
            <SelectTrigger id="currency-symbol">
              <SelectValue :placeholder="$t('SheetDialogs.select_symbol')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="$">$ (USD)</SelectItem>
              <SelectItem value="€">€ (EUR)</SelectItem>
              <SelectItem value="£">£ (GBP)</SelectItem>
              <SelectItem value="¥">¥ (JPY)</SelectItem>
              <SelectItem value="₹">₹ (INR)</SelectItem>
              <SelectItem value="₽">₽ (RUB)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <!-- Custom Format Code -->
        <div v-if="numberFormatType === 'custom'" class="space-y-2">
          <Label for="custom-format">{{ $t('SheetControlsExtra.custom_format') }}</Label>
          <Input
            id="custom-format"
            v-model="numberFormatCustomCode"
            :placeholder="$t('SheetDialogs.example', { value: '#,##0.00;[Red]-#,##0.00' })"
          />
          <p class="text-sm text-gray-600 dark:text-gray-400">
            {{ $t('SheetDialogs.format_help') }}
          </p>
        </div>

        <!-- Format Examples -->
        <div class="space-y-2">
          <Label>{{ $t('Commons.button.preview') }}</Label>
          <div class="border border-gray-300 dark:border-gray-600 rounded p-3 bg-gray-50 dark:bg-gray-800">
            <div class="space-y-1">
              <div class="flex justify-between">
                <span class="text-sm text-gray-600 dark:text-gray-400">1234.567</span>
                <span class="font-mono">{{ formatExample(1234.567) }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-sm text-gray-600 dark:text-gray-400">-1234.567</span>
                <span class="font-mono">{{ formatExample(-1234.567) }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-sm text-gray-600 dark:text-gray-400">0.1234</span>
                <span class="font-mono">{{ formatExample(0.1234) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Format Description -->
        <div class="text-sm text-gray-600 dark:text-gray-400">
          {{ getFormatDescription() }}
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" @click="closeDialog">
          {{ $t('Commons.button.cancel') }}
        </Button>
        <Button @click="applyNumberFormat">
          {{ $t('SheetDialogs.apply_format') }}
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
import Label from '@/components/ui/label/Label.vue'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { toast } from '@/composables/useToast'
import { getLocale, t } from '@/i18n'

interface Props {
  isOpen: boolean
  initialType?: string
  initialDecimals?: number
  initialSymbol?: string
  initialCustomCode?: string
}

const props = withDefaults(defineProps<Props>(), {
  initialType: 'general',
  initialDecimals: 2,
  initialSymbol: '$',
  initialCustomCode: ''
})

const emit = defineEmits<{
  'update:isOpen': [value: boolean]
  apply: [config: NumberFormatConfig]
}>()

interface NumberFormatConfig {
  type: string
  decimals: number
  symbol: string
  customCode: string
}

const isOpenModel = computed({
  get: () => props.isOpen,
  set: (v: boolean) => emit('update:isOpen', v)
})

const numberFormatType = ref(props.initialType)
const numberFormatDecimals = ref(props.initialDecimals)
const numberFormatSymbol = ref(props.initialSymbol)
const numberFormatCustomCode = ref(props.initialCustomCode)

const showDecimalPlaces = computed(() => {
  return ['number', 'currency', 'accounting', 'percentage', 'scientific'].includes(numberFormatType.value)
})

const showSymbol = computed(() => {
  return ['currency', 'accounting'].includes(numberFormatType.value)
})

function resetFormatValues() {
  numberFormatDecimals.value = 2
  numberFormatSymbol.value = '$'
  numberFormatCustomCode.value = ''
}

function formatExample(value: number): string {
  switch (numberFormatType.value) {
    case 'number':
      return new Intl.NumberFormat(getLocale(), {
        minimumFractionDigits: numberFormatDecimals.value,
        maximumFractionDigits: numberFormatDecimals.value
      }).format(value)
    case 'currency':
    case 'accounting':
      return `${numberFormatSymbol.value}${new Intl.NumberFormat(getLocale(), {
        minimumFractionDigits: numberFormatDecimals.value,
        maximumFractionDigits: numberFormatDecimals.value
      }).format(value)}`
    case 'percentage':
      return `${(value * 100).toFixed(numberFormatDecimals.value)}%`
    case 'scientific':
      return value.toExponential(numberFormatDecimals.value)
    case 'fraction':
      const denominator = 100
      const numerator = Math.round(value * denominator)
      return `${numerator}/${denominator}`
    case 'text':
      return String(value)
    case 'custom':
      if (!numberFormatCustomCode.value.trim()) return String(value)
      return numberFormatCustomCode.value.replace(/\{value\}/g, String(value))
    case 'general':
    default:
      return String(value)
  }
}

function getFormatDescription(): string {
  switch (numberFormatType.value) {
    case 'general':
      return t('SheetDialogs.general_desc')
    case 'number':
      return t('SheetDialogs.number_desc')
    case 'currency':
      return t('SheetDialogs.currency_desc')
    case 'accounting':
      return t('SheetDialogs.accounting_desc')
    case 'percentage':
      return t('SheetDialogs.percentage_desc')
    case 'fraction':
      return t('SheetDialogs.fraction_desc')
    case 'scientific':
      return t('SheetDialogs.scientific_desc')
    case 'text':
      return t('SheetDialogs.text_desc')
    case 'custom':
      return t('SheetDialogs.custom_desc')
    default:
      return ''
  }
}

function closeDialog() {
  emit('update:isOpen', false)
}

function applyNumberFormat() {
  const config: NumberFormatConfig = {
    type: numberFormatType.value,
    decimals: numberFormatDecimals.value,
    symbol: numberFormatSymbol.value,
    customCode: numberFormatCustomCode.value
  }

  emit('apply', config)
  closeDialog()
  toast.success(t('SheetDialogs.format_applied'))
}

// Reset form when dialog opens
watch(() => props.isOpen, (isOpen) => {
  if (isOpen) {
    numberFormatType.value = props.initialType
    numberFormatDecimals.value = props.initialDecimals
    numberFormatSymbol.value = props.initialSymbol
    numberFormatCustomCode.value = props.initialCustomCode
  }
})
</script>

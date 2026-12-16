<template>
  <Dialog v-model:open="isOpenModel">
    <DialogContent class="max-w-lg">
      <DialogHeader>
        <DialogTitle>{{ $t('SheetControlsExtra.conditional_formatting') }}</DialogTitle>
      </DialogHeader>

      <div class="space-y-4 py-4">
        <!-- Format Type -->
        <div class="space-y-2">
          <Label>{{ $t('SheetControlsExtra.format_type') }}</Label>
          <div class="grid grid-cols-4 gap-2">
            <button
              v-for="type in formatTypes"
              :key="type.value"
              @click="conditionalFormatType = type.value"
              :class="[
                'p-3 border rounded-lg flex flex-col items-center gap-1 transition-colors',
                conditionalFormatType === type.value
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-gray-300 dark:border-gray-600 hover:border-gray-400'
              ]"
            >
              <component :is="type.icon" class="h-5 w-5" />
              <span class="text-xs">{{ $t(type.labelKey) }}</span>
            </button>
          </div>
        </div>

        <!-- Color Scale Options -->
        <div v-if="conditionalFormatType === 'colorScale'" class="space-y-4">
          <div class="grid grid-cols-3 gap-4">
            <div class="space-y-2">
              <Label>{{ $t('SheetControlsExtra.min_color') }}</Label>
              <div class="flex items-center gap-2">
                <input
                  type="color"
                  v-model="conditionalFormatRule.colorScale.minColor"
                  :aria-label="$t('SheetControlsExtra.min_color')"
                  class="w-10 h-10 rounded cursor-pointer border-0"
                />
                <Input
                  v-model="conditionalFormatRule.colorScale.minColor"
                  :aria-label="$t('SheetControlsExtra.min_color')"
                  class="flex-1"
                />
              </div>
            </div>
            <div class="space-y-2">
              <Label>{{ $t('SheetControlsExtra.mid_color') }}</Label>
              <div class="flex items-center gap-2">
                <input
                  type="color"
                  v-model="conditionalFormatRule.colorScale.midColor"
                  :aria-label="$t('SheetControlsExtra.mid_color')"
                  class="w-10 h-10 rounded cursor-pointer border-0"
                />
                <Input
                  v-model="conditionalFormatRule.colorScale.midColor"
                  :aria-label="$t('SheetControlsExtra.mid_color')"
                  class="flex-1"
                />
              </div>
            </div>
            <div class="space-y-2">
              <Label>{{ $t('SheetControlsExtra.max_color') }}</Label>
              <div class="flex items-center gap-2">
                <input
                  type="color"
                  v-model="conditionalFormatRule.colorScale.maxColor"
                  :aria-label="$t('SheetControlsExtra.max_color')"
                  class="w-10 h-10 rounded cursor-pointer border-0"
                />
                <Input
                  v-model="conditionalFormatRule.colorScale.maxColor"
                  :aria-label="$t('SheetControlsExtra.max_color')"
                  class="flex-1"
                />
              </div>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div class="space-y-2">
              <Label>{{ $t('SheetDialogs.minimum') }}</Label>
              <Input
                v-model="conditionalFormatRule.colorScale.minValue"
                placeholder="auto"
              />
            </div>
            <div class="space-y-2">
              <Label>{{ $t('SheetDialogs.midpoint') }}</Label>
              <Input
                v-model="conditionalFormatRule.colorScale.midValue"
                placeholder="50"
              />
            </div>
          </div>
        </div>

        <!-- Data Bar Options -->
        <div v-if="conditionalFormatType === 'dataBar'" class="space-y-4">
          <div class="space-y-2">
            <Label>{{ $t('SheetControlsExtra.bar_color') }}</Label>
            <div class="flex items-center gap-2">
              <input
                type="color"
                v-model="conditionalFormatRule.dataBar.color"
                  :aria-label="$t('SheetControlsExtra.bar_color')"
                class="w-10 h-10 rounded cursor-pointer border-0"
              />
              <Input
                v-model="conditionalFormatRule.dataBar.color"
                  :aria-label="$t('SheetControlsExtra.bar_color')"
                class="flex-1"
              />
            </div>
          </div>
          <label class="flex items-center gap-2">
            <Checkbox
              v-model:checked="conditionalFormatRule.dataBar.showBarOnly"
              id="show-bar-only"
            />
            <Label for="show-bar-only" class="text-sm">{{ $t('SheetDialogs.show_bar_only') }}</Label>
          </label>
        </div>

        <!-- Icon Set Options -->
        <div v-if="conditionalFormatType === 'iconSet'" class="space-y-4">
          <div class="space-y-2">
            <Label>{{ $t('SheetControlsExtra.icon_style') }}</Label>
            <Select v-model="conditionalFormatRule.iconSet.style">
              <SelectTrigger>
                <SelectValue :placeholder="$t('SheetDialogs.select_icon')" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="3TrafficLights1">{{ $t('SheetControlsExtra.traffic_lights', { count: 3 }) }}</SelectItem>
                <SelectItem value="3TrafficLights2">{{ $t('SheetDialogs.traffic_rim') }}</SelectItem>
                <SelectItem value="3Signs">{{ $t('SheetDialogs.signs') }}</SelectItem>
                <SelectItem value="3Symbols">{{ $t('SheetControlsExtra.symbols', { count: 3 }) }}</SelectItem>
                <SelectItem value="3Arrows">{{ $t('SheetControlsExtra.arrows', { count: 3 }) }}</SelectItem>
                <SelectItem value="4Arrows">{{ $t('SheetControlsExtra.arrows', { count: 4 }) }}</SelectItem>
                <SelectItem value="5Arrows">{{ $t('SheetControlsExtra.arrows', { count: 5 }) }}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <label class="flex items-center gap-2">
            <Checkbox
              v-model:checked="conditionalFormatRule.iconSet.reverse"
              id="reverse-icons"
            />
            <Label for="reverse-icons" class="text-sm">{{ $t('SheetControlsExtra.reverse_icons') }}</Label>
          </label>
          <label class="flex items-center gap-2">
            <Checkbox
              v-model:checked="conditionalFormatRule.iconSet.showIconOnly"
              id="show-icon-only"
            />
            <Label for="show-icon-only" class="text-sm">{{ $t('SheetDialogs.icon_only') }}</Label>
          </label>
        </div>

        <!-- Formula Options -->
        <div v-if="conditionalFormatType === 'formula'" class="space-y-4">
          <div class="space-y-2">
            <Label for="formula-input">{{ $t('SheetControlsExtra.formula') }}</Label>
            <Input
              id="formula-input"
              v-model="conditionalFormatRule.formula.formula"
              :placeholder="$t('SheetDialogs.example', { value: '=A1>100' })"
            />
            <p class="text-sm text-gray-600 dark:text-gray-400">
              {{ $t('SheetDialogs.formula_help') }}
            </p>
          </div>
          <div class="space-y-2">
            <Label>{{ $t('SheetDialogs.format_color') }}</Label>
            <div class="flex items-center gap-2">
              <input
                type="color"
                v-model="conditionalFormatRule.formula.format"
                  :aria-label="$t('SheetDialogs.format_color')"
                class="w-10 h-10 rounded cursor-pointer border-0"
              />
              <Input
                v-model="conditionalFormatRule.formula.format"
                  :aria-label="$t('SheetDialogs.format_color')"
                class="flex-1"
              />
            </div>
          </div>
        </div>

        <!-- Preview -->
        <div class="space-y-2">
          <Label>{{ $t('Commons.button.preview') }}</Label>
          <div class="flex gap-2">
            <div
              v-if="conditionalFormatType === 'colorScale'"
              class="flex-1 h-8 rounded"
              :style="{
                background: `linear-gradient(to right, ${conditionalFormatRule.colorScale.minColor}, ${conditionalFormatRule.colorScale.midColor}, ${conditionalFormatRule.colorScale.maxColor})`
              }"
            />
            <div
              v-else-if="conditionalFormatType === 'dataBar'"
              class="flex-1 h-8 rounded bg-gray-100 dark:bg-gray-800 relative overflow-hidden"
            >
              <div
                class="h-full"
                :style="{
                  width: '75%',
                  backgroundColor: conditionalFormatRule.dataBar.color
                }"
              />
            </div>
            <div
              v-else-if="conditionalFormatType === 'iconSet'"
              class="flex-1 h-8 rounded bg-gray-100 dark:bg-gray-800 flex items-center justify-center gap-2"
            >
              <span class="text-2xl">🔴</span>
              <span class="text-2xl">🟡</span>
              <span class="text-2xl">🟢</span>
            </div>
            <div
              v-else-if="conditionalFormatType === 'formula'"
              class="flex-1 h-8 rounded"
              :style="{ backgroundColor: conditionalFormatRule.formula.format }"
            />
          </div>
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" @click="emit('clear')">
          {{ $t('Commons.button.clear') }}
        </Button>
        <Button variant="outline" @click="closeDialog">
          {{ $t('Commons.button.cancel') }}
        </Button>
        <Button @click="applyConditionalFormat">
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
import Checkbox from '@/components/ui/checkbox/Checkbox.vue'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  PaletteIcon,
  BarChart3Icon,
  StarIcon,
  CalculatorIcon
} from 'lucide-vue-next'
import { t } from '@/i18n'

interface Props {
  isOpen: boolean
  initialType?: string
}

const props = withDefaults(defineProps<Props>(), {
  initialType: 'colorScale'
})

const emit = defineEmits<{
  'update:isOpen': [value: boolean]
  apply: [config: ConditionalFormatConfig]
  clear: []
}>()

interface ConditionalFormatConfig {
  type: string
  rule: any
}

const formatTypes = [
  { value: 'colorScale', labelKey: 'SheetControlsExtra.color_scale', icon: PaletteIcon },
  { value: 'dataBar', labelKey: 'SheetControlsExtra.data_bar', icon: BarChart3Icon },
  { value: 'iconSet', labelKey: 'SheetControlsExtra.icon_set', icon: StarIcon },
  { value: 'formula', labelKey: 'SheetControlsExtra.formula', icon: CalculatorIcon }
]

const isOpenModel = computed({
  get: () => props.isOpen,
  set: (v: boolean) => emit('update:isOpen', v)
})

const conditionalFormatType = ref(props.initialType)

const conditionalFormatRule = ref<any>({
  colorScale: {
    minColor: '#FF0000',
    midColor: '#FFFF00',
    maxColor: '#00FF00',
    minValue: 'auto',
    midValue: '50',
    maxValue: 'auto'
  },
  dataBar: {
    color: '#4472C4',
    showBarOnly: false,
    direction: 'leftToRight'
  },
  iconSet: {
    style: '3TrafficLights1',
    reverse: false,
    showIconOnly: false
  },
  formula: {
    formula: '',
    format: '#FF0000'
  }
})

function closeDialog() {
  emit('update:isOpen', false)
}

function applyConditionalFormat() {
  const config: ConditionalFormatConfig = {
    type: conditionalFormatType.value,
    rule: conditionalFormatRule.value[conditionalFormatType.value]
  }

  emit('apply', config)
  closeDialog()
}

// Reset form when dialog opens
watch(() => props.isOpen, (isOpen) => {
  if (isOpen) {
    conditionalFormatType.value = props.initialType
  }
})
</script>

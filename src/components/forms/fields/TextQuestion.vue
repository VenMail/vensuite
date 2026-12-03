<script setup lang="ts">
import { ref, computed } from 'vue';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { t } from '@/i18n';
import { matchFormPattern } from '@/utils/safeFormPattern';

interface TextQuestionProps {
  question: {
    id: string;
    text: string;
    type: 'text' | 'email' | 'url' | 'textarea';
    placeholder?: string;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
  };
  value: string;
}

const props = defineProps<TextQuestionProps>();
const emit = defineEmits(['update:value']);

const localValue = computed({
  get: () => props.value,
  set: (value) => emit('update:value', value)
});

const errorKey = ref('');
const error = computed(() => errorKey.value ? t(errorKey.value, {
  count: errorKey.value === 'SurfaceCopy.minimum_length' ? (props.question.minLength ?? 0) : (props.question.maxLength ?? 0),
}) : '');

const validate = () => {
  errorKey.value = '';
  const patternResult = props.question.pattern ? matchFormPattern(props.question.pattern, localValue.value) : 'match';
  
  if (props.question.minLength && localValue.value.length < props.question.minLength) {
    errorKey.value = 'SurfaceCopy.minimum_length';
  } else if (props.question.maxLength && localValue.value.length > props.question.maxLength) {
    errorKey.value = 'SurfaceCopy.maximum_length';
  } else if (patternResult !== 'match') {
    errorKey.value = patternResult === 'invalid' ? 'FormPattern.invalid' : patternResult === 'too_long' ? 'FormPattern.too_long' : 'SurfaceCopy.invalid_format';
  } else if (props.question.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(localValue.value)) {
    errorKey.value = 'SurfaceCopy.invalid_email';
  } else if (props.question.type === 'url' && !/^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.-]*)*\/?$/.test(localValue.value)) {
    errorKey.value = 'SurfaceCopy.invalid_url';
  }
};
</script>

<template>
  <div class="space-y-2">
    <Label :for="question.id">{{ question.text }}</Label>
    <Textarea
      v-if="question.type === 'textarea'"
      :id="question.id"
      v-model="localValue"
      :placeholder="question.placeholder"
      @blur="validate"
    ></Textarea>
    <Input
      v-else
      :id="question.id"
      v-model="localValue"
      :type="question.type === 'email' ? 'email' : 'text'"
      :placeholder="question.placeholder"
      @blur="validate"
    />
    <p v-if="error" class="text-sm text-red-500">{{ error }}</p>
  </div>
</template>

<template>
  <div class="text-editor">
    <h3>{{$t('Forms.Editors.TextEditor.heading.text_field_properties')}}</h3>

     
    <label>
      {{$t('Commons.label.field_type')}}
      <select v-model="fieldType">
        <option v-for="type in fieldTypes" :key="type" :value="type">
          {{ formatLabel(type) }}
        </option>
      </select>
    </label>

     
    <label>
      {{$t('FormEditorLegacy.validation_type')}}
      <select v-model="validationInputType">
        <option v-for="type in validationTypes" :key="type" :value="type">
          {{ formatLabel(type) }}
        </option>
      </select>
    </label>

     
    <label v-if="validation.inputType === 'text'">
      {{$t('FormEditorLegacy.regex')}}
      <input v-model="validationRegex" type="text" :placeholder="$t('FormEditorLegacy.regex_placeholder')" :aria-invalid="!patternValid" />
      <span v-if="!patternValid" role="alert">{{ $t('FormPattern.invalid') }}</span>
    </label>

     
    <label>
      {{$t('FormEditorLegacy.min_length')}}
      <input v-model.number="validationMinLength" type="number" :placeholder="$t('FormEditorLegacy.min_length_placeholder')" />
    </label>

     
    <label>
      {{$t('FormEditorLegacy.max_length')}}
      <input v-model.number="validationMaxLength" type="number" :placeholder="$t('FormEditorLegacy.max_length_placeholder')" />
    </label>

     
    <div v-if="validation">
      <h4>{{$t('Forms.Editors.TextEditor.heading.current_validation_rules')}}</h4>
      <pre>{{ validation }}</pre>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType, computed, watch } from 'vue';
import { t } from '@/i18n';
import { isValidFormPattern } from '@/utils/safeFormPattern';

type FieldType = 'email' | 'phone' | 'date' | 'numeric' | 'fname' | 'lname' | 'fullName' | 'short' | 'long' | 'address' | 'website';
type ValidationInputType = 'email' | 'phone' | 'date' | 'numeric' | 'text';

interface TextValidation {
  inputType: ValidationInputType;
  regex?: string;
  minLength?: number;
  maxLength?: number;
}

interface TextQuestion {
  type: FieldType;
  validation?: TextValidation;
}

const fieldTypes: FieldType[] = [
  'email', 'phone', 'date', 'numeric', 'fname', 'lname', 'fullName', 'short', 'long', 'address', 'website'
];

const validationTypes: ValidationInputType[] = ['email', 'phone', 'date', 'numeric', 'text'];

const defaultValidations: Record<ValidationInputType, TextValidation> = {
  email: { inputType: 'email' },
  phone: { inputType: 'phone' },
  date: { inputType: 'date' },
  numeric: { inputType: 'numeric' },
  text: { inputType: 'text' },
};

export default defineComponent({
  name: 'TextEditor',
  props: {
    modelValue: {
      type: Object as PropType<TextQuestion>,
      required: true,
      validator: (value: TextQuestion): boolean => fieldTypes.includes(value.type),
    },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const localModelValue = computed({
      get: () => props.modelValue,
      set: (value: TextQuestion) => emit('update:modelValue', value),
    });

    const validation = computed({
      get: (): TextValidation => localModelValue.value.validation || defaultValidations.text,
      set: (value: TextValidation) => {
        localModelValue.value = { ...localModelValue.value, validation: value };
      },
    });

    const fieldType = computed({
      get: () => localModelValue.value.type,
      set: (type: FieldType) => { localModelValue.value = { ...localModelValue.value, type }; },
    });

    // Nested v-model mutations bypass the computed setter and can mutate the
    // shared fallback object when the question has no validation yet.
    const validationField = <K extends keyof TextValidation>(key: K) => computed({
      get: () => validation.value[key],
      set: (value: TextValidation[K]) => {
        validation.value = { ...validation.value, [key]: value };
      },
    });
    const validationInputType = computed({
      get: () => validation.value.inputType,
      set: (type: ValidationInputType) => {
        validation.value = { ...defaultValidations[type], ...validation.value, inputType: type };
      },
    });
    const validationRegex = validationField('regex');
    const patternValid = computed(() => isValidFormPattern(validationRegex.value || ''));
    const validationMinLength = validationField('minLength');
    const validationMaxLength = validationField('maxLength');

    const labelKeys: Record<string, string> = {
      email: 'FormQuestionPicker.email', phone: 'FormQuestionPicker.phone', date: 'FormQuestionPicker.date',
      numeric: 'FormQuestionPicker.number', fname: 'FormWizardPolish.first_name', lname: 'FormWizardPolish.last_name',
      fullName: 'FormWizardPolish.full_name', short: 'FormQuestionPicker.short', long: 'FormQuestionPicker.long',
      address: 'FormEditorLegacy.address', website: 'FormEditorLegacy.website', text: 'FormEditorLegacy.text',
    };
    const formatLabel = (str: string): string => t(labelKeys[str] ?? str);

    // Watch for changes in the type and update validation accordingly
    watch(() => localModelValue.value.type, (newType) => {
      const newValidationType = ['email', 'phone', 'date', 'numeric'].includes(newType) 
        ? newType as ValidationInputType 
        : 'text';
      validationInputType.value = newValidationType;
    });

    return {
      localModelValue,
      fieldType,
      validation,
      validationInputType,
      validationRegex,
      patternValid,
      validationMinLength,
      validationMaxLength,
      fieldTypes,
      validationTypes,
      formatLabel,
    };
  },
});
</script>

<style scoped>
.text-editor {
  --input-padding: 5px;
  --input-margin: 5px;
  --border-radius: 4px;

  margin-top: 20px;
}

label {
  display: block;
  margin-bottom: 10px;
}

select,
input {
  width: 100%;
  padding: var(--input-padding);
  margin-top: var(--input-margin);
  border-radius: var(--border-radius);
}

pre {
  background-color: #f9f9f9;
  padding: 10px;
  border-radius: var(--border-radius);
  margin-top: 15px;
}
</style>

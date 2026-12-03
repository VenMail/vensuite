<template>
    <div class="logic-editor">
      <h3>{{$t('Commons.heading.logic')}}</h3>
      <div>
        <label for="if">{{$t('Forms.Editors.LogicEditor.label.if_question_id')}}</label>
        <input v-model="logic.if" id="if" :placeholder="$t('FormEditorLegacy.question_id')" />
      </div>
      <div>
        <label for="value">{{$t('Avnac.value')}}:</label>
        <input v-model="logic.value" id="value" :placeholder="$t('FormEditorLegacy.expected_value')" />
      </div>
      <div>
        <label for="matchType">{{$t('FormEditorLegacy.match_type')}}:</label>
        <select v-model="logic.matchType">
          <option value="equal">{{$t('Commons.text.equal')}}</option>
          <option value="greater">{{$t('FormLogic.greater_than')}}</option>
          <option value="less">{{$t('Commons.text.less')}}</option>
          <option value="contains">{{$t('FormLogic.contains')}}</option>
          <option value="regex">{{$t('Commons.text.regex')}}</option>
        </select>
      </div>
      <div>
        <label for="jump">{{$t('Forms.Editors.LogicEditor.label.jump_to_question_id')}}</label>
        <input v-model="logic.jump" id="jump" :placeholder="$t('FormEditorLegacy.destination_id')" />
      </div>
    </div>
  </template>
  
  <script lang="ts">
  import { defineComponent, PropType } from "vue";
  import { Logic } from "@/types";
  
  export default defineComponent({
    name: "LogicEditor",
    props: {
      logic: {
        type: Object as PropType<Logic>,
        required: true,
      },
    },
  });
  </script>
  
  <style scoped>
  .logic-editor {
    margin-top: 20px;
  }
  
  .logic-editor div {
    margin-bottom: 10px;
  }
  
  label {
    display: block;
    font-weight: bold;
    margin-bottom: 5px;
  }
  
  input,
  select {
    padding: 5px;
    width: 100%;
    box-sizing: border-box;
  }
  </style>
  
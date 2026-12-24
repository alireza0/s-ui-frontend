<template>
  <div class="text-body-small">
    <v-chip
      v-if="inverted"
      size="x-small"
      label
    >
      {{ $t('rule.invert') }}
    </v-chip>
    <template v-if="conditions.length == 0">
      {{ $t('all') }}
    </template>
    <div
      v-for="(condition, index) in conditions"
      :key="index"
      dir="ltr"
      class="condition"
    >
      <span class="text-medium-emphasis">{{ condition.key }}<template v-if="condition.key && condition.text && !logical">:</template></span>
      {{ condition.text }}
    </div>
  </div>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import { ruleConditions } from '@/plugins/ruleSummary'

const props = defineProps<{ rule: object, actionKeys: string[] }>()

const conditions = computed(() => ruleConditions(props.rule, props.actionKeys))
const logical = computed((): boolean => (props.rule as { type?: string }).type == 'logical')
const inverted = computed((): boolean => (props.rule as { invert?: boolean }).invert === true)
</script>

<style scoped>
/* The names are left to right in every language, the column is not. */
.condition {
  width: fit-content;
}
</style>

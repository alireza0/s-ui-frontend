<template>
  <v-list-item
    v-for="option in options"
    :key="option.label"
  >
    <v-switch
      :model-value="option.on"
      color="primary"
      :label="option.label"
      hide-details
      @update:model-value="option.set($event === true)"
    />
  </v-list-item>
</template>

<script setup lang="ts">
import type { FormOption } from '@/plugins/formOptions'

defineProps<{
  options: FormOption[]
}>()
</script>

<template>
  <v-menu
    v-model="menu"
    :close-on-content-click="false"
    location="start"
  >
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="activator"
        hide-details
        variant="tonal"
      >
        {{ label }}
      </v-btn>
    </template>
    <v-card>
      <v-list>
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
      </v-list>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { FormOption } from '@/plugins/formOptions'

defineProps<{
  label: string
  options: FormOption[]
}>()

const menu = ref(false)
</script>

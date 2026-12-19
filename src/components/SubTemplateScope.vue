<template>
  <div class="mb-4">
    <v-alert
      v-if="invalidRaw"
      type="warning"
      variant="tonal"
      density="compact"
      class="mb-3"
    >
      {{ $t('setting.invalidGroupTemplates') }}
    </v-alert>

    <v-row align="center">
      <v-col
        cols="12"
        sm="6"
        md="4"
      >
        <v-select
          :model-value="modelValue"
          :items="scopeItems"
          item-title="title"
          item-value="value"
          :label="$t('setting.templateScope')"
          hide-details
          @update:model-value="onSelectScope"
        />
      </v-col>

      <v-col
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model="newGroupName"
          :label="$t('setting.addGroup')"
          :placeholder="$t('client.group')"
          hide-details
          @keyup.enter="addGroup"
        >
          <template #append-inner>
            <v-btn
              icon="mdi-plus"
              size="small"
              variant="text"
              :disabled="newGroupName.trim().length === 0"
              @click="addGroup"
            />
          </template>
        </v-text-field>
      </v-col>

      <v-col
        v-if="isGroupScope"
        cols="12"
        md="4"
        class="d-flex flex-wrap ga-2 align-center"
      >
        <v-btn
          variant="outlined"
          size="small"
          :disabled="!hasDefaultTemplate"
          @click="$emit('copy-default')"
        >
          {{ $t('setting.copyFromDefault') }}
        </v-btn>
        <v-btn
          v-if="hasCurrentOverride"
          variant="outlined"
          color="error"
          size="small"
          @click="$emit('remove-override', modelValue)"
        >
          {{ $t('setting.removeOverride') }}
        </v-btn>
      </v-col>
    </v-row>

    <v-alert
      v-if="isGroupScope && !hasCurrentOverride"
      type="info"
      variant="tonal"
      density="compact"
      class="mt-3"
    >
      {{ $t('setting.groupOverrideInherited') }}
    </v-alert>
    <div
      v-else-if="isGroupScope"
      class="text-caption text-medium-emphasis mt-2"
    >
      {{ $t('setting.groupOverrideActive') }}
    </div>

    <div
      v-if="configuredGroups.length > 0"
      class="d-flex flex-wrap ga-2 mt-2 align-center"
    >
      <span class="text-caption text-medium-emphasis">
        {{ $t('setting.groupOverride') }}:
      </span>
      <v-chip
        v-for="group in configuredGroups"
        :key="group"
        size="small"
        :color="modelValue === group ? 'primary' : undefined"
        :variant="modelValue === group ? 'flat' : 'tonal'"
        closable
        @click="$emit('update:modelValue', group)"
        @click:close="$emit('remove-override', group)"
      >
        {{ group }}
      </v-chip>
    </div>

    <v-divider class="mt-3" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { i18n } from '@/locales'

const props = defineProps<{
  modelValue: string
  groups: string[]
  configuredGroups: string[]
  hasDefaultTemplate: boolean
  invalidRaw: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'add-group': [group: string]
  'copy-default': []
  'remove-override': [group: string]
}>()

const newGroupName = ref('')

const isGroupScope = computed(() => props.modelValue.trim() !== '')
const configuredSet = computed(() => new Set(props.configuredGroups))
const hasCurrentOverride = computed(() => configuredSet.value.has(props.modelValue))

const scopeItems = computed(() => {
  const items: Array<{ title: string; value: string }> = [
    { title: i18n.global.t('setting.defaultGlobal'), value: '' },
  ]
  const seen = new Set<string>()
  const allGroups = [...props.groups]
  if (props.modelValue.trim() !== '' && !allGroups.includes(props.modelValue)) {
    allGroups.push(props.modelValue)
    allGroups.sort()
  }
  for (const group of allGroups) {
    if (seen.has(group)) continue
    seen.add(group)
    const label = configuredSet.value.has(group)
      ? `${group} (${i18n.global.t('setting.groupOverride')})`
      : group
    items.push({ title: label, value: group })
  }
  return items
})

function onSelectScope(value: string | null) {
  emit('update:modelValue', value ?? '')
}

function addGroup() {
  const trimmed = newGroupName.value.trim()
  if (trimmed === '') return
  emit('add-group', trimmed)
  emit('update:modelValue', trimmed)
  newGroupName.value = ''
}
</script>

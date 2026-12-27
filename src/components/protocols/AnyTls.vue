<template>
  <v-card>
    <v-card-subtitle v-if="direction != 'out_json'">
      AnyTls
    </v-card-subtitle>
    <v-row v-if="direction == 'in'">
      <v-col
        v-if="shown(data, 'padding_scheme')"
        cols="12"
        sm="8"
      >
        <v-textarea
          v-model="padding_scheme"
          label="Padding scheme"
          :placeholder="DefaultPaddingScheme.join('\n')"
          persistent-placeholder
          auto-grow
          hide-details
        />
        <v-btn-toggle
          :model-value="schemeMode"
          mandatory
          density="compact"
          variant="outlined"
          class="mt-3"
        >
          <v-btn
            value="default"
            size="small"
            @click="useDefaultScheme"
          >
            {{ $t('types.anytls.paddingDefault') }}
          </v-btn>
          <v-btn
            value="random"
            size="small"
            @click="useRandomScheme"
          >
            {{ $t('types.anytls.paddingRandom') }}
          </v-btn>
          <v-btn
            value="custom"
            size="small"
            disabled
          >
            {{ $t('types.anytls.paddingCustom') }}
          </v-btn>
        </v-btn-toggle>
      </v-col>
    </v-row>
    <v-row v-else>
      <v-col
        v-if="direction == 'out'"
        cols="12"
        sm="8"
      >
        <v-text-field
          v-model="data.password"
          :label="$t('types.pw')"
          hide-details
        />
      </v-col>
      <v-col
        v-if="shown(data, 'idle_session_check_interval')"
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model.number="idleInterval"
          :label="$t('types.anytls.idleInterval')"
          type="number"
          min="0"
          hide-details
          :suffix="$t('date.s')"
        />
      </v-col>
      <v-col
        v-if="shown(data, 'idle_session_timeout')"
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model.number="idleTimeout"
          :label="$t('types.anytls.idleTimeout')"
          type="number"
          min="0"
          hide-details
          :suffix="$t('date.s')"
        />
      </v-col>
      <v-col
        v-if="shown(data, 'min_idle_session')"
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model.number="minIdle"
          :label="$t('types.anytls.minIdle')"
          type="number"
          min="0"
          hide-details
        />
      </v-col>
    </v-row>
    <v-card-actions>
      <v-spacer />
      <OptionsMenu
        :label="$t('optionsOf', { name: 'AnyTLS' })"
        :options="menuOptions"
      />
    </v-card-actions>
  </v-card>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Inbound } from '@/types/inbounds'
import { Outbound } from '@/types/outbounds'
import { DefaultPaddingScheme, generatePaddingScheme, paddingSchemeMode } from '@/plugins/paddingScheme'
import OptionsMenu from '@/components/OptionsMenu.vue'
import { FormOption, fieldOption, shown } from '@/plugins/formOptions'
import { i18n } from '@/locales'

// One form serves both directions: the inbound side carries the padding
// scheme, the outbound side the password and the idle session tuning.
interface AnyTlsData {
  padding_scheme?: string[]
  password?: string
  idle_session_check_interval?: string
  idle_session_timeout?: string
  min_idle_session?: number
}

// The parent owns the object and this component edits it in place, so it is a
// model rather than a plain prop.
const model = defineModel<Inbound | Outbound>('data', { required: true })

// The parent holds a union and picks this component with a v-if on the type,
// which the template checker cannot follow, so narrow once here. The computed
// returns the same object, so edits still reach the parent.
const data = computed(() => model.value as unknown as AnyTlsData)

const props = defineProps<{
  direction: 'in' | 'out' | 'out_json'
}>()

const padding_scheme = computed({
  get: (): string => {
    const scheme = data.value.padding_scheme
    return scheme && scheme.length > 0 ? scheme.join("\n") : ''
  },
  set: (v: string) => { data.value.padding_scheme = v.length > 0 ? v.split("\n") : undefined },
})

// The scheme switch under the textarea. Its state is derived from the text:
// an empty field -- which means the core default -- and the library scheme
// itself read as "default", a scheme in the generator's shape reads as
// "random", and anything else was written or edited by hand and reads as
// "custom". Picking Default clears the field instead of freezing today's
// library scheme into the config, so the inbound keeps following the core
// default when the library's default changes; picking Random rolls a fresh
// generated scheme. Custom is a state, not an action, so its button is
// disabled. The textarea stays editable either way, and clearing the field
// is a real choice that nothing rewrites.
const schemeMode = computed(() => paddingSchemeMode(data.value.padding_scheme))
const useDefaultScheme = () => { data.value.padding_scheme = undefined }
const useRandomScheme = () => { data.value.padding_scheme = generatePaddingScheme() }

const idleInterval = computed({
  get: (): number => {
    const v = data.value.idle_session_check_interval
    return v && v.length > 0 ? parseInt(v.replace('s', '')) : 30
  },
  set: (v: number) => { data.value.idle_session_check_interval = v && v >= 0 ? `${v}s` : undefined },
})

const idleTimeout = computed({
  get: (): number => {
    const v = data.value.idle_session_timeout
    return v && v.length > 0 ? parseInt(v.replace('s', '')) : 30
  },
  set: (v: number) => { data.value.idle_session_timeout = v && v >= 0 ? `${v}s` : undefined },
})

const minIdle = computed({
  get: (): number => data.value.min_idle_session != undefined ? data.value.min_idle_session : 0,
  set: (v: number) => { data.value.min_idle_session = v > 0 ? v : undefined },
})

const menuOptions = computed((): FormOption[] => [
  ...(props.direction == 'in' ? [
    fieldOption(data.value, 'Padding scheme', 'padding_scheme'),
  ] : []),
  ...(props.direction != 'in' ? [
    fieldOption(data.value, i18n.global.t('types.anytls.idleInterval'), 'idle_session_check_interval', '30s'),
    fieldOption(data.value, i18n.global.t('types.anytls.idleTimeout'), 'idle_session_timeout', '30s'),
    fieldOption(data.value, i18n.global.t('types.anytls.minIdle'), 'min_idle_session', 0),
  ] : []),
])
</script>

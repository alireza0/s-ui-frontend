<template>
  <v-card :subtitle="$t('pages.basics')">
    <v-row>
      <v-col
        v-if="type == inTypes.SOCKS"
        cols="12"
        sm="6"
        md="4"
      >
        <v-select
          v-model="inData.out_json.version"
          hide-details
          :items="['4','4a','5']"
          :label="$t('version')"
        />
      </v-col>
      <v-col
        v-if="needNetwork && shown(inData.out_json, 'network')"
        cols="12"
        sm="6"
        md="4"
      >
        <Network :data="inData.out_json" />
      </v-col>
      <v-col
        v-if="needUot && shown(inData.out_json, 'udp_over_tcp')"
        cols="12"
        sm="6"
        md="4"
      >
        <UoT :data="inData.out_json" />
      </v-col>
      <v-col
        v-if="type == inTypes.HTTP && shown(inData.out_json, 'path')"
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model="inData.out_json.path"
          :label="$t('transport.path')"
          hide-details
        />
      </v-col>
      <v-col
        v-if="(type == inTypes.VMess || type == inTypes.VLESS) && shown(inData.out_json, 'packet_encoding')"
        cols="12"
        sm="6"
        md="4"
      >
        <v-select
          v-model="packet_encoding"
          hide-details
          :label="$t('types.vless.udpEnc')"
          :items="['none','packetaddr','xudp']"
        />
      </v-col>
      <template v-if="type == inTypes.VMess">
        <v-col
          v-if="shown(inData.out_json, 'security')"
          cols="12"
          sm="6"
          md="4"
        >
          <v-select
            v-model="inData.out_json.security"
            hide-details
            :label="$t('types.vmess.security')"
            :items="vmessSecurities"
          />
        </v-col>
        <v-col
          v-if="shown(inData.out_json, 'global_padding')"
          cols="12"
          sm="6"
          md="4"
        >
          <v-switch
            v-model="inData.out_json.global_padding"
            color="primary"
            :label="$t('types.vmess.globalPadding')"
            hide-details
          />
        </v-col>
        <v-col
          v-if="shown(inData.out_json, 'authenticated_length')"
          cols="12"
          sm="6"
          md="4"
        >
          <v-switch
            v-model="inData.out_json.authenticated_length"
            color="primary"
            :label="$t('types.vmess.authLen')"
            hide-details
          />
        </v-col>
      </template>
      <!-- The QUIC stream window; recv_window was hysteria's own name for it. -->
      <v-col
        v-if="type == inTypes.Hysteria && shown(inData.out_json, 'stream_receive_window')"
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model="hysteriaStreamWindow"
          :label="$t('quic.streamWindow')"
          placeholder="8mb"
          hide-details
          clearable
        />
      </v-col>
      <v-col
        v-if="type == inTypes.Hysteria2 && shown(inData.out_json, 'bbr_profile')"
        cols="12"
        sm="6"
        md="4"
      >
        <v-select
          v-model="inData.out_json.bbr_profile"
          :items="['conservative', 'standard', 'aggressive']"
          :label="$t('types.hy.bbrProfile')"
          hide-details
        />
      </v-col>
      <v-col
        v-if="type == inTypes.Hysteria2 && shown(inData.out_json, 'disable_chrome_parrot')"
        cols="12"
        sm="6"
        md="4"
      >
        <v-switch
          v-model="inData.out_json.disable_chrome_parrot"
          color="primary"
          :label="$t('types.hy.noChromeParrot')"
          hide-details
        />
      </v-col>
      <template v-if="type == inTypes.TUIC">
        <v-col
          v-if="shown(inData.out_json, 'udp_relay_mode')"
          cols="12"
          sm="6"
          md="4"
        >
          <v-select
            v-model="inData.out_json.udp_relay_mode"
            hide-details
            label="UDP Relay Mode"
            :items="['native', 'quic']"
            clearable
            @click:clear="inData.out_json.udp_relay_mode = undefined"
          />
        </v-col>
        <v-col
          v-if="shown(inData.out_json, 'udp_over_stream')"
          cols="12"
          sm="6"
          md="4"
        >
          <v-switch
            v-model="inData.out_json.udp_over_stream"
            color="primary"
            label="UDP Over Stream"
            hide-details
          />
        </v-col>
      </template>
    </v-row>
    <v-row v-if="viaRealm">
      <v-col
        v-if="realmTokenOption.on"
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model="realmToken"
          :label="$t('types.hy.clientToken')"
          hide-details
        />
      </v-col>
    </v-row>
    <v-row v-else-if="isHysteria && portHopping.on">
      <v-col
        cols="12"
        sm="8"
      >
        <v-text-field
          v-model="server_ports"
          :label="$t('rule.portRange') + ' ' + $t('commaSeparated')"
        />
      </v-col>
      <v-col
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model.number="hop_interval"
          :label="$t('types.hy.hopInterval')"
          type="number"
          min="0"
          :suffix="$t('date.s')"
        />
      </v-col>
      <v-col
        v-if="type == inTypes.Hysteria2"
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model.number="hop_interval_max"
          :label="$t('types.hy.hopIntervalMax')"
          type="number"
          min="0"
          :suffix="$t('date.s')"
        />
      </v-col>
    </v-row>
    <v-alert
      v-if="type == inTypes.Hysteria2 && !viaRealm && portHopping.on && hopConflict"
      type="warning"
      variant="tonal"
      density="compact"
      class="my-2"
    >
      {{ $t('types.hy.hopConflict') }}
    </v-alert>
    <v-alert
      v-if="type == inTypes.TUIC && inData.out_json.udp_over_stream && inData.out_json.udp_relay_mode"
      type="warning"
      variant="tonal"
      density="compact"
      class="my-2"
    >
      {{ $t('types.tuic.udpConflict') }}
    </v-alert>
    <Headers
      v-if="type == inTypes.HTTP"
      :data="inData.out_json"
    />
    <AnyTls
      v-if="type == inTypes.AnyTls"
      :data="outJson"
      direction="out_json"
    />
    <Naive
      v-if="type == inTypes.Naive"
      :data="outJson"
      direction="out_json"
    />
    <v-card-actions v-if="clientOptions.length > 0">
      <v-spacer />
      <OptionsMenu
        :label="$t('optionsOf', { name: typeName })"
        :options="clientOptions"
      />
    </v-card-actions>
  </v-card>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { InTypes, Inbound } from '@/types/inbounds'
import { Outbound } from '@/types/outbounds'
import { durationSeconds, hopIntervalConflict } from '@/plugins/hopInterval'
import OptionsMenu from './OptionsMenu.vue'
import { FormOption, fieldOption, shown } from '@/plugins/formOptions'
import { i18n } from '@/locales'
import Network from './Network.vue'
import UoT from './UoT.vue'
import Headers from './Headers.vue'
import AnyTls from './protocols/AnyTls.vue'
import Naive from './protocols/Naive.vue'

// The outbound sing-box config this inbound hands to its clients: only the
// fields the panel lets the operator override are listed here.
interface OutJsonFields {
  version?: string
  path?: string
  network?: string
  udp_over_tcp?: { enabled: boolean, version: number }
  headers?: Record<string, string | string[]>
  security?: string
  global_padding?: boolean
  authenticated_length?: boolean
  packet_encoding?: string
  stream_receive_window?: number | string
  server_ports?: string[]
  hop_interval?: string
  hop_interval_max?: string
  bbr_profile?: string
  disable_chrome_parrot?: boolean
  udp_relay_mode?: 'native' | 'quic'
  udp_over_stream?: boolean
  realm?: { token?: string }
}

interface OutJsonHolder {
  out_json: OutJsonFields
}

// The parent owns the object and this component edits it in place, so it is a
// model rather than a plain prop.
const model = defineModel<Inbound>('inData', { required: true })

// The parent holds a union and out_json is untyped on it, so narrow once here.
// The computed returns the same object, so edits still reach the parent.
const inData = computed(() => model.value as unknown as OutJsonHolder)

const props = defineProps<{
  type: string
}>()

// AnyTls and Naive take a whole outbound; they edit the very same object.
const outJson = computed(() => inData.value.out_json as unknown as Outbound)

const inTypes = InTypes

const vmessSecurities = [
  "auto",
  "none",
  "zero",
  "aes-128-gcm",
  "aes-128-ctr",
  "chacha20-poly1305",
]

const haveNetwork: string[] = [
  InTypes.SOCKS,
  InTypes.Shadowsocks,
  InTypes.VMess,
  InTypes.Trojan,
  InTypes.Hysteria,
  InTypes.VLESS,
  InTypes.TUIC,
  InTypes.Hysteria2,
]

const havUoT: string[] = [
  InTypes.SOCKS,
  InTypes.Shadowsocks,
]

// Takes a number or a string with a unit ("8mb"); an empty value is
// removed, since sing-box rejects "" for a byte size.
const hysteriaStreamWindow = computed({
  get: (): string => String(inData.value.out_json.stream_receive_window ?? ''),
  set: (v: string) => {
    const trimmed = (v ?? '').trim()
    if (trimmed) inData.value.out_json.stream_receive_window = trimmed
    else inData.value.out_json.stream_receive_window = undefined
  },
})

// The rest of the client's realm is copied from the inbound when it is saved;
// only a token of the clients' own is set here.
const viaRealm = computed((): boolean => props.type == InTypes.Hysteria2 && (model.value as { realm?: object }).realm != undefined)

const realmToken = computed({
  get: (): string => inData.value.out_json.realm?.token ?? '',
  set: (v: string) => {
    inData.value.out_json.realm = { ...inData.value.out_json.realm, token: v || undefined }
  },
})

const needNetwork = computed((): boolean => haveNetwork.includes(props.type))

const needUot = computed((): boolean => havUoT.includes(props.type))

const packet_encoding = computed({
  get: () => inData.value.out_json.packet_encoding != undefined ? inData.value.out_json.packet_encoding : 'none',
  set: (v: string) => { inData.value.out_json.packet_encoding = v != "none" ? v : undefined },
})

const server_ports = computed({
  get: (): string | never[] => inData.value.out_json.server_ports?.join(',') ?? [],
  set: (v: string) => { inData.value.out_json.server_ports = v.length > 0 ? v.split(',') : [] },
})

const hop_interval = computed({
  get: () => inData.value.out_json.hop_interval ? parseInt(inData.value.out_json.hop_interval.replace('s', '')) : 0,
  set: (v: number) => { inData.value.out_json.hop_interval = v > 0 ? v + 's' : undefined },
})

const hop_interval_max = computed({
  get: (): number => durationSeconds(inData.value.out_json.hop_interval_max),
  set: (v: number) => { inData.value.out_json.hop_interval_max = v > 0 ? v + 's' : undefined },
})

const isHysteria = computed((): boolean => props.type == InTypes.Hysteria || props.type == InTypes.Hysteria2)

const portHopping = computed((): FormOption => fieldOption(inData.value.out_json, i18n.global.t('rule.portRange'), 'server_ports', [], ['hop_interval', 'hop_interval_max']))

const realmTokenOption = computed((): FormOption => ({
  label: i18n.global.t('types.hy.clientToken'),
  on: shown(inData.value.out_json.realm ?? {}, 'token'),
  set: (on) => {
    if (on) realmToken.value = ''
    else delete inData.value.out_json.realm?.token
  },
}))

const typeName = computed((): string => Object.entries(InTypes).find(([, type]) => type == props.type)?.[0] ?? '')

const clientOptions = computed((): FormOption[] => {
  const option = (label: string, key: string, initial?: unknown) => fieldOption(inData.value.out_json, label, key, initial)
  const t = i18n.global.t
  const options: FormOption[] = []
  if (needNetwork.value) options.push(option(t('network'), 'network'))
  if (needUot.value) options.push(option('UDP over TCP', 'udp_over_tcp', { enabled: true, version: 2 }))
  switch (props.type) {
    case InTypes.HTTP:
      options.push(option(t('transport.path'), 'path', ''))
      break
    case InTypes.VLESS:
      options.push(option(t('types.vless.udpEnc'), 'packet_encoding'))
      break
    case InTypes.VMess:
      options.push(
        option(t('types.vless.udpEnc'), 'packet_encoding'),
        option(t('types.vmess.security'), 'security', 'auto'),
        option(t('types.vmess.globalPadding'), 'global_padding', true),
        option(t('types.vmess.authLen'), 'authenticated_length', true),
      )
      break
    case InTypes.TUIC:
      options.push(
        option('UDP Relay Mode', 'udp_relay_mode', 'native'),
        option('UDP Over Stream', 'udp_over_stream', true),
      )
      break
    case InTypes.Hysteria:
      options.push(option(t('quic.streamWindow'), 'stream_receive_window'), portHopping.value)
      break
    case InTypes.Hysteria2:
      options.push(
        viaRealm.value ? realmTokenOption.value : portHopping.value,
        option(t('types.hy.bbrProfile'), 'bbr_profile', 'standard'),
        option(t('types.hy.noChromeParrot'), 'disable_chrome_parrot', true),
      )
      break
  }
  return options
})

const hopConflict = computed((): boolean => hopIntervalConflict(inData.value.out_json.hop_interval, inData.value.out_json.hop_interval_max))
</script>

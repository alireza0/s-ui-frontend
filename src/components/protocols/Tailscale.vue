<template>
  <v-card subtitle="Tailscale">
    <v-row>
      <v-col
        v-if="shown(data, 'ephemeral')"
        cols="12"
        sm="6"
        md="4"
      >
        <v-switch
          v-model="data.ephemeral"
          color="primary"
          :label="$t('types.ts.ephemeral')"
        />
      </v-col>
      <v-col
        v-if="shown(data, 'accept_routes')"
        cols="12"
        sm="6"
        md="4"
      >
        <v-switch
          v-model="data.accept_routes"
          color="primary"
          :label="$t('types.ts.acceptRoutes')"
        />
      </v-col>
    </v-row>
    <v-alert
      v-if="exitNodeConflict"
      type="warning"
      variant="tonal"
      density="compact"
      class="mb-4"
    >
      {{ $t('types.ts.exitNodeConflict') }}
    </v-alert>
    <v-row v-if="optionStateDir">
      <v-col
        cols="12"
        sm="8"
      >
        <v-text-field
          v-model="data.state_directory"
          :label="$t('types.ts.stateDir')"
        />
      </v-col>
    </v-row>
    <v-row v-if="optionAuth">
      <v-col
        cols="12"
        sm="8"
      >
        <v-text-field
          v-model="data.auth_key"
          :label="$t('types.ts.authKey')"
        />
      </v-col>
    </v-row>
    <v-row v-if="optionCtrlUrl">
      <v-col
        cols="12"
        sm="8"
      >
        <v-text-field
          v-model="data.control_url"
          :label="$t('types.ts.controlUrl')"
        />
      </v-col>
    </v-row>
    <v-row>
      <v-col
        v-if="optionHostname"
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model="data.hostname"
          :label="$t('types.ts.hostname')"
        />
      </v-col>
      <v-col
        v-if="optionUdpTimeout"
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model.number="udpTimeout"
          type="number"
          min="1"
          :suffix="$t('date.s')"
          :label="$t('types.ts.udpTimeout')"
        />
      </v-col>
    </v-row>
    <v-row v-if="optionExitNode">
      <v-col
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model="data.exit_node"
          :label="$t('types.ts.exitNode')"
        />
      </v-col>
      <v-col
        cols="12"
        sm="6"
        md="4"
      >
        <v-switch
          v-model="data.exit_node_allow_lan_access"
          color="primary"
          :label="$t('types.ts.allowLanAccess')"
        />
      </v-col>
    </v-row>
    <v-row v-if="optionRelay">
      <v-col
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model.number="data.relay_server_port"
          type="number"
          min="0"
          :label="$t('types.ts.relayServerPort')"
          hide-details
        />
      </v-col>
      <v-col
        cols="12"
        sm="8"
      >
        <v-text-field
          v-model="relay_endpoints"
          :label="$t('types.ts.relayEndpoints') + ' ' + $t('commaSeparated')"
          hide-details
        />
      </v-col>
    </v-row>
    <v-row v-if="optionSysIf">
      <v-col
        cols="12"
        sm="6"
        md="4"
      >
        <v-switch
          v-model="data.system_interface"
          color="primary"
          :label="$t('types.ts.systemInterface')"
        />
      </v-col>
      <v-col
        v-if="data.system_interface"
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model="data.system_interface_name"
          :label="$t('types.ts.sysIfName')"
          hide-details
        />
      </v-col>
      <v-col
        v-if="data.system_interface"
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model.number="data.system_interface_mtu"
          type="number"
          min="0"
          :label="$t('types.ts.sysIfMtu')"
          hide-details
        />
      </v-col>
    </v-row>
    <v-row v-if="optionAdvRoutes">
      <v-col
        cols="12"
        sm="8"
      >
        <v-text-field
          v-model="advertise_routes"
          :label="$t('types.ts.advRoutes') + ' ' + $t('commaSeparated')"
        />
      </v-col>
    </v-row>
    <v-row v-if="optionAdvExitNode">
      <v-col
        cols="12"
        sm="6"
        md="4"
      >
        <v-switch
          v-model="data.advertise_exit_node"
          color="primary"
          :label="$t('types.ts.advExitNode')"
        />
      </v-col>
    </v-row>
    <v-row v-if="optionAdvTags">
      <v-col
        cols="12"
        sm="8"
      >
        <v-combobox
          v-model="data.advertise_tags"
          :label="$t('types.ts.advTags')"
          placeholder="tag:server"
          chips
          closable-chips
          multiple
        />
      </v-col>
    </v-row>
    <v-row v-if="optionListenPort">
      <v-col
        cols="12"
        sm="6"
        md="4"
      >
        <v-text-field
          v-model="listenPort"
          type="number"
          min="0"
          max="65535"
          :label="$t('types.ts.listenPort')"
        />
      </v-col>
    </v-row>
    <v-row v-if="optionSsh">
      <v-col
        v-for="key in sshRestrictions"
        :key="key"
        cols="12"
        sm="6"
        md="4"
      >
        <v-switch
          :model-value="sshOptions[key] ?? false"
          color="primary"
          :label="'SSH: ' + $t('types.ts.ssh.' + key)"
          @update:model-value="setSshRestriction(key, $event)"
        />
      </v-col>
    </v-row>
    <v-row v-if="optionTaildrop">
      <v-col
        cols="12"
        sm="8"
      >
        <v-text-field
          v-model="data.taildrop_directory"
          :label="$t('types.ts.taildropDir')"
        />
      </v-col>
    </v-row>
    <v-card-actions>
      <v-spacer />
      <v-menu
        v-model="menu"
        :close-on-content-click="false"
        location="start"
      >
        <template #activator="{ props }">
          <v-btn
            v-bind="props"
            hide-details
            variant="tonal"
          >
            {{ $t('types.ts.options') }}
          </v-btn>
        </template>
        <v-card>
          <v-list>
            <v-list-item>
              <v-switch
                v-model="optionStateDir"
                color="primary"
                :label="$t('types.ts.stateDir')"
                hide-details
              />
            </v-list-item>
            <v-list-item>
              <v-switch
                v-model="optionAuth"
                color="primary"
                :label="$t('types.ts.authKey')"
                hide-details
              />
            </v-list-item>
            <v-list-item>
              <v-switch
                v-model="optionCtrlUrl"
                color="primary"
                :label="$t('types.ts.controlUrl')"
                hide-details
              />
            </v-list-item>
            <v-list-item>
              <v-switch
                v-model="optionHostname"
                color="primary"
                :label="$t('types.ts.hostname')"
                hide-details
              />
            </v-list-item>
            <v-list-item>
              <v-switch
                v-model="optionExitNode"
                color="primary"
                :label="$t('types.ts.exitNode')"
                hide-details
              />
            </v-list-item>
            <v-list-item>
              <v-switch
                v-model="optionRelay"
                color="primary"
                :label="$t('types.ts.relayServer')"
                hide-details
              />
            </v-list-item>
            <v-list-item>
              <v-switch
                v-model="optionSysIf"
                color="primary"
                :label="$t('types.ts.systemInterface')"
                hide-details
              />
            </v-list-item>
            <v-list-item>
              <v-switch
                v-model="optionAdvRoutes"
                color="primary"
                :label="$t('types.ts.advRoutes')"
                hide-details
              />
            </v-list-item>
            <v-list-item>
              <v-switch
                v-model="optionAdvExitNode"
                color="primary"
                :label="$t('types.ts.advExitNode')"
                hide-details
              />
            </v-list-item>
            <v-list-item>
              <v-switch
                v-model="optionAdvTags"
                color="primary"
                :label="$t('types.ts.advTags')"
                hide-details
              />
            </v-list-item>
            <v-list-item>
              <v-switch
                v-model="optionListenPort"
                color="primary"
                :label="$t('types.ts.listenPort')"
                hide-details
              />
            </v-list-item>
            <v-list-item>
              <v-switch
                v-model="optionSsh"
                color="primary"
                :label="$t('types.ts.sshServer')"
                hide-details
              />
            </v-list-item>
            <v-list-item>
              <v-switch
                v-model="optionTaildrop"
                color="primary"
                :label="$t('types.ts.taildropDir')"
                hide-details
              />
            </v-list-item>
            <v-list-item>
              <v-switch
                v-model="optionUdpTimeout"
                color="primary"
                :label="$t('types.ts.udpTimeout')"
                hide-details
              />
            </v-list-item>
            <OptionItems :options="menuOptions" />
          </v-list>
        </v-card>
      </v-menu>
    </v-card-actions>
  </v-card>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { Endpoint, TailscaleSshServer } from '@/types/endpoints'
import OptionItems from '@/components/OptionItems.vue'
import { FormOption, fieldOption, shown } from '@/plugins/formOptions'
import { i18n } from '@/locales'

// Only the Tailscale endpoint fields this form reads or writes.
interface TailscaleData {
  state_directory?: string
  auth_key?: string
  control_url?: string
  ephemeral?: boolean
  hostname?: string
  accept_routes?: boolean
  exit_node?: string
  exit_node_allow_lan_access?: boolean
  advertise_routes?: string[]
  advertise_exit_node?: boolean
  advertise_tags?: string[]
  listen_port?: number
  ssh_server?: boolean | TailscaleSshServer
  taildrop_directory?: string
  relay_server_port?: number
  relay_server_static_endpoints?: string[]
  system_interface?: boolean
  system_interface_name?: string
  system_interface_mtu?: number
  udp_timeout?: string
}

// The parent owns the object and this component edits it in place, so it is a
// model rather than a plain prop.
const model = defineModel<Endpoint>('data', { required: true })

// The parent holds a union and picks this component with a v-if on the type,
// which the template checker cannot follow, so narrow once here. The computed
// returns the same object, so edits still reach the parent.
const data = computed(() => model.value as unknown as TailscaleData)

const menu = ref(false)

const optionStateDir = computed({
  get: (): boolean => data.value.state_directory !== undefined,
  set: (v: boolean) => { data.value.state_directory = v ? "$HOME/.tailscale" : undefined },
})

const optionAuth = computed({
  get: (): boolean => data.value.auth_key !== undefined,
  set: (v: boolean) => { data.value.auth_key = v ? "" : undefined },
})

const optionCtrlUrl = computed({
  get: (): boolean => data.value.control_url !== undefined,
  set: (v: boolean) => { data.value.control_url = v ? "https://controlplane.tailscale.com" : undefined },
})

const optionHostname = computed({
  get: (): boolean => data.value.hostname !== undefined,
  set: (v: boolean) => { data.value.hostname = v ? "localhost" : undefined },
})

const optionExitNode = computed({
  get: (): boolean => data.value.exit_node !== undefined,
  set: (v: boolean) => {
    if (v) {
      data.value.exit_node = ""
    } else {
      delete data.value.exit_node
      delete data.value.exit_node_allow_lan_access
    }
  },
})

const optionAdvRoutes = computed({
  get: (): boolean => data.value.advertise_routes !== undefined,
  set: (v: boolean) => {
    if (v) {
      data.value.advertise_routes = []
    } else {
      delete data.value.advertise_routes
    }
  },
})

// sing-box refuses to start an endpoint that is an exit node and uses one.
const exitNodeConflict = computed((): boolean => !!data.value.advertise_exit_node && !!data.value.exit_node)

const optionAdvExitNode = computed({
  get: (): boolean => data.value.advertise_exit_node !== undefined,
  set: (v: boolean) => { data.value.advertise_exit_node = v ? true : undefined },
})

const optionAdvTags = computed({
  get: (): boolean => data.value.advertise_tags !== undefined,
  set: (v: boolean) => { data.value.advertise_tags = v ? [] : undefined },
})

const optionListenPort = computed({
  get: (): boolean => data.value.listen_port !== undefined,
  set: (v: boolean) => { data.value.listen_port = v ? 41641 : undefined },
})

// A cleared field has to leave as 0 (pick a port automatically), not as "".
const listenPort = computed({
  get: (): number => data.value.listen_port ?? 0,
  set: (v: number | string) => { data.value.listen_port = Number(v) || 0 },
})

const sshRestrictions = ['disable_pty', 'disable_sftp', 'disable_forwarding'] as const

// sing-box accepts a bare boolean as well as the object.
const sshOptions = computed((): TailscaleSshServer => {
  const ssh = data.value.ssh_server
  return typeof ssh === 'object' && ssh !== null ? ssh : { enabled: ssh === true }
})

const optionSsh = computed({
  get: (): boolean => sshOptions.value.enabled === true,
  set: (v: boolean) => { data.value.ssh_server = v ? { ...sshOptions.value, enabled: true } : undefined },
})

const setSshRestriction = (key: typeof sshRestrictions[number], v: boolean | null) => {
  data.value.ssh_server = { ...sshOptions.value, [key]: v === true }
}

const optionTaildrop = computed({
  get: (): boolean => data.value.taildrop_directory !== undefined,
  set: (v: boolean) => { data.value.taildrop_directory = v ? "Taildrop" : undefined },
})

const optionRelay = computed({
  get: (): boolean => data.value.relay_server_port !== undefined || (data.value.relay_server_static_endpoints?.length ?? 0) > 0,
  set: (v: boolean) => {
    if (v) {
      data.value.relay_server_port = 0
      data.value.relay_server_static_endpoints = []
    } else {
      delete data.value.relay_server_port
      delete data.value.relay_server_static_endpoints
    }
  },
})

const optionSysIf = computed({
  get: (): boolean => data.value.system_interface !== undefined,
  set: (v: boolean) => {
    if (v) {
      data.value.system_interface = false
    } else {
      delete data.value.system_interface
      delete data.value.system_interface_name
      delete data.value.system_interface_mtu
    }
  },
})

const optionUdpTimeout = computed({
  get: (): boolean => data.value.udp_timeout !== undefined,
  set: (v: boolean) => { data.value.udp_timeout = v ? '30s' : undefined },
})

const udpTimeout = computed({
  get: (): string => data.value.udp_timeout ? data.value.udp_timeout.replace('s','') : '',
  set: (v: number) => { data.value.udp_timeout = v>1 ? v + 's' : '30s' },
})

const advertise_routes = computed({
  get: (): string => data.value.advertise_routes?.join(',') ?? "",
  set: (v: string) => { data.value.advertise_routes = v.length > 0 ? v.split(',') : [] },
})

const relay_endpoints = computed({
  get: (): string => data.value.relay_server_static_endpoints?.join(',') ?? "",
  set: (v: string) => { data.value.relay_server_static_endpoints = v.length > 0 ? v.split(',') : [] },
})

const menuOptions = computed((): FormOption[] => [
  fieldOption(data.value, i18n.global.t('types.ts.ephemeral'), 'ephemeral', true),
  fieldOption(data.value, i18n.global.t('types.ts.acceptRoutes'), 'accept_routes', true),
])
</script>

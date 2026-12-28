<template>
  <DnsVue
    v-model="dnsModal.visible"
    :visible="dnsModal.visible"
    :saving="saving"
    :index="dnsModal.index"
    :data="dnsModal.data"
    :ts-tags="tsTags"
    :oc-tags="ocTags"
    :ovpn-tags="ovpnTags"
    :rslvd-tags="rslvdTags"
    @close="closeDnsModal"
    @save="saveDnsModal"
  />
  <DnsRuleVue
    v-model="dnsRuleModal.visible"
    :visible="dnsRuleModal.visible"
    :saving="saving"
    :index="dnsRuleModal.index"
    :data="dnsRuleModal.data"
    :name="dnsRuleModal.name"
    :clients="clients"
    :in-tags="inboundTags"
    :server-tags="dnsServerTags"
    :rule-sets="ruleSets"
    @close="closeDnsRuleModal"
    @save="saveDnsRuleModal"
  />
  <v-row>
    <v-col
      cols="12"
      justify="center"
      align="center"
    >
      <v-btn
        color="primary"
        style="margin: 0 5px;"
        @click="showDnsModal(-1)"
      >
        {{ $t('dns.add') }}
      </v-btn>
      <v-btn
        color="primary"
        style="margin: 0 5px;"
        @click="showDnsRuleModal(-1)"
      >
        {{ $t('dns.rule.add') }}
      </v-btn>
    </v-col>
  </v-row>
  <v-row>
    <v-col
      class="v-card-subtitle"
      cols="12"
    >
      {{ $t('pages.basics') }}
    </v-col>
    <v-col cols="12">
      <v-row>
        <v-col
          cols="12"
          sm="6"
          md="3"
          lg="2"
        >
          <v-select
            v-model="finalDns"
            hide-details
            :label="$t('dns.final')"
            :items="[ {title: $t('dns.firstServer'), value: ''}, ...dnsServerTags]"
          />
        </v-col>
        <v-col
          v-if="shown(dns, 'strategy')"
          cols="12"
          sm="6"
          md="3"
          lg="2"
        >
          <v-select
            v-model="dns.strategy"
            hide-details
            :label="$t('dns.domainStrategy')"
            clearable
            :items="['prefer_ipv4','prefer_ipv6','ipv4_only','ipv6_only']"
            @click:clear="dns.strategy = undefined"
          />
        </v-col>
        <v-col
          v-if="shown(dns, 'client_subnet')"
          cols="12"
          sm="6"
          md="3"
          lg="2"
        >
          <v-text-field
            v-model="dns.client_subnet"
            hide-details
            clearable
            :label="$t('dns.rule.action.clientSubnet')"
            @click:clear="dns.client_subnet = undefined"
          />
        </v-col>
        <v-col
          v-if="shown(dns, 'cache_capacity')"
          cols="auto"
        >
          <v-text-field
            v-model.number="dns.cache_capacity"
            type="number"
            min="1024"
            hide-details
            clearable
            :label="$t('dns.cacheCapacity')"
            @click:clear="dns.cache_capacity = undefined"
          />
        </v-col>
        <v-col
          v-if="shown(dns, 'disable_cache')"
          cols="auto"
        >
          <v-checkbox
            v-model="dns.disable_cache"
            hide-details
            :label="$t('dns.disableCache')"
          />
        </v-col>
        <v-col
          v-if="shown(dns, 'disable_expire')"
          cols="auto"
        >
          <v-checkbox
            v-model="dns.disable_expire"
            hide-details
            :label="$t('dns.disableExpire')"
          />
        </v-col>
        <v-col
          v-if="shown(dns, 'reverse_mapping')"
          cols="auto"
        >
          <v-checkbox
            v-model="dns.reverse_mapping"
            hide-details
            :label="$t('dns.reverseMapping')"
          />
        </v-col>
        <v-col
          v-if="dns.optimistic != undefined"
          cols="auto"
        >
          <v-checkbox
            v-model="optimistic"
            hide-details
            :label="$t('dns.optimistic')"
          />
        </v-col>
        <v-col
          v-if="optimistic"
          cols="12"
          sm="6"
          md="3"
          lg="2"
        >
          <v-text-field
            v-model="optimisticTimeout"
            hide-details
            placeholder="3d"
            persistent-placeholder
            :label="$t('dns.optimisticTimeout')"
          />
        </v-col>
        <v-col
          v-if="dns.timeout != undefined"
          cols="12"
          sm="6"
          md="3"
          lg="2"
        >
          <v-text-field
            v-model="dns.timeout"
            hide-details
            :label="$t('dns.queryTimeout')"
          />
        </v-col>
        <v-spacer />
        <v-col
          cols="auto"
          align-self="center"
        >
          <OptionsMenu
            :label="$t('dns.options')"
            :options="dnsOptions"
          />
        </v-col>
      </v-row>
      <v-alert
        v-if="optimisticConflict"
        type="warning"
        variant="tonal"
        density="compact"
        class="my-2"
      >
        {{ $t('dns.optimisticConflict') }}
      </v-alert>
    </v-col>
    <!-- Saves the fields above only: servers and rules are stored as soon as
         they change. -->
    <v-col cols="12">
      <v-btn
        variant="outlined"
        color="warning"
        :loading="loading"
        :disabled="stateChange"
        @click="saveConfig"
      >
        {{ $t('actions.save') }}
      </v-btn>
    </v-col>
  </v-row>
  <v-row>
    <v-col
      class="v-card-subtitle"
      cols="12"
    >
      {{ $t('dns.title') }}
    </v-col>
    <v-col
      v-for="(item, index) in dnsServers"
      :key="item.id"
      cols="12"
      sm="4"
      md="3"
      lg="2"
    >
      <v-card
        rounded="xl"
        elevation="5"
        min-width="200"
        :title="item.tag"
      >
        <v-card-subtitle style="margin-top: -15px;">
          <v-row>
            <v-col>{{ item.type }}</v-col>
          </v-row>
        </v-card-subtitle>
        <v-card-text>
          <v-row>
            <v-col>{{ $t('dns.server') }}</v-col>
            <v-col>
              {{ item.server?? '-' }}
            </v-col>
          </v-row>
          <v-row>
            <v-col>{{ $t('in.port') }}</v-col>
            <v-col>
              {{ item.server_port?? '-' }}
            </v-col>
          </v-row>
          <v-row>
            <v-col>{{ $t('objects.tls') }}</v-col>
            <v-col>
              {{ Object.hasOwn(item,'tls') ? $t(item.tls?.enabled ? 'enable' : 'disable') : '-' }}
            </v-col>
          </v-row>
        </v-card-text>
        <v-divider />
        <v-card-actions style="padding: 0;">
          <v-btn
            :aria-label="$t('actions.edit')"
            icon="mdi-file-edit"
            @click="showDnsModal(index)"
          >
            <v-icon />
            <v-tooltip
              activator="parent"
              location="top"
              :text="$t('actions.edit')"
            />
          </v-btn>
          <v-btn
            :aria-label="$t('actions.del')"
            icon="mdi-file-remove"
            style="margin-inline-start:0;"
            color="warning"
            @click="delDnsOverlay[item.id] = true"
          >
            <v-icon />
            <v-tooltip
              activator="parent"
              location="top"
              :text="$t('actions.del')"
            />
          </v-btn>
          <v-overlay
            v-model="delDnsOverlay[item.id]"
            contained
            class="align-center justify-center"
          >
            <v-card
              :title="$t('actions.del')"
              rounded="lg"
            >
              <v-divider />
              <v-card-text>{{ $t('confirm') }}</v-card-text>
              <v-card-actions>
                <v-btn
                  color="error"
                  variant="outlined"
                  @click="delDns(item)"
                >
                  {{ $t('yes') }}
                </v-btn>
                <v-btn
                  color="success"
                  variant="outlined"
                  @click="delDnsOverlay[item.id] = false"
                >
                  {{ $t('no') }}
                </v-btn>
              </v-card-actions>
            </v-card>
          </v-overlay>
        </v-card-actions>
      </v-card>
    </v-col>
  </v-row>
  <v-row>
    <v-col
      class="v-card-subtitle"
      cols="12"
    >
      {{ $t('dns.rule.title') }}
    </v-col>
    <v-col cols="12">
      <RuleTable
        object="dnsrules"
        :rows="dnsRules"
        :action-keys="actionDnsRuleKeys"
        :saving="saving"
        :once="once"
        @edit="editDnsRule"
      />
    </v-col>
  </v-row>
</template>

<script lang="ts" setup>
import Data from '@/store/modules/data'
import type { DnsRuleRow, DnsServerRow } from '@/store/modules/data'
import { computed, ref, onBeforeMount } from 'vue'
import DnsVue from '@/layouts/modals/Dns.vue'
import DnsRuleVue from '@/layouts/modals/DnsRule.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import { FormOption, fieldOption, shown } from '@/plugins/formOptions'
import { i18n } from '@/locales'
import RuleTable from '@/components/RuleTable.vue'
import { Config } from '@/types/config'
import { actionDnsRuleKeys, Dns, dnsRule, DnsServer } from '@/types/dns'
import { FindDiff } from '@/plugins/utils'
import { useSaving } from '@/plugins/saving'

// The settings at the top belong to the base config and wait for the save
// button. Servers and rules are saved one at a time, as soon as they change.
const oldConfig = ref(<Partial<Config>>{})
const loading = ref(false)
const { saving, once } = useSaving()

const appConfig = computed((): Config => {
  return <Config> Data().config
})

onBeforeMount( async () => {
  loading.value = true
  while (Data().lastLoad == 0) {
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  // fix old configs
  if (!appConfig.value.dns) appConfig.value.dns = {}
  oldConfig.value = JSON.parse(JSON.stringify(Data().config))
  loading.value = false
})

const tsTags = computed((): string[] => {
  return Data().endpoints?.filter(e => e.type == "tailscale").map(e => e.tag)
})

const ocTags = computed((): string[] => {
  return Data().endpoints?.filter(e => e.type == "openconnect").map(e => e.tag)
})

// Only a client is pushed DNS servers.
const ovpnTags = computed((): string[] => {
  return Data().endpoints?.filter(e => e.type == "openvpn-client").map(e => e.tag)
})

const rslvdTags = computed((): string[] => {
  return Data().services?.filter(e => e.type == "resolved").map(e => e.tag)
})

const clients = computed((): string[] => {
  return Data().clients.map(c => c.name)
})

const stateChange = computed(() => {
  return FindDiff.deepCompare(appConfig.value.dns,oldConfig.value.dns)
})

const saveConfig = async () => {
  loading.value = true
  // sing-box refuses these empty.
  if (!dns.value.timeout) delete dns.value.timeout
  if (!dns.value.client_subnet) delete dns.value.client_subnet
  if (!dns.value.cache_capacity) delete dns.value.cache_capacity
  const success = await Data().save("config", "set", appConfig.value)
  if (success) {
    oldConfig.value = JSON.parse(JSON.stringify(Data().config))
  }
  loading.value = false
}

const inboundTags = computed((): string[] => {
  return [...(Data().inbounds?.map(o => o.tag) ?? []), ...(Data().endpoints?.filter(e => e.listen_port > 0).map(e => e.tag) ?? [])]
})

const dns = computed((): Dns => {
  return appConfig.value.dns ?? {}
})

const dnsServers = computed((): DnsServerRow[] => Data().dnsServers)

const dnsServerTags = computed((): string[] => {
  return dnsServers.value.filter(s => s.tag && s.tag != "").map(s => s.tag)
})

const finalDns = computed({
  get() { return dns.value?.final?? '' },
  set(v:string) { dns.value.final = v.length>0 ? v : undefined }
})

// sing-box takes a bare boolean, or an object when a timeout goes with it.
const optimistic = computed({
  get(): boolean {
    const v = dns.value.optimistic
    return typeof v == 'object' ? v?.enabled === true : v === true
  },
  set(v: boolean) { dns.value.optimistic = v }
})

const optimisticTimeout = computed({
  get(): string {
    const v = dns.value.optimistic
    return typeof v == 'object' ? v?.timeout ?? '' : ''
  },
  set(v: string) { dns.value.optimistic = v ? { enabled: true, timeout: v } : true }
})

// sing-box does not start with the two together.
const optimisticConflict = computed(() => optimistic.value && !!(dns.value.disable_cache || dns.value.disable_expire))

const dnsOptions = computed((): FormOption[] => [
  fieldOption(dns.value, i18n.global.t('dns.domainStrategy'), 'strategy'),
  fieldOption(dns.value, i18n.global.t('dns.rule.action.clientSubnet'), 'client_subnet'),
  fieldOption(dns.value, i18n.global.t('dns.cacheCapacity'), 'cache_capacity'),
  fieldOption(dns.value, i18n.global.t('dns.disableCache'), 'disable_cache', true),
  fieldOption(dns.value, i18n.global.t('dns.disableExpire'), 'disable_expire', true),
  fieldOption(dns.value, i18n.global.t('dns.reverseMapping'), 'reverse_mapping', true),
  fieldOption(dns.value, i18n.global.t('dns.optimistic'), 'optimistic', true),
  fieldOption(dns.value, i18n.global.t('dns.queryTimeout'), 'timeout', '10s'),
])

const dnsRules = computed((): DnsRuleRow[] => Data().dnsRules)

const ruleSets = computed((): string[] => {
  return appConfig.value?.route?.rule_set?.map(r => r.tag) ?? []
})

// By id, not by place: a poll may change the lists while a confirmation or a
// form is open.
const delDnsOverlay = ref<Record<number, boolean>>({})

const dnsModal = ref({
  visible: false,
  index: -1,
  id: 0,
  stamp: "",
  data: "",
})

const showDnsModal = (index: number) => {
  const server = dnsServers.value[index]
  dnsModal.value.index = index
  dnsModal.value.id = server?.id ?? 0
  dnsModal.value.stamp = server?.stamp ?? ''
  dnsModal.value.data = server ? JSON.stringify(server) : ''
  dnsModal.value.visible = true
}

const closeDnsModal = () => {
  dnsModal.value.visible = false
}

const saveDnsModal = async (data: DnsServer) => {
  const id = dnsModal.value.id
  if (Data().checkTag('dnsserver', id, data.tag)) return
  const success = await once(() => Data().save('dnsservers', id == 0 ? 'new' : 'edit', { ...data, id: id, stamp: dnsModal.value.stamp }))
  if (success) dnsModal.value.visible = false
}

const delDns = async (server: DnsServerRow) => {
  delDnsOverlay.value[server.id] = false
  await Data().save('dnsservers', 'del', server.tag)
}

const dnsRuleModal = ref({
  visible: false,
  index: -1,
  id: 0,
  stamp: "",
  data: "",
  name: "",
})

const showDnsRuleModal = (index: number) => {
  const row = dnsRules.value[index]
  dnsRuleModal.value.index = index
  dnsRuleModal.value.id = row?.id ?? 0
  dnsRuleModal.value.stamp = row?.stamp ?? ''
  dnsRuleModal.value.data = row ? JSON.stringify(row.rule) : ''
  dnsRuleModal.value.name = row?.name ?? ''
  dnsRuleModal.value.visible = true
}

const editDnsRule = (id: number) => {
  const index = dnsRules.value.findIndex(r => r.id == id)
  if (index != -1) showDnsRuleModal(index)
}

const closeDnsRuleModal = () => {
  dnsRuleModal.value.visible = false
}

const saveDnsRuleModal = async (data: dnsRule, name: string) => {
  const id = dnsRuleModal.value.id
  const success = await once(() => id == 0
    ? Data().save('dnsrules', 'new', { name: name, rule: data })
    : Data().save('dnsrules', 'edit', { id: id, stamp: dnsRuleModal.value.stamp, name: name, rule: data }))
  if (success) dnsRuleModal.value.visible = false
}
</script>

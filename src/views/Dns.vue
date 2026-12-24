<template>
  <DnsVue
    v-model="dnsModal.visible"
    :visible="dnsModal.visible"
    :saving="saving"
    :index="dnsModal.index"
    :data="dnsModal.data"
    :ts-tags="tsTags"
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
            @click:clear="delete dns.strategy"
          />
        </v-col>
        <v-col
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
            @click:clear="delete dns.client_subnet"
          />
        </v-col>
        <v-col cols="auto">
          <v-text-field
            v-model.number="dns.cache_capacity"
            type="number"
            min="1024"
            hide-details
            clearable
            :label="$t('dns.cacheCapacity')"
            @click:clear="delete dns.cache_capacity"
          />
        </v-col>
        <v-col cols="auto">
          <v-checkbox
            v-model="dns.disable_cache"
            hide-details
            :label="$t('dns.disableCache')"
          />
        </v-col>
        <v-col cols="auto">
          <v-checkbox
            v-model="dns.disable_expire"
            hide-details
            :label="$t('dns.disableExpire')"
          />
        </v-col>
        <v-col cols="auto">
          <v-checkbox
            v-model="dns.reverse_mapping"
            hide-details
            :label="$t('dns.reverseMapping')"
          />
        </v-col>
      </v-row>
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
    <v-col
      v-for="(row, index) in dnsRules"
      :key="row.id"
      cols="12"
      sm="4"
      md="3"
      lg="2"
      :draggable="true"
      @dragstart="draggedRule = row.id"
      @dragover.prevent
      @drop="onDrop(index)"
    >
      <v-card
        rounded="xl"
        elevation="5"
        min-width="200"
        :title="row.name ? `${index + 1}. ${row.name}` : `${index + 1}`"
        :class="{ 'rule-disabled': row.enable === false }"
      >
        <template #append>
          <v-switch
            :model-value="row.enable !== false"
            :disabled="saving"
            :aria-label="$t('enable')"
            color="success"
            density="compact"
            hide-details
            @update:model-value="(val: unknown) => toggleRule(row, !!val)"
          />
        </template>
        <v-card-subtitle style="margin-top: -15px;">
          <v-row>
            <v-col>{{ row.rule.type == 'logical' ? $t('rule.logical') + ' (' + row.rule.mode + ')' : $t('rule.simple') }}</v-col>
          </v-row>
        </v-card-subtitle>
        <v-card-text>
          <v-row>
            <v-col>{{ $t('admin.action') }}</v-col>
            <v-col>
              {{ row.rule.action }}
            </v-col>
          </v-row>
          <v-row>
            <v-col>{{ $t('dns.server') }}</v-col>
            <v-col>
              {{ row.rule.server?? '-' }}
            </v-col>
          </v-row>
          <v-row>
            <v-col>{{ $t('pages.rules') }}</v-col>
            <v-col>
              {{ row.rule.rules ? row.rule.rules.length : Object.keys(row.rule).filter(r => r != 'type' && !actionDnsRuleKeys.includes(r)).length }}
            </v-col>
          </v-row>
          <v-row>
            <v-col>{{ $t('rule.invert') }}</v-col>
            <v-col>
              {{ $t( (row.rule.invert?? false)? 'yes' : 'no') }}
            </v-col>
          </v-row>
        </v-card-text>
        <v-divider />
        <v-card-actions style="padding: 0;">
          <v-btn
            :aria-label="$t('actions.edit')"
            icon="mdi-file-edit"
            @click="showDnsRuleModal(index)"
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
            @click="delDnsRuleOverlay[row.id] = true"
          >
            <v-icon />
            <v-tooltip
              activator="parent"
              location="top"
              :text="$t('actions.del')"
            />
          </v-btn>
          <v-spacer />
          <v-btn
            :aria-label="$t('actions.moveUp')"
            icon="mdi-arrow-up"
            :disabled="saving || index == 0"
            @click="moveRule(index, -1)"
          >
            <v-icon /><v-tooltip
              activator="parent"
              location="top"
              :text="$t('actions.moveUp')"
            />
          </v-btn>
          <v-btn
            :aria-label="$t('actions.moveDown')"
            icon="mdi-arrow-down"
            style="margin-inline-start:0;"
            :disabled="saving || index == dnsRules.length - 1"
            @click="moveRule(index, 1)"
          >
            <v-icon /><v-tooltip
              activator="parent"
              location="top"
              :text="$t('actions.moveDown')"
            />
          </v-btn>
          <v-overlay
            v-model="delDnsRuleOverlay[row.id]"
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
                  @click="delDnsRule(row)"
                >
                  {{ $t('yes') }}
                </v-btn>
                <v-btn
                  color="success"
                  variant="outlined"
                  @click="delDnsRuleOverlay[row.id] = false"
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
</template>

<script lang="ts" setup>
import Data from '@/store/modules/data'
import type { DnsRuleRow, DnsServerRow } from '@/store/modules/data'
import { computed, ref, onBeforeMount } from 'vue'
import DnsVue from '@/layouts/modals/Dns.vue'
import DnsRuleVue from '@/layouts/modals/DnsRule.vue'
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

const dnsRules = computed((): DnsRuleRow[] => Data().dnsRules)

const ruleSets = computed((): string[] => {
  return appConfig.value?.route?.rule_set?.map(r => r.tag) ?? []
})

// By id, not by place: a poll may change the lists while a confirmation or a
// form is open.
const delDnsOverlay = ref<Record<number, boolean>>({})
const delDnsRuleOverlay = ref<Record<number, boolean>>({})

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

const delDnsRule = async (row: DnsRuleRow) => {
  delDnsRuleOverlay.value[row.id] = false
  await Data().save('dnsrules', 'del', { id: row.id, stamp: row.stamp })
}

// A rule that is off keeps its place in the list, and the core is not given it.
const toggleRule = async (row: DnsRuleRow, enable: boolean) => {
  if ((row.enable !== false) === enable) return
  await once(() => Data().save('dnsrules', 'edit', { ...row, enable: enable }))
}

// A new order is saved at once, with the one it was made from: the server
// refuses it when that is not the order it holds any more. The next move waits
// for the answer, since it has to start from the new order.
const placeRule = async (id: number, to: number) => {
  const from = dnsRules.value.map(r => r.id)
  const place = from.indexOf(id)
  if (place == -1 || place == to || to < 0 || to >= from.length) return
  const ids = from.filter(i => i != id)
  ids.splice(to, 0, id)
  await once(() => Data().save('dnsrules', 'sort', { ids: ids, from: from }))
}

// Dragging is mouse-only: HTML5 drag and drop never starts from a touch in
// most mobile browsers, so the buttons are the way to reorder there (#1283).
const moveRule = (index: number, delta: number) => placeRule(dnsRules.value[index].id, index + delta)

const draggedRule = ref<number | null>(null)

const onDrop = (index: number) => {
  if (draggedRule.value !== null) {
    const id = draggedRule.value
    draggedRule.value = null
    placeRule(id, index)
  }
}
</script>

<style scoped>
.rule-disabled {
  opacity: 0.6;
}
</style>

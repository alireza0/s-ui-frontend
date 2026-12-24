<template>
  <RuleVue
    v-model="ruleModal.visible"
    :visible="ruleModal.visible"
    :saving="saving"
    :index="ruleModal.index"
    :data="ruleModal.data"
    :name="ruleModal.name"
    :clients="clients"
    :in-tags="inboundTags"
    :out-tags="outboundTags"
    :rs-tags="rulesetTags"
    @close="closeRuleModal"
    @save="saveRuleModal"
  />
  <RulesetVue
    v-model="rulesetModal.visible"
    :visible="rulesetModal.visible"
    :saving="saving"
    :index="rulesetModal.index"
    :data="rulesetModal.data"
    :out-tags="outboundTags"
    @close="closeRulesetModal"
    @save="saveRulesetModal"
  />
  <RuleImport
    v-model="importRulesModal.visible"
    :visible="importRulesModal.visible"
    :saving="saving"
    :existing-rules-count="rules.length"
    :existing-rulesets-count="rulesets.length"
    :existing-ruleset-tags="rulesetTags"
    @save="saveImportRule"
    @close="closeImportRule"
  />
  <RulesetImport
    v-model="importRulesetsModal.visible"
    :visible="importRulesetsModal.visible"
    :saving="saving"
    :out-tags="outboundTags"
    :rs-tags="rulesetTags"
    @save="saveImportRulesets"
    @close="closeImportRulesets"
  />
  <RulesetPreset
    v-model="presetRulesetsModal.visible"
    :visible="presetRulesetsModal.visible"
    :saving="saving"
    :out-tags="outboundTags"
    :rs-tags="rulesetTags"
    @save="savePresetRulesets"
    @close="presetRulesetsModal.visible = false"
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
        @click="showRuleModal(-1)"
      >
        {{ $t('rule.add') }}
      </v-btn>
      <v-btn
        color="primary"
        style="margin: 0 5px;"
        @click="showRulesetModal(-1)"
      >
        {{ $t('ruleset.add') }}
      </v-btn>
      <v-menu
        v-model="actionMenu"
        :close-on-content-click="false"
        location="bottom center"
      >
        <template #activator="{ props }">
          <v-btn
            :aria-label="$t('a11y.tools')"
            v-bind="props"
            hide-details
            variant="text"
            icon
          >
            <v-icon
              icon="mdi-tools"
              color="primary"
            />
          </v-btn>
        </template>
        <v-list
          density="compact"
          nav
        >
          <v-list-item
            link
            @click="showImportRule"
          >
            <template #prepend>
              <v-icon icon="mdi-routes" />
            </template>
            <v-list-item-title>{{ $t('rule.import.rulesTitle') }}</v-list-item-title>
          </v-list-item>
          <v-list-item
            link
            @click="showImportRulesets"
          >
            <template #prepend>
              <v-icon icon="mdi-download-multiple" />
            </template>
            <v-list-item-title>{{ $t('rule.import.title') }}</v-list-item-title>
          </v-list-item>
          <v-list-item
            link
            @click="presetRulesetsModal.visible = true; actionMenu = false"
          >
            <template #prepend>
              <v-icon icon="mdi-star-box-multiple" />
            </template>
            <v-list-item-title>{{ $t('ruleset.preset') }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>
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
      {{ $t('basic.routing.title') }}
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
            v-model="route.final"
            hide-details
            :label="$t('basic.routing.defaultOut')"
            clearable
            :items="outboundTags"
            @click:clear="delete route.final"
          />
        </v-col>
        <v-col
          cols="12"
          sm="6"
          md="3"
          lg="2"
        >
          <!-- Which DNS server resolves the domains outbounds dial. sing-box
               guesses when several servers exist and none is named. -->
          <v-select
            v-model="route.default_domain_resolver"
            hide-details
            :label="$t('basic.routing.defaultDns')"
            clearable
            :items="dnsTags"
            @click:clear="delete route.default_domain_resolver"
          />
        </v-col>
        <v-col
          cols="12"
          sm="6"
          md="3"
          lg="2"
        >
          <v-text-field
            v-model="route.default_interface"
            hide-details
            clearable
            :label="$t('basic.routing.defaultIf')"
            @click:clear="delete route.default_interface"
          />
        </v-col>
        <v-col
          cols="12"
          sm="6"
          md="3"
          lg="2"
        >
          <v-text-field
            v-model.number="routeMark"
            hide-details
            type="number"
            min="0"
            :label="$t('basic.routing.defaultRm')"
          />
        </v-col>
        <v-col
          cols="12"
          sm="6"
          md="3"
          lg="2"
        >
          <!-- Which shared client downloads the rule-sets that name none. -->
          <v-select
            v-model="route.default_http_client"
            hide-details
            :label="$t('basic.httpClient.title')"
            clearable
            :items="httpClients"
            :no-data-text="$t('basic.httpClient.none')"
            @click:clear="delete route.default_http_client"
          />
        </v-col>
        <v-col
          cols="12"
          sm="6"
          md="3"
          lg="2"
        >
          <v-switch
            v-model="route.auto_detect_interface"
            color="primary"
            :label="$t('basic.routing.autoBind')"
            hide-details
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
      {{ $t('rule.ruleset') }}
    </v-col>
    <v-col
      v-for="(item, index) in <any[]>rulesets"
      :key="item.tag"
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
          <v-row><v-col>{{ $t('ruleset.' + item.type) }}</v-col></v-row>
        </v-card-subtitle>
        <v-card-text>
          <v-row><v-col>{{ $t('ruleset.format') }}</v-col><v-col>{{ item.format }}</v-col></v-row>
          <v-row><v-col>{{ $t('objects.outbound') }}</v-col><v-col>{{ item.http_client?.detour ?? '-' }}</v-col></v-row>
          <v-row><v-col>{{ $t('actions.update') }}</v-col><v-col>{{ item.update_interval ?? '-' }}</v-col></v-row>
        </v-card-text>
        <v-divider />
        <v-card-actions style="padding: 0;">
          <v-btn
            :aria-label="$t('actions.edit')"
            icon="mdi-file-edit"
            @click="showRulesetModal(index)"
          >
            <v-icon /><v-tooltip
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
            :disabled="saving"
            @click="delRulesetOverlay[item.tag] = true"
          >
            <v-icon /><v-tooltip
              activator="parent"
              location="top"
              :text="$t('actions.del')"
            />
          </v-btn>
          <v-overlay
            v-model="delRulesetOverlay[item.tag]"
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
                  :disabled="saving"
                  @click="delRuleset(item.tag)"
                >
                  {{ $t('yes') }}
                </v-btn>
                <v-btn
                  color="success"
                  variant="outlined"
                  @click="delRulesetOverlay[item.tag] = false"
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
      {{ $t('pages.rules') }}
    </v-col>
    <v-col
      v-for="(row, index) in rules"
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
        :title="ruleTitle(row, index)"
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
          <v-row><v-col>{{ row.rule.type == 'logical' ? $t('rule.logical') + ' (' + row.rule.mode + ')' : $t('rule.simple') }}</v-col></v-row>
        </v-card-subtitle>
        <v-card-text>
          <v-row><v-col>{{ $t('admin.action') }}</v-col><v-col>{{ row.rule.action }}</v-col></v-row>
          <v-row><v-col>{{ $t('objects.outbound') }}</v-col><v-col>{{ row.rule.outbound ?? '-' }}</v-col></v-row>
          <v-row><v-col>{{ $t('pages.rules') }}</v-col><v-col>{{ row.rule.rules ? row.rule.rules.length : Object.keys(row.rule).filter(r => r != 'type' && !actionKeys.includes(r)).length }}</v-col></v-row>
          <v-row><v-col>{{ $t('rule.invert') }}</v-col><v-col>{{ $t((row.rule.invert ?? false) ? 'yes' : 'no') }}</v-col></v-row>
        </v-card-text>
        <v-divider />
        <v-card-actions style="padding: 0;">
          <v-btn
            :aria-label="$t('actions.edit')"
            icon="mdi-file-edit"
            @click="showRuleModal(index)"
          >
            <v-icon /><v-tooltip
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
            @click="delRuleOverlay[row.id] = true"
          >
            <v-icon /><v-tooltip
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
            :disabled="saving || index == rules.length - 1"
            @click="moveRule(index, 1)"
          >
            <v-icon /><v-tooltip
              activator="parent"
              location="top"
              :text="$t('actions.moveDown')"
            />
          </v-btn>
          <v-overlay
            v-model="delRuleOverlay[row.id]"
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
                  @click="delRule(row)"
                >
                  {{ $t('yes') }}
                </v-btn>
                <v-btn
                  color="success"
                  variant="outlined"
                  @click="delRuleOverlay[row.id] = false"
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
import { httpClientTags } from '@/plugins/httpClient'
import { computed, ref, onBeforeMount } from 'vue'
import RuleVue from '@/layouts/modals/Rule.vue'
import RulesetVue from '@/layouts/modals/Ruleset.vue'
import RulesetImport from '@/layouts/modals/RulesetImport.vue'
import RulesetPreset from '@/layouts/modals/RulesetPreset.vue'
import RuleImport from '@/layouts/modals/RuleImport.vue'
import { Config } from '@/types/config'
import { actionKeys, logicalRule, rule, ruleset } from '@/types/rules'
import { FindDiff } from '@/plugins/utils'
import { useSaving } from '@/plugins/saving'
import { mergeEdits } from '@/plugins/mergeEdits'
import type { RouteRuleRow } from '@/store/modules/data'

// A routing rule as this page moves it around. The rule modal fills in a whole
// one, but an imported or preset rule carries only the keys it sets, and a
// logical rule carries its own, so nothing here is required.
type RuleEntry = Partial<rule & logicalRule>

// The route block of the base config as this page edits it: every field is
// optional, because the template clears them one at a time, and the rule-sets
// are the shape the modals produce rather than the narrower one the generated
// config declares. The rules are not in it. They and the rule-sets are saved as
// soon as they change, everything else waits for the save button.
interface RouteBlock {
  rule_set?: ruleset[]
  final?: string
  default_domain_resolver?: string
  default_interface?: string
  default_http_client?: string
  default_mark?: number
  auto_detect_interface?: boolean
}

// What the rule-import modal hands back: the route block it parsed out of a
// pasted config.
interface ImportedRouteBlock {
  rules?: RuleEntry[]
  rule_set?: ruleset[]
  final?: string
}

const oldConfig = ref({})
const loading = ref(false)
const { saving, once } = useSaving()
const actionMenu = ref(false)
const appConfig = computed((): Config => {
  return <Config> Data().config
})

onBeforeMount(async () => {
  loading.value = true
  while (Data().lastLoad == 0) {
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  oldConfig.value = JSON.parse(JSON.stringify(Data().config))
  loading.value = false
})

const routeMark = computed({
  get() { return route.value.default_mark ?? 0 },
  set(v:number) {
    if (v > 0) route.value.default_mark = v
    else delete appConfig.value.route.default_mark
  }
})

const stateChange = computed(() => FindDiff.deepCompare(appConfig.value, oldConfig.value))

const saveConfig = async () => {
  loading.value = true
  const success = await Data().save("config", "set", appConfig.value)
  if (success) {
    oldConfig.value = JSON.parse(JSON.stringify(Data().config))
  }
  loading.value = false
}

const clients = computed((): string[] => Data().clients.map(c => c.name))
const route = computed((): RouteBlock => (appConfig.value.route as unknown as RouteBlock) ?? {})

const rules = computed((): RouteRuleRow[] => Data().rules)

// The place of a rule is what decides it, and what an error names it by; the
// name says what it is for. Rules that are off count.
const ruleTitle = (row: RouteRuleRow, index: number): string =>
  row.name ? `${index + 1}. ${row.name}` : `${index + 1}`

const rulesets = computed((): ruleset[] => {
  const data = route.value
  if (!data) return []
  if (!('rule_set' in data) || !Array.isArray(data.rule_set)) data.rule_set = []
  return data.rule_set
})

const rulesetTags = computed((): string[] => rulesets.value.map(rs => rs.tag))

const httpClients = computed((): string[] => httpClientTags())

const dnsTags = computed((): string[] => Data().dnsServers.map(s => s.tag).filter((t: string) => t?.length > 0))

const outboundTags = computed((): string[] => [
  ...(Data().outbounds?.map(o => o.tag) ?? []),
  ...(Data().endpoints?.map(e => e.tag) ?? [])
])

const inboundTags = computed((): string[] => [
  ...(Data().inbounds?.map(o => o.tag) ?? []),
  ...(Data().endpoints?.filter(e => e.listen_port > 0).map(e => e.tag) ?? [])
])

// By id and by tag, not by place: a poll may change the lists while a
// confirmation or a form is open.
const delRuleOverlay = ref<Record<number, boolean>>({})
const delRulesetOverlay = ref<Record<string, boolean>>({})

const ruleModal = ref({ visible: false, index: -1, id: 0, stamp: "", data: "", name: "" })
const showRuleModal = (index: number) => {
  const row = rules.value[index]
  ruleModal.value.index = index
  ruleModal.value.id = row?.id ?? 0
  ruleModal.value.stamp = row?.stamp ?? ''
  ruleModal.value.data = row ? JSON.stringify(row.rule) : ''
  ruleModal.value.name = row?.name ?? ''
  ruleModal.value.visible = true
}
const closeRuleModal = () => { ruleModal.value.visible = false }
const saveRuleModal = async (data: RuleEntry, name: string) => {
  const id = ruleModal.value.id
  const success = await once(() => id == 0
    ? Data().save('rules', 'new', { name: name, rule: data })
    : Data().save('rules', 'edit', { id: id, stamp: ruleModal.value.stamp, name: name, rule: data }))
  if (success) ruleModal.value.visible = false
}
const delRule = async (row: RouteRuleRow) => {
  delRuleOverlay.value[row.id] = false
  await Data().save('rules', 'del', { id: row.id, stamp: row.stamp })
}

// A rule that is off keeps its place in the list, and the core is not given it.
const toggleRule = async (row: RouteRuleRow, enable: boolean) => {
  if ((row.enable !== false) === enable) return
  await once(() => Data().save('rules', 'edit', { ...row, enable: enable }))
}

// Runs a save that brings the base config back, or a newer one when it is
// refused, and puts the edits this page has not saved yet on top of it.
const savePart = async (send: () => Promise<boolean>): Promise<boolean> => {
  const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v))
  // An absent list and an empty one are the same here.
  const withRuleSets = (config: Config): Config => ({ ...config, route: { ...config.route, rule_set: config.route?.rule_set ?? [] } })
  // The answer brings a config of its own; what is typed until then is in here.
  const page = appConfig.value
  const before = withRuleSets(JSON.parse(Data().storedConfig))
  const success = await send()
  const edited = withRuleSets(copy(page))
  const stored = withRuleSets(JSON.parse(Data().storedConfig))
  Data().config = <Config>mergeEdits(before, edited, copy(stored))
  oldConfig.value = stored
  return success
}

// The rule-sets are part of the base config, yet they are saved as soon as they
// change, like the rules: a rule can only name one that is stored. What is sent
// is the stored config with the new list, not the one this page is editing.
const saveRulesets = (list: ruleset[]): Promise<boolean> => savePart(() => {
  const config = JSON.parse(Data().storedConfig)
  config.route = { ...config.route, rule_set: list }
  return Data().save('config', 'set', config, undefined, true)
})

const rulesetModal = ref({ visible: false, index: -1, tag: "", data: "" })
const showRulesetModal = (index: number) => {
  const item = rulesets.value[index]
  rulesetModal.value.index = index
  rulesetModal.value.tag = item?.tag ?? ''
  rulesetModal.value.data = item ? JSON.stringify(item) : ''
  rulesetModal.value.visible = true
}
const closeRulesetModal = () => { rulesetModal.value.visible = false }
const saveRulesetModal = async (data:ruleset) => {
  const list = [...rulesets.value]
  const place = rulesetModal.value.index == -1 ? -1 : list.findIndex(rs => rs.tag == rulesetModal.value.tag)
  if (place == -1) list.push(data)
  else list[place] = data
  if (await once(() => saveRulesets(list))) rulesetModal.value.visible = false
}
const delRuleset = async (tag: string) => {
  delRulesetOverlay.value[tag] = false
  await once(() => saveRulesets(rulesets.value.filter(rs => rs.tag != tag)))
}

// A new order is saved at once, with the one it was made from: the server
// refuses it when that is not the order it holds any more. The next move waits
// for the answer, since it has to start from the new order.
const placeRule = async (id: number, to: number) => {
  const from = rules.value.map(r => r.id)
  const place = from.indexOf(id)
  if (place == -1 || place == to || to < 0 || to >= from.length) return
  const ids = from.filter(i => i != id)
  ids.splice(to, 0, id)
  await once(() => Data().save('rules', 'sort', { ids: ids, from: from }))
}

// Dragging is mouse-only: HTML5 drag and drop never starts from a touch in
// most mobile browsers, so the buttons are the way to reorder there (#1283).
const moveRule = (index: number, delta: number) => placeRule(rules.value[index].id, index + delta)

const draggedRule = ref<number | null>(null)
const onDrop = (index: number) => {
  if (draggedRule.value !== null) {
    const id = draggedRule.value
    draggedRule.value = null
    placeRule(id, index)
  }
}

// Rules come with the rule-sets they match on, and sometimes a final outbound,
// which belong to the base config. They are saved together, in one step, so
// that no rule is ever stored naming a rule-set that is not there.
async function importRoute(mode: 'merge' | 'replace', rows: RuleEntry[], ruleSets: ruleset[], final?: string): Promise<boolean> {
  return savePart(() => Data().save('rules', 'import', {
    mode: mode,
    rules: rows.map(r => ({ name: '', rule: r })),
    rule_set: ruleSets,
    final: final ?? '',
  }))
}

const importRulesModal = ref({ visible: false })

function showImportRule() {
  importRulesModal.value.visible = true
}

function closeImportRule() {
  importRulesModal.value.visible = false
}

async function saveImportRule(block: ImportedRouteBlock, mode: 'merge' | 'replace', applyFinal: boolean) {
  const final = applyFinal ? block.final : undefined
  if (await once(() => importRoute(mode, block.rules ?? [], block.rule_set ?? [], final))) {
    importRulesModal.value.visible = false
  }
}

const importRulesetsModal = ref({ visible: false })

function showImportRulesets() {
  importRulesetsModal.value.visible = true
}

function closeImportRulesets() {
  importRulesetsModal.value.visible = false
}

async function saveImportRulesets(items: ruleset[]) {
  if (await once(() => saveRulesets([...rulesets.value, ...items]))) importRulesetsModal.value.visible = false
}

const presetRulesetsModal = ref({ visible: false })

async function savePresetRulesets(items: ruleset[], rule: RuleEntry | null) {
  if (await once(() => importRoute('merge', rule ? [rule] : [], items))) {
    presetRulesetsModal.value.visible = false
  }
}
</script>

<style scoped>
.rule-disabled {
  opacity: 0.6;
}
</style>

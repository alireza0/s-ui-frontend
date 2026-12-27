<template>
  <v-dialog
    transition="dialog-bottom-transition"
    width="800"
  >
    <v-card class="rounded-lg">
      <v-card-title class="d-flex align-center">
        {{ $t('actions.' + title) + " " + $t('objects.rule') }}
        <v-spacer />
        <DocLink section="rule" />
      </v-card-title>
      <v-divider />
      <v-card-text
        :key="formKey"
        style="padding: 0 16px;"
      >
        <v-row>
          <v-col cols="12">
            <!-- The panel's own label for the rule; sing-box never sees it. -->
            <v-text-field
              v-model="ruleName"
              :label="$t('rule.name')"
              hide-details
              clearable
            />
          </v-col>
        </v-row>
        <v-row>
          <v-col
            cols="12"
            sm="6"
            md="4"
          >
            <v-switch
              v-model="logical"
              color="primary"
              :label="$t('rule.logical')"
              hide-details
            />
          </v-col>
          <v-spacer />
          <v-col
            v-if="logical"
            cols="auto"
            justify="center"
            align="center"
          >
            <v-btn
              color="primary"
              hide-details
              @click="ruleData.rules.push(<rule>{})"
            >
              {{ $t('actions.add') + " " + $t('objects.rule') }}
            </v-btn>
          </v-col>
        </v-row>
        <template v-if="ruleData.type == 'logical'">
          <v-card
            v-for="(r, ruleIndex) in ruleData.rules"
            :key="ruleIndex"
            style="background-color: inherit; margin-bottom: 5px;"
          >
            <v-card-subtitle>
              {{ $t('objects.rule') + ' ' + (Number(ruleIndex)+1) }}
              <v-icon
                v-if="ruleData.rules.length>1"
                :aria-label="$t('actions.del')"
                icon="mdi-delete"
                @click="ruleData.rules.splice(ruleIndex,1)"
              />
            </v-card-subtitle>
            <v-card-text style="padding: 0;">
              <RuleOptions
                :rule="r"
                :clients="clients"
                :in-tags="inTags"
                :out-tags="outTags"
                :rs-tags="rsTags"
              />
            </v-card-text>
          </v-card>
        </template>
        <RuleOptions
          v-else
          :rule="ruleData.rules[0]"
          :clients="clients"
          :in-tags="inTags"
          :out-tags="outTags"
          :rs-tags="rsTags"
        />
        <v-row>
          <v-col
            cols="12"
            sm="6"
            md="4"
          >
            <v-select
              v-model="ruleData.action"
              :items="actions"
              :label="$t('admin.action')"
              hide-details
            />
          </v-col>
          <v-col
            v-if="logical"
            cols="12"
            sm="6"
            md="4"
          >
            <v-combobox
              v-model="ruleData.mode"
              :items="['and', 'or']"
              :label="$t('rule.mode')"
              hide-details
            />
          </v-col>
          <v-col
            cols="12"
            sm="6"
            md="4"
          >
            <v-switch
              v-model="ruleData.invert"
              color="primary"
              :label="$t('rule.invert')"
              hide-details
            />
          </v-col>
        </v-row>
        <v-card
          v-if="ruleData.action == 'route'"
          subtitle="Route"
        >
          <v-row>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-select
                v-model="ruleData.outbound"
                :items="outTags"
                :label="$t('objects.outbound')"
                hide-details
              />
            </v-col>
          </v-row>
        </v-card>
        <v-card
          v-if="ruleData.action == 'route-options'"
          subtitle="Route Option"
        >
          <v-row>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="ruleData.override_address"
                :label="$t('types.direct.overrideAddr')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model.number="ruleData.override_port"
                type="number"
                min="0"
                max="65534"
                :label="$t('types.direct.overridePort')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-switch
                v-model="ruleData.udp_disable_domain_unmapping"
                :label="$t('rule.udpDisableDomainUnmapping')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-switch
                v-model="ruleData.udp_connect"
                :label="$t('rule.udpConnect')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="ruleData.udp_timeout"
                :label="$t('rule.udpTimeout')"
                hide-details
              />
            </v-col>
          </v-row>
        </v-card>
        <v-card
          v-if="['route', 'route-options'].includes(ruleData.action ?? '')"
          :subtitle="$t('rule.tlsOptions')"
        >
          <v-row>
            <v-col
              v-if="ruleData.tls_record_fragment != undefined"
              cols="12"
              sm="6"
              md="4"
            >
              <v-switch
                v-model="ruleData.tls_record_fragment"
                color="primary"
                :label="$t('tls.recordFragment')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="tlsFragment.on"
              cols="12"
              sm="6"
              md="4"
            >
              <v-switch
                v-model="ruleData.tls_fragment"
                color="primary"
                :label="$t('tls.fragment')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="tlsFragment.on"
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="ruleData.tls_fragment_fallback_delay"
                placeholder="500ms"
                :label="$t('tls.fragmentDelay')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="tlsSpoof.on"
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="ruleData.tls_spoof"
                placeholder="example.com"
                :label="$t('tls.spoof')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="tlsSpoof.on"
              cols="12"
              sm="6"
              md="4"
            >
              <v-select
                v-model="ruleData.tls_spoof_method"
                :items="spoofMethods"
                :label="$t('tls.spoofMethod')"
                clearable
                hide-details
                @click:clear="delete ruleData.tls_spoof_method"
              />
            </v-col>
          </v-row>
          <v-card-actions>
            <v-spacer />
            <OptionsMenu
              :label="$t('rule.tlsOptions')"
              :options="tlsMenu"
            />
          </v-card-actions>
        </v-card>
        <v-card
          v-if="ruleData.action == 'reject'"
          subtitle="Reject"
        >
          <v-row>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-select
                v-model="ruleData.method"
                :items="[{ title: 'Default', value: 'default' },{ title: 'Drop', value: 'drop'}]"
                :label="$t('rule.method')"
                clearable
                hide-details
                @click:clear="delete ruleData.method"
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-switch
                v-model="ruleData.no_drop"
                :label="$t('rule.noDrop')"
                hide-details
              />
            </v-col>
          </v-row>
        </v-card>
        <v-card
          v-if="ruleData.action == 'sniff'"
          subtitle="Sniff"
        >
          <v-row>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-select
                v-model="ruleData.sniffer"
                :items="sniffers"
                :label="$t('rule.sniffer')"
                multiple
                chips
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="ruleData.timeout"
                :label="$t('rule.timeout')"
                hide-details
              />
            </v-col>
          </v-row>
        </v-card>
        <v-card
          v-if="ruleData.action == 'resolve'"
          subtitle="Resolve"
        >
          <v-row>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-select
                v-model="ruleData.strategy"
                :items="strategies"
                :label="$t('rule.strategy')"
                clearable
                hide-details
                @click:clear="delete ruleData.strategy"
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="ruleData.server"
                :label="$t('dns.server')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="ruleData.timeout != undefined"
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="ruleData.timeout"
                placeholder="10s"
                :label="$t('rule.timeout')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="ruleData.rewrite_ttl != undefined"
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model.number="ruleData.rewrite_ttl"
                type="number"
                min="0"
                :label="$t('dns.rule.action.rewriteTtl')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="ruleData.client_subnet != undefined"
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="ruleData.client_subnet"
                :label="$t('dns.rule.action.clientSubnet')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="ruleData.disable_cache != undefined"
              cols="12"
              sm="6"
              md="4"
            >
              <v-switch
                v-model="ruleData.disable_cache"
                color="primary"
                :label="$t('dns.disableCache')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="ruleData.disable_optimistic_cache != undefined"
              cols="12"
              sm="6"
              md="4"
            >
              <v-switch
                v-model="ruleData.disable_optimistic_cache"
                color="primary"
                :label="$t('dns.disableOptimistic')"
                hide-details
              />
            </v-col>
          </v-row>
          <v-card-actions>
            <v-spacer />
            <OptionsMenu
              :label="$t('rule.resolveOptions')"
              :options="resolveMenu"
            />
          </v-card-actions>
        </v-card>
      </v-card-text>
      <v-card-actions>
        <JsonEdit
          :source="buildRule"
          @apply="applyJson"
        />
        <v-spacer />
        <v-btn
          color="primary"
          variant="outlined"
          @click="closeModal"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          :loading="saving"
          @click="saveChanges"
        >
          {{ $t('actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import { PropType } from 'vue'
import { rule, actionKeys } from '@/types/rules'
import RuleOptions from '@/components/Rule.vue'
import JsonEdit from '@/components/JsonEdit.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import { FormOption, fieldOption } from '@/plugins/formOptions'
import DocLink from '@/components/DocLink.vue'
import { spoofMethods } from '@/types/tls'
import { hiddenOptions } from '@/plugins/ruleOptions'

// The form assembles a rule field by field and also addresses fields by key
// name at runtime, so it carries an index signature alongside what it reads.
interface RuleFields {
  type?: string
  mode?: string
  rules?: rule[]
  invert?: boolean
  action?: string
  outbound?: string
  override_address?: string
  override_port?: number
  udp_disable_domain_unmapping?: boolean
  udp_connect?: boolean
  udp_timeout?: string
  sniffer?: string[]
  timeout?: string
  method?: string
  no_drop?: boolean
  server?: string
  strategy?: string
  rewrite_ttl?: number
  client_subnet?: string
  disable_cache?: boolean
  disable_optimistic_cache?: boolean
  tls_fragment?: boolean
  tls_fragment_fallback_delay?: string
  tls_record_fragment?: boolean
  tls_spoof?: string
  tls_spoof_method?: string
  [key: string]: unknown
}

// The form's own state always has the core fields; a rule being assembled
// for saving starts empty and fills in as the action is inspected.
// `action` and `invert` stay optional: when an existing simple rule is
// loaded they are copied in field by field, so they are absent for a moment.
type RuleDraft = RuleFields & { type: string, mode: string, rules: rule[] }

// Taken by both the route and the route-options action.
const tlsInputs = ['tls_fragment', 'tls_fragment_fallback_delay', 'tls_record_fragment', 'tls_spoof', 'tls_spoof_method']

// What the form has an input for, by action.
const inputs: Record<string, string[]> = {
  'route': ['outbound', ...tlsInputs],
  'route-options': ['override_address', 'override_port', 'udp_disable_domain_unmapping', 'udp_connect', 'udp_timeout', ...tlsInputs],
  'reject': ['method', 'no_drop'],
  'sniff': ['sniffer', 'timeout'],
  'resolve': ['strategy', 'server', 'timeout', 'rewrite_ttl', 'client_subnet', 'disable_cache', 'disable_optimistic_cache'],
}

export default {
  components: { DocLink, JsonEdit, OptionsMenu, RuleOptions },
  props: {
    visible: { type: Boolean, required: true },
    // The page is sending what this form gave it.
    saving: { type: Boolean, default: false },
    // A JSON string of the rule being edited, empty when adding a new one.
    data: { type: String, default: '' },
    // The name of the rule being edited.
    name: { type: String, default: '' },
    index: { type: Number, required: true },
    clients: { type: Array as PropType<string[]>, default: () => [] },
    inTags: { type: Array as PropType<string[]>, default: () => [] },
    outTags: { type: Array as PropType<string[]>, default: () => [] },
    rsTags: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: ['close', 'save'],
  data() {
    return {
      title: 'add',
      // Goes up when the JSON editor replaces the rule, see Inbound.vue
      formKey: 0,
      ruleName: '',
      // the rule as it was opened
      stored: <Record<string, unknown>>{},
      ruleData: <RuleDraft>{
        type: 'logical',
        mode: 'and',
        rules: <rule[]>[{}],
        invert: false,
        action: 'route',
        outbound: 'direct',
      },
      actions: [
        { title: 'Route', value: 'route'},
        { title: 'Route Options', value: 'route-options'},
        { title: 'Bypass', value: 'bypass'},
        { title: 'Reject', value: 'reject'},
        { title: 'Hijack DNS', value: 'hijack-dns'},
        { title: 'Sniff', value: 'sniff'},
        { title: 'Resolve', value: 'resolve'}
      ],
      spoofMethods,
      sniffers: [
        { title: 'HTTP', value: 'http' },
        { title: 'TLS', value: 'tls' },
        { title: 'QUIC', value: 'quic' },
        { title: 'STUN', value: 'stun' },
        { title: 'DNS', value: 'dns' },
        { title: 'BitTorrent', value: 'bittorrent' },
        { title: 'DTLS', value: 'dtls' },
        { title: 'SSH', value: 'ssh' },
        { title: 'RDP', value: 'rdp' },
        { title: 'NTP', value: 'ntp' },
      ],
      strategies: [
        { title: 'Prefer IPv4', value: 'prefer_ipv4' },
        { title: 'Prefer IPv6', value: 'prefer_ipv6' },
        { title: 'IPv4 Only', value: 'ipv4_only' },
        { title: 'IPv6 Only', value: 'ipv6_only' },
      ]
    }
  },
  computed: {
    tlsFragment(): FormOption {
      return fieldOption(this.ruleData, this.$t('tls.fragment'), 'tls_fragment', true, ['tls_fragment_fallback_delay'])
    },
    tlsSpoof(): FormOption {
      return fieldOption(this.ruleData, this.$t('tls.spoof'), 'tls_spoof', '', ['tls_spoof_method'])
    },
    tlsMenu(): FormOption[] {
      return [
        fieldOption(this.ruleData, this.$t('tls.recordFragment'), 'tls_record_fragment', true),
        this.tlsFragment,
        this.tlsSpoof,
      ]
    },
    resolveMenu(): FormOption[] {
      return [
        fieldOption(this.ruleData, this.$t('rule.timeout'), 'timeout', ''),
        fieldOption(this.ruleData, this.$t('dns.rule.action.rewriteTtl'), 'rewrite_ttl', 0),
        fieldOption(this.ruleData, this.$t('dns.rule.action.clientSubnet'), 'client_subnet', ''),
        fieldOption(this.ruleData, this.$t('dns.disableCache'), 'disable_cache', true),
        fieldOption(this.ruleData, this.$t('dns.disableOptimistic'), 'disable_optimistic_cache', true),
      ]
    },
    logical: {
      get() { return this.ruleData.type == 'logical' },
      set(v:boolean) {
        this.ruleData.type = v? 'logical' : 'simple'
      }
    }
  },
  watch: {
    visible(newValue) {
      if (newValue) {
        this.updateData()
      }
    },
  },
  methods: {
    load(json: string) {
      const newData = JSON.parse(json)
      this.stored = JSON.parse(json)
      // sing-box takes a rule without one for a route
      newData.action ??= 'route'
      if (newData.type == 'logical') {
        newData.mode ??= 'and'
        if (!Array.isArray(newData.rules) || newData.rules.length == 0) newData.rules = [{}]
        this.ruleData = newData
      } else {
        this.ruleData = {
          type: 'simple',
          mode: 'and',
          rules: <rule[]>[{}],
        }
        Object.keys(newData).forEach(key => {
          if (actionKeys.includes(key)) {
            this.ruleData[key] = newData[key]
          } else {
            (this.ruleData.rules[0] as Record<string, unknown>)[key] = newData[key]
          }
        })
      }
    },
    applyJson(data: Record<string, unknown>) {
      this.load(JSON.stringify(data))
      this.formKey++
    },
    updateData() {
      if (this.$props.index != -1) {
        this.load(this.$props.data)
        this.ruleName = this.$props.name
        this.title = 'edit'
      }
      else {
        this.stored = {}
        this.ruleData = <RuleDraft>{
            type: 'simple',
            mode: 'and',
            rules: <rule[]>[{}],
            invert: false,
            action: 'route',
            outbound: this.$props.outTags[0]?? 'direct',
          }
        this.ruleName = ''
        this.title = 'add'
      }
    },
    closeModal() {
      this.updateData() // reset
      this.$emit('close')
    },
    tlsOptions(): RuleFields {
      const data = this.ruleData
      return {
        tls_fragment: data.tls_fragment ? true : undefined,
        tls_fragment_fallback_delay: data.tls_fragment_fallback_delay || undefined,
        tls_record_fragment: data.tls_record_fragment ? true : undefined,
        tls_spoof: data.tls_spoof || undefined,
        // sing-box refuses the method on its own
        tls_spoof_method: data.tls_spoof ? data.tls_spoof_method || undefined : undefined,
      }
    },
    buildRule(): RuleFields {
      let newRule: RuleFields = {
        action: this.ruleData.action,
        invert: this.ruleData.invert? this.ruleData.invert : undefined,
      }

      // Filter action data
      switch (newRule.action){
        case 'route':
          newRule.outbound = this.ruleData.outbound
          Object.assign(newRule, this.tlsOptions())
          break
        case 'route-options':
          newRule.override_address = (this.ruleData.override_address?.length ?? 0) > 0 ? this.ruleData.override_address : undefined
          newRule.override_port = (this.ruleData.override_port ?? 0) > 0 ? this.ruleData.override_port : undefined
          newRule.udp_disable_domain_unmapping = this.ruleData.udp_disable_domain_unmapping? true : undefined
          newRule.udp_connect = this.ruleData.udp_connect? true : undefined
          Object.assign(newRule, this.tlsOptions())
          newRule.udp_timeout = (this.ruleData.udp_timeout?.length ?? 0) > 0 ? this.ruleData.udp_timeout : undefined
          break
        case 'reject':
          newRule.method = (this.ruleData.method?.length ?? 0) > 0 ? this.ruleData.method : undefined
          newRule.no_drop = this.ruleData.no_drop? true : undefined
          break
        case 'sniff':
          newRule.sniffer = (this.ruleData.sniffer?.length ?? 0) > 0 ? this.ruleData.sniffer : undefined
          newRule.timeout = (this.ruleData.timeout?.length ?? 0) > 0 ? this.ruleData.timeout : undefined
          break
        case 'resolve':
          newRule.strategy = (this.ruleData.strategy?.length ?? 0) > 0 ? this.ruleData.strategy : undefined
          newRule.server = (this.ruleData.server?.length ?? 0) > 0 ? this.ruleData.server : undefined
          newRule.timeout = this.ruleData.timeout || undefined
          newRule.rewrite_ttl = this.ruleData.rewrite_ttl === 0 || (this.ruleData.rewrite_ttl ?? 0) > 0 ? this.ruleData.rewrite_ttl : undefined
          newRule.client_subnet = this.ruleData.client_subnet || undefined
          newRule.disable_cache = this.ruleData.disable_cache ? true : undefined
          newRule.disable_optimistic_cache = this.ruleData.disable_optimistic_cache ? true : undefined
          break
      }

      newRule = { ...hiddenOptions(this.stored, newRule.action, actionKeys, inputs), ...newRule }

      // Add rules
      if (this.ruleData.type == 'simple'){
        newRule = { ...this.ruleData.rules[0], ...newRule }
      } else {
        newRule.type = 'logical'
        newRule.mode = this.ruleData.mode
        newRule.rules = this.ruleData.rules
      }
      return newRule
    },
    saveChanges() {
      this.$emit('save', this.buildRule(), (this.ruleName ?? '').trim())
    },
    deleteRule(index:number) {
      this.ruleData.rules.splice(index,1)
    }
  }
}

</script>
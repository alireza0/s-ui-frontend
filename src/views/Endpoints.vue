<template>
  <EndpointVue 
    :id="modal.id"
    v-model="modal.visible"
    :visible="modal.visible"
    :data="modal.data"
    :tags="endpointTags"
    @close="closeModal"
  />
  <Stats
    v-model="stats.visible"
    :visible="stats.visible"
    :resource="stats.resource"
    :tag="stats.tag"
    @close="closeStats"
  />
  <Sessions
    v-model="sessions.visible"
    :visible="sessions.visible"
    resource="endpoint"
    :tag="sessions.tag"
    @close="closeSessions"
  />
  <QrCode
    v-model="qrcode.visible"
    :visible="qrcode.visible"
    :data="qrcode.data"
    @close="closeQrCode"
  />
  <EndpointImport
    v-model="importModal"
    :visible="importModal"
    @close="importModal = false"
  />
  <OvpnQrCode
    v-model="ovpnQrcode.visible"
    :visible="ovpnQrcode.visible"
    :data="ovpnQrcode.data"
    @close="ovpnQrcode.visible = false"
  />
  <v-row
    justify="center"
    align="center"
  >
    <v-col cols="auto">
      <v-btn
        color="primary"
        @click="showModal(0)"
      >
        {{ $t('actions.add') }}
      </v-btn>
    </v-col>
    <v-col cols="auto">
      <v-btn
        color="primary"
        variant="tonal"
        append-icon="mdi-import"
        @click="importModal = true"
      >
        {{ $t('endpoint.import.button') }}
      </v-btn>
    </v-col>
    <v-col cols="auto">
      <v-btn
        color="secondary"
        variant="outlined"
        :loading="testingAll"
        append-icon="mdi-speedometer"
        :disabled="testingAll || !endpoints.some(testable)"
        @click="checkAllEndpoints"
      >
        {{ $t('actions.testAll') || 'Test all' }}
      </v-btn>
    </v-col>
    <UrlTestTarget />
  </v-row>
  <v-row>
    <v-col
      v-for="(item, index) in <any[]>endpoints"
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
          <v-row>
            <v-col>{{ item.type }}</v-col>
          </v-row>
        </v-card-subtitle>
        <v-card-text>
          <v-row>
            <v-col>{{ $t('in.addr') }}</v-col>
            <v-col>
              {{ item.address?.length>0 ? item.address[0] : '-' }}
            </v-col>
          </v-row>
          <v-row>
            <v-col>{{ $t('in.port') }}</v-col>
            <v-col>
              {{ item.listen_port>0 ? item.listen_port : '-' }}
            </v-col>
          </v-row>
          <v-row v-if="item.type == 'openvpn-server'">
            <v-col>{{ $t('types.openvpn.users') }}</v-col>
            <v-col>
              {{ item.users?.length?? '-' }}
            </v-col>
          </v-row>
          <v-row v-else>
            <v-col>{{ $t('types.wg.peers') }}</v-col>
            <v-col>
              {{ item.peers?.length?? '-' }}
            </v-col>
          </v-row>
          <v-row>
            <v-col>{{ $t('online') }}</v-col>
            <v-col>
              <template v-if="onlines.includes(item.tag)">
                <v-chip
                  density="comfortable"
                  size="small"
                  color="success"
                  variant="flat"
                  link
                  @click="showSessions(item.tag)"
                >
                  {{ $t('online') }}
                  <v-tooltip
                    activator="parent"
                    location="top"
                    :text="$t('sessions.title')"
                  />
                </v-chip>
              </template>
              <template v-else>
                -
              </template>
            </v-col>
          </v-row>
          <v-row>
            <v-col>{{ $t('out.delay') }}</v-col>
            <v-col v-if="!testable(item)">
              -
            </v-col>
            <v-col v-else>
              <v-progress-circular
                v-if="checkResults[item.tag]?.loading"
                indeterminate
                size="20"
              />
              <v-icon
                v-else
                :aria-label="$t('actions.test')"
                icon="mdi-speedometer"
                @click="checkEndpoint(item.tag)"
              >
                <v-tooltip
                  activator="parent"
                  location="top"
                  :text="$t('actions.test')"
                />
              </v-icon>
              <template v-if="checkResults[item.tag]?.loading == false">
                <template v-if="checkResults[item.tag]">
                  <v-chip
                    v-if="checkResults[item.tag].success"
                    density="compact"
                    size="small"
                    color="success"
                    variant="flat"
                  >
                    {{ checkResults[item.tag].data?.Delay + $t('date.ms') }}
                  </v-chip>
                  <v-tooltip
                    v-else
                    location="top"
                    :text="checkResults[item.tag].errorMessage || $t('failed')"
                  >
                    <template #activator="{ props }">
                      <v-icon
                        v-bind="props"
                        role="img"
                        :aria-hidden="false"
                        :aria-label="checkResults[item.tag].errorMessage || $t('failed')"
                        size="small"
                        color="error"
                        icon="mdi-close-circle"
                      />
                    </template>
                  </v-tooltip>
                </template>
              </template>
            </v-col>
          </v-row>
        </v-card-text>
        <v-divider />
        <v-card-actions style="padding: 0;">
          <v-btn
            :aria-label="$t('actions.edit')"
            icon="mdi-file-edit"
            @click="showModal(item.id)"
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
            @click="delOverlay[index] = true"
          >
            <v-icon />
            <v-tooltip
              activator="parent"
              location="top"
              :text="$t('actions.del')"
            />
          </v-btn>
          <v-overlay
            v-model="delOverlay[index]"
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
                  @click="delEndpoint(item.tag)"
                >
                  {{ $t('yes') }}
                </v-btn>
                <v-btn
                  color="success"
                  variant="outlined"
                  @click="delOverlay[index] = false"
                >
                  {{ $t('no') }}
                </v-btn>
              </v-card-actions>
            </v-card>
          </v-overlay>
          <v-icon
            v-if="item.type == 'wireguard' && item.peers?.length>0"
            :aria-label="$t('a11y.qrCode')"
            class="me-2"
            @click="showQrCode(item.id)"
          >
            mdi-qrcode
          </v-icon>
          <v-icon
            v-if="item.type == 'openvpn-server' && item.mode != 'static_key' && item.users?.length>0"
            :aria-label="$t('a11y.qrCode')"
            class="me-2"
            @click="showOvpnQrCode(item.id)"
          >
            mdi-qrcode
          </v-icon>
          <v-btn
            v-if="Data().enableTraffic"
            :aria-label="$t('stats.graphTitle')"
            icon="mdi-chart-line"
            @click="showStats(item.tag)"
          >
            <v-icon />
            <v-tooltip
              activator="parent"
              location="top"
              :text="$t('stats.graphTitle')"
            />
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-col>
  </v-row>
</template>

<script lang="ts" setup>
import Data from '@/store/modules/data'
import HttpUtils from '@/plugins/httputil'
import EndpointVue from '@/layouts/modals/Endpoint.vue'
import Stats from '@/layouts/modals/Stats.vue'
import Sessions from '@/layouts/modals/Sessions.vue'
import QrCode from '@/layouts/modals/WgQrCode.vue'
import OvpnQrCode from '@/layouts/modals/OvpnQrCode.vue'
import EndpointImport from '@/layouts/modals/EndpointImport.vue'
import { Endpoint } from '@/types/endpoints'
import { computed, ref } from 'vue'
import UrlTestTarget from '@/components/UrlTestTarget.vue'
import { useUrlTestTarget } from '@/composables/useUrlTestTarget'

// What api/checkOutbound answers with.
interface CheckReply {
  OK: boolean
  Delay?: number
  Error?: string
}

interface CheckResult {
  loading?: boolean
  success: boolean
  data?: CheckReply | null
  errorMessage?: string
}

const checkResults = ref<Record<string, CheckResult>>({})
const { link: testLink } = useUrlTestTarget()

// Endpoints (e.g. generated WARP nodes) register as outbounds in the core, so
// the same api/checkOutbound latency test used on the Outbounds page works here.
const checkEndpoint = async (tag: string) => {
  checkResults.value = { ...checkResults.value, [tag]: { loading: true, success: false } }
  const msg = await HttpUtils.get<CheckReply>('api/checkOutbound', { tag, link: testLink.value })
  const success = msg.success && msg.obj?.OK
  const errorMessage = success ? undefined : (msg.obj?.Error ?? msg.msg ?? '')
  checkResults.value = {
    ...checkResults.value,
    [tag]: { loading: false, success, data: msg.obj ?? null, errorMessage }
  }
}

const testingAll = ref(false)

// An openvpn-server only accepts clients and dials nothing, so a latency test
// through it has nowhere to go.
const testable = (e: Endpoint): boolean => e.type != 'openvpn-server'

const checkAllEndpoints = async () => {
  const list = endpoints.value.filter(testable)
  if (list.length === 0) return
  testingAll.value = true
  try {
    await Promise.all(list.map((e) => checkEndpoint(e.tag)))
  } finally {
    testingAll.value = false
  }
}

const endpoints = computed((): Endpoint[] => {
  return <Endpoint[]> Data().endpoints
})

const endpointTags = computed((): string[] => {
  return endpoints.value?.map((o:Endpoint) => o.tag)
})


const onlines = computed(() => {
  return [...Data().onlines.inbound?? [], ...Data().onlines.outbound??[] ]
})

const modal = ref({
  visible: false,
  id: 0,
  data: "",
})

let delOverlay = ref(new Array<boolean>)

const showModal = (id: number) => {
  modal.value.id = id
  modal.value.data = id == 0 ? '' : JSON.stringify(endpoints.value.findLast(o => o.id == id))
  modal.value.visible = true
}

const closeModal = () => {
  modal.value.visible = false
}

const stats = ref({
  visible: false,
  resource: "endpoint",
  tag: "",
})

const delEndpoint = async (tag: string) => {
  const index = endpoints.value.findIndex(i => i.tag == tag)
  const success = await Data().save("endpoints", "del", tag)
  if (success) delOverlay.value[index] = false
}

const showStats = (tag: string) => {
  stats.value.tag = tag
  stats.value.visible = true
}
const closeStats = () => {
  stats.value.visible = false
}

const sessions = ref({
  visible: false,
  tag: "",
})

const showSessions = (tag: string) => {
  sessions.value.tag = tag
  sessions.value.visible = true
}
const closeSessions = () => {
  sessions.value.visible = false
}

const qrcode = ref({
  visible: false,
  data: <Endpoint>{},
})

const showQrCode = (id: number) => {
  qrcode.value.data = <Endpoint>endpoints.value.findLast(o => o.id == id)
  qrcode.value.visible = true
}
const closeQrCode = () => {
  qrcode.value.visible = false
}

const importModal = ref(false)

const ovpnQrcode = ref({
  visible: false,
  data: <Endpoint>{},
})

const showOvpnQrCode = (id: number) => {
  ovpnQrcode.value.data = <Endpoint>endpoints.value.findLast(o => o.id == id)
  ovpnQrcode.value.visible = true
}
</script>
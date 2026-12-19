<template>
  <v-dialog
    transition="dialog-top-transition"
    width="800"
  >
    <v-card class="rounded-lg">
      <v-card-title>
        {{ $t('endpoint.import.title') }}
      </v-card-title>
      <v-divider />
      <v-card-text style="padding: 0 16px; overflow-y: scroll;">
        <v-tabs
          v-model="tab"
          @update:model-value="reset"
        >
          <v-tab value="text">
            {{ $t('endpoint.import.text') }}
          </v-tab>
          <v-tab value="file">
            {{ $t('endpoint.import.file') }}
          </v-tab>
        </v-tabs>
        <v-alert
          variant="text"
          type="info"
        >
          {{ $t('endpoint.import.hint') }}
        </v-alert>
        <v-window
          v-model="tab"
          class="mb-4"
        >
          <v-window-item value="text">
            <v-textarea
              v-model="rawText"
              variant="outlined"
              rows="10"
              hide-details
              spellcheck="false"
              dir="ltr"
              placeholder="[Interface]&#10;PrivateKey = ...&#10;&#10;client&#10;remote vpn.example.com 1194"
            />
          </v-window-item>
          <v-window-item value="file">
            <v-file-input
              :label="$t('endpoint.import.selectFile')"
              accept=".conf,.ovpn,.json,.txt"
              variant="outlined"
              hide-details
              prepend-icon="mdi-file-document"
              @change="onFileUpload"
            />
          </v-window-item>
        </v-window>

        <v-alert
          v-if="error"
          type="error"
          variant="tonal"
          density="compact"
          class="mb-4"
          :text="error"
        />

        <template v-if="items.length > 0">
          <v-divider class="my-4" />
          <span class="v-card-subtitle">
            {{ $t('rule.import.preview') }}
            <v-badge
              color="success"
              :content="items.length"
              inline
            />
          </span>
          <v-table
            density="compact"
            class="mb-4"
          >
            <thead>
              <tr>
                <th>{{ $t('objects.tag') }}</th>
                <th>{{ $t('type') }}</th>
                <th>{{ $t('in.addr') }}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              <template
                v-for="(item, i) in items"
                :key="i"
              >
                <tr>
                  <td style="min-width: 10rem;">
                    <v-text-field
                      v-model="item.endpoint.tag"
                      density="compact"
                      variant="underlined"
                      hide-details
                    />
                  </td>
                  <td>{{ item.endpoint.type }}</td>
                  <td dir="ltr">
                    {{ summary(item.endpoint) }}
                  </td>
                  <td>
                    <v-icon
                      :aria-label="$t('actions.del')"
                      icon="mdi-delete"
                      color="error"
                      @click="items.splice(i, 1)"
                    />
                  </td>
                </tr>
                <tr v-if="item.notes.length > 0">
                  <td
                    colspan="4"
                    class="text-caption text-warning"
                    dir="ltr"
                  >
                    <div
                      v-for="(n, j) in item.notes"
                      :key="j"
                    >
                      ⚠ {{ n }}
                    </div>
                  </td>
                </tr>
              </template>
            </tbody>
          </v-table>
        </template>
      </v-card-text>
      <v-divider />
      <v-card-actions class="pa-3">
        <v-btn
          variant="tonal"
          :disabled="rawText.trim().length === 0"
          @click="parse"
        >
          <v-icon
            icon="mdi-magnify"
            class="mr-1"
          />{{ $t('rule.import.parse') }}
        </v-btn>
        <v-spacer />
        <v-btn
          variant="text"
          @click="close"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          :loading="loading"
          :disabled="items.length === 0"
          @click="save"
        >
          {{ $t('actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import Data from '@/store/modules/data'
import HttpUtils from '@/plugins/httputil'
import { EpTypes } from '@/types/endpoints'
import { ImportedEndpoint, parseEndpoints, uniqueTag } from '@/plugins/endpointImport'

export default {
  props: {
    visible: { type: Boolean, required: true },
  },
  emits: ['close'],
  data() {
    return {
      tab: 'text',
      rawText: '',
      fileName: '',
      error: '',
      loading: false,
      items: [] as ImportedEndpoint[],
    }
  },
  watch: {
    visible(v) {
      if (v) {
        this.tab = 'text'
        this.reset()
      }
    },
  },
  methods: {
    reset() {
      this.rawText = ''
      this.fileName = ''
      this.error = ''
      this.items = []
    },
    close() {
      this.$emit('close')
    },
    // Endpoints and outbounds share one tag namespace in the core.
    takenTags(): Set<string> {
      const data = Data()
      return new Set([...data.endpoints, ...data.outbounds].map(o => String(o.tag)))
    },
    parse() {
      this.error = ''
      this.items = []
      let parsed: ImportedEndpoint[]
      try {
        parsed = parseEndpoints(this.rawText)
      } catch (e) {
        this.error = e instanceof Error ? e.message : String(e)
        return
      }
      const taken = this.takenTags()
      for (const item of parsed) {
        // A tag the config brings is kept when it is free; otherwise the
        // file name, or the type for pasted text, names the endpoint.
        const own = typeof item.endpoint.tag == 'string' ? item.endpoint.tag : ''
        const base = own || (parsed.length == 1 && this.fileName ? this.fileName : String(item.endpoint.type))
        item.endpoint.tag = uniqueTag(base, taken)
      }
      this.items = parsed
    },
    summary(ep: Record<string, unknown>): string {
      if (ep.server) return `${ep.server}:${ep.server_port ?? ''}`
      const peers = ep.peers as { address?: string, port?: number }[] | undefined
      if (peers?.length) return `${peers[0].address}:${peers[0].port}`
      return '-'
    },
    async onFileUpload(event: Event) {
      const file = (event.target as HTMLInputElement).files?.[0]
      if (!file) return
      this.fileName = file.name
      this.rawText = await file.text()
      this.parse()
    },
    async save() {
      this.loading = true
      try {
        const taken = new Set(this.takenTags())
        // Saved one by one, each removed from the list once stored, so a
        // refusal leaves exactly the ones still to fix on screen.
        while (this.items.length > 0) {
          const ep = this.items[0].endpoint
          const tag = String(ep.tag ?? '').trim()
          if (!tag || taken.has(tag)) {
            this.error = (tag || '""') + ': ' + this.$t('error.dplData')
            return
          }
          if (ep.type == EpTypes.Wireguard) await this.fillWgPublicKey(ep)
          const success = await Data().save('endpoints', 'new', ep)
          if (!success) return
          taken.add(tag)
          this.items.shift()
        }
        this.close()
      } finally {
        this.loading = false
      }
    },
    // The WireGuard form shows the interface public key from ext; an imported
    // config only carries the private key.
    async fillWgPublicKey(ep: Record<string, unknown>) {
      const ext = (ep.ext ?? { keys: [] }) as { public_key?: string, keys?: unknown[] }
      if (!ext.keys) ext.keys = []
      ep.ext = ext
      if (ext.public_key || !ep.private_key) return
      const msg = await HttpUtils.get<string[]>('api/keypairs', { k: 'wireguard', o: String(ep.private_key) })
      if (msg.success && msg.obj?.length) ext.public_key = msg.obj[0]
    },
  },
}
</script>

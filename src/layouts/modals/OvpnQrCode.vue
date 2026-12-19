<template>
  <v-dialog
    transition="dialog-bottom-transition"
    width="400"
  >
    <v-card
      id="qrcode-modal"
      class="rounded-lg"
    >
      <v-card-title>
        <v-row>
          <v-col>OpenVPN QrCode</v-col>
          <v-spacer />
          <v-col cols="auto">
            <v-icon
              :aria-label="$t('actions.close')"
              icon="mdi-close-box"
              @click="$emit('close')"
            />
          </v-col>
        </v-row>
      </v-card-title>
      <v-divider />
      <v-row
        v-for="(c, i) in configs"
        :key="i"
      >
        <v-col style="text-align: center;">
          <v-chip>{{ c.username }}</v-chip> <v-icon
            :aria-label="$t('a11y.download')"
            icon="mdi-download"
            @click="download(c.text, c.username)"
          /><br>
          <QrcodeVue
            v-if="c.fits"
            :value="c.text"
            :size="size"
            :margin="1"
            level="L"
            style="border-radius: .5rem; cursor: copy;"
            @click="copyToClipboard(c.text)"
          />
          <v-alert
            v-else
            type="info"
            variant="tonal"
            density="compact"
            class="ma-2"
            style="cursor: copy;"
            :text="$t('types.openvpn.qrTooLong')"
            @click="copyToClipboard(c.text)"
          />
        </v-col>
      </v-row>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import QrcodeVue from 'qrcode.vue'
import Clipboard from 'clipboard'
import { i18n } from '@/locales'
import { push } from 'notivue'
import type { PropType } from 'vue'
import { Endpoint, OvpnUser } from '@/types/endpoints'
import { buildOvpnConfig, fitsInQrCode } from '@/plugins/ovpnConfig'

interface UserConfig {
  username: string
  text: string
  // A config too long for a QR code is offered as a download only:
  // qrcode.vue throws on it rather than drawing anything.
  fits: boolean
}

export default {
  components: { QrcodeVue },
  props: {
    data: { type: Object as PropType<Endpoint>, required: true },
    visible: { type: Boolean, required: true },
  },
  emits: ['close'],
  data() {
    return {
      configs: <UserConfig[]>[],
    }
  },
  computed: {
    size() {
      if (window.innerWidth > 380) return 300
      if (window.innerWidth > 330) return 280
      return 250
    }
  },
  watch: {
    visible(v) {
      if (v) {
        this.load()
      }
    },
  },
  methods: {
    load() {
      const ep = this.$props.data
      const users: OvpnUser[] = ep.users ?? []
      this.configs = users.map(u => {
        const text = buildOvpnConfig(ep, u, location.hostname)
        return { username: u.username, text, fits: fitsInQrCode(text) }
      })
    },
    copyToClipboard(txt: string) {
      const hiddenButton = document.createElement('button')
      hiddenButton.className = 'clipboard-btn'
      document.body.appendChild(hiddenButton)

      const clipboard = new Clipboard('.clipboard-btn', {
        text: () => txt,
        container: document.getElementById('qrcode-modal') ?? undefined
      })

      clipboard.on('success', () => {
        clipboard.destroy()
        push.success({
          message: i18n.global.t('success') + ": " + i18n.global.t('copyToClipboard'),
          duration: 5000,
        })
      })

      clipboard.on('error', () => {
        clipboard.destroy()
        push.error({
          message: i18n.global.t('failed') + ": " + i18n.global.t('copyToClipboard'),
          duration: 5000,
        })
      })

      hiddenButton.click()
      document.body.removeChild(hiddenButton)
    },
    download(text: string, username: string) {
      const filename = this.$props.data.tag + '_' + username + '.ovpn'
      const element = document.createElement('a')
      element.setAttribute('href', 'data:application/x-openvpn-profile;charset=utf-8,' + encodeURIComponent(text))
      element.setAttribute('download', filename)

      element.style.display = 'none'
      document.body.appendChild(element)

      element.click()
      document.body.removeChild(element)
    }
  }
}
</script>

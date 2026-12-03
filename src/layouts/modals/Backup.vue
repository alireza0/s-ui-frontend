<template>
  <v-dialog
    transition="dialog-bottom-transition"
    width="90%"
    max-width="500"
  >
    <v-card class="rounded-lg">
      <v-card-title>
        <v-row>
          <v-col>{{ $t('main.backup.title') }}</v-col>
          <v-spacer />
          <v-col cols="auto">
            <v-icon
              :aria-label="$t('actions.close')"
              icon="mdi-close"
              @click="model.visible = false"
            />
          </v-col>
        </v-row>
      </v-card-title>
      <v-divider />
      <v-card-text>
        <v-row>
          <v-col cols="auto">
            <v-checkbox
              v-model="exclude"
              :label="$t('main.backup.exclStats')"
              value="stats"
              hide-details
            />
          </v-col>
          <v-col cols="auto">
            <v-checkbox
              v-model="exclude"
              :label="$t('main.backup.exclChanges')"
              value="changes"
              hide-details
            />
          </v-col>
        </v-row>
        <v-row>
          <v-col
            cols="auto"
            align-self="center"
          >
            <v-btn
              color="primary"
              hide-details
              @click="backup()"
            >
              {{ $t('main.backup.backup') }}
            </v-btn>
          </v-col>
          <v-spacer />
          <v-col
            cols="auto"
            align-self="center"
          >
            <v-btn
              color="primary"
              hide-details
              :disabled="restoreState === 'uploading' || restoreState === 'restarting'"
              @click="restore()"
            >
              {{ $t('main.backup.restore') }}
            </v-btn>
          </v-col>
        </v-row>
        <v-row>
          <v-divider />
          <v-col
            cols="auto"
            align-self="center"
          >
            <v-btn
              color="primary"
              hide-details
              @click="config()"
            >
              {{ $t('main.backup.sbConfig') }}
            </v-btn>
          </v-col>
        </v-row>
        <template v-if="restoreState !== 'idle'">
          <v-divider class="my-3" />
          <div v-if="restoreState === 'uploading' || restoreState === 'restarting'">
            <div class="mb-2">
              {{ $t(restoreState === 'uploading' ? 'main.backup.uploading' : 'main.backup.restarting') }}
            </div>
            <v-progress-linear
              indeterminate
              color="primary"
            />
          </div>
          <v-alert
            v-else-if="restoreState === 'timeout'"
            type="error"
            variant="tonal"
            density="compact"
            :text="$t('main.backup.notBack')"
          />
          <template v-else>
            <v-alert
              type="success"
              variant="tonal"
              density="compact"
              :text="$t('main.backup.restored')"
            />
            <v-alert
              v-if="tlsCleared.length > 0"
              class="mt-2"
              type="warning"
              variant="tonal"
              density="compact"
              :text="$t('main.backup.tlsCleared', { servers: tlsCleared.join(', ') })"
            />
            <v-alert
              v-if="panelMoved"
              class="mt-2"
              type="info"
              variant="tonal"
              density="compact"
              :text="$t('main.backup.moved', { url: panelTarget })"
            />
          </template>
          <v-btn
            v-if="restoreState === 'ready' || restoreState === 'timeout'"
            class="mt-3"
            color="primary"
            :href="panelTarget"
          >
            {{ $t('main.backup.openPanel') }}
          </v-btn>
        </template>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import HttpUtils from '@/plugins/httputil'
import { i18n } from '@/locales'
import { panelURL, waitForPanel, type ImportResult } from '@/plugins/panelRestart'

// The dialog handle the parent owns and this modal closes.
interface ModalControl {
  visible: boolean
}

// The parent owns the object and this component edits it in place, so it is a
// model rather than a plain prop.
const model = defineModel<ModalControl>('control', { required: true })

const props = defineProps<{
  visible: boolean
}>()

const exclude = ref<string[]>(["stats", "changes"])

// A restore walks through these, and the modal stays open to show them: it used
// to close at once and reload a second later, before the panel had even begun
// to restart, so nothing ever said whether the restore worked (#1374).
type RestoreState = 'idle' | 'uploading' | 'restarting' | 'ready' | 'timeout'
const restoreState = ref<RestoreState>('idle')
// Where the panel answers after the restart: this page, or the address the
// backup's settings describe when they moved it.
const panelTarget = ref('')
const panelMoved = ref(false)
// The servers that lost HTTPS because the backup's certificate files are not
// usable here.
const tlsCleared = ref<string[]>([])

watch(() => props.visible, (v) => {
  if (v) {
    exclude.value = ["stats", "changes"]
    if (restoreState.value !== 'uploading' && restoreState.value !== 'restarting') {
      restoreState.value = 'idle'
    }
  }
})

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

function backup() {
  const excludeOption = exclude.value.length>0 ? '?exclude=' +exclude.value.join(',') : ''
  window.location.href = 'api/getdb' + excludeOption
}

function config() {
  window.location.href = 'api/singbox-config'
}

function restore() {
  const fileInput = document.createElement('input')
  fileInput.type = 'file'
  fileInput.accept = '.db'

  fileInput.addEventListener('change', async (event: Event) => {
    const inputElement = event.target as HTMLInputElement
    const dbFile = inputElement.files ? inputElement.files[0] : null

    if (dbFile) {
      const formData = new FormData()
      formData.append('db', dbFile)

      restoreState.value = 'uploading'
      const uploadMsg = await HttpUtils.post<ImportResult>('api/importdb', formData, {
          headers: {
              'Content-Type': 'multipart/form-data',
          },
      })
      if (!uploadMsg.success) {
        // HttpUtils has already shown the server's reason.
        restoreState.value = 'idle'
        return
      }
      await followRestart(uploadMsg.obj)
    }
  })

  fileInput.click()
}

async function followRestart(result: ImportResult | null) {
  const t = i18n.global.t
  const cleared = result?.clearedTls ?? []
  tlsCleared.value = [
    ...(cleared.includes('webCertFile') ? [t('setting.interface')] : []),
    ...(cleared.includes('subCertFile') ? [t('setting.sub')] : []),
  ]
  panelMoved.value = !!(result?.panelMoved && result.panel)
  panelTarget.value = panelMoved.value && result?.panel
    ? panelURL(result.panel, window.location.hostname)
    : window.location.href

  restoreState.value = 'restarting'
  // The server restarts three seconds after it answers; probing earlier would
  // only find the old process still up.
  await sleep(4000)
  if (new URL(panelTarget.value).origin === window.location.origin) {
    if (!await waitForPanel(panelTarget.value)) {
      restoreState.value = 'timeout'
      return
    }
  } else {
    // A new origin cannot be probed from this page, so give the restart time.
    await sleep(3000)
  }
  restoreState.value = 'ready'
  // Nothing to read: carry on to the panel, which asks for a login, since the
  // session secret came with the backup.
  if (!panelMoved.value && tlsCleared.value.length === 0) {
    window.location.replace(panelTarget.value)
  }
}
</script>
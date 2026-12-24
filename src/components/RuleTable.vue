<template>
  <v-table
    density="compact"
    class="elevation-3 rounded rule-table"
  >
    <thead>
      <tr>
        <th class="narrow" />
        <th class="narrow">
          #
        </th>
        <th class="narrow">
          {{ $t('enable') }}
        </th>
        <th>{{ $t('rule.name') }}</th>
        <template v-if="!smAndDown">
          <th>{{ $t('rule.conditions') }}</th>
          <th>{{ $t('admin.action') }}</th>
        </template>
        <th class="narrow" />
      </tr>
    </thead>
    <tbody ref="body">
      <tr
        v-for="(row, index) in shown"
        :key="row.id"
        :class="{ 'rule-disabled': row.enable === false }"
      >
        <td class="narrow">
          <v-icon
            class="rule-handle"
            icon="mdi-drag-vertical"
            :title="$t('actions.sort')"
          />
        </td>
        <td class="narrow">
          {{ index + 1 }}
        </td>
        <td class="narrow rule-switch">
          <v-switch
            :model-value="row.enable !== false"
            :disabled="saving"
            :aria-label="$t('enable')"
            color="success"
            density="compact"
            hide-details
            @update:model-value="(val: unknown) => toggle(row, !!val)"
          />
        </td>
        <td class="rule-name">
          {{ row.name || '-' }}
          <template v-if="smAndDown">
            <RuleConditions
              :rule="row.rule"
              :action-keys="actionKeys"
            />
            <div
              class="rule-result"
              dir="ltr"
            >
              {{ result(row) }}
            </div>
          </template>
        </td>
        <template v-if="!smAndDown">
          <td class="rule-conditions">
            <RuleConditions
              :rule="row.rule"
              :action-keys="actionKeys"
            />
          </td>
          <td>
            <span dir="ltr">{{ result(row) }}</span>
          </td>
        </template>
        <td class="narrow">
          <div class="rule-actions">
            <v-btn
              :aria-label="$t('actions.edit')"
              :title="$t('actions.edit')"
              icon="mdi-pencil"
              variant="text"
              size="small"
              density="comfortable"
              @click="emit('edit', row.id)"
            />
            <v-menu
              v-model="confirming[row.id]"
              :close-on-content-click="false"
              location="top center"
            >
              <template #activator="{ props: menu }">
                <v-btn
                  :aria-label="$t('actions.del')"
                  :title="$t('actions.del')"
                  icon="mdi-delete"
                  color="error"
                  variant="text"
                  size="small"
                  density="comfortable"
                  :disabled="saving"
                  v-bind="menu"
                />
              </template>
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
                    @click="del(row)"
                  >
                    {{ $t('yes') }}
                  </v-btn>
                  <v-btn
                    color="success"
                    variant="outlined"
                    @click="confirming[row.id] = false"
                  >
                    {{ $t('no') }}
                  </v-btn>
                </v-card-actions>
              </v-card>
            </v-menu>
            <v-btn
              :aria-label="$t('actions.moveUp')"
              :title="$t('actions.moveUp')"
              icon="mdi-arrow-up"
              variant="text"
              size="small"
              density="comfortable"
              :disabled="saving || index == 0"
              @click="move(index, index - 1)"
            />
            <v-btn
              :aria-label="$t('actions.moveDown')"
              :title="$t('actions.moveDown')"
              icon="mdi-arrow-down"
              variant="text"
              size="small"
              density="comfortable"
              :disabled="saving || index == shown.length - 1"
              @click="move(index, index + 1)"
            />
          </div>
        </td>
      </tr>
    </tbody>
    <tbody v-if="shown.length == 0">
      <tr>
        <td
          :colspan="smAndDown ? 5 : 7"
          class="text-center"
        >
          {{ $t('noData') }}
        </td>
      </tr>
    </tbody>
  </v-table>
</template>

<script lang="ts" setup>
// The route rules or the DNS rules, in the order they are tried in. Every
// change is saved at once.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import Sortable from 'sortablejs'
import Data from '@/store/modules/data'
import RuleConditions from '@/components/RuleConditions.vue'
import type { RuleRow } from '@/types/rules'

type Row = RuleRow<object>

const props = defineProps<{
  // what the rules are saved as
  object: 'rules' | 'dnsrules'
  rows: Row[]
  // the options of a rule that belong to its action
  actionKeys: string[]
  // useSaving of the page, which has other forms that save rules
  saving: boolean
  once: (send: () => Promise<boolean>) => Promise<boolean>
}>()
const emit = defineEmits<{ edit: [id: number] }>()

const { smAndDown } = useDisplay()

// The rows as they were when a drag began, or in the order that is being saved.
// A poll may bring other rows meanwhile, and the table must not change under
// the pointer.
const held = ref<Row[] | null>(null)
const shown = computed((): Row[] => held.value ?? props.rows)

const result = (row: Row): string => {
  const rule = row.rule as { action?: string, outbound?: string, server?: string }
  const target = rule.outbound ?? rule.server
  return (rule.action ?? 'route') + (target ? ' → ' + target : '')
}

// A rule that is off keeps its place in the list, and the core is not given it.
const toggle = async (row: Row, enable: boolean) => {
  if ((row.enable !== false) === enable) return
  await props.once(() => Data().save(props.object, 'edit', { ...row, enable: enable }))
}

const confirming = ref<Record<number, boolean>>({})
const del = async (row: Row) => {
  confirming.value[row.id] = false
  await props.once(() => Data().save(props.object, 'del', { id: row.id, stamp: row.stamp }))
}

// A new order is saved at once, with the one it was made from: the server
// refuses it when that is not the order it holds any more. The next move waits
// for the answer, since it has to start from the new order.
const move = async (from: number, to: number) => {
  const before = shown.value
  if (props.saving || from == to || !before[from] || !before[to]) {
    held.value = null
    return
  }
  const after = [...before]
  after.splice(to, 0, ...after.splice(from, 1))
  held.value = after
  try {
    await props.once(() => Data().save(props.object, 'sort', { ids: after.map(r => r.id), from: before.map(r => r.id) }))
  } finally {
    held.value = null
  }
}

const body = ref<HTMLElement | null>(null)
let sortable: Sortable | undefined
let next: Node | null = null
onMounted(() => {
  if (!body.value) return
  sortable = Sortable.create(body.value, {
    // Only by the handle: on a phone a touch anywhere else scrolls the page.
    handle: '.rule-handle',
    draggable: 'tr',
    direction: 'vertical',
    animation: 150,
    // The drag and drop of the browser does not start from a touch, and this
    // is the same with a mouse as with a finger.
    forceFallback: true,
    disabled: props.saving,
    onChoose: ({ item }) => { next = item.nextSibling },
    onStart: () => { held.value = shown.value },
    onEnd: ({ item, from, oldDraggableIndex, newDraggableIndex }) => {
      // The row goes back to where Vue put it, and Vue moves it.
      from.insertBefore(item, next)
      next = null
      void move(oldDraggableIndex ?? 0, newDraggableIndex ?? 0)
    },
  })
})
watch(() => props.saving, (saving) => sortable?.option('disabled', saving))
onBeforeUnmount(() => sortable?.destroy())
</script>

<style scoped>
.rule-table .narrow {
  width: 1px;
  white-space: nowrap;
}
/* the switch gives its cell no width of its own */
.rule-switch {
  min-width: 56px;
}
/* or it is on the wrong side of a right-to-left page */
.rule-result {
  width: fit-content;
}
.rule-table td {
  padding-block: 4px !important;
}
.rule-table :deep(.v-selection-control) {
  min-height: 0;
}
.rule-name,
.rule-conditions {
  overflow-wrap: anywhere;
}
.rule-disabled > td:not(.narrow) {
  opacity: 0.5;
}
.rule-handle {
  cursor: grab;
  /* or the touch scrolls the page */
  touch-action: none;
}
.rule-actions {
  display: flex;
}
@media (max-width: 599px) {
  .rule-table :deep(th),
  .rule-table :deep(td) {
    padding-inline: 4px !important;
  }
  .rule-actions {
    flex-wrap: wrap;
    width: 72px;
  }
}
/* The row itself moves through the table. Its copy under the pointer is out of
   the table and without the widths of its columns. */
.sortable-fallback {
  opacity: 0 !important;
}
.sortable-ghost {
  background: rgba(var(--v-theme-primary), 0.15);
}
</style>

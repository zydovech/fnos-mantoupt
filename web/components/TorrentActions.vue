<script setup>
import { computed, shallowRef } from 'vue'
import { Pause, Play, Trash2 } from 'lucide-vue-next'

const props = defineProps({
  torrent: { type: Object, required: true },
  api: { type: Object, required: true },
  compact: Boolean
})
const emit = defineEmits(['changed', 'removed'])
const busy = shallowRef(false)
const stopped = computed(() => /^(?:paused|stopped)(?:DL|UP)$/.test(props.torrent.state))

function toggle() {
  return change(stopped.value ? 'start' : 'stop')
}

async function change(action) {
  if (busy.value) return
  busy.value = true
  const { hash, name } = props.torrent
  try {
    if (action === 'delete') {
      const { confirm } = await uni.showModal({
        title: '删除下载任务？',
        content: '将从 qBittorrent 移除「' + name + '」，保留已下载的文件。',
        confirmText: '删除任务',
        confirmColor: '#b5353f'
      })
      if (!confirm) return
    }
    const result = await props.api.updateTorrent(action, hash)
    if (!result.success) {
      uni.showToast({ title: result.message, icon: 'none' })
      return
    }
    emit(action === 'delete' ? 'removed' : 'changed')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="task-actions" :class="{ compact }" @click.stop @longpress.stop>
    <button class="operation" :class="{ resume: stopped }" tabindex="0"
      :title="stopped ? '恢复' : '暂停'" :aria-label="stopped ? '恢复' : '暂停'"
      :disabled="busy" @click="toggle" @keydown.enter.stop.prevent="toggle" @keydown.space.stop.prevent="toggle">
      <Play v-if="stopped" :size="15" fill="currentColor" :stroke-width="1.4" />
      <Pause v-else :size="15" fill="currentColor" :stroke-width="1.4" />
      <span v-if="!compact">{{ stopped ? '恢复' : '暂停' }}</span>
    </button>
    <button class="operation remove" tabindex="0" title="删除任务" aria-label="删除任务" :disabled="busy"
      @click="change('delete')" @keydown.enter.stop.prevent="change('delete')" @keydown.space.stop.prevent="change('delete')">
      <Trash2 :size="16" :stroke-width="1.8" />
      <span v-if="!compact">删除</span>
    </button>
  </div>
</template>

<style scoped>
.task-actions { display: inline-flex; align-items: center; gap: 8px; flex: none; }
.operation {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 7px;
  flex: none;
  margin: 0;
  padding: 0 13px;
  height: 34px;
  white-space: nowrap;
  color: var(--ink);
  background: var(--raised);
  border: 0;
  border-radius: 8px;
  font: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.operation::after { border: 0; }
.compact { gap: 2px; }
.compact .operation { width: 29px; height: 29px; background: transparent; color: var(--muted); padding: 0; }
.task-actions .resume { color: var(--accent); }
.task-actions .operation:not([disabled]):hover { color: var(--accent); background: var(--tint); }
.task-actions .remove:not([disabled]):hover { color: var(--danger); background: var(--danger-tint); }
.operation:focus-visible { outline: 2px solid var(--accent); outline-offset: -1px; }
.task-actions .operation[disabled] { color: var(--muted); background: var(--raised); cursor: default; }
@media (max-width: 700px) {
  .operation { font-size: 15px; height: 44px; border-radius: 12px; touch-action: manipulation; }
  .operation svg { width: 17px; height: 17px; }
  .compact .remove { display: none; }
  .compact .operation {
    width: 44px;
    height: 44px;
    padding: 0;
    border-radius: 50%;
    color: var(--ink);
    background: var(--raised);
    border: 5px solid var(--bg);
    box-sizing: border-box;
  }
  .compact .operation.resume:not([disabled]) { color: var(--accent); background: var(--tint); }
  .compact .operation:not([disabled]):active { color: var(--accent); background: var(--tint); }
  .task-actions:not(.compact) { flex: 1; gap: 10px; }
  .task-actions:not(.compact) .operation { flex: 1; font-weight: 600; }
  .task-actions:not(.compact) .operation:not([disabled]) { color: #fff; background: var(--action); }
  .task-actions:not(.compact) .remove:not([disabled]) { color: var(--danger); background: var(--surface); font-weight: 500; }
  .task-actions:not(.compact) .operation:not([disabled]):active { background: var(--action-hover); }
  .task-actions:not(.compact) .remove:not([disabled]):active { background: var(--danger-tint); }
}
</style>

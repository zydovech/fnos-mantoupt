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
        confirmColor: '#c03434'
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
    <button class="operation" :title="stopped ? '恢复' : '暂停'" :aria-label="stopped ? '恢复' : '暂停'"
      :disabled="busy" @click="change(stopped ? 'start' : 'stop')">
      <Play v-if="stopped" :size="15" />
      <Pause v-else :size="15" />
      <span v-if="!compact">{{ stopped ? '恢复' : '暂停' }}</span>
    </button>
    <button class="operation remove" title="删除任务" aria-label="删除任务" :disabled="busy" @click="change('delete')">
      <Trash2 :size="15" />
      <span v-if="!compact">删除</span>
    </button>
  </div>
</template>

<style scoped>
.task-actions { display: flex; align-items: center; gap: 8px; }
.operation {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 0 12px;
  height: 32px;
  white-space: nowrap;
  color: #424b5b;
  background: #fff;
  border: 1px solid #dfe3e9;
  border-radius: 6px;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.operation::after { border: 0; }
.compact { gap: 2px; }
.compact .operation { width: 29px; height: 29px; border: 0; background: transparent; padding: 0; }
.task-actions .operation:hover { color: #2764e7; background: #e7efff; }
.task-actions .remove:hover { color: #d43641; background: #ffe9ed; }
.operation[disabled] { opacity: .5; }
</style>

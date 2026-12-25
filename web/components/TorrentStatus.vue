<script setup>
import { computed } from 'vue'
import { ArrowDownCircle, ArrowUpCircle, CircleAlert, CirclePause, Clock3, LoaderCircle } from 'lucide-vue-next'
import { torrentStatus } from '../utils/torrent-display.js'

const props = defineProps({ state: { type: String, required: true } })
const status = computed(() => {
  const state = props.state
  if (/^(paused|stopped)/.test(state)) return { icon: CirclePause, label: '已暂停', color: 'var(--muted)' }
  if (state === 'stalledUP' || state === 'uploading' || state === 'forcedUP') {
    return { icon: ArrowUpCircle, label: '做种中', color: 'var(--good)' }
  }
  if (state === 'downloading' || state === 'forcedDL') return { icon: ArrowDownCircle, label: '下载中', color: 'var(--accent)' }
  if (state === 'stalledDL') return { icon: Clock3, label: '下载停滞', color: 'var(--warn)' }
  if (/^queued/.test(state)) return { icon: Clock3, label: '排队中', color: 'var(--muted)' }
  if (state === 'error' || state === 'missingFiles') return { icon: CircleAlert, label: torrentStatus(state), color: 'var(--danger)' }
  if (/metaDL/i.test(state)) return { icon: LoaderCircle, label: '元数据', color: 'var(--accent)' }
  return { icon: LoaderCircle, label: torrentStatus(state), color: 'var(--muted)' }
})
</script>

<template>
  <span class="torrent-state" :title="torrentStatus(state)" :style="{ color: status.color }">
    <component :is="status.icon" :size="15" :stroke-width="2" aria-hidden="true" />
    {{ status.label }}
  </span>
</template>

<style scoped>
.torrent-state { display: inline-flex; align-items: center; gap: 5px; font-size: 13px; font-weight: 500; white-space: nowrap; }
</style>

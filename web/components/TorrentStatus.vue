<script setup>
import { computed } from 'vue'
import { ArrowDownCircle, ArrowUpCircle, CircleAlert, CirclePause, Clock3, LoaderCircle } from 'lucide-vue-next'
import { torrentStatus } from '../utils/torrent-display.js'

const props = defineProps({ state: { type: String, required: true } })
const status = computed(() => {
  const state = props.state
  if (/^(paused|stopped)/.test(state)) return { icon: CirclePause, label: '已暂停', color: '#858d9c' }
  if (state === 'stalledUP' || state === 'uploading' || state === 'forcedUP') {
    return { icon: ArrowUpCircle, label: '做种中', color: '#119668' }
  }
  if (state === 'downloading' || state === 'forcedDL') return { icon: ArrowDownCircle, label: '下载中', color: '#2764e7' }
  if (state === 'stalledDL') return { icon: Clock3, label: '下载停滞', color: '#ba761c' }
  if (/^queued/.test(state)) return { icon: Clock3, label: '排队中', color: '#7a8291' }
  if (state === 'error' || state === 'missingFiles') return { icon: CircleAlert, label: torrentStatus(state), color: '#db4246' }
  if (/metaDL/i.test(state)) return { icon: LoaderCircle, label: '元数据', color: '#2764e7' }
  return { icon: LoaderCircle, label: torrentStatus(state), color: '#7a8291' }
})
</script>

<template>
  <span class="torrent-state" :title="torrentStatus(state)" :style="{ color: status.color }">
    <component :is="status.icon" :size="14" :stroke-width="2" />
    {{ status.label }}
  </span>
</template>

<style scoped>
.torrent-state { display: inline-flex; align-items: center; gap: 5px; font-size: 13px; white-space: nowrap; }
</style>

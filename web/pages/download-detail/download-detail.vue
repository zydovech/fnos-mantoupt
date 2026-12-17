<script setup>
import { computed, shallowRef } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { ArrowDown, ArrowUp, CircleAlert, Copy, RefreshCw } from 'lucide-vue-next'
import TorrentActions from '../../components/TorrentActions.vue'
import TorrentStatus from '../../components/TorrentStatus.vue'
import { QBAPI } from '../../utils/qb-api.js'
import { formatETA, formatSize, formatSpeed, formatTime, torrentStatus } from '../../utils/torrent-display.js'

const api = new QBAPI()
const task = shallowRef()
const error = shallowRef('')
const hash = shallowRef('')
const percentage = computed(() => Math.floor((task.value?.progress ?? 0) * 1000) / 10 + '%')
const info = computed(() => {
  const item = task.value
  if (!item) return []
  return [
    ['状态', torrentStatus(item.state)], ['分类', item.category || '无分类'], ['标签', item.tags || '无'],
    ['大小', formatSize(item.size)], ['已下载', formatSize(item.completed)], ['已上传', formatSize(item.uploaded)],
    ['做种连接', item.num_seeds], ['下载连接', item.num_leechs],
    ['连接总数', item.num_connections ?? item.num_seeds + item.num_leechs],
    ['可用性', item.availability >= 0 ? item.availability.toFixed(2) : '未知'],
    ['分享率', (item.ratio || 0).toFixed(2)], ['优先级', item.priority > 0 ? item.priority : '普通'],
    ['添加时间', formatTime(item.added_on)],
    ['完成时间', item.completion_on > 0 ? formatTime(item.completion_on) : '未完成'],
    ['最后活动', formatTime(item.last_activity)], ['活跃时间', duration(item.time_active)]
  ]
})
const paths = computed(() => task.value ? [
  ['保存路径', task.value.save_path], ['下载路径', task.value.download_path],
  ['内容路径', task.value.content_path], ['任务哈希', task.value.hash]
] : [])
let timer
let requestId = 0
let loading = false

function duration(seconds) {
  if (!seconds || seconds < 0) return '未知'
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor(seconds / 3600) % 24
  const minutes = Math.floor(seconds / 60) % 60
  if (days) return days + '天' + hours + '小时'
  if (hours) return hours + '小时' + minutes + '分钟'
  return minutes ? minutes + '分钟' : '不足 1 分钟'
}

async function refresh() {
  if (!hash.value) {
    error.value = '缺少任务哈希'
    return
  }
  const id = ++requestId
  loading = true
  error.value = ''
  const result = await api.getTorrents({ hashes: hash.value })
  if (id !== requestId) return
  loading = false
  task.value = result.data?.find(item => item.hash === hash.value)
  if (!task.value) error.value = result.message || '未找到该任务'
}

function copy(value) {
  uni.setClipboardData({ data: value })
}

function back() {
  if (getCurrentPages().length > 1) uni.navigateBack()
  else uni.switchTab({ url: '/pages/download/download' })
}

onLoad(options => { hash.value = options.hash })
onShow(() => {
  refresh()
  clearInterval(timer)
  timer = setInterval(() => {
    if (!loading && !error.value && !document.hidden) refresh()
  }, 3000)
})
onHide(() => clearInterval(timer))
onUnload(() => clearInterval(timer))
</script>

<template>
  <div class="details">
    <div v-if="error" class="notice">
      <CircleAlert :size="28" />
      {{ error }}
      <div class="controls"><button @click="back">返回</button><button @click="refresh">重试</button></div>
    </div>
    <div v-else-if="!task" class="notice">正在获取任务详情</div>
    <template v-else>
      <header>
        <div class="title">
          <h1 @longpress="copy(task.name)">{{ task.name }}</h1>
          <button class="copy" title="复制名称" aria-label="复制名称" @click="copy(task.name)"><Copy :size="15" /></button>
        </div>
        <div class="controls">
          <button title="刷新" aria-label="刷新" @click="refresh"><RefreshCw :size="15" /></button>
          <TorrentActions :api="api" :torrent="task" @changed="refresh" @removed="back" />
        </div>
      </header>
      <section class="activity">
        <div class="summary">
          <TorrentStatus :state="task.state" />
          <span class="progress">{{ percentage }}</span>
          <span class="size">{{ formatSize(task.completed) }} / {{ formatSize(task.size) }}</span>
          <span v-if="task.progress < 1" class="remaining">剩余 {{ formatETA(task.eta) }}</span>
          <span class="speed down"><ArrowDown :size="14" />{{ formatSpeed(task.dlspeed) }}</span>
          <span class="speed up"><ArrowUp :size="14" />{{ formatSpeed(task.upspeed) }}</span>
        </div>
        <div class="track"><div class="fill" :class="{ complete: task.progress >= 1 }" :style="{ width: percentage }"></div></div>
      </section>
      <section>
        <h2>任务信息</h2>
        <div class="fields">
          <div v-for="[label, value] in info" :key="label">
            <div class="key">{{ label }}</div><div class="value">{{ value }}</div>
          </div>
        </div>
      </section>
      <section>
        <h2>存储信息</h2>
        <div v-for="[label, value] in paths" :key="label" class="path">
          <div class="key">{{ label }}</div>
          <div class="value">{{ value || '默认' }}</div>
          <button v-if="value" class="copy" :title="'复制' + label" :aria-label="'复制' + label" @click="copy(value)">
            <Copy :size="14" />
          </button>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.details { container-type: inline-size; padding: 0 22px 20px; background: #fff; color: #20242e; font-size: 13px; }
header, .title, .controls, .summary, .speed, .path { display: flex; align-items: center; gap: 8px; }
header { justify-content: space-between; min-height: 68px; padding-block: 14px; box-sizing: border-box; gap: 20px; }
.title { min-width: 0; }
.title h1 { font-size: 18px; font-weight: 600; margin: 0; overflow-wrap: anywhere; user-select: text; }
.controls { flex: none; }
.details button {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  height: 32px;
  min-width: 32px;
  padding: 0 8px;
  margin: 0;
  font-size: inherit;
  color: #525e71;
  background: #fff;
  border-radius: 6px;
  border: 1px solid #dfe3e9;
}
.details button::after { border: 0; }
.details .copy { border: 0; padding: 0; width: 24px; min-width: 24px; height: 24px; color: #8792a4; }
.details button:hover { color: #2764e7; background: #f1f5ff; }
.notice { display: flex; flex-direction: column; align-items: center; gap: 16px; color: #7a8291; padding-top: 90px; }
section { padding: 20px 0; border-bottom: 1px solid #e8ebf0; }
section:last-child { border: 0; }
h2 { margin: 0 0 15px; font-size: 15px; font-weight: 600; }
.activity { padding-top: 2px; }
.summary { gap: 16px; flex-wrap: wrap; }
.progress { font-weight: 600; }
.size, .remaining, .key { color: #7a8291; }
.speed { gap: 4px; }
.down { margin-left: auto; color: #2764e7; }
.up { color: #119668; }
.track { margin-top: 12px; height: 6px; background: #e8edf5; border-radius: 4px; overflow: hidden; }
.fill { height: 100%; background: #3774ee; border-radius: inherit; }
.fill.complete { background: #2ab383; }
.fields { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 15px 20px; }
.fields .key { font-size: 12px; margin-bottom: 3px; }
.value { overflow-wrap: anywhere; user-select: text; }
.path { gap: 12px; min-height: 33px; }
.path .key { flex: 0 0 64px; }
@container (max-width: 690px) {
  header { flex-direction: column; align-items: flex-start; gap: 12px; }
  .fields { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .summary { gap: 10px; }
  .down { margin-left: 0; }
}
@container (max-width: 505px) {
  .fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .path { margin-top: 8px; }
}
</style>

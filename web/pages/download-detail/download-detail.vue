<script setup>
import { computed, shallowRef } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { Activity, ArrowDown, ArrowUp, CircleAlert, Copy, HardDrive, RefreshCw } from 'lucide-vue-next'
import TorrentActions from '../../components/TorrentActions.vue'
import TorrentStatus from '../../components/TorrentStatus.vue'
import { QBAPI } from '../../utils/qb-api.js'
import { formatETA, formatSize, formatSpeed, formatTime, torrentStatus } from '../../utils/torrent-display.js'

const api = new QBAPI()
const task = shallowRef()
const error = shallowRef('')
const hash = shallowRef('')
const percentage = computed(() => Math.floor((task.value?.progress ?? 0) * 1000) / 10 + '%')
const paused = computed(() => /^(paused|stopped)/.test(task.value?.state))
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
    ['添加时间', formatTime(item.added_on), true],
    ['完成时间', item.completion_on > 0 ? formatTime(item.completion_on) : '未完成', true],
    ['最后活动', formatTime(item.last_activity), true], ['活跃时间', duration(item.time_active), true]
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
  <div class="download-details">
    <div v-if="error" class="notice" role="alert">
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
      <section class="activity" :class="{ complete: task.progress >= 1, paused }">
        <div class="progress">
          <div class="summary">
            <TorrentStatus :state="task.state" />
            <strong>{{ percentage }}</strong>
            <span class="size">{{ formatSize(task.completed) }} / {{ formatSize(task.size) }}</span>
            <span v-if="task.progress < 1 && !paused" class="eta">剩余 {{ formatETA(task.eta) }}</span>
          </div>
          <div class="track" role="progressbar" aria-label="下载进度" :aria-valuenow="task.progress * 100">
            <div class="fill" :style="{ width: percentage }"></div>
          </div>
        </div>
        <div class="rates">
          <div>
            <div class="key"><ArrowDown :size="14" class="down" />下载速度</div>
            <strong>{{ formatSpeed(task.dlspeed) }}</strong>
          </div>
          <div>
            <div class="key"><ArrowUp :size="14" class="up" />上传速度</div>
            <strong>{{ formatSpeed(task.upspeed) }}</strong>
          </div>
        </div>
      </section>
      <section class="group">
        <h2><Activity :size="16" />任务信息</h2>
        <dl class="fields">
          <div v-for="[label, value, full] in info" :key="label" :class="{ full }">
            <dt class="key">{{ label }}</dt>
            <dd class="value">{{ value }}</dd>
          </div>
        </dl>
      </section>
      <section class="group">
        <h2><HardDrive :size="16" />存储信息</h2>
        <dl>
          <div v-for="[label, value] in paths" :key="label" class="path">
            <dt class="key">{{ label }}</dt>
            <dd class="value">{{ value || '默认' }}</dd>
            <button v-if="value" class="copy" :title="'复制' + label" :aria-label="'复制' + label" @click="copy(value)">
              <Copy :size="14" />
            </button>
          </div>
        </dl>
      </section>
    </template>
  </div>
</template>

<style scoped>
.download-details {
  container-type: inline-size;
  padding: 6px var(--gutter) 26px;
  max-width: 1440px;
  margin: auto;
  box-sizing: border-box;
  color: var(--ink);
  background: var(--bg);
  font-size: 13px;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
}
header, .title, .controls, .summary, .rates, .path, .fields > div, .rates .key, h2 {
  display: flex;
  align-items: center;
  gap: 8px;
}
header {
  justify-content: space-between;
  min-height: 60px;
  padding: 16px 20px;
  margin-bottom: 16px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--card-shadow);
  box-sizing: border-box;
  gap: 20px;
}
.title { min-width: 0; }
.title h1 { font-size: 18px; line-height: 1.4; font-weight: 660; margin: 0; overflow-wrap: anywhere; user-select: text; }
.controls { flex: none; }
.download-details button {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  height: 34px;
  min-width: 34px;
  padding: 0 10px;
  margin: 0;
  font-size: inherit;
  color: var(--ink);
  background: var(--raised);
  border-radius: 9px;
  border: none;
}
.download-details button::after { border: 0; }
.download-details .copy { padding: 0; width: 26px; min-width: 26px; height: 26px; color: var(--muted); background: transparent; }
.download-details button:hover { color: var(--accent); background: var(--tint); }
.notice { display: flex; flex-direction: column; align-items: center; gap: 16px; color: var(--muted); padding: 70px 20px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius-card); box-shadow: var(--card-shadow); }
.activity {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 24px;
  padding: 18px 22px;
  margin-bottom: 16px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--card-shadow);
}
.summary { gap: 16px; flex-wrap: wrap; }
.summary strong { font-size: 16px; font-weight: 680; }
.key, .size, .eta { color: var(--muted); }
.eta { margin-left: auto; }
.track { margin-top: 10px; height: 6px; background: var(--raised); border-radius: 999px; overflow: hidden; }
.fill { height: 100%; background: var(--action); border-radius: inherit; }
.complete .fill { background: var(--good); }
.paused .fill { background: var(--muted); }
.rates { gap: 24px; border-left: 1px solid var(--line); padding-left: 24px; }
.rates > div { min-width: 102px; }
.rates .key { gap: 4px; font-size: 12px; margin-bottom: 3px; }
.rates strong { font-size: 16px; font-weight: 680; }
.down { color: var(--accent); }
.up { color: var(--good); }
.group {
  padding: 18px 22px;
  margin-bottom: 16px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--card-shadow);
}
h2 { margin: 0 0 12px; font-size: 15px; font-weight: 650; }
h2 svg { color: var(--accent); }
dl, dd { margin: 0; }
.fields { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); column-gap: 20px; }
.fields > div, .path { min-height: 30px; }
.fields .key, .path .key { flex: 0 0 64px; }
.value { color: var(--ink); overflow-wrap: anywhere; user-select: text; }
@container (max-width: 940px) {
  .fields { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@container (max-width: 740px) {
  header { flex-direction: column; align-items: flex-start; gap: 12px; }
  .activity { grid-template-columns: 1fr; gap: 16px; padding: 15px; }
  .rates { border: 0; padding: 0; }
  .fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .summary { gap: 10px; }
}
@container (max-width: 480px) {
  .title h1 { font-size: 17px; }
  .fields { gap: 12px; }
  .fields > div { display: block; }
  .fields .key { font-size: 12px; margin-bottom: 3px; }
  .path { margin-top: 9px; align-items: flex-start; }
  .eta { margin-left: 0; }
}
@media (max-width: 700px) {
  .download-details {
    display: flex;
    flex-direction: column;
    padding-bottom: calc(18px + var(--safe-bottom, 0px));
    font-size: 14px;
  }
  header { display: contents; }
  .title {
    order: -2;
    align-items: flex-start;
    margin: 9px 0 16px;
  }
  .title h1 { font-size: 19px; line-height: 1.4; }
  .download-details .copy {
    margin-right: -9px;
    margin-block: -8px;
    width: 44px;
    height: 44px;
  }
  .copy svg { width: 17px; height: 17px; }
  .activity { order: -1; padding: 16px; gap: 15px; border-radius: 15px; }
  .progress { display: flex; flex-direction: column; gap: 8px; }
  .summary { display: grid; grid-template-columns: 1fr auto; gap: 10px 6px; }
  .summary strong { justify-self: end; font-size: 17px; }
  .summary .size, .summary .eta { font-size: 12px; }
  .summary .eta { margin-left: auto; text-align: right; }
  .track { height: 6px; margin: 0; }
  .rates { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .rates > div { min-width: 0; }
  .rates > div + div { border-left: 1px solid var(--line); padding-left: 15px; }
  .rates strong { font-size: 16px; }
  .controls { gap: 10px; }
  header > .controls { margin: 12px 0 6px; }
  .controls > button { min-width: 44px; height: 44px; border-radius: 12px; }
  .controls > button svg { width: 18px; height: 18px; }
  .group {
    padding: 18px 0;
    margin: 0;
    background: transparent;
    border: 0;
    border-top: 1px solid var(--line);
    border-radius: 0;
    box-shadow: none;
  }
  h2 { margin-bottom: 16px; font-size: 17px; }
  .fields { gap: 15px 18px; }
  .fields > div { display: block; }
  .fields .key { font-size: 13px; margin-bottom: 3px; }
  .fields .full { grid-column: 1 / -1; display: flex; justify-content: space-between; min-height: 22px; }
  .fields .full .key { margin: 0; }
  .path {
    display: grid;
    grid-template-columns: minmax(0,1fr) auto;
    gap: 4px 8px;
    margin-top: 17px;
    align-items: center;
  }
  .path .key { font-size: 13px; }
  .path .value { grid-column: 1; font-size: 14px; }
  .path .copy { grid-area: 1 / 2 / 3 / 3; }
}
@media (max-width: 350px) {
  .activity { padding: 13px; }
  .summary .size { grid-column: 1 / -1; }
  .summary .eta { grid-column: 1 / -1; margin: 0; text-align: left; }
  .rates strong { font-size: 14px; }
}
</style>

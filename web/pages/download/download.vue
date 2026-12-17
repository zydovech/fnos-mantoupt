<script setup>
import { computed, shallowRef, watch } from 'vue'
import { onHide, onPullDownRefresh, onReachBottom, onShow, onUnload } from '@dcloudio/uni-app'
import {
  ArrowDown, ArrowDownWideNarrow, ArrowUp, ArrowUpWideNarrow, ChevronDown, CircleAlert,
  FileArchive, FileAudio, FileVideo, Folder, Inbox, Plus, RefreshCw, Search, X
} from 'lucide-vue-next'
import AddTorrent from '../../components/AddTorrent.vue'
import TorrentActions from '../../components/TorrentActions.vue'
import TorrentStatus from '../../components/TorrentStatus.vue'
import { QBAPI } from '../../utils/qb-api.js'
import { formatETA, formatSize, formatSpeed, formatTime } from '../../utils/torrent-display.js'

const api = new QBAPI()
const filters = [
  ['all', '全部'], ['downloading', '下载中'], ['seeding', '做种中'], ['completed', '已完成'], ['stopped', '已暂停']
]
const otherFilters = [
  ['running', '运行中'], ['active', '活跃'], ['inactive', '空闲'], ['stalled', '停滞'],
  ['stalled_uploading', '上传停滞'], ['stalled_downloading', '下载停滞'], ['errored', '错误']
]
const sorts = [
  ['added_on', '添加时间'], ['name', '名称'], ['size', '大小'], ['dlspeed', '下载速度'],
  ['upspeed', '上传速度'], ['ratio', '分享率'], ['progress', '进度']
]
const pageSize = 40
const filter = shallowRef('all')
const sort = shallowRef('added_on')
const descending = shallowRef(true)
const category = shallowRef('')
const categories = shallowRef([])
const showAdd = shallowRef(false)
const search = shallowRef('')
const keyword = computed(() => search.value.trim().toLowerCase())
const searching = computed(() => Boolean(keyword.value))
const tasks = shallowRef([])
const loading = shallowRef(false)
const error = shallowRef('')
const limit = shallowRef(pageSize)
const hasMore = shallowRef(false)
const extraFilter = computed(() => otherFilters.find(([key]) => key === filter.value))
const sortedBy = computed(() => sorts.find(([key]) => key === sort.value)[1])
const matches = computed(() => searching.value
  ? tasks.value.filter(task => task.name.toLowerCase().includes(keyword.value))
  : tasks.value)
const rows = computed(() => matches.value.slice(0, limit.value))
let timer
let requestId = 0

function selectSort(key) {
  descending.value = sort.value === key ? !descending.value : key !== 'name'
  sort.value = key
}

async function loadTasks() {
  const id = ++requestId
  loading.value = true
  error.value = ''
  const result = await api.getTorrents({
    filter: filter.value,
    sort: sort.value,
    category: category.value,
    reverse: descending.value,
    limit: searching.value ? 0 : limit.value
  })
  if (id !== requestId) return
  loading.value = false
  if (!result.success) {
    error.value = result.message
    return
  }
  tasks.value = result.data.map(task => ({ ...task, kind: fileKind(task) }))
  hasMore.value = !searching.value && result.pagination.hasMore
}

async function loadCategories() {
  const result = await api.getCategories()
  if (!result.success) return
  categories.value = Object.keys(result.data).sort((a, b) => a.localeCompare(b, 'zh-CN'))
  if (!categories.value.includes(category.value)) category.value = ''
}

function refresh() {
  return Promise.all([loadTasks(), loadCategories()])
}

function loadMore() {
  if (loading.value || error.value) return
  if (!hasMore.value && limit.value >= matches.value.length) return
  limit.value += pageSize
  if (!searching.value) loadTasks()
}

function afterAdd() {
  const alreadyShowingNewest = !searching.value && filter.value === 'all' && sort.value === 'added_on' &&
    category.value === '' && descending.value
  showAdd.value = false
  search.value = ''
  filter.value = 'all'
  sort.value = 'added_on'
  category.value = ''
  descending.value = true
  if (alreadyShowingNewest) {
    limit.value = pageSize
    loadTasks()
  }
}

function copyName(task) {
  uni.setClipboardData({ data: task.name })
}

function openTask(task) {
  uni.navigateTo({ url: '/pages/download-detail/download-detail?hash=' + task.hash })
}

function fileKind(task) {
  if (/\.(mkv|mp4|avi|m4v|ts|mov|webm|wmv|iso)$/i.test(task.name)) return 'video'
  if (/\.(mp3|aac|flac|ogg|m4a|wav)$/i.test(task.name)) return 'audio'
  if (/\.(zip|rar|7z|tgz|gz)$/i.test(task.name)) return 'archive'
  return 'folder'
}

function percentage(task) {
  return Math.floor(task.progress * 1000) / 10 + '%'
}

watch([filter, sort, descending, category, searching], () => {
  limit.value = pageSize
  loadTasks()
})

onShow(() => {
  if (uni.getStorageSync('showNewestDownload')) {
    uni.removeStorageSync('showNewestDownload')
    afterAdd()
    loadCategories()
  } else refresh()
  clearInterval(timer)
  timer = setInterval(() => {
    if (!loading.value && !error.value && !showAdd.value && !document.hidden) loadTasks()
  }, 3000)
})
onHide(() => clearInterval(timer))
onUnload(() => clearInterval(timer))
onReachBottom(loadMore)
onPullDownRefresh(async () => {
  await refresh()
  uni.stopPullDownRefresh()
})
</script>

<template>
  <div class="tasks">
    <header class="titlebar">
      <h1>下载任务</h1>
      <div class="query">
        <Search :size="15" />
        <input v-model="search" class="query-text" placeholder="搜索任务" aria-label="搜索任务" />
        <button v-if="search" class="clear" aria-label="清空搜索" @click="search = ''"><X :size="14" /></button>
      </div>
      <button class="refresh" title="刷新" aria-label="刷新" @click="refresh"><RefreshCw :size="16" /></button>
      <button class="primary" @click="showAdd = true"><Plus :size="17" />新建任务</button>
    </header>
    <div class="toolbar">
      <div class="tabs">
        <button v-for="[key, label] in filters" :key="key" :class="{ selected: filter === key }"
          @click="filter = key">{{ label }}</button>
        <div class="choice more" :class="{ selected: extraFilter }">
          {{ extraFilter?.[1] || '更多' }}<ChevronDown :size="13" />
          <select :value="extraFilter?.[0] || ''" aria-label="更多状态" @change="filter = $event.target.value">
            <option value="" disabled>更多状态</option>
            <option v-for="[key, label] in otherFilters" :key="key" :value="key">{{ label }}</option>
          </select>
        </div>
      </div>
      <div class="tools">
        <div class="choice">
          <span class="truncate">{{ category || '全部分类' }}</span>
          <ChevronDown :size="14" />
          <select v-model="category" aria-label="任务分类">
            <option value="">全部分类</option>
            <option v-for="item in categories" :key="item" :value="item">{{ item }}</option>
          </select>
        </div>
        <div class="sort-by">
          <button aria-label="切换排序方向" :title="descending ? '当前降序' : '当前升序'" @click="descending = !descending">
            <ArrowDownWideNarrow v-if="descending" :size="16" />
            <ArrowUpWideNarrow v-else :size="16" />
          </button>
          <div class="choice">
            {{ sortedBy }}<ChevronDown :size="14" />
            <select :value="sort" aria-label="排序方式" @change="selectSort($event.target.value)">
              <option v-for="[key, label] in sorts" :key="key" :value="key">{{ label }}</option>
            </select>
          </div>
        </div>
      </div>
    </div>

    <div class="task-table" role="table" aria-label="下载任务">
      <div class="task-grid labels" role="row">
        <button role="columnheader" @click="selectSort('name')">任务名称</button>
        <button role="columnheader" class="size" @click="selectSort('size')">大小</button>
        <button role="columnheader" class="progress" @click="selectSort('progress')">进度</button>
        <span role="columnheader" class="status">状态</span>
        <button role="columnheader" class="speed down" @click="selectSort('dlspeed')"><ArrowDown :size="13" />下载速度</button>
        <button role="columnheader" class="speed up" @click="selectSort('upspeed')"><ArrowUp :size="13" />上传速度</button>
        <button role="columnheader" class="ratio" @click="selectSort('ratio')">分享率</button>
        <span role="columnheader" class="peers">做种 / 下载</span>
      </div>
      <div v-if="error" class="feedback">
        <CircleAlert :size="30" :stroke-width="1.5" />
        {{ error }}<button class="retry" @click="refresh">重试</button>
      </div>
      <div v-else-if="!rows.length" class="feedback">
        <Inbox :size="38" :stroke-width="1.35" />
        {{ loading ? '正在获取任务' : keyword || category || filter !== 'all' ? '没有匹配的任务' : '暂无下载任务' }}
      </div>
      <div v-for="task in error ? [] : rows" :key="task.hash" role="row" tabindex="0" class="task-grid task"
        @click="openTask(task)" @keydown.enter.self="openTask(task)" @longpress="copyName(task)">
        <div role="cell" class="identity">
          <div class="file-symbol" :class="task.kind">
            <FileVideo v-if="task.kind === 'video'" :size="21" />
            <FileAudio v-else-if="task.kind === 'audio'" :size="21" />
            <FileArchive v-else-if="task.kind === 'archive'" :size="21" />
            <Folder v-else :size="23" fill="currentColor" :stroke-width="1.35" />
          </div>
          <div class="file-desc">
            <div class="name truncate" :title="task.name">{{ task.name }}</div>
            <div class="meta">
              <span v-if="task.category" class="truncate">{{ task.category }}</span>
              <span class="compact-size">{{ formatSize(task.size) }}</span>
              <span v-if="task.progress < 1 && task.eta > 0 && task.eta < 8640000">剩余 {{ formatETA(task.eta) }}</span>
              <span v-else class="date" :title="formatTime(task.added_on)">{{ formatTime(task.added_on).slice(0,16) }}</span>
            </div>
          </div>
        </div>
        <span role="cell" class="size">{{ formatSize(task.size) }}</span>
        <div role="cell" class="progress">
          <div class="track">
            <div class="fill" :class="{ complete: task.progress >= 1, paused: /^(stopped|paused)/.test(task.state) }"
              :style="{ width: percentage(task) }"></div>
          </div>
          <span>{{ percentage(task) }}</span>
        </div>
        <div role="cell" class="status"><TorrentStatus :state="task.state" /></div>
        <span role="cell" class="speed down" :class="{ transferring: task.dlspeed > 0 }">{{ formatSpeed(task.dlspeed) }}</span>
        <span role="cell" class="speed up" :class="{ transferring: task.upspeed > 0 }">{{ formatSpeed(task.upspeed) }}</span>
        <span role="cell" class="ratio">{{ (task.ratio || 0).toFixed(2) }}</span>
        <span role="cell" class="peers">{{ task.num_seeds }} / {{ task.num_leechs }}</span>
        <TorrentActions compact class="row-actions" :api="api" :torrent="task" @changed="loadTasks" @removed="loadTasks" />
      </div>
      <button v-if="!error && (hasMore || matches.length > limit)" class="load-more" @click="loadMore">加载更多</button>
    </div>
    <Teleport to="body">
      <AddTorrent v-if="showAdd" :api="api" :categories="categories" :initial-category="category"
        @cancel="showAdd = false" @added="afterAdd" />
    </Teleport>
  </div>
</template>

<style scoped>
.tasks {
  container-type: inline-size;
  min-width: 0;
  color: #20242e;
  background: white;
  font-size: 13px;
  line-height: 1.45;
  --edge: 22px;
}
.tasks button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  margin: 0;
  padding: 0;
  border: none;
  border-radius: 0;
  font: inherit;
  line-height: 1.4;
  color: inherit;
  background: transparent;
  white-space: nowrap;
  cursor: pointer;
}
.tasks button::after { border: none; }
.tasks button:focus-visible, .task:focus-visible { outline: 2px solid #2764e7; outline-offset: -2px; }
.tasks button:hover, .choice:hover { color: #2764e7; }
.titlebar, .toolbar, .tabs, .tools, .query, .choice, .sort-by, .identity, .meta, .progress, .status {
  display: flex;
  align-items: center;
}
.titlebar { min-height: 68px; padding: 0 var(--edge); gap: 10px; }
.titlebar h1 { font-size: 20px; font-weight: 600; margin: 0 auto 0 0; white-space: nowrap; }
.titlebar button, .query, .tasks .retry {
  height: 32px;
  border-radius: 6px;
  border: 1px solid #dfe3ea;
  box-sizing: border-box;
}
.query { gap: 7px; padding: 0 9px; width: clamp(156px, 22cqw, 240px); color: #8a92a0; }
.query-text { min-width: 0; flex: 1; font-size: 13px; color: #20242e; }
.query:focus-within { border-color: #2764e7; }
.query .clear { border: none; height: 20px; }
.titlebar .refresh { width: 32px; color: #535e70; }
.titlebar .refresh:hover { background: #f4f7fc; }
.titlebar .primary { background: #2764e7; border-color: #2764e7; padding: 0 13px; color: white; font-weight: 500; }
.titlebar .primary:hover { color: white; background: #2059d6; }
.toolbar { justify-content: space-between; gap: 10px; margin: 0 var(--edge); color: #535e70; }
.tabs { gap: 22px; font-size: 14px; }
.tabs button, .more { position: relative; height: 42px; }
.tabs .selected { color: #2764e7; font-weight: 600; }
.tabs .selected::before { content: ''; position: absolute; bottom: 0; left: 0; right: 0; height: 2px; background: #2764e7; }
.tools { gap: 18px; }
.choice { position: relative; white-space: nowrap; gap: 5px; }
.choice select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.choice:focus-within { outline: 1px solid #a3c0ff; outline-offset: 2px; }
.choice .truncate { max-width: 102px; }
.sort-by button { padding-right: 6px; height: 30px; }
.truncate { white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
.task-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 78px 120px 78px 83px 83px 49px 72px;
  column-gap: 13px;
  padding: 0 var(--edge);
  align-items: center;
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.labels { min-height: 36px; background: #f7f8fa; color: #7a8291; font-size: 12px; border-block: 1px solid #e8ebf0; }
.labels button { justify-content: flex-end; gap: 3px; text-align: right; }
.labels button:first-child, .labels .progress { justify-content: flex-start; }
.labels .status { text-align: left; }
.task { min-height: 64px; border-bottom: 1px solid #eef0f4; position: relative; cursor: pointer; color: #475165; }
.task:hover, .task:focus-within { background: #f5f8ff; }
.identity { text-align: left; gap: 11px; min-width: 0; }
.file-symbol {
  display: grid;
  flex: 0 0 34px;
  place-items: center;
  height: 36px;
  border-radius: 7px;
  color: #497bea;
  background: #edf3ff;
}
.file-symbol.folder { background: transparent; color: #efb44b; }
.file-symbol.audio { color: #a56ae2; background: #f5efff; }
.file-symbol.archive { color: #cc8731; background: #fff5e7; }
.file-desc { min-width: 0; }
.name { color: #20242e; font-weight: 500; font-size: 14px; line-height: 20px; }
.meta { margin-top: 4px; color: #848d9d; font-size: 12px; line-height: 16px; gap: 9px; overflow: hidden; }
.meta span { flex: none; }
.meta .truncate { max-width: 42%; }
.meta span:not(:first-child) { padding-left: 9px; border-left: 1px solid #e2e6ed; }
.compact-size { display: none; }
.task .progress { gap: 5px; font-size: 12px; }
.track { height: 5px; flex: 1; background: #e8edf5; border-radius: 4px; overflow: hidden; }
.fill { height: 100%; border-radius: inherit; background: #3876f2; }
.fill.complete { background: #2ab383; }
.fill.paused { background: #a3afc1; }
.progress span { min-width: 41px; }
.down.transferring { color: #2764e7; }
.up.transferring { color: #119668; }
.row-actions { position: absolute; right: var(--edge); opacity: 0; pointer-events: none; }
.task:hover .row-actions, .task:focus-within .row-actions { opacity: 1; pointer-events: auto; }
.task:is(:hover, :focus-within) .peers { visibility: hidden; }
.feedback { display: flex; flex-direction: column; gap: 12px; align-items: center; padding: 100px 20px; color: #7a8291; text-align: center; }
.feedback svg { color: #aab5c7; }
.tasks .retry { padding: 0 15px; }
.tasks .load-more { display: flex; margin: 10px auto; padding: 6px 14px; color: #2764e7; }
@container (min-width: 1120px) {
  .task-grid { grid-template-columns: minmax(0, 1fr) 90px minmax(146px, 14%) 86px 98px 98px 60px 84px; column-gap: 18px; }
}
@container (max-width: 950px) {
  .task-grid { grid-template-columns: minmax(0, 1fr) 71px 108px 77px 80px 80px 70px; column-gap: 12px; }
  .task-grid .ratio { display: none; }
}
@container (max-width: 815px) {
  .task-grid { grid-template-columns: minmax(0, 1fr) 100px 75px 76px 76px 70px; column-gap: 10px; }
  .task-grid .size, .date { display: none; }
  .compact-size { display: inline; }
  .tabs { gap: 16px; }
  .tools { gap: 12px; }
}
@container (max-width: 685px) {
  .task-grid { grid-template-columns: minmax(0, 1fr) 92px 75px 76px 76px; }
  .task-grid .peers { display: none; }
  .task:is(:hover, :focus-within) .up { visibility: hidden; }
  .toolbar { flex-wrap: wrap; gap: 4px; }
  .tabs { gap: 17px; width: 100%; overflow-x: auto; scrollbar-width: none; }
  .tabs button { flex: none; }
  .tools { margin-bottom: 5px; }
}
@container (max-width: 575px) {
  .titlebar, .toolbar, .task-grid { --edge: 15px; }
  .titlebar { flex-wrap: wrap; padding-block: 14px 3px; gap: 8px; }
  .query { order: 1; width: 100%; }
  .titlebar h1 { font-size: 18px; }
  .task-grid { grid-template-columns: minmax(0, 1fr) 80px 68px; column-gap: 9px; }
  .task-grid .speed { display: none; }
  .task-grid .status { justify-content: flex-end; }
  .task:is(:hover, :focus-within) .status { visibility: hidden; }
  .identity { gap: 7px; }
  .file-symbol { display: none; }
  .task .progress { flex-direction: column-reverse; align-items: flex-end; gap: 6px; }
  .track { flex: none; width: 100%; }
  .labels .progress { justify-content: flex-end; }
  .name { font-size: 13px; }
  .row-actions { right: 14px; }
  .tabs { font-size: 13px; gap: 14px; }
}
@media (hover: none) {
  .task .row-actions { display: none; }
  .task:is(:hover, :focus-within) .status, .task:is(:hover, :focus-within) .up, .task:is(:hover, :focus-within) .peers { visibility: visible; }
}
</style>

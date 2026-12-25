<script setup>
import { computed, shallowRef, watch } from 'vue'
import { onHide, onPullDownRefresh, onReachBottom, onShow, onUnload } from '@dcloudio/uni-app'
import {
  ArrowDown, ArrowDownWideNarrow, ArrowUp, ArrowUpWideNarrow, ChevronDown, CircleAlert,
  Inbox, Plus, RefreshCw, Search, X
} from 'lucide-vue-next'
import MediaGlyph from '../../components/MediaGlyph.vue'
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
  tasks.value = result.data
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
  requestAnimationFrame(() => window.scrollTo(0, 0))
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
  window.addEventListener('mantou:refresh', refresh)
  clearInterval(timer)
  timer = setInterval(() => {
    if (!loading.value && !error.value && !showAdd.value && !document.hidden) loadTasks()
  }, 3000)
})
onHide(() => {
  clearInterval(timer)
  window.removeEventListener('mantou:refresh', refresh)
})
onUnload(() => {
  clearInterval(timer)
  window.removeEventListener('mantou:refresh', refresh)
})
onReachBottom(loadMore)
onPullDownRefresh(async () => {
  await refresh()
  uni.stopPullDownRefresh()
})
</script>

<template>
  <div class="tasks">
    <section class="panel-card">
      <header class="titlebar">
        <h1>下载任务</h1>
        <div class="query">
          <Search :size="15" />
          <input v-model="search" class="query-text" placeholder="搜索任务" aria-label="搜索任务" confirm-type="search" />
          <button v-if="search" class="clear" aria-label="清空搜索" @click="search = ''"><X :size="14" /></button>
        </div>
        <button class="refresh" title="刷新" aria-label="刷新" @click="refresh"><RefreshCw :size="16" /></button>
        <button class="primary" aria-label="新建任务" @click="showAdd = true">
          <Plus :size="17" /><span>新建任务</span>
        </button>
      </header>
      <div class="toolbar">
        <div class="tabs">
          <button v-for="[key, label] in filters" :key="key" :class="{ selected: filter === key }"
            :aria-pressed="filter === key" @click="filter = key">{{ label }}</button>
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

      <div class="task-list">
        <div v-if="error" class="feedback">
          <CircleAlert :size="30" :stroke-width="1.5" />
          {{ error }}<button class="retry" @click="refresh">重试</button>
        </div>
        <div v-else-if="!rows.length" class="feedback">
          <Inbox :size="38" :stroke-width="1.35" />
          {{ loading ? '正在获取任务' : keyword || category || filter !== 'all' ? '没有匹配的任务' : '暂无下载任务' }}
        </div>
        <article v-for="task in error ? [] : rows" :key="task.hash" class="task" role="link" tabindex="0"
          @click="openTask(task)" @keydown.enter.self="openTask(task)" @longpress="copyName(task)">
          <MediaGlyph class="symbol" :name="task.name" :category="task.category" />
          <div class="identity">
            <div class="name truncate" :title="task.name">{{ task.name }}</div>
            <div class="meta">
              <span>{{ formatSize(task.size) }}</span>
              <span v-if="task.category" class="truncate category">{{ task.category }}</span>
              <span v-if="task.progress < 1 && task.eta > 0 && task.eta < 8640000" class="eta truncate">剩余 {{ formatETA(task.eta) }}</span>
              <span v-else class="date" :title="formatTime(task.added_on)">{{ formatTime(task.added_on).slice(0,16) }}</span>
              <span class="ratio">分享率 {{ (task.ratio || 0).toFixed(2) }}</span>
            </div>
          </div>
          <div class="progress">
            <div class="state">
              <TorrentStatus :state="task.state" />
              <span>{{ percentage(task) }}</span>
            </div>
            <div class="track" role="progressbar" aria-label="下载进度" :aria-valuenow="task.progress * 100">
              <div class="fill" :class="{ complete: task.progress >= 1, paused: /^(stopped|paused)/.test(task.state) }"
                :style="{ width: percentage(task) }"></div>
            </div>
          </div>
          <div class="speeds" :class="{ completed: task.progress >= 1 }">
            <span title="下载速度" :class="{ downloading: task.dlspeed > 0 }"><ArrowDown :size="14" />{{ formatSpeed(task.dlspeed) }}</span>
            <span title="上传速度" :class="{ uploading: task.upspeed > 0 }"><ArrowUp :size="14" />{{ formatSpeed(task.upspeed) }}</span>
          </div>
          <TorrentActions compact class="row-actions" :api="api" :torrent="task" @changed="loadTasks" @removed="loadTasks" />
        </article>
        <button v-if="!error && (hasMore || matches.length > limit)" class="load-more" @click="loadMore">加载更多</button>
      </div>
    </section>
    <Teleport to="body">
      <AddTorrent v-if="showAdd" :api="api" :categories="categories" :initial-category="category"
        @cancel="showAdd = false" @added="afterAdd" />
    </Teleport>
  </div>
</template>

<style scoped>
.tasks { padding: 6px var(--gutter) 26px; max-width: 1640px; margin: auto; box-sizing: border-box; }
.panel-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--card-shadow);
  overflow: hidden;
}
.titlebar, .query, .toolbar, .tabs, .choice, .tools, .sort-by, button, .meta, .state, .speeds span, .feedback { display: flex; align-items: center; }
.titlebar { gap: 10px; padding: 16px 20px 14px; border-bottom: 1px solid var(--line); }
h1 { display: none; margin: 0 auto 0 0; font-size: 22px; font-weight: 680; }
button { padding: 0; margin: 0; border: 0; background: transparent; color: inherit; border-radius: 9px; font: inherit; line-height: 1; justify-content: center; gap: 6px; flex: none; }
.query, .refresh, .primary { box-sizing: border-box; height: 36px; background: var(--surface-soft); border: 1px solid var(--line); border-radius: 10px; color: var(--muted); transition: border-color .15s, background .15s, color .15s; }
.query { padding: 0 12px; gap: 9px; width: clamp(220px, 28vw, 360px); margin-right: auto; }
.query:focus-within { border-color: var(--accent); background: var(--surface); box-shadow: 0 0 0 3px var(--tint); }
.query-text { flex: 1; min-width: 0; height: 32px; color: var(--ink); }
.refresh { width: 36px; }
.refresh:hover, .clear:hover, .choice:hover, .sort-by button:hover { color: var(--accent); }
.refresh:hover { border-color: var(--line-strong); background: var(--raised); }
.primary { padding: 0 16px; color: #fff; border-color: transparent; background: var(--action); font-weight: 620; }
.primary:hover { background: var(--action-hover); }
.toolbar { gap: 12px; justify-content: space-between; padding: 12px 20px; border-bottom: 1px solid var(--line); background: var(--surface-soft); white-space: nowrap; }
.tabs { gap: 4px; color: var(--muted); font-size: 13px; overflow: auto; scrollbar-width: none; }
.tabs button, .tabs .choice { padding: 0 12px; border-radius: 8px; height: 30px; font-weight: 500; transition: background .15s, color .15s; }
.tabs button:not(.selected):hover, .tabs .choice:not(.selected):hover { background: var(--raised); color: var(--ink); }
.tabs .selected { background: var(--tint); color: var(--accent); font-weight: 620; }
.tools { gap: 14px; font-size: 13px; color: var(--muted); }
.sort-by { gap: 4px; }
.sort-by button { padding: 6px 4px; }
.choice { position: relative; gap: 5px; }
.choice select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; }
.choice:focus-within { outline: 2px solid var(--accent); border-radius: 6px; }
.choice .truncate { max-width: 110px; }
.truncate { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.task {
  display: grid;
  align-items: center;
  grid-template-columns: 42px minmax(0, 1fr) clamp(150px, 17vw, 270px) 115px 62px;
  gap: 16px;
  padding: 15px 20px;
  border-bottom: 1px solid var(--line);
  transition: background .15s;
}
.task:last-child { border-bottom: 0; }
.task:hover { background: var(--surface-soft); }
.name { color: var(--ink); font-weight: 560; font-size: 14.5px; }
.task:hover .name { color: var(--accent); }
.meta { font-size: 12px; color: var(--muted); margin-top: 5px; white-space: nowrap; overflow: hidden; }
.meta span+span { margin-left: 10px; padding-left: 10px; border-left: 1px solid var(--line-strong); line-height: 12px; }
.category { max-width: 100px; }
.state { justify-content: space-between; color: var(--ink); font-size: 12px; }
.track { height: 5px; border-radius: 999px; background: var(--raised); margin: 9px 0 4px; overflow: hidden; }
.fill { height: 100%; background: var(--action); border-radius: inherit; transition: width .35s; }
.fill.complete { background: var(--good); }
.fill.paused { background: var(--muted); }
.speeds { padding-left: 14px; font-size: 12px; line-height: 21px; color: var(--muted); }
.speeds span { gap: 5px; }
.speeds .uploading { color: var(--good); }
.speeds .downloading { color: var(--accent); }
.feedback { color: var(--muted); flex-direction: column; gap: 14px; justify-content: center; min-height: 230px; padding: 20px; }
.retry, .load-more { color: var(--accent); margin: 14px auto; background: var(--tint); padding: 10px 20px; border-radius: 10px; font-weight: 600; }
.retry:hover, .load-more:hover { background: var(--action); color: #fff; }
@media(max-width:1040px) {
  .ratio { display: none; }
  .tabs button, .tabs .choice { padding: 0 10px; }
  .task { gap: 12px; grid-template-columns: 42px minmax(0, 1fr) 145px 100px 62px; }
  .speeds { padding-left: 4px; }
}
@media(max-width:820px) {
  .toolbar { flex-wrap: wrap; padding: 12px 16px; gap: 10px; }
  .tabs { width: 100%; gap: 2px; justify-content: space-between; }
  .tools { width: 100%; justify-content: space-between; }
  .date { display: none; }
  .task { grid-template-columns: minmax(0, 1fr) 146px 96px 62px; padding: 14px 16px; }
  .symbol { display: none; }
}
@media (max-width: 700px) {
  .tasks { padding-top: 10px; padding-bottom: 12px; }
  .panel-card { background: transparent; border: 0; border-radius: 0; box-shadow: none; overflow: visible; }
  .titlebar { flex-wrap: wrap; gap: 10px 6px; padding: 0; border: 0; }
  h1 { display: block; font-size: 27px; font-weight: 700; letter-spacing: -.5px; }
  .titlebar button { width: 44px; height: 44px; border: 0; }
  .titlebar button svg { width: 20px; height: 20px; }
  .refresh { background: none; color: var(--muted); }
  .refresh:active { color: var(--accent); }
  .primary, .primary:hover {
    padding: 0;
    border-radius: 50%;
    border: 4px solid var(--bg);
    background: var(--action);
  }
  .primary:active { background: var(--action-hover); }
  .primary span { display: none; }
  .titlebar .primary svg { width: 22px; height: 22px; stroke-width: 2.2; }
  .query { order: 3; width: 100%; margin: 0; height: 42px; border-radius: 12px; padding: 0 0 0 12px; background: var(--surface); }
  .query > svg { width: 17px; height: 17px; }
  .query-text { height: 40px; font-size: 16px; }
  .query-text :deep(.uni-input-placeholder) { font-size: 15px; }
  .toolbar { padding: 8px 0 0; gap: 0; background: transparent; }
  .tabs {
    margin-inline: calc(-1 * var(--gutter));
    padding: 0 var(--gutter);
    width: 100vw;
    box-sizing: border-box;
    gap: 20px;
    justify-content: flex-start;
    overflow-x: auto;
    overscroll-behavior-inline: contain;
    font-size: 15px;
  }
  .tabs::-webkit-scrollbar { display: none; }
  .tabs button, .tabs .choice {
    position: relative;
    flex: none;
    box-sizing: border-box;
    padding: 0;
    height: 44px;
    border-radius: 0;
  }
  .tabs button:not(.selected):hover, .tabs .choice:not(.selected):hover { background: transparent; color: inherit; }
  .tabs .selected, .tabs .selected:hover { background: transparent; color: var(--accent); }
  .tabs .selected::before {
    content: '';
    position: absolute;
    bottom: 2px;
    height: 3px;
    width: 20px;
    left: calc(50% - 10px);
    background: var(--accent);
    border-radius: 2px;
  }
  .choice select { font-size: 16px; }
  .choice .truncate { max-width: min(32vw, 150px); }
  .tools { gap: 10px; font-size: 13px; }
  .tools .choice { height: 44px; }
  .sort-by { gap: 0; }
  .sort-by button { padding: 0; width: 44px; height: 44px; }
  .sort-by button:active { color: var(--accent); }
  .task {
    grid-template-columns: 36px auto minmax(0, 1fr) 44px;
    grid-template-areas: 'icon title title actions' 'track track track track' 'status status speeds speeds';
    column-gap: 10px;
    row-gap: 8px;
    padding: 16px 0 14px;
  }
  .task:hover { background: none; }
  .task:hover .name { color: var(--ink); }
  .task:active { background: var(--raised); }
  .symbol { display: grid; grid-area: icon; width: 36px; height: 36px; align-self: start; margin-top: 3px; }
  .identity { grid-area: title; min-width: 0; }
  .name {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    white-space: normal;
    overflow-wrap: anywhere;
    font-size: 15px;
    line-height: 21px;
    font-weight: 550;
  }
  .meta { margin-top: 4px; gap: 0; line-height: 17px; }
  .meta span:first-child { flex: none; }
  .meta span + span { padding-left: 7px; margin-left: 7px; line-height: 14px; }
  .meta .category { max-width: 33%; }
  .row-actions { grid-area: actions; }
  .progress { display: contents; }
  .track { grid-area: track; height: 5px; margin: 4px 0 0; }
  .state { grid-area: status; justify-content: flex-start; gap: 8px; white-space: nowrap; }
  .speeds {
    grid-area: speeds;
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    padding: 0;
    white-space: nowrap;
    font-size: 12px;
  }
  .speeds span { gap: 3px; }
  .speeds span:not(.downloading, .uploading) { display: none; }
  .feedback { min-height: min(40dvh, 240px); text-align: center; }
  .retry, .load-more { min-height: 44px; }
}
@media (max-width: 375px) {
  .tabs { gap: 17px; }
  .task { column-gap: 8px; }
  .speeds:not(.completed) span:last-child, .speeds.completed span:first-child { display: none; }
  .meta .eta { display: none; }
  .meta .category { max-width: 52%; }
}
</style>

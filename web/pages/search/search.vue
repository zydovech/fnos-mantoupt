<script setup>
import { computed, onMounted, onUnmounted, shallowRef } from 'vue'
import { onReachBottom, onShow } from '@dcloudio/uni-app'
import {
  Search, X, History, Trash2, ChevronDown, ArrowDown, ArrowUp,
  ArrowDownWideNarrow, ArrowUpWideNarrow
} from 'lucide-vue-next'
import Spotlight from '../../components/Spotlight.vue'
import ReleaseLine from '../../components/ReleaseLine.vue'
import { describeRelease } from '../../utils/release.js'
import { createPosterLoader } from '../../utils/poster.js'
import PTAPI from '../../utils/pt-api.js'

const api = new PTAPI()
const loadPoster = createPosterLoader(api)
const categories = [
  ['normal', '全部'], ['movie', '电影'], ['tvshow', '电视剧'], ['anime', '动漫'],
  ['tvshow_han', '韩剧'], ['music', '音乐'], ['adult', '成人']
]
const sortFields = [
  ['CREATED_DATE', '发布时间'], ['NAME', '名称'], ['SIZE', '大小'],
  ['SEEDERS', '做种数'], ['LEECHERS', '下载数']
]
const columns = [
  ['NAME', '种子名称', 'name'], ['', '发布组', 'team'], ['SIZE', '大小', 'size'],
  ['SEEDERS', '做种', 'seeds'], ['LEECHERS', '下载中', 'peers'], ['', '完成', 'completed'],
  ['CREATED_DATE', '发布时间', 'date'], ['', '操作', 'actions']
]
const category = shallowRef('normal')
const sort = shallowRef('CREATED_DATE')
const descending = shallowRef(true)
const keyword = shallowRef('')
const submitted = shallowRef(null)
const recent = shallowRef(uni.getStorageSync('searchHistory') || [])
const records = shallowRef([])
const total = shallowRef(0)
const loading = shallowRef(false)
const error = shallowRef('')
const history = shallowRef(null)
const hasMore = shallowRef(false)
const releases = computed(() => records.value.map(item => ({
  ...item,
  offer:discount(item.status),
  downloaded:api.checkTorrentDownloaded(item.id, item.size, history.value).downloaded
})))
const queryBox = shallowRef(null)
const categoryBar = shallowRef(null)
const focused = shallowRef(false)

function focusSearch(event) {
  if (event.defaultPrevented || event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.target.matches('input,textarea,select')) return
  if (queryBox.value?.getClientRects().length && !document.querySelector('uni-modal,dialog[open]')?.getClientRects().length) {
    event.preventDefault()
    queryBox.value.querySelector('input')?.focus()
  }
}

onMounted(() => document.addEventListener('keydown', focusSearch))
onUnmounted(() => document.removeEventListener('keydown', focusSearch))

function choose(title, type) {
  if (categoryBar.value) categoryBar.value.scrollLeft = 0
  category.value = type
  search(title)
}

let version = 0
let page = 0

onShow(() => {
  const title = uni.getStorageSync('searchKeyword')
  if (!title || !uni.getStorageSync('autoSearch')) {
    if (submitted.value === null) search('')
    return
  }
  const types = { movie: 'movie', tv: 'tvshow', korean: 'tvshow_han', anime: 'anime' }
  category.value = types[uni.getStorageSync('searchContentType')] || 'movie'
  for (const key of ['searchKeyword', 'autoSearch', 'searchContentType']) uni.removeStorageSync(key)
  search(title)
})

onReachBottom(() => {
  if (hasMore.value && !loading.value && !error.value) fetchPage()
})

async function fetchHistory(items, request) {
  if (!items.length) return
  const response = await api.queryHistory(items.map(item => item.id))
  if (request !== version || !response.success) return
  history.value = { historyMap: { ...history.value?.historyMap, ...response.data?.historyMap } }
}

async function fetchPage() {
  if (loading.value) return
  const request = version
  loading.value = true
  error.value = ''
  try {
    const result = await api.searchTorrents(submitted.value, category.value, page + 1, sort.value, descending.value ? 'DESC' : 'ASC')
    if (request !== version) return
    page = result.pageNumber
    records.value = records.value.concat(result.items.map(item => ({ ...item, release:describeRelease(item) })))
    hasMore.value = result.items.length > 0 && page < result.totalPage
    total.value = result.total
    fetchHistory(result.items, request)
  } catch (cause) {
    if (request === version) error.value = cause.message || '资源搜索失败，请稍后重试'
  } finally {
    if (request === version) loading.value = false
  }
}

function reset() {
  version++
  page = 0
  keyword.value = ''
  submitted.value = null
  history.value = null
  error.value = ''
  loading.value = false
  hasMore.value = false
  total.value = 0
  records.value = []
}

function search(text = keyword.value) {
  focused.value = false
  queryBox.value?.querySelector('input')?.blur()
  window.scrollTo(0, 0)
  reset()
  keyword.value = text.trim()
  submitted.value = keyword.value
  if (keyword.value) {
    recent.value = [keyword.value, ...recent.value.filter(item => item !== keyword.value)].slice(0, 10)
    uni.setStorageSync('searchHistory', recent.value)
  }
  fetchPage()
}

function browse(type) {
  category.value = type
  search()
}

function orderBy(field) {
  descending.value = field === sort.value ? !descending.value : field !== 'NAME'
  sort.value = field
  search(submitted.value)
}

async function clearHistory() {
  const { confirm } = await uni.showModal({ title: '清空搜索历史', content: '确定清空本机的搜索记录吗？', confirmText: '清空' })
  if (!confirm) return
  uni.removeStorageSync('searchHistory')
  recent.value = []
}

function copyTitle(item) {
  uni.setClipboardData({ data: item.title })
}

function openDetail(item) {
  uni.navigateTo({ url: '/pages/torrent-detail/torrent-detail?id=' + encodeURIComponent(item.id) })
}

function discount({ discount, discountEndTime }) {
  if (discount == null || discount === '' || discount === 'NORMAL') return ''
  const code = String(discount).toUpperCase()
  const rates = { FREE: '免费', '0': '免费', '30': '30%', '50': '50%', '70': '70%', '_2X': '双倍上传', '2X': '双倍上传', '_2X_FREE': '双倍免费' }
  const label = rates[code] || code.replace(/^PERCENT_(\d+)$/, '$1%')
  const minutes = Math.ceil((Date.parse(discountEndTime) - Date.now()) / 60000)
  if (!(minutes > 0)) return label
  const left = minutes >= 1440 ? Math.floor(minutes / 1440) + '天' : minutes >= 60 ? Math.floor(minutes / 60) + '小时' : minutes + '分钟'
  return label + ' ' + left
}
</script>

<template>
  <main class="pt-search" :class="{ landing: !submitted && category === 'normal' }">
    <div ref="queryBox" class="query" @focusin="focused = true" @focusout="!$event.currentTarget.contains($event.relatedTarget) && (focused = false)">
      <Search :size="21" :stroke-width="2" />
      <input v-model="keyword" class="query-text" aria-label="搜索资源" autocomplete="off" placeholder="片名、关键词或 IMDb"
        confirm-type="search" @confirm="search()" @keydown.esc="focused = false" />
      <button v-if="keyword || submitted" class="clear" aria-label="清空搜索" @click="choose('', 'normal')"><X :size="17" /></button>
      <kbd v-else-if="!focused">/</kbd>
      <button class="submit" @click="search()">搜索</button>
      <div v-if="focused && recent.length && !keyword.trim()" class="recent" @mousedown.prevent>
        <div class="recent-title"><History :size="15" />最近搜索
          <a href="#" @click.prevent="clearHistory"><Trash2 :size="14" />清空</a>
        </div>
        <div class="keywords"><a v-for="word in recent" :key="word" href="#" @click.prevent="search(word)">{{ word }}</a></div>
      </div>
    </div>

    <Spotlight v-show="!submitted && category === 'normal'" @pick="choose" />

    <section class="resources">
      <div class="controls">
        <h2>{{ submitted ? '搜索结果' : (sort === 'CREATED_DATE' && descending ? '最新资源' : '浏览资源') }}</h2>
        <small v-if="submitted && !error && (records.length || !loading)">{{ total.toLocaleString() }} 条</small>
        <div ref="categoryBar" class="filters">
          <a v-for="[id,label] in categories" :key="id" href="#" :aria-current="category === id ? 'true' : undefined" @click.prevent="browse(id)">{{ label }}</a>
        </div>
        <div class="sort">
          <a href="#" :title="descending ? '降序，切换为升序' : '升序，切换为降序'" @click.prevent="orderBy(sort)">
            <ArrowDownWideNarrow v-if="descending" :size="16" /><ArrowUpWideNarrow v-else :size="16" />
          </a>
          <select :value="sort" aria-label="排序方式" @change="orderBy($event.target.value)">
            <option v-for="[value, label] in sortFields" :key="value" :value="value">{{ label }}</option>
          </select>
          <ChevronDown :size="13" />
        </div>
      </div>
      <div v-if="releases.length" class="seed-list">
        <div class="column-head">
          <div v-for="[field,label,key] in columns" :key="key" :class="key">
            <button v-if="field" role="button" :title="'按' + label + '排序'" tabindex="0" @click="orderBy(field)"
              @keydown.enter.prevent="orderBy(field)" @keydown.space.prevent="orderBy(field)">
              {{ label }}
              <component v-if="field === sort" :is="descending ? ArrowDown : ArrowUp" :size="13" />
            </button>
            <span v-else>{{ label }}</span>
          </div>
        </div>
        <ReleaseLine v-for="item in releases" :key="item.id" :item="item" :api="api" :load-poster="loadPoster"
          @open="openDetail" @copy="copyTitle" />
      </div>
      <div v-if="loading" class="feedback">正在搜索…</div>
      <div v-else-if="error" class="feedback">
        {{ error }}<button @click="fetchPage">重试</button>
      </div>
      <div v-else-if="!records.length" class="feedback">未找到匹配的资源，请切换分类或修改关键词</div>
      <button v-else-if="hasMore" class="next" @click="fetchPage">加载更多</button>
    </section>
  </main>
</template>

<style scoped>
.pt-search {
  position:relative;
  isolation:isolate;
  overflow:clip;
  background:radial-gradient(ellipse 68% 240px at 50% 0,#dce8f7a6,transparent);
  padding:24px var(--gutter) 36px;
  box-sizing:border-box;
  max-width:1760px;
  margin:auto;
}
a { color:inherit; text-decoration:none; }
button,.query,.recent-title,.recent-title a,.keywords,.controls,.filters,.sort,.sort a,.feedback { display:flex; align-items:center; }
button { padding:0; justify-content:center; gap:6px; margin:0; border:0; background:transparent; color:var(--muted); border-radius:8px; font:inherit; line-height:1; flex:none; }
button:hover { color:var(--ink); }
.query {
  position:relative;
  z-index:2;
  gap:14px;
  margin:auto;
  max-width:760px;
  border-radius:15px;
  padding:6px 6px 6px 18px;
  background:var(--surface);
  border:1px solid #cedae6;
  box-shadow:0 5px 18px #364b6b0d,0 1px 3px #364b6b09;
  box-sizing:border-box;
  color:var(--muted);
  transition:border-color .15s,box-shadow .15s;
}
.query:focus-within { border-color:#cf774b; box-shadow:0 0 0 3px #c3481117,0 5px 18px #364b6b12; }
.query-text { flex:1; min-width:0; font-size:16px; height:36px; color:var(--ink); caret-color:var(--accent); }
.query kbd { display:grid; place-items:center; font:13px system-ui; width:20px; height:20px; border:1px solid var(--line); border-radius:5px; color:var(--muted); }
.clear { width:30px; height:30px; }
.submit { height:39px; padding:0 30px; border-radius:10px; color:#fff; background:var(--action); font-weight:650; font-size:15px; }
.submit:hover { color:#fff; background:var(--accent); }
.recent { position:absolute; top:calc(100% + 8px); left:0; right:0; padding:16px 20px 20px; border-radius:14px; background:#fffffffa; backdrop-filter:blur(18px); box-shadow:var(--shadow); border:1px solid var(--line); font-size:13px; }
.recent-title,.recent-title a { gap:6px; }
.recent-title a { margin-left:auto; font-size:12px; }
.recent a:hover { color:var(--accent); }
.keywords { flex-wrap:wrap; gap:8px; margin-top:12px; }
.keywords a { padding:5px 12px; color:var(--ink); background:var(--bg); border-radius:7px; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.resources { margin-top:24px; }
.controls { padding-bottom:13px; border-bottom:1px solid var(--line); gap:10px; white-space:nowrap; }
h2 { font-size:19px; font-weight:650; margin:0; letter-spacing:.02em; }
small { max-width:115px; color:var(--muted); font-size:12px; overflow:hidden; text-overflow:ellipsis; }
.filters { overflow-x:auto; scrollbar-width:none; gap:5px; margin-left:8px; }
.filters a { padding:5px 12px; font-size:13px; color:var(--muted); border-radius:8px; }
.filters a:hover { background:var(--surface); color:var(--ink); }
.filters a[aria-current] { background:var(--tint); color:var(--accent); font-weight:600; }
.sort { color:var(--muted); margin-left:auto; font-size:13px; }
.sort a { padding:6px; }
.sort select { border:0; background:transparent; color:inherit; font-size:13px; appearance:none; padding-right:18px; }
.sort svg:last-child { pointer-events:none; margin-left:-14px; }
.sort a:hover,.sort select:hover { color:var(--ink); }
.seed-list {
  background:#f8fafde8;
  --release-gap:clamp(10px,1.26vw,24px);
  --release-columns:minmax(0,1fr) minmax(110px,10%) 92px 62px 62px 62px 100px 118px;
}
.column-head {
  position:sticky;
  top:var(--nav-height);
  z-index:1;
  background:var(--bg);
  display:grid;
  grid-template-columns:var(--release-columns);
  column-gap:var(--release-gap);
  padding:0 10px;
  align-items:center;
  height:39px;
  color:var(--muted);
  font-size:12px;
  text-align:center;
  border-bottom:1px solid var(--line);
}
.column-head button { width:100%; height:38px; font-size:12px; gap:3px; }
.column-head button svg { color:var(--accent); }
.column-head .name button { justify-content:flex-start; }
.column-head .team { text-align:left; }
.column-head .size button { justify-content:flex-end; }
.column-head .actions { text-align:right; padding-right:26px; }
@media(max-width:1330px) {
  .seed-list { --release-columns:minmax(0,1fr) 85px 58px 58px 58px 92px 118px; }
  .column-head .team { display:none; }
}
@media(max-width:1160px) {
  .seed-list { --release-gap:10px; --release-columns:minmax(0,1fr) 85px 54px 54px 90px 118px; }
  .column-head .completed { display:none; }
}
@media(max-width:1010px) {
  .seed-list { --release-columns:minmax(0,1fr) 85px 54px 54px 118px; }
  .column-head .date { display:none; }
}
@media(max-width:800px) { .column-head { display:none; } .seed-list { background:transparent; } }
.feedback { gap:14px; justify-content:center; flex-direction:column; min-height:130px; color:var(--muted); }
.feedback button,.next { color:var(--accent); background:var(--surface); padding:10px 18px; }
.next { margin:18px auto; }
@media(max-width:840px){
  .filters{gap:2px}.filters a{padding:5px 9px}
}
@media(max-width:700px){
  .pt-search{
    --search-space: calc(var(--safe-top) + 54px);
    padding-top:calc(var(--safe-top) + 8px);
    padding-bottom:20px;
  }
  .query {
    margin:0 calc(var(--menu-space) - var(--gutter)) 0 0;
    gap:7px;
    height:46px;
    padding:0 6px 0 13px;
    background:var(--surface);
    border-radius:14px;
    box-shadow:none;
    border:1px solid var(--line);
  }
  .landing .query {
    background:rgba(252,254,255,.90);
    border-color:#ffffffbb;
    -webkit-backdrop-filter:blur(22px) saturate(145%);
    backdrop-filter:blur(22px) saturate(145%);
  }
  .query > svg{width:19px;color:var(--muted)}
  .query kbd{display:none}
  .submit{
    height:44px;
    padding:0 7px;
    border-radius:10px;
    color:var(--accent);
    background:transparent;
    font-weight:600;
    font-size:15px;
  }
  .submit:hover{background:transparent;color:var(--accent)}
  .submit:active{opacity:.6}
  .query-text{font-size:16px;height:40px}
  .query-text :deep(.uni-input-placeholder){color:var(--muted);font-size:14px;text-overflow:ellipsis;overflow:hidden;white-space:nowrap}
  .query:focus-within{background:var(--surface);border-color:#cf774b}
  .clear{width:38px;height:44px;margin-inline:-7px}
  .recent{right:calc(var(--gutter) - var(--menu-space));max-height:calc(var(--viewport-height) - var(--search-space) - 24px);overflow:auto;padding:12px 16px 18px;box-sizing:border-box}
  .recent-title a,.keywords a {min-height:36px;box-sizing:border-box}
  .keywords{margin-top:6px}
  .resources{margin-top:18px}
  h2{font-size:20px;letter-spacing:0}
  .controls{flex-wrap:wrap;gap:0 9px;padding:0}
  .filters{
    order:3;
    width:calc(100% + var(--gutter) * 2);
    margin-inline:calc(-1 * var(--gutter));
    padding-inline:var(--gutter);
    justify-content:space-between;
    gap:21px;
    overscroll-behavior-x:contain;
  }
  .filters a{position:relative;display:grid;place-items:center;min-height:45px;padding:0;font-size:15px;flex:none}
  .filters a[aria-current],.filters a:hover{background:transparent}
  .filters a[aria-current]::after{content:"";position:absolute;bottom:0;height:3px;width:20px;background:currentColor;border-radius:2px}
  .sort a{padding:0 8px;height:44px}
  .sort select{height:44px}
  .feedback{font-size:14px;text-align:center;min-height:34vh}
  .feedback button,.next{min-height:44px}
}
@media(max-width:375px){
  .filters{gap:18px}
  .controls small{font-size:11px}
  .controls{column-gap:6px}
  .query-text :deep(.uni-input-placeholder){font-size:13px}
  .filters a{font-size:14px}
}
</style>

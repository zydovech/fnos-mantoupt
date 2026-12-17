<script setup>
import { onMounted, onUnmounted, shallowRef } from 'vue'
import { onReachBottom, onShow } from '@dcloudio/uni-app'
import {
  Search, X, History, Trash2, Download, Copy, ArrowUp, ArrowDown, ChevronDown,
  ArrowDownWideNarrow, ArrowUpWideNarrow
} from 'lucide-vue-next'
import Spotlight from '../../components/Spotlight.vue'
import MediaGlyph from '../../components/MediaGlyph.vue'
import PTAPI from '../../utils/pt-api.js'
import TorrentDownload from '../../components/torrent-download.vue'

const api = new PTAPI()
const categories = [
  ['normal', '全部'], ['movie', '电影'], ['tvshow', '电视剧'], ['anime', '动漫'],
  ['tvshow_han', '韩剧'], ['music', '音乐'], ['adult', '成人']
]
const sortFields = [
  ['CREATED_DATE', '创建时间'], ['NAME', '名称'], ['SIZE', '大小'],
  ['SEEDERS', '做种数'], ['LEECHERS', '下载数']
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
const queryBox = shallowRef(null)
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
    records.value = records.value.concat(result.items)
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
  <main class="pt-search">
    <div ref="queryBox" class="query" @focusin="focused = true" @focusout="!$event.currentTarget.contains($event.relatedTarget) && (focused = false)">
      <Search :size="21" :stroke-width="2" />
      <input v-model="keyword" class="query-text" aria-label="搜索资源" autocomplete="off" placeholder="搜索电影、剧集、音乐或 IMDb 编号"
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
        <div class="filters">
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
      <div v-for="item in records" :key="item.id" class="resource" @click="openDetail(item)" @longpress="copyTitle(item)">
        <MediaGlyph class="artwork" :name="item.title" :category="item.category" />
        <div class="information">
          <a class="release" href="#" :title="item.title" @click.prevent>{{ item.title }}</a>
          <div class="metadata">
            <span v-if="discount(item.status)" class="offer">{{ discount(item.status) }}</span>
            <span v-if="api.checkTorrentDownloaded(item.id, item.size, history).downloaded" class="downloaded">已下载</span>
            <span v-if="item.standard && item.standard !== '未知'" class="quality">{{ item.standard }}</span>
            <span class="genre">{{ item.category }}</span>
            <span class="compact-size">{{ item.formattedSize }}</span>
            <span v-if="item.doubanRating > 0" class="score">豆瓣 {{ item.doubanRating }}</span>
            <span v-if="item.imdbRating > 0" class="score">IMDb {{ item.imdbRating }}</span>
            <span v-if="item.shortDescription" class="desc" :title="item.smallDescr">{{ item.shortDescription }}</span>
          </div>
        </div>
        <span class="size">{{ item.formattedSize }}</span>
        <div class="peers">
          <span title="做种"><ArrowUp :size="14" />{{ item.status.seeders }}</span>
          <span title="下载"><ArrowDown :size="14" />{{ item.status.leechers }}</span>
        </div>
        <button class="copy" title="复制名称" aria-label="复制名称" @click.stop="copyTitle(item)"><Copy :size="15" /></button>
        <TorrentDownload class="add" :api="api" :torrent="item"><Download :size="15" /><span>下载</span></TorrentDownload>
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
  background:radial-gradient(ellipse 70% 280px at 58% 0,#ff9b600c,transparent);
  padding:24px var(--gutter) 36px;
  box-sizing:border-box;
  max-width:1760px;
  margin:auto;
}
a { color:inherit; text-decoration:none; }
button,.query,.recent-title,.recent-title a,.keywords,.controls,.filters,.sort,.sort a,.resource,.metadata,.peers,.peers span,.feedback { display:flex; align-items:center; }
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
  background:#292c34f2;
  border:1px solid #ffffff20;
  box-shadow:0 6px 24px #0304061f, inset 0 1px 0 #ffffff04;
  box-sizing:border-box;
  color:#afb5c2;
  transition:border-color .15s,box-shadow .15s;
}
.query:focus-within { border-color:#ff9159b5; box-shadow:0 0 0 3px #ff915911,0 6px 24px #0002; }
.query-text { flex:1; min-width:0; font-size:16px; height:36px; color:var(--ink); caret-color:var(--accent); }
.query kbd { display:grid; place-items:center; font:13px system-ui; width:20px; height:20px; border:1px solid #ffffff26; border-radius:5px; color:#b1b5c1; }
.clear,.copy { width:30px; height:30px; }
.submit { height:39px; padding:0 30px; border-radius:10px; color:#24140b; background:var(--accent); font-weight:650; font-size:15px; }
.submit:hover,.resource .add:hover { color:#24140b; background:#ffab76; }
.recent { position:absolute; top:calc(100% + 8px); left:0; right:0; padding:16px 20px 20px; border-radius:14px; background:#22252cf7; backdrop-filter:blur(18px); box-shadow:0 10px 36px #0007; border:1px solid #ffffff12; font-size:13px; }
.recent-title,.recent-title a { gap:6px; }
.recent-title a { margin-left:auto; font-size:12px; }
.recent a:hover { color:var(--accent); }
.keywords { flex-wrap:wrap; gap:8px; margin-top:12px; }
.keywords a { padding:5px 12px; color:#dddfe5; background:#ffffff0e; border-radius:7px; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.resources { margin-top:24px; }
.controls { padding-bottom:13px; border-bottom:1px solid var(--line); gap:10px; white-space:nowrap; }
h2 { font-size:19px; font-weight:650; margin:0; letter-spacing:.02em; }
small { max-width:115px; color:var(--muted); font-size:12px; overflow:hidden; text-overflow:ellipsis; }
.filters { overflow-x:auto; scrollbar-width:none; gap:5px; margin-left:8px; }
.filters a { padding:5px 12px; font-size:13px; color:#afb4c0; border-radius:8px; }
.filters a:hover { background:var(--surface); color:var(--ink); }
.filters a[aria-current] { background:#ff91591c; color:var(--accent); font-weight:600; }
.sort { color:#b0b6c1; margin-left:auto; font-size:13px; }
.sort a { padding:6px; }
.sort select { border:0; background:transparent; color:inherit; font-size:13px; appearance:none; padding-right:18px; }
.sort svg:last-child { pointer-events:none; margin-left:-14px; }
.sort a:hover,.sort select:hover { color:var(--ink); }
.resource { gap:14px; padding:16px 0; border-bottom:1px solid #ffffff10; cursor:pointer; }
.resource:hover { background:linear-gradient(90deg,transparent,#ffffff05,transparent); }
.information { flex:1; min-width:0; }
.release,.desc { display:block; text-overflow:ellipsis; overflow:hidden; white-space:nowrap; }
.release { font-size:15px; color:#edf0f6; font-weight:500; }
.resource:hover .release { color:var(--accent); }
.metadata { margin-top:6px; gap:10px; font-size:12px; color:var(--muted); white-space:nowrap; overflow:hidden; }
.offer,.quality,.downloaded { font-size:11px; font-weight:500; background:var(--raised); color:#c4cad6; line-height:18px; padding:0 5px; border-radius:4px; }
.offer { color:var(--good); background:#50d6ad19; }
.downloaded { color:#87bbff; background:#87bbff19; }
.score { color:#d5bc88; }
.compact-size { display:none; }
.size { color:#d2d6df; text-align:right; font-size:13px; width:81px; }
.peers { gap:10px; width:105px; margin-left:8px; }
.peers span { gap:3px; font-size:12px; color:var(--muted); min-width:46px; }
.peers span:first-child { color:var(--good); }
.copy:hover { background:var(--raised); }
.resource .add { background:#ff915915; color:var(--accent); padding:0 13px; height:32px; font-size:13px; font-weight:580; }
.feedback { gap:14px; justify-content:center; flex-direction:column; min-height:130px; color:var(--muted); }
.feedback button,.next { color:var(--accent); background:var(--surface); padding:10px 18px; }
.next { margin:18px auto; }
@media(max-width:840px){
  .filters{gap:2px}.filters a{padding:5px 9px}
  .resource{gap:10px}
  .copy,.size{display:none}.compact-size{display:block}
}
@media(max-width:710px){
  .pt-search{padding-top:16px}
  .query{gap:9px;padding:5px 5px 5px 13px;border-radius:13px}
  .query kbd{display:none}
  .submit{height:35px;padding:0 17px;font-size:14px;border-radius:9px}
  .query-text{font-size:14px}
  .resources{margin-top:20px}
  h2{font-size:17px}
  .controls{flex-wrap:wrap;gap:10px;padding-bottom:11px}
  .filters{order:3;width:100%;margin-left:0;justify-content:space-between}
  .filters a{padding:4px 8px}
  .peers{width:auto;flex-direction:column;gap:2px;margin:0}
  .peers span{min-width:32px;font-size:11px}
  .resource .add{padding:0;width:33px}
  .add span,.score,.genre{display:none}
  .metadata{gap:7px}
  .release{font-size:14px}
}
@media(max-width:520px){
  .artwork{display:none}
  .resource{padding:13px 0}
  .filters a{padding:4px 6px}
}
</style>

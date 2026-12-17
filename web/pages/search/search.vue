<script setup>
import { computed, shallowRef } from 'vue'
import { onReachBottom, onShow } from '@dcloudio/uni-app'
import {
  Search, X, History, Trash2, Download, Copy, ArrowUp, ArrowDown,
  ArrowDownWideNarrow, ArrowUpWideNarrow
} from 'lucide-vue-next'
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
const selectedLabel = computed(() => categories.find(([id]) => id === category.value)?.[1])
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
  <view class="pt-search">
    <view class="pt-bar">
      <view class="pt-heading">搜索资源</view>
      <view class="pt-query">
        <view class="pt-input">
          <Search :size="16" />
          <input v-model="keyword" placeholder="搜索名称、关键词或 IMDb 编号" confirm-type="search" @confirm="search()" />
          <button v-if="keyword || submitted" class="pt-icon" aria-label="清空搜索" @click="search('')"><X :size="15" /></button>
        </view>
        <button class="pt-primary" @click="search()">搜索</button>
      </view>
    </view>

      <view v-if="!submitted && recent.length" class="pt-history">
        <view class="pt-subtitle">
          <History :size="16" />最近搜索
          <button class="pt-clear" @click="clearHistory"><Trash2 :size="14" />清空</button>
        </view>
        <view class="pt-keywords">
          <button v-for="word in recent" :key="word" @click="search(word)">{{ word }}</button>
        </view>
      </view>
      <view class="pt-tabs">
        <button v-for="[id,label] in categories" :key="id" :class="{ active: category === id }" @click="browse(id)">{{ label }}</button>
      </view>
      <view class="pt-tools">
        <view class="pt-count">{{ submitted ? '“' + submitted + '”' : (sort === 'CREATED_DATE' && descending ? '最新发布' : selectedLabel) }}<span v-if="!loading || records.length">　共 {{ total }} 条</span></view>
        <select :value="sort" aria-label="排序方式" @change="orderBy($event.target.value)">
          <option v-for="[value, label] in sortFields" :key="value" :value="value">{{ label }}</option>
        </select>
        <button class="pt-icon" :title="descending ? '降序，切换为升序' : '升序，切换为降序'" @click="orderBy(sort)">
          <ArrowDownWideNarrow v-if="descending" :size="17" /><ArrowUpWideNarrow v-else :size="17" />
        </button>
      </view>
      <view class="pt-grid pt-columns">
        <button v-for="[field, label] in sortFields.slice(1)" :key="field" @click="orderBy(field)">
          {{ label }}<component v-if="sort === field" :is="descending ? ArrowDown : ArrowUp" :size="13" />
        </button>
        <span>操作</span>
      </view>
      <view v-for="item in records" :key="item.id" class="pt-grid pt-row">
        <view class="pt-info" role="link" tabindex="0" @click="openDetail(item)" @keydown.enter="openDetail(item)" @longpress="copyTitle(item)">
          <view class="pt-title" :title="item.title">{{ item.title }}</view>
          <view v-if="item.shortDescription" class="pt-intro">{{ item.shortDescription }}</view>
          <view class="pt-meta">
            <span>{{ item.category }}</span>
            <span v-if="item.standard && item.standard !== '未知'">{{ item.standard }}</span>
            <span v-if="item.doubanRating > 0">豆瓣 {{ item.doubanRating }}</span>
            <span v-if="item.imdbRating > 0">IMDb {{ item.imdbRating }}</span>
            <span v-if="discount(item.status)" class="pt-offer">{{ discount(item.status) }}</span>
            <span v-if="api.checkTorrentDownloaded(item.id, item.size, history).downloaded" class="pt-done">已下载</span>
          </view>
        </view>
        <span class="pt-size">{{ item.formattedSize }}</span>
        <span class="pt-seeds"><ArrowUp :size="13" />{{ item.status.seeders }}</span>
        <span class="pt-peers"><ArrowDown :size="13" />{{ item.status.leechers }}</span>
        <view class="pt-actions">
          <button class="pt-icon" title="复制名称" @click="copyTitle(item)"><Copy :size="15" /></button>
          <TorrentDownload class="pt-icon pt-add" :api="api" :torrent="item"><Download :size="15" /><span>下载</span></TorrentDownload>
        </view>
      </view>
      <view v-if="loading" class="pt-message">正在搜索…</view>
      <view v-else-if="error" class="pt-message">
        {{ error }}<button class="pt-browse" @click="fetchPage">重试</button>
      </view>
      <view v-else-if="!records.length" class="pt-message">未找到匹配的资源，请切换分类或修改关键词</view>
      <button v-else-if="hasMore" class="pt-next" @click="fetchPage">加载更多</button>
  </view>
</template>

<style scoped>
.pt-search { --pad: 22px; background: #fff; color: #20242e; font-size: 13px; font-variant-numeric: tabular-nums; }
.pt-search button { display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 0; margin: 0; font: inherit; line-height: 1.4; border-radius: 6px; background: none; color: inherit; cursor: pointer; }
.pt-search button::after { border: none; }
.pt-search button:hover { color: #2764e7; background: #f2f6ff; }
.pt-bar,.pt-query,.pt-input,.pt-tools,.pt-subtitle,.pt-keywords,.pt-tabs,.pt-meta,.pt-actions,.pt-message { display: flex; align-items: center; }
.pt-bar { min-height: 68px; gap: 14px; padding: 0 var(--pad); justify-content: space-between; }
.pt-heading { font-size: 20px; font-weight: 600; white-space: nowrap; }
.pt-query { width: min(75%,540px); gap: 8px; }
.pt-input { border: 1px solid #d9dde5; border-radius: 6px; height: 32px; box-sizing: border-box; padding: 0 4px 0 10px; gap: 8px; color: #7a8291; flex: 1; min-width: 0; }
.pt-input:focus-within { border-color: #2764e7; }
.pt-input input { min-width: 0; flex: 1; color: #20242e; font-size: 13px; }
.pt-search .pt-primary { height: 32px; background: #2764e7; color: #fff; padding: 0 18px; }
.pt-search .pt-primary:hover { background: #1954d3; color: #fff; }
.pt-history { padding: 0 var(--pad) 6px; display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
.pt-subtitle { gap: 7px; font-weight: 500; font-size: 12px; color:#7a8291; }
.pt-search .pt-clear { margin-left: auto; color: #7a8291; font-size: 13px; }
.pt-keywords { gap: 8px; flex-wrap: wrap; }
.pt-keywords button { background: #f4f6f9; padding: 4px 10px; max-width: 100%; overflow-wrap: anywhere; }
.pt-columns { background: #f6f8fa; color: #667080; font-size: 12px; padding: 9px var(--pad); border-bottom: 1px solid #e8ebf0; }
.pt-search .pt-browse { color: #52627b; padding: 6px 9px; }
.pt-search .pt-icon { color: #7a8291; height: 28px; min-width: 28px; }
.pt-search .pt-add,.pt-search .pt-browse:hover { color: #2764e7; }
.pt-tabs { padding: 0 var(--pad); gap: 26px; border-bottom: 1px solid #e8ebf0; overflow-x: auto; }
.pt-tabs button { height: 44px; font-size: 14px; white-space: nowrap; border-bottom: 2px solid transparent; border-radius: 0; flex-shrink: 0; }
.pt-tabs button.active { color: #2764e7; border-color: #2764e7; font-weight: 500; }
.pt-tools { padding: 9px var(--pad); gap: 6px; }
.pt-count { overflow:hidden;white-space:nowrap;text-overflow:ellipsis; margin-right: auto; font-weight: 500; }
.pt-count span { color: #7a8291; font-weight: 400; }
.pt-tools select { font: inherit; border: 1px solid #d9dde5; background: white; border-radius: 6px; color: #444e61; padding: 0 8px; height: 30px; }
.pt-grid { display: grid; grid-template-columns: minmax(0,1fr) 90px 62px 62px 104px; align-items: center; text-align: right; gap: 10px; }
.pt-columns button { justify-content: flex-end; }
.pt-columns button:first-child { justify-content: flex-start; }
.pt-columns span { text-align: center; }
.pt-row { padding: 13px var(--pad); border-bottom: 1px solid #edf0f4; }
.pt-row:hover { background: #f8faff; }
.pt-info { cursor: pointer; text-align: left; min-width: 0; }
.pt-title,.pt-intro { text-overflow: ellipsis; white-space: nowrap; overflow: hidden; }
.pt-title { font-size: 14px; font-weight: 500; line-height: 21px; }
.pt-title:hover { color: #2764e7; }
.pt-intro { color: #7a8291; font-size: 12px; margin-top: 2px; }
.pt-meta { font-size: 12px; gap: 5px 12px; flex-wrap: wrap; margin-top: 5px; color: #718096; }
.pt-offer,.pt-seeds { color: #138957; }
.pt-done,.pt-peers { color: #2764e7; }
.pt-seeds :deep(svg),.pt-peers :deep(svg) { display: none; }
.pt-search .pt-actions :deep(.pt-add){display:inline-flex;align-items:center;gap:5px;background:#eff4ff;color:#2764e7;font-size:13px;border-radius:5px;padding:0 9px;cursor:pointer;white-space:nowrap}
.pt-search .pt-actions :deep(.pt-add:hover){background:#2764e7;color:white}
.pt-actions { justify-content: center; gap: 4px; }
.pt-message,.pt-search .pt-next { min-height: 80px; color: #7a8291; gap: 8px; justify-content: center; width: 100%; }
@media (max-width: 810px) {
  .pt-grid { grid-template-columns: minmax(0,1fr) 80px 52px 52px 94px; gap: 7px; }
}
@media (max-width: 600px) {
  .pt-search { --pad: 15px; }
  .pt-bar { flex-wrap: wrap; padding-block: 15px; }
  .pt-query { width: 100%; }
  .pt-tabs { gap: 20px; }
  .pt-columns { display: none; }
  .pt-row { grid-template-columns: auto auto 1fr auto; gap: 10px; text-align: left; }
  .pt-info { grid-column: 1 / -1; }
  .pt-title { white-space: normal; overflow-wrap: anywhere; }
  .pt-seeds,.pt-peers { display: inline-flex; align-items: center; gap: 2px; }
  .pt-seeds :deep(svg),.pt-peers :deep(svg) { display: block; }
}
</style>

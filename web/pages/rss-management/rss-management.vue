<script setup>
import { computed, ref, shallowRef } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { ChevronRight, ExternalLink, Pencil, Plus, RefreshCw, Rss, Trash2, X } from 'lucide-vue-next'
import { QBAPI } from '@/utils/qb-api.js'
import { formatDate, articleSize, newestFirst } from '../rss-detail/format.js'

const api = new QBAPI()
const feeds = ref([])
const loading = shallowRef(false)
const error = shallowRef('')
const busyPath = shallowRef('')
const form = ref(null)
const saving = shallowRef(false)
const formError = shallowRef('')
const canSave = computed(() => form.value?.name.trim() && form.value.url.trim() && !saving.value)

const fromRule = shallowRef(false)
onLoad(options => {
  fromRule.value = options.addFromRule === '1'
  if (fromRule.value) editFeed()
})
onShow(loadFeeds)

async function loadFeeds() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const result = await api.getRSSItems()
    if (!result.success) {
      error.value = result.message
      return
    }
    const openPaths = new Set(feeds.value.filter(feed => feed.expanded).map(feed => feed.path))
    feeds.value = result.data.map(feed => ({
      ...feed,
      articles: newestFirst(feed.articles),
      expanded: openPaths.has(feed.path)
    }))
  } finally {
    loading.value = false
  }
}

function openFeed(feed) {
  uni.navigateTo({ url: '/pages/rss-detail/rss-detail?feedName=' + encodeURIComponent(feed.path) })
}

function editFeed(feed = null) {
  formError.value = ''
  form.value = { original: feed, name: feed?.name || '', url: feed?.url || '' }
}

function closeEditor() {
  if (saving.value) return
  form.value = null
  if (fromRule.value) uni.navigateBack()
}

async function saveFeed() {
  if (!canSave.value) return
  const { original, name, url } = form.value
  const path = name.trim()
  const address = url.trim()
  if (!/^https?:\/\//i.test(address)) {
    formError.value = '请输入 HTTP 或 HTTPS 订阅地址'
    return
  }
  saving.value = true
  formError.value = ''
  try {
    const result = original ? await api.editRSSFeed(original, address, path) : await api.addRSSFeed(address, path)
    if (!result.success) {
      formError.value = result.message
      return
    }
    form.value = null
    uni.showToast({ title: original ? '订阅已更新' : '已添加订阅', icon: 'none' })
    if (fromRule.value) uni.navigateBack()
    else await loadFeeds()
  } finally {
    saving.value = false
  }
}

async function updateFeed(feed, remove = false) {
  if (busyPath.value) return
  if (remove) {
    const { confirm } = await uni.showModal({
      title: '删除订阅',
      content: '确定要删除「' + feed.name + '」吗？',
      confirmText: '删除',
      confirmColor: '#cc3942'
    })
    if (!confirm) return
  }
  busyPath.value = feed.path
  try {
    const result = remove ? await api.removeRSSFeed(feed.path) : await api.refreshRSSItem(feed.path)
    const title = remove ? '订阅已删除' : '订阅已刷新'
    uni.showToast({ title: result.success ? title : result.message, icon: 'none' })
    if (result.success) await loadFeeds()
  } finally {
    busyPath.value = ''
  }
}
</script>

<template>
  <view class="subscriptions">
    <view class="sub-toolbar">
      <text class="sub-heading">RSS 订阅</text>
      <view class="sub-actions">
        <button class="sub-btn" aria-label="刷新列表" title="刷新列表" :disabled="loading" @click="loadFeeds">
          <RefreshCw :size="15" />
        </button>
        <button class="sub-btn primary" :disabled="loading || saving" @click="editFeed()">
          <Plus :size="16" /> 添加订阅
        </button>
      </view>
    </view>
    <view class="sub-row labels">
      <text>订阅源</text>
      <text class="latest">最近更新</text>
      <text>文章数</text>
      <text class="sub-row-actions">操作</text>
    </view>
    <view v-if="error" class="sub-state">
      <text>{{ error }}</text>
      <button class="sub-btn" @click="loadFeeds">重试</button>
    </view>
    <view v-else-if="loading && !feeds.length" class="sub-state">正在读取订阅…</view>
    <view v-else-if="!feeds.length" class="sub-state">
      <view class="sub-state-art"><Rss :size="32" :stroke-width="1.6" /></view>
      <text class="sub-state-title">暂无 RSS 订阅</text>
      <text>添加订阅后，可以在这里查看更新和下载资源。</text>
    </view>
    <view v-else v-for="feed in feeds" :key="feed.path">
      <view class="sub-row">
        <button class="feed-name" :aria-expanded="feed.expanded" :title="feed.name" @click="feed.expanded = !feed.expanded">
          <ChevronRight :size="15" class="chevron" :class="{ open: feed.expanded }" />
          <Rss :size="15" class="rss-icon" />
          <text class="sub-row-title sub-elide">{{ feed.name }}</text>
        </button>
        <text class="latest sub-muted">{{ feed.articles.length ? formatDate(feed.articles[0].date) : '暂无更新' }}</text>
        <text>{{ feed.articles.length }}</text>
        <view class="sub-row-actions">
          <button class="sub-icon" title="查看详情" aria-label="查看详情" @click="openFeed(feed)"><ExternalLink :size="16" /></button>
          <button class="sub-icon" title="刷新订阅" aria-label="刷新订阅" :disabled="!!busyPath || loading" @click="updateFeed(feed)"><RefreshCw :size="16" /></button>
          <button class="sub-icon" title="编辑订阅" aria-label="编辑订阅" :disabled="!!busyPath || loading" @click="editFeed(feed)"><Pencil :size="16" /></button>
          <button class="sub-icon remove" title="删除订阅" aria-label="删除订阅" :disabled="!!busyPath || loading" @click="updateFeed(feed, true)"><Trash2 :size="16" /></button>
        </view>
      </view>
      <view v-if="feed.expanded" class="recent">
        <view v-for="(article, i) in feed.articles.slice(0, 5)" :key="article.id || article.guid || i" class="recent-row">
          <text class="recent-title sub-elide" :title="article.title">{{ article.title || '无标题' }}</text>
          <text>{{ articleSize(article) }}</text>
          <text class="latest">{{ formatDate(article.date) }}</text>
        </view>
        <view v-if="!feed.articles.length" class="recent-row">暂无文章</view>
        <button v-else class="show-all" @click="openFeed(feed)">查看全部文章 <ChevronRight :size="14" /></button>
      </view>
    </view>
    <view v-if="form" class="sub-mask" @click.self="closeEditor" @keydown.esc="closeEditor">
      <view class="sub-modal" role="dialog" aria-modal="true">
        <view class="sub-modal-head">
          <text>{{ form.original ? '编辑订阅' : '添加订阅' }}</text>
          <button class="sub-icon" aria-label="关闭" :disabled="saving" @click="closeEditor"><X :size="18" /></button>
        </view>
        <view class="sub-modal-content">
          <text>订阅名称</text>
          <input v-model="form.name" class="sub-field" :focus="true" :disabled="saving" placeholder="输入订阅名称" />
          <text>RSS 地址</text>
          <input v-model="form.url" class="sub-field" :maxlength="-1" :disabled="saving"
            placeholder="粘贴 RSS 订阅地址" @confirm="saveFeed" />
          <text v-if="formError" class="sub-error">{{ formError }}</text>
        </view>
        <view class="sub-actions sub-modal-foot">
          <button class="sub-btn" :disabled="saving" @click="closeEditor">取消</button>
          <button class="sub-btn primary" :disabled="!canSave" @click="saveFeed">{{ saving ? '保存中…' : '保存' }}</button>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
@import './subscriptions.scss';
.sub-row { grid-template-columns: minmax(0, 1fr) 164px 56px 134px; }
.feed-name, .show-all {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 0;
  font: inherit;
  line-height: 32px;
  background: transparent;
  margin: 0;
  min-width: 0;
  text-align: left;
  color: inherit;
  cursor: pointer;
  &::after { border: none; }
}
.feed-name:hover, .show-all { color: var(--accent); }
.chevron, .rss-icon { flex: none; color: var(--muted); }
.chevron.open { transform: rotate(90deg); }
.rss-icon { color: #e78428; }
.recent {
  background: #f9fafc;
  padding: 8px var(--gutter) 8px calc(var(--gutter) + 24px);
  border-bottom: 1px solid var(--line);
}
.recent-row {
  color: var(--muted);
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 7px 0;
  font-size: 12px;
}
.recent-title { flex: 1; font-size: 13px; color: #424a59; }
.show-all { width: fit-content; gap: 2px; }
.sub-modal-content { padding: 0 var(--gutter); }
.sub-field { margin: 7px 0 14px; }
@media (max-width: 855px) {
  .sub-row { grid-template-columns: minmax(0, 1fr) 42px 124px; }
  .latest { display: none; }
}
@media (max-width: 440px) {
  .rss-icon { display: none; }
  .feed-name { gap: 3px; }
}
</style>

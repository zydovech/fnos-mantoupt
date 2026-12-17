<script setup>
import { shallowRef } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { Newspaper, RefreshCw } from 'lucide-vue-next'
import { QBAPI } from '@/utils/qb-api.js'
import { newestFirst } from './format.js'
import ArticleList from './ArticleList.vue'

const api = new QBAPI()
const feedName = shallowRef('')
const loading = shallowRef(false)
const error = shallowRef('')
const submitting = shallowRef(false)
const articles = shallowRef([])

onLoad(options => {
  feedName.value = options.feedName || ''
  loadArticles()
})

async function loadArticles(refresh = false) {
  if (!feedName.value || loading.value) return
  loading.value = true
  error.value = ''
  try {
    if (refresh) {
      const refreshed = await api.refreshRSSItem(feedName.value)
      if (!refreshed.success) {
        uni.showToast({ title: refreshed.message, icon: 'none' })
        return
      }
    }
    const result = await api.getRSSItems()
    if (!result.success) {
      error.value = result.message
      return
    }
    const feed = result.data.find(item => item.path === feedName.value)
    if (!feed) {
      error.value = '未找到此订阅'
      return
    }
    articles.value = newestFirst(feed.articles)
    if (refresh) uni.showToast({ title: '订阅已刷新', icon: 'none' })
  } finally {
    loading.value = false
  }
}

async function downloadArticle(article) {
  if (submitting.value) return
  submitting.value = true
  try {
    const { confirm } = await uni.showModal({
      title: '确认下载',
      content: '将「' + article.title + '」添加到 qBittorrent？'
    })
    if (!confirm) return
    const result = await api.addTorrent(article.torrentURL || article.link)
    uni.showToast({ title: result.success ? '已提交到 qBittorrent' : result.message, icon: 'none' })
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <view class="subscriptions">
    <view class="sub-toolbar">
      <text class="sub-heading sub-elide" :title="feedName">{{ feedName }}</text>
      <view class="sub-actions">
        <button class="sub-btn" :disabled="loading" @click="loadArticles(true)"><RefreshCw :size="15" /> 刷新订阅</button>
      </view>
    </view>
    <view class="sub-row labels">
      <text>文章列表 · {{ articles.length }}</text>
      <text>按发布时间倒序</text>
    </view>
    <view v-if="error" class="sub-state">
      <text>{{ error }}</text>
      <button class="sub-btn" @click="loadArticles()">重试</button>
    </view>
    <view v-else-if="loading && !articles.length" class="sub-state">正在读取文章…</view>
    <view v-else-if="!articles.length" class="sub-state">
      <view class="sub-state-art"><Newspaper :size="30" /></view>
      <text class="sub-state-title">暂无文章</text>
      <text>刷新订阅，检查有没有新内容。</text>
    </view>
    <ArticleList v-else :articles="articles" downloadable :submitting="submitting" @download="downloadArticle" />
  </view>
</template>

<style scoped lang="scss">
@import '../rss-management/subscriptions.scss';
.sub-row { display: flex; justify-content: space-between; }
</style>

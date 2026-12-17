<script setup>
import { Download } from 'lucide-vue-next'
import { formatDate, articleSize } from './format.js'

defineProps({
  articles: { type: Array, required: true },
  downloadable: Boolean,
  submitting: Boolean
})
const emit = defineEmits(['download'])
</script>

<template>
  <view v-for="(article, i) in articles" :key="article.id || article.guid || i" class="article-row">
    <view class="article-data">
      <view class="article-title">{{ article.title || '无标题' }}</view>
      <details v-if="article.description" class="article-notes">
        <summary>查看简介</summary>
        <view>{{ article.description }}</view>
      </details>
      <view class="article-meta">
        <text v-if="article.feed">{{ article.feed }}</text>
        <text v-if="article.date">{{ formatDate(article.date) }}</text>
        <text>{{ articleSize(article) }}</text>
      </view>
    </view>
    <button v-if="downloadable && (article.torrentURL || article.link)" class="sub-btn" :disabled="submitting"
      @click="emit('download', article)">
      <Download :size="15" /> 下载
    </button>
    <text v-else-if="downloadable" class="no-link">无链接</text>
  </view>
</template>

<style scoped>
.article-row {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 14px var(--gutter);
  border-bottom: 1px solid var(--line);
}
.article-row:hover { background: #f8faff; }
.article-data { min-width: 0; flex: 1; overflow-wrap: anywhere; }
.article-title { font-size: 14px; font-weight: 500; }
.article-meta {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 6px;
  color: var(--muted);
  font-size: 12px;
}
.article-notes { margin-top: 4px; font-size: 12px; color: #687284; }
.article-notes summary { cursor: pointer; }
.article-notes[open] summary { color: var(--accent); }
.no-link { flex: none; color: var(--muted); min-width: 60px; text-align: center; }
.sub-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  line-height: 1;
  height: 32px;
  border-radius: 6px;
  flex-shrink: 0;
  margin: 0;
  color: var(--accent);
  background: #edf3ff;
  padding: 0 12px;
  cursor: pointer;
}
.sub-btn::after { border: none; }
.sub-btn:hover { background: #e1ebff; }
.sub-btn[disabled] { opacity: .5; pointer-events: none; }
</style>
